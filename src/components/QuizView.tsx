import React, { useMemo, useState } from 'react';
import { Check, RefreshCw, Trophy, X } from 'lucide-react';
import type { FolkloreItem, Region, WordEntry } from '../types';

interface QuizViewProps {
  region: Region;
  words: WordEntry[];
  folklore: FolkloreItem[];
  bestScore: number;
  onFinishQuiz: (scorePercent: number) => void;
}

interface QuizQuestion {
  id: string;
  promptLabel: string;
  promptMain: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuestions(words: WordEntry[], folklore: FolkloreItem[]): QuizQuestion[] {
  const qs: QuizQuestion[] = [];
  const shuffledWords = shuffle(words);

  for (const target of shuffledWords.slice(0, 4)) {
    const distractors = shuffle(words.filter((w) => w.id !== target.id))
      .slice(0, 3)
      .map((w) => w.meaning.split('؛')[0]);
    if (distractors.length < 3) continue;

    const correctAnswer = target.meaning.split('؛')[0];
    const options = shuffle([correctAnswer, ...distractors]);
    qs.push({
      id: `q_w_${target.id}`,
      promptLabel: 'معنای واژه اصیل زیر چیست؟',
      promptMain: target.term,
      options,
      correctIndex: options.indexOf(correctAnswer),
      explanation: target.culturalNote || target.examplePersian || target.meaning,
    });
  }

  const proverbs = shuffle(folklore.filter((f) => f.type === 'proverb'));
  if (proverbs.length >= 1 && words.length >= 4) {
    const targetP = proverbs[0];
    const otherTranslations = shuffle(
      folklore.filter((f) => f.id !== targetP.id).map((f) => f.persianTranslation),
    ).slice(0, 3);
    if (otherTranslations.length >= 2) {
      const options = shuffle([targetP.persianTranslation, ...otherTranslations]);
      qs.push({
        id: `q_p_${targetP.id}`,
        promptLabel: 'برگردان فارسی ضرب‌المثل زیر کدام است؟',
        promptMain: `«${targetP.dialectText}»`,
        options,
        correctIndex: options.indexOf(targetP.persianTranslation),
        explanation: targetP.culturalExplanation,
      });
    }
  }

  return qs.slice(0, 5);
}

export const QuizView: React.FC<QuizViewProps> = ({
  region,
  words,
  folklore,
  bestScore,
  onFinishQuiz,
}) => {
  const [round, setRound] = useState(0);
  const questions = useMemo(() => buildQuestions(words, folklore), [words, folklore, round]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const current = questions[currentIdx];

  const handleSelect = (optIdx: number) => {
    if (selectedOpt !== null || !current) return;
    setSelectedOpt(optIdx);
    if (optIdx === current.correctIndex) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 >= questions.length) {
      const pct = Math.round((correctCount / Math.max(1, questions.length)) * 100);
      setFinished(true);
      onFinishQuiz(pct);
    } else {
      setCurrentIdx((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  const restart = () => {
    setRound((r) => r + 1);
    setCurrentIdx(0);
    setSelectedOpt(null);
    setCorrectCount(0);
    setFinished(false);
  };

  if (questions.length === 0) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12 text-center space-y-3">
        <h1 className="text-3xl font-bold text-[#1C1917] font-literary">چالش یادگیری گویش {region.name}</h1>
        <p className="text-sm text-[#57534E]">
          برای ساخت آزمون دست‌کم به ۴ واژه تاییدشده در این منطقه نیاز است.
        </p>
      </section>
    );
  }

  const finalPercent = Math.round((correctCount / questions.length) * 100);

  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-10 pb-16 space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#E5DDD0]">
        <div className="space-y-1.5">
          <p className="text-xs text-[#57534E]">
            <span>آزمون کوتاه یادگیری</span>
            <span className="mx-2">·</span>
            <span>گویش {region.name}</span>
          </p>
          <h1 className="text-3xl font-bold text-[#1C1917]">چالش واژگان و ضرب‌المثل‌های بومی</h1>
        </div>
        {bestScore > 0 && (
          <p className="text-xs text-[#57534E] tabular-nums">
            بهترین امتیاز ثبت‌شده شما: <strong className="text-[#0E6B74]">{bestScore}٪</strong>
          </p>
        )}
      </header>

      {finished ? (
        <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-8 sm:p-10 text-center space-y-6">
          <div className="w-12 h-12 rounded-full bg-[#0E6B74]/10 text-[#0E6B74] flex items-center justify-center mx-auto">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <p className="text-4xl font-bold text-[#1C1917] tabular-nums">{finalPercent}٪</p>
            <h2 className="text-2xl font-bold text-[#1C1917] font-literary">
              {finalPercent >= 80
                ? `آفرین! تسلط عالی بر گویش اصیل ${region.name} دارید`
                : finalPercent >= 50
                  ? `آشنایی خوب با واژگان ${region.name}`
                  : `شروع ارزشمندی برای یادگیری گویش ${region.name}`}
            </h2>
            <p className="text-sm text-[#57534E] tabular-nums">
              به {correctCount} پرسش از {questions.length} پرسش پاسخ درست دادید.
            </p>
          </div>
          <button
            type="button"
            onClick={restart}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>آزمون جدید با واژگان تازه</span>
          </button>
        </div>
      ) : (
        <div className="bg-white/85 border border-[#E5DDD0] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-[#57534E] tabular-nums">
            <span>
              پرسش {currentIdx + 1} از {questions.length}
            </span>
            <span>پاسخ‌های درست: {correctCount}</span>
          </div>

          <div className="w-full h-1.5 bg-[#F3EDE2] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0E6B74] transition-all duration-200"
              style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
            />
          </div>

          <div className="space-y-2 pt-2">
            <p className="text-xs text-[#57534E]">{current.promptLabel}</p>
            <h2 className="text-3xl font-bold text-[#1C1917] font-literary leading-12">
              {current.promptMain}
            </h2>
          </div>

          <div className="space-y-3">
            {current.options.map((opt, idx) => {
              const isSelected = selectedOpt === idx;
              const isCorrect = idx === current.correctIndex;
              let style =
                'border-[#E5DDD0] bg-[#FBF8F3] text-[#1C1917] hover:border-[#0E6B74]';
              if (selectedOpt !== null) {
                if (isCorrect) {
                  style = 'border-[#0E6B74] bg-[#0E6B74]/10 text-[#0E6B74] font-semibold';
                } else if (isSelected) {
                  style = 'border-[#A34832] bg-[#A34832]/10 text-[#A34832]';
                } else {
                  style = 'border-[#E5DDD0] bg-[#FBF8F3]/60 text-[#57534E] opacity-70';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={selectedOpt !== null}
                  onClick={() => handleSelect(idx)}
                  className={`w-full text-right px-4 py-3.5 rounded-xl border text-sm leading-7 flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:cursor-default ${style}`}
                >
                  <span>{opt}</span>
                  {selectedOpt !== null && isCorrect && <Check className="w-4 h-4 shrink-0" />}
                  {selectedOpt !== null && isSelected && !isCorrect && (
                    <X className="w-4 h-4 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedOpt !== null && (
            <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-5 space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#1C1917]">
                  {selectedOpt === current.correctIndex ? 'پاسخ درست است' : 'نکته آموزشی'}
                </p>
                <p className="text-sm text-[#57534E] leading-7">{current.explanation}</p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-5 py-2.5 rounded-lg bg-[#0E6B74] text-white text-xs font-medium hover:bg-[#0A535A] transition-colors cursor-pointer"
                >
                  {currentIdx + 1 >= questions.length ? 'مشاهده نتیجه نهایی' : 'پرسش بعدی ←'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
