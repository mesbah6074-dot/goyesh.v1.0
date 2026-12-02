import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Languages, MessageSquare, Send } from 'lucide-react';
import type { ReferenceBook, Region, WordEntry } from '../types';

interface AiStudioViewProps {
  region: Region;
  words: WordEntry[];
  books: ReferenceBook[];
  onOpenWord: (wordId: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  dialectText: string;
  persianText?: string;
  usedWords?: Array<{ term: string; meaning: string }>;
  culturalTip?: string;
}

interface TranslationResult {
  translatedText: string;
  phoneticGuide: string;
  notes: Array<{ source: string; target: string; explanation: string }>;
}

const STARTER_PROMPTS = [
  'سلام! احوال شما چطوره؟ هوای گناباد امروز چطوره؟',
  'یک خاطره کوتاه از غروب نِماشُم و آب قنات قصبه برام به گنابادی تعریف کن.',
  'می‌خوام به دوستم بگم «غروب شد، بیا بریم باغ و نان تنوری با ماست چکیده بخوریم»؛ چطور به گنابادی بگم؟',
  'یک ضرب‌المثل اصیل گنابادی بگو و برام توضیحش بده.',
];

export const AiStudioView: React.FC<AiStudioViewProps> = ({
  region,
  words,
  books,
  onOpenWord,
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'translate'>('chat');
  const [selectedSubRegion, setSelectedSubRegion] = useState<string>(
    region.subRegions[0] || region.name,
  );

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      dialectText: `سلام و درود بر شما همشهری و دوست عزیز! خوش اومدی به گویش‌نامه ${region.name}. هر چی دلت مِخواد به فارسی یا گنابادی بگو تا با هم گپ بزنیم و واژه‌های اصیل دیارمون رِ زنده نگه داریم.`,
      persianText: `سلام و درود بر شما همشهری و دوست عزیز! به گویش‌نامه ${region.name} خوش آمدید. هرچه می‌خواهید به فارسی یا گنابادی بنویسید تا با هم گفتگو کنیم و واژه‌های اصیل دیارمان را زنده نگه داریم.`,
      usedWords: [
        { term: 'مِخواد', meaning: 'می‌خواهد (تخفیف پیشوند «میـ» به «مِـ» در گنابادی)' },
        { term: 'رِ', meaning: 'نشانه مفعولی «را» در محاوره گنابادی' },
      ],
      culturalTip: 'هم‌صحبت هوشمند مستقیماً از واژه‌نامه تاییدشده و کتاب‌های بارگذاری‌شده در همین پلتفرم تغذیه می‌شود.',
    },
  ]);
  const [showTranslations, setShowTranslations] = useState<Record<string, boolean>>({});
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Translator State
  const [direction, setDirection] = useState<'fa_to_dialect' | 'dialect_to_fa'>('fa_to_dialect');
  const [sourceText, setSourceText] = useState('');
  const [translation, setTranslation] = useState<TranslationResult | null>(null);
  const [translateLoading, setTranslateLoading] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  // Build RAG grounding payloads from live Firestore words & uploaded books
  const lexiconContext = useMemo(
    () =>
      words.slice(0, 60).map((w) => ({
        term: w.term,
        phonetic: w.phonetic,
        meaning: w.meaning,
        variants: w.variants?.map((v) => `${v.subRegion}: ${v.spelling}`).join('، ') || '',
      })),
    [words],
  );

  const bookContext = useMemo(
    () =>
      books.slice(0, 4).map((b) => ({
        title: b.title,
        author: b.author,
        excerpt: b.excerptText || b.summary,
      })),
    [books],
  );

  const sendChatMessage = async (textOverride?: string) => {
    const content = (textOverride ?? chatInput).trim();
    if (!content || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      dialectText: content,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setChatInput('');
    setChatError(null);
    setChatLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          regionName: region.name,
          subRegion: selectedSubRegion,
          messages: nextMessages.map((m) => ({ role: m.role, text: m.dialectText })),
          lexiconContext,
          bookContext,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'پاسخی از سرور دریافت نشد.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          dialectText: data.replyDialect || 'پاسخی دریافت نشد.',
          persianText: data.replyPersian || '',
          usedWords: Array.isArray(data.usedWords) ? data.usedWords : [],
          culturalTip: data.culturalTip || '',
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'خطا در گفتگو با هم‌صحبت هوشمند.');
    } finally {
      setChatLoading(false);
    }
  };

  const runTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceText.trim() || translateLoading) return;

    setTranslateLoading(true);
    setTranslateError(null);
    setTranslation(null);

    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sourceText.trim(),
          direction,
          regionName: region.name,
          subRegion: selectedSubRegion,
          lexiconContext,
          bookContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'برگردان متن با خطا روبه‌رو شد.');
      }
      setTranslation(data);
    } catch (err) {
      setTranslateError(err instanceof Error ? err.message : 'خطا در برگردان متن.');
    } finally {
      setTranslateLoading(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-8">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5DDD0]">
        <div className="space-y-2">
          <p className="text-xs text-[#57534E] tabular-nums">
            <span>آموخته‌شده از {words.length} واژه تاییدشده</span>
            <span className="mx-2">·</span>
            <span>{books.length} منبع و کتاب بارگذاری‌شده</span>
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917]">
            هم‌صحبت هوشمند و مترجم گویش {region.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="انتخاب لحن زیرگویش"
            value={selectedSubRegion}
            onChange={(e) => setSelectedSubRegion(e.target.value)}
            className="rounded-lg border border-[#E5DDD0] bg-white px-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:border-[#0E6B74]"
          >
            {region.subRegions.map((sr) => (
              <option key={sr} value={sr}>
                لحن: {sr}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3EDE2] border border-[#E5DDD0]">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'chat'
                  ? 'bg-[#FBF8F3] text-[#0E6B74]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>گفتگوی بومی</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('translate')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'translate'
                  ? 'bg-[#FBF8F3] text-[#0E6B74]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <Languages className="w-3.5 h-3.5" />
              <span>برگردان متن</span>
            </button>
          </div>
        </div>
      </header>

      {activeTab === 'chat' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Conversation Column */}
          <div className="lg:col-span-8 bg-white/80 border border-[#E5DDD0] rounded-xl flex flex-col min-h-[540px]">
            <div className="flex-1 p-5 sm:p-6 space-y-5 overflow-y-auto max-h-[560px]">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isTransOpen = Boolean(showTranslations[msg.id]);
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[82%] rounded-xl p-4 sm:p-5 space-y-3 ${
                        isUser
                          ? 'bg-[#0E6B74] text-white'
                          : 'bg-[#F3EDE2] text-[#1C1917] border border-[#E5DDD0]'
                      }`}
                    >
                      <p className="text-sm sm:text-base leading-8 whitespace-pre-line">
                        {msg.dialectText}
                      </p>

                      {!isUser && msg.persianText && (
                        <div className="pt-2 border-t border-[#E5DDD0] space-y-2">
                          <button
                            type="button"
                            onClick={() =>
                              setShowTranslations((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className="text-xs font-medium text-[#0E6B74] hover:text-[#0A535A] cursor-pointer"
                          >
                            {isTransOpen ? 'پنهان کردن برگردان فارسی معیار' : 'نمایش برگردان فارسی معیار'}
                          </button>
                          {isTransOpen && (
                            <p className="text-xs sm:text-sm text-[#57534E] leading-7">
                              {msg.persianText}
                            </p>
                          )}
                        </div>
                      )}

                      {!isUser && msg.usedWords && msg.usedWords.length > 0 && (
                        <div className="pt-2 border-t border-[#E5DDD0]/80 space-y-1.5">
                          <p className="text-[11px] font-semibold text-[#57534E]">
                            واژگان بومی به‌کاررفته در این پاسخ:
                          </p>
                          <ul className="space-y-1 text-xs text-[#57534E]">
                            {msg.usedWords.map((uw, i) => {
                              const dictWord = words.find((w) => w.term === uw.term);
                              return (
                                <li key={`${uw.term}-${i}`}>
                                  {dictWord ? (
                                    <button
                                      type="button"
                                      onClick={() => onOpenWord(dictWord.id)}
                                      className="font-semibold text-[#0E6B74] underline underline-offset-4 cursor-pointer"
                                    >
                                      {uw.term}
                                    </button>
                                  ) : (
                                    <strong className="text-[#1C1917]">{uw.term}</strong>
                                  )}
                                  <span> — {uw.meaning}</span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      {!isUser && msg.culturalTip && (
                        <p className="text-xs text-[#A34832] pt-1 leading-6">
                          نکته فرهنگی: {msg.culturalTip}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              {chatLoading && (
                <div className="flex justify-end">
                  <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl px-4 py-3 text-xs text-[#57534E]">
                    هم‌صحبت گنابادی در حال نوشتن پاسخ...
                  </div>
                </div>
              )}

              {chatError && (
                <div className="text-xs text-[#A34832] bg-[#A34832]/10 border border-[#A34832]/25 rounded-lg p-3">
                  {chatError}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendChatMessage();
              }}
              className="p-4 border-t border-[#E5DDD0] flex items-center gap-3"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="به فارسی یا گنابادی بنویسید..."
                className="flex-1 rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-4 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#0E6B74]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>ارسال</span>
              </button>
            </form>
          </div>

          {/* Curatorial Guide Sidebar */}
          <aside className="lg:col-span-4 space-y-6 bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-6">
            <div className="space-y-2">
              <h2 className="text-lg font-bold text-[#1C1917]">پیشنهاد برای شروع گفتگو</h2>
              <p className="text-xs text-[#57534E] leading-6">
                روی هر نمونه کلیک کنید تا هم‌صحبت هوشمند با تکیه بر واژگان و کتاب‌های تاییدشده {region.name} پاسخ دهد.
              </p>
            </div>

            <div className="space-y-2.5">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={chatLoading}
                  onClick={() => void sendChatMessage(prompt)}
                  className="w-full text-right p-3.5 rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] hover:border-[#0E6B74] text-xs text-[#1C1917] leading-6 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <hr className="border-[#E5DDD0]" />

            <div className="space-y-1.5 text-xs text-[#57534E] leading-6">
              <p className="font-semibold text-[#1C1917]">چطور هوشمندتر می‌شود؟</p>
              <p>
                هر واژه جدیدی که تایید شود و هر کتاب فرهنگ یا دیوان شعری که در بخش «کتابخانه منابع» بارگذاری گردد، بلافاصله به حافظه این هم‌صحبت افزوده می‌شود.
              </p>
            </div>
          </aside>
        </div>
      ) : (
        /* Translator Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={runTranslation}
            className="lg:col-span-6 bg-white/80 border border-[#E5DDD0] rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-[#1C1917]">
                {direction === 'fa_to_dialect'
                  ? `فارسی معیار ← گویش ${region.name} (${selectedSubRegion})`
                  : `گویش ${region.name} ← فارسی معیار`}
              </span>
              <button
                type="button"
                onClick={() =>
                  setDirection((d) => (d === 'fa_to_dialect' ? 'dialect_to_fa' : 'fa_to_dialect'))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#F3EDE2] text-xs font-medium text-[#1C1917] hover:border-[#0E6B74] cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>جابه‌جایی جهت</span>
              </button>
            </div>

            <textarea
              rows={5}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder={
                direction === 'fa_to_dialect'
                  ? 'مثلاً: غروب شد و هوا خنک شده است؛ برویم خانه و با هیزم ریز آتش تنور نان را روشن کنیم.'
                  : 'مثلاً: نِماشُم شد، یَک بغل خِلَشَه بیار تا تنورِ نون رِ روشن کنیم.'
              }
              className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] p-4 text-sm leading-8 text-[#1C1917] focus:outline-none focus:border-[#0E6B74]"
            />

            {translateError && (
              <p className="text-xs text-[#A34832] bg-[#A34832]/10 border border-[#A34832]/25 rounded-lg p-3">
                {translateError}
              </p>
            )}

            <button
              type="submit"
              disabled={translateLoading || !sourceText.trim()}
              className="w-full py-2.5 px-5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {translateLoading ? 'در حال برگردان هوشمند...' : 'برگردان متن'}
            </button>
          </form>

          <div className="lg:col-span-6 bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-6 space-y-5 min-h-[280px]">
            <h2 className="text-lg font-bold text-[#1C1917]">نتیجه برگردان و تحلیل واژگان</h2>

            {translation ? (
              <div className="space-y-5">
                <div className="bg-[#FBF8F3] border border-[#E5DDD0] rounded-lg p-4 space-y-2">
                  <p className="text-lg font-literary text-[#1C1917] leading-10">
                    {translation.translatedText}
                  </p>
                  {translation.phoneticGuide && (
                    <p className="text-xs text-[#57534E] pt-2 border-t border-[#E5DDD0] leading-6">
                      راهنمای تلفظ و آهنگ بیان: {translation.phoneticGuide}
                    </p>
                  )}
                </div>

                {translation.notes && translation.notes.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-[#57534E]">
                      توضیح تغییرات آوایی و واژگانی
                    </h3>
                    <ul className="divide-y divide-[#E5DDD0] border-t border-b border-[#E5DDD0]">
                      {translation.notes.map((n, i) => (
                        <li key={i} className="py-2.5 text-xs leading-6">
                          <span className="font-semibold text-[#1C1917]">{n.source}</span>
                          <span className="mx-1.5 text-[#57534E]">←</span>
                          <span className="font-semibold text-[#0E6B74]">{n.target}</span>
                          <span className="block text-[#57534E] mt-0.5">{n.explanation}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#57534E] leading-8">
                متن فارسی یا محلی خود را در کادر مقابل بنویسید تا هوش مصنوعی با تکیه بر بانک واژگان و کتاب‌های {region.name} آن را برگردان کند و دلیل تغییر هر واژه را شرح دهد.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
