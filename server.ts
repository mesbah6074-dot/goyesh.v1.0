import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('کلید API هوش مصنوعی (GEMINI_API_KEY) در تنظیمات سرور تعریف نشده است.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildContextBlock(
  lexiconContext: Array<{ term: string; phonetic?: string; meaning: string; variants?: string }> = [],
  bookContext: Array<{ title: string; author: string; excerpt: string }> = [],
): string {
  const lexLines = lexiconContext
    .slice(0, 60)
    .map(
      (w) =>
        `- ${w.term}${w.phonetic ? ` (${w.phonetic})` : ''}: ${w.meaning}${w.variants ? ` | گونه‌های محلی: ${w.variants}` : ''}`,
    )
    .join('\n');

  const bookLines = bookContext
    .slice(0, 5)
    .map((b) => `### منبع: ${b.title} (تالیف ${b.author})\n${b.excerpt.slice(0, 2200)}`)
    .join('\n\n');

  return [
    lexLines ? `واژه‌نامه تاییدشده پلتفرم:\n${lexLines}` : '',
    bookLines ? `گزیده کتاب‌ها و منابع معتبر بارگذاری‌شده:\n${bookLines}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // 1. Conversational Dialect Partner (/api/ai/chat)
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { messages, regionName = 'گناباد', subRegion = 'شهر گناباد', lexiconContext = [], bookContext = [] } = req.body ?? {};
      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'پیام کاربر ارسال نشده است.' });
      }

      const ai = getAI();
      const knowledge = buildContextBlock(lexiconContext, bookContext);

      const systemInstruction = `تو «هم‌صحبت هوشمند گویش‌نامه» هستی؛ یک گویشور اصیل، گرم، صمیمی و باسواد اهل ${regionName} (با تمرکز بر لحن ${subRegion}).
وظیفه تو گفتگو با کاربر به گویش اصیل ${regionName} و حفظ فرهنگ، ضرب‌المثل‌ها و ادب بومی است.
قواعد مهم:
1. پاسخ اصلی (replyDialect) را کاملاً طبیعی، گرم و اصیل به گویش ${regionName} بنویس (مثلاً در گویش گنابادی ویژگی‌هایی مانند تبدیل «ان» به «و» مثل نو، آسمو، توستو، «انه» به «ونه»، واژگانی مثل اُو، نماشُم، اَفتو، خِلَشَه و ساختارهای فعلی اصیل گنابادی را به‌درستی به کار ببر و از خلط با لهجه تهرانی پرهیز کن).
2. در پاسخ، تا جایی که طبیعی است از واژگان و منابع زیر استفاده کن و اگر ضرب‌المثل یا نکته فرهنگی مرتبطی وجود دارد در culturalTip بیاور.
3. در replyPersian برگردان روان فارسی معیار همان پاسخ را بنویس تا علاقه‌مندان و نسل جوان معنا را کاملاً بفهمند.
4. در usedWords فقط واژگان اصیل محلی که واقعاً در replyDialect به کار برده‌ای را همراه با معنای دقیق فهرست کن.

${knowledge}`;

      const formattedHistory = messages.slice(-10).map((m: { role: string; text: string }) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.text || '').slice(0, 2000) }],
      }));

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: formattedHistory,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyDialect: {
                type: Type.STRING,
                description: 'پاسخ گرم و طبیعی به گویش اصیل منطقه.',
              },
              replyPersian: {
                type: Type.STRING,
                description: 'ترجمه و معادل فارسی معیار پاسخ.',
              },
              usedWords: {
                type: Type.ARRAY,
                description: 'فهرست واژگان اصیل محلی به‌کاررفته در پاسخ.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    meaning: { type: Type.STRING },
                  },
                  required: ['term', 'meaning'],
                },
              },
              culturalTip: {
                type: Type.STRING,
                description: 'یک نکته کوتاه فرهنگی، آوایی یا ضرب‌المثل مرتبط (در صورت تناسب).',
              },
            },
            required: ['replyDialect', 'replyPersian', 'usedWords', 'culturalTip'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (error) {
      console.error('AI Chat Error:', error);
      const message = error instanceof Error ? error.message : 'خطا در برقراری ارتباط با هم‌صحبت هوشمند.';
      return res.status(500).json({ error: message });
    }
  });

  // 2. Dialect Translator (/api/ai/translate)
  app.post('/api/ai/translate', async (req, res) => {
    try {
      const {
        text,
        direction = 'fa_to_dialect',
        regionName = 'گناباد',
        subRegion = 'شهر گناباد',
        lexiconContext = [],
        bookContext = [],
      } = req.body ?? {};

      if (!text || typeof text !== 'string' || text.trim().length === 0) {
        return res.status(400).json({ error: 'لطفاً متنی برای برگردان وارد کنید.' });
      }

      const ai = getAI();
      const knowledge = buildContextBlock(lexiconContext, bookContext);

      const directionPrompt =
        direction === 'fa_to_dialect'
          ? `متن فارسی معیار زیر را به گویش اصیل ${regionName} (با لحن ${subRegion}) برگردان.`
          : `متن زیر را که به گویش ${regionName} نوشته شده، به فارسی معیار روان و دقیق برگردان.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `${directionPrompt}\n\nمتن ورودی:\n${text.slice(0, 2500)}`,
        config: {
          systemInstruction: `تو زبان‌شناس و مترجم تخصصی گویش‌های خراسان و به‌ویژه گویش ${regionName} هستی.
به واژه‌نامه و کتاب‌های تاییدشده زیر استناد کن و دقیق‌ترین معادل گویشی، راهنمای تلفظ و تحلیل واژه به واژه را ارائه بده.

${knowledge}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translatedText: {
                type: Type.STRING,
                description: 'متن برگردان‌شده با رعایت دقیق قواعد آوایی و واژگانی.',
              },
              phoneticGuide: {
                type: Type.STRING,
                description: 'راهنمای کوتاه تلفظ و آهنگ بیان جمله به خط فارسی یا آوانگاری ساده.',
              },
              notes: {
                type: Type.ARRAY,
                description: 'توضیح واژگان و تغییرات آوایی کلیدی در برگردان.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    source: { type: Type.STRING },
                    target: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['source', 'target', 'explanation'],
                },
              },
            },
            required: ['translatedText', 'phoneticGuide', 'notes'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (error) {
      console.error('AI Translate Error:', error);
      const message = error instanceof Error ? error.message : 'خطا در برگردان هوشمند متن.';
      return res.status(500).json({ error: message });
    }
  });

  // 3. Book / Poetry / PDF Ingestion & Vocabulary Extraction (/api/ai/extract-book)
  app.post('/api/ai/extract-book', async (req, res) => {
    try {
      const {
        bookTitle = 'منبع بدون عنوان',
        author = 'نامشخص',
        regionName = 'گناباد',
        textContent = '',
        fileBase64 = '',
        fileMimeType = '',
      } = req.body ?? {};

      if (!textContent && !fileBase64) {
        return res.status(400).json({ error: 'متن کتاب یا فایل PDF/متنی ارسال نشده است.' });
      }

      const ai = getAI();
      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];

      if (fileBase64 && fileMimeType) {
        parts.push({
          inlineData: {
            mimeType: fileMimeType,
            data: fileBase64,
          },
        });
      }

      parts.push({
        text: `تو پژوهشگر گویش‌شناسی هستی. متن یا فایل کتاب «${bookTitle}» اثر «${author}» در حوزه گویش ${regionName} را دقیق تحلیل کن.
وظیفه تو:
1. یک خلاصه علمی ۲ تا ۳ جمله‌ای از محتوای این منبع بنویس (bookSummary).
2. حداکثر ۱۵ واژه اصیل و متمایز گویش ${regionName} را که در این منبع آمده استخراج کن (words)؛ برای هر واژه آوانویسی، معنای فارسی معیار، دسته‌بندی موضوعی (یکی از: طبیعت و آب‌وهوا، کشاورزی و قنات، زندگی روزمره، خوراک و خوراکی، آداب و فرهنگ، فعل و اصطلاح، خویشاوندی و صفات)، مثال کاربردی، بیت شاهد (در صورت وجود در منبع) و توضیح کوتاه استخراج کن.
3. حداکثر ۵ ضرب‌المثل، بیت شعر محلی یا آیین فرهنگی موجود در منبع را استخراج کن (folklore).
4. گزیده متنی کلیدی (حداکثر ۴۰۰۰ کاراکتر) را در extractedExcerpt بیاور تا در بانک دانش هوش مصنوعی ذخیره شود.
فقط موارد مستند در خود منبع را استخراج کن و از حدس‌زدن موارد نامرتبط خودداری کن.

${textContent ? `متن منبع:\n${String(textContent).slice(0, 35000)}` : ''}`,
      });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              bookSummary: { type: Type.STRING },
              extractedExcerpt: { type: Type.STRING },
              words: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    phonetic: { type: Type.STRING },
                    meaning: { type: Type.STRING },
                    category: { type: Type.STRING },
                    exampleDialect: { type: Type.STRING },
                    examplePersian: { type: Type.STRING },
                    poetryCouplet: { type: Type.STRING },
                    culturalNote: { type: Type.STRING },
                  },
                  required: ['term', 'phonetic', 'meaning', 'category', 'exampleDialect', 'examplePersian', 'poetryCouplet', 'culturalNote'],
                },
              },
              folklore: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING, description: 'proverb یا poem یا tradition' },
                    title: { type: Type.STRING },
                    dialectText: { type: Type.STRING },
                    persianTranslation: { type: Type.STRING },
                    culturalExplanation: { type: Type.STRING },
                  },
                  required: ['type', 'title', 'dialectText', 'persianTranslation', 'culturalExplanation'],
                },
              },
            },
            required: ['bookSummary', 'extractedExcerpt', 'words', 'folklore'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (error) {
      console.error('AI Book Extract Error:', error);
      const message = error instanceof Error ? error.message : 'خطا در تحلیل و استخراج واژگان از کتاب.';
      return res.status(500).json({ error: message });
    }
  });

  // 4. Web-Grounded Dialect Research (/api/ai/web-research)
  app.post('/api/ai/web-research', async (req, res) => {
    try {
      const { query, regionName = 'گناباد' } = req.body ?? {};
      if (!query || typeof query !== 'string' || query.trim().length < 2) {
        return res.status(400).json({ error: 'عبارت جستجو را وارد کنید.' });
      }

      const ai = getAI();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `در منابع معتبر فارسی وب درباره واژه، ضرب‌المثل یا موضوع زیر در گویش ${regionName} جستجو کن:
«${query.trim().slice(0, 300)}»

پاسخ را با ساختار روشن فارسی بنویس شامل:
1. واژگان یا اصطلاحات یافت‌شده به همراه آوانویسی تقریبی و معنای دقیق فارسی معیار
2. تفاوت‌های احتمالی تلفظ در مناطق و روستاهای تابعه (مانند بیدخت، کاخک، زیبد، بیلند و...) در صورت ذکر در منابع
3. ضرب‌المثل، شعر یا نکته فرهنگی مرتبط
در پایان یک بلوک خلاصه کوتاه از ۳ تا ۶ واژه کلیدی به قالب «واژه — معنا» فهرست کن تا پژوهشگر بتواند سریع در واژه‌نامه ثبت کند.`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = chunks
        .filter((c) => c.web?.uri)
        .map((c) => ({
          title: c.web?.title || c.web?.uri || 'منبع وب',
          uri: c.web?.uri || '',
        }));

      return res.json({
        answer: response.text || 'نتیجه‌ای یافت نشد.',
        sources,
      });
    } catch (error) {
      console.error('AI Web Research Error:', error);
      const message = error instanceof Error ? error.message : 'خطا در جستجوی هوشمند وب.';
      return res.status(500).json({ error: message });
    }
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Guyesh-Nameh server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
