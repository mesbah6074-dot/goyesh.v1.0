import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Edit3,
  MapPin,
  Plus,
  Search,
  Volume2,
} from 'lucide-react';
import {
  WORD_CATEGORIES,
  type FolkloreItem,
  type PronunciationEntry,
  type Region,
  type SubmissionKind,
  type WordEntry,
} from '../types';
import { VoiceRecorder } from './VoiceRecorder';

const HERO_IMAGE = '/src/assets/images/gonabad_qanat_heritage_1795858179706.jpg';

interface DictionaryViewProps {
  regions: Region[];
  activeRegion: Region;
  onSelectRegion: (regionId: string) => void;
  words: WordEntry[];
  folklore: FolkloreItem[];
  pronunciations: PronunciationEntry[];
  selectedWordId: string | null;
  onSelectWord: (wordId: string | null) => void;
  isSignedIn: boolean;
  isAdmin: boolean;
  userDisplayName: string;
  onRequireLogin: () => void;
  onOpenContribution: (mode: SubmissionKind, targetWord?: WordEntry | null, prefillTerm?: string) => void;
  onSubmitAudio: (payload: {
    wordId: string;
    subRegion: string;
    speakerName: string;
    audioData: string;
    mimeType: string;
    durationSec: number;
  }) => Promise<void>;
  onJumpToSection: (section: 'folklore' | 'ai' | 'library' | 'quiz') => void;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
}

export const DictionaryView: React.FC<DictionaryViewProps> = ({
  regions,
  activeRegion,
  onSelectRegion,
  words,
  folklore,
  pronunciations,
  selectedWordId,
  onSelectWord,
  isSignedIn,
  isAdmin,
  userDisplayName,
  onRequireLogin,
  onOpenContribution,
  onSubmitAudio,
  onJumpToSection,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubRegion, setSelectedSubRegion] = useState<string>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const selectedWord = useMemo(
    () => words.find((w) => w.id === selectedWordId) || null,
    [words, selectedWordId],
  );

  const wordOfTheDay = useMemo(() => {
    if (words.length === 0) return null;
    const dayIndex = new Date().getDate() % words.length;
    return words[dayIndex];
  }, [words]);

  const proverbOfTheDay = useMemo(() => {
    const proverbs = folklore.filter((f) => f.type === 'proverb');
    if (proverbs.length === 0) return null;
    const dayIndex = new Date().getDate() % proverbs.length;
    return proverbs[dayIndex];
  }, [folklore]);

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return words.filter((w) => {
      if (selectedCategory !== 'all' && w.category !== selectedCategory) return false;
      if (
        selectedSubRegion !== 'all' &&
        !w.variants?.some((v) => v.subRegion === selectedSubRegion)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        w.term.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        w.phonetic.toLowerCase().includes(q) ||
        w.exampleDialect.toLowerCase().includes(q) ||
        w.variants?.some(
          (v) =>
            v.spelling.toLowerCase().includes(q) ||
            v.subRegion.toLowerCase().includes(q),
        )
      );
    });
  }, [words, searchQuery, selectedCategory, selectedSubRegion]);

  const getWordPronunciations = (wordId: string) =>
    pronunciations.filter((p) => p.wordId === wordId);

  // Asymmetric 70/30 Word Accession Detail View
  if (selectedWord) {
    const clips = getWordPronunciations(selectedWord.id);
    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E5DDD0]">
          <button
            type="button"
            onClick={() => onSelectWord(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به فهرست واژه‌نامه {activeRegion.name}</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (!isSignedIn) {
                  onRequireLogin();
                  return;
                }
                onOpenContribution('variant_note', selectedWord);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] text-xs font-medium text-[#1C1917] hover:border-[#0E6B74] hover:text-[#0E6B74] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>افزودن تلفظ منطقه‌ای</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isSignedIn) {
                  onRequireLogin();
                  return;
                }
                onOpenContribution('edit_word', selectedWord);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E6B74] text-white text-xs font-medium hover:bg-[#0A535A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>پیشنهاد ویرایش</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* 70% Main Reading Column */}
          <article className="lg:col-span-8 space-y-8">
            <header className="space-y-3">
              <p className="text-xs text-[#57534E]">
                <span>گویش {activeRegion.name}</span>
                <span className="mx-2">·</span>
                <span>{selectedWord.category}</span>
                <span className="mx-2">·</span>
                <span className="tabular-nums">ویرایش شماره {selectedWord.revisionCount || 1}</span>
              </p>

              <div className="flex flex-wrap items-baseline gap-4">
                <h1 className="text-4xl sm:text-5xl font-bold text-[#1C1917] font-literary">
                  {selectedWord.term}
                </h1>
                {selectedWord.phonetic && (
                  <span className="text-base text-[#57534E] font-mono" dir="ltr">
                    /{selectedWord.phonetic}/
                  </span>
                )}
              </div>

              <p className="text-lg text-[#1C1917] leading-9 max-w-2xl pt-2">
                {selectedWord.meaning}
              </p>
            </header>

            <hr className="border-[#E5DDD0]" />

            {(selectedWord.exampleDialect || selectedWord.examplePersian) && (
              <div className="space-y-3 max-w-2xl">
                <h2 className="text-lg font-bold text-[#1C1917]">نمونه در گفتار روزمره</h2>
                <div className="bg-[#F3EDE2] rounded-xl p-5 space-y-2">
                  {selectedWord.exampleDialect && (
                    <p className="text-base font-medium text-[#1C1917] leading-8">
                      «{selectedWord.exampleDialect}»
                    </p>
                  )}
                  {selectedWord.examplePersian && (
                    <p className="text-sm text-[#57534E] leading-7">
                      برگردان فارسی: {selectedWord.examplePersian}
                    </p>
                  )}
                </div>
              </div>
            )}

            {selectedWord.poetryCouplet && (
              <div className="space-y-3 max-w-2xl">
                <h2 className="text-lg font-bold text-[#1C1917]">بیت شاهد و ادب بومی</h2>
                <blockquote className="py-5 border-t border-b border-[#E5DDD0] text-center">
                  <p className="text-2xl font-literary text-[#A34832] leading-10">
                    {selectedWord.poetryCouplet}
                  </p>
                </blockquote>
              </div>
            )}

            {selectedWord.culturalNote && (
              <div className="space-y-3 max-w-2xl">
                <h2 className="text-lg font-bold text-[#1C1917]">پشتوانه فرهنگی و ریشه‌شناسی</h2>
                <p className="text-sm sm:text-base text-[#57534E] leading-8">
                  {selectedWord.culturalNote}
                </p>
              </div>
            )}

            {/* Regional Variant Comparison Matrix */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#1C1917]">
                  مقایسه تلفظ و کاربرد در مناطق و روستاهای {activeRegion.name}
                </h2>
              </div>

              {selectedWord.variants && selectedWord.variants.length > 0 ? (
                <div className="overflow-x-auto border border-[#E5DDD0] rounded-xl bg-white/70">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5DDD0] bg-[#F3EDE2]/70 text-xs text-[#57534E]">
                        <th className="py-3 px-4 font-semibold">منطقه / روستا</th>
                        <th className="py-3 px-4 font-semibold">شکل گویشی</th>
                        <th className="py-3 px-4 font-semibold">آوانویسی</th>
                        <th className="py-3 px-4 font-semibold">توضیح تفاوت لحن و کاربرد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DDD0] text-sm">
                      {selectedWord.variants.map((v, idx) => (
                        <tr key={`${v.subRegion}-${idx}`} className="hover:bg-[#F3EDE2]/35 transition-colors">
                          <td className="py-3.5 px-4 font-medium text-[#1C1917] whitespace-nowrap">
                            {v.subRegion}
                          </td>
                          <td className="py-3.5 px-4 font-literary text-lg text-[#0E6B74] whitespace-nowrap">
                            {v.spelling}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#57534E] font-mono whitespace-nowrap" dir="ltr">
                            {v.phonetic || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#57534E] leading-6">
                            {v.note || 'تلفظ رایج منطقه'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-[#57534E]">
                  هنوز تفاوت منطقه‌ای مجزایی ثبت نشده است. اگر در روستای شما این واژه به شکل دیگری تلفظ می‌شود، از دکمه «افزودن تلفظ منطقه‌ای» آن را ثبت کنید.
                </p>
              )}
            </div>
          </article>

          {/* 30% Curatorial Margin Sidebar */}
          <aside className="lg:col-span-4 space-y-6 bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-6">
            <VoiceRecorder
              wordId={selectedWord.id}
              wordTerm={selectedWord.term}
              subRegions={activeRegion.subRegions}
              pronunciations={clips}
              isSignedIn={isSignedIn}
              isAdmin={isAdmin}
              defaultSpeakerName={userDisplayName}
              onRequireLogin={onRequireLogin}
              onSubmitAudio={onSubmitAudio}
              onNotify={onNotify}
            />

            <hr className="border-[#E5DDD0]" />

            <dl className="space-y-3 text-xs">
              <div className="flex justify-between gap-3 py-1 border-b border-[#E5DDD0]/70">
                <dt className="text-[#57534E]">منبع و مأخذ</dt>
                <dd className="text-[#1C1917] font-medium text-left">{selectedWord.sourceTitle || 'ثبت میدانی'}</dd>
              </div>
              <div className="flex justify-between gap-3 py-1 border-b border-[#E5DDD0]/70">
                <dt className="text-[#57534E]">ثبت‌کننده</dt>
                <dd className="text-[#1C1917] font-medium">{selectedWord.authorName}</dd>
              </div>
              <div className="flex justify-between gap-3 py-1">
                <dt className="text-[#57534E]">استان و حوزه گویشی</dt>
                <dd className="text-[#1C1917] font-medium">
                  {activeRegion.name} · {activeRegion.province}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-12 pb-16">
      {/* Editorial Hero Split */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6 py-2">
            <div className="space-y-4">
              <p className="text-xs text-[#57534E] tracking-wide">
                <span>دانشنامه زنده گویش‌های ایران</span>
                <span className="mx-2">·</span>
                <span>فاز نخست: {activeRegion.name} ({activeRegion.province})</span>
              </p>

              <h1 className="text-4xl sm:text-5xl font-bold text-[#1C1917] leading-[1.3]">
                گنجینه زنده واژگان، آواها و ادب بومی {activeRegion.name}
              </h1>

              <p className="text-base text-[#57534E] leading-8 max-w-2xl">
                {activeRegion.description}
              </p>
            </div>

            {/* Instant Dictionary Search */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-5 h-5 text-[#57534E] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجوی واژه گنابادی، معنای فارسی یا نام روستا (مثلاً: اُو، نِماشُم، چغاله، کاخک)..."
                  className="w-full rounded-xl border border-[#E5DDD0] bg-white pr-12 pl-4 py-3.5 text-sm text-[#1C1917] placeholder:text-[#57534E]/70 focus:outline-none focus:border-[#0E6B74] transition-colors"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!isSignedIn) {
                      onRequireLogin();
                      return;
                    }
                    onOpenContribution('new_word');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>پیشنهاد واژه جدید</span>
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToSection('ai')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#F3EDE2] text-sm font-medium text-[#1C1917] hover:border-[#0E6B74] hover:text-[#0E6B74] transition-colors cursor-pointer"
                >
                  <span>گفتگو با هم‌صحبت گنابادی</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <figure className="h-full min-h-[260px] rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#F3EDE2] relative flex flex-col">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="معماری خشتی و جریان آب قنات تاریخی قصبه گناباد در خراسان"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover min-h-[260px] lg:h-full"
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F3EDE2] to-[#E5DDD0]">
                  <BookOpen className="w-10 h-10 text-[#0E6B74] mb-3" />
                  <p className="font-literary text-xl text-[#1C1917]">میراث زنده {activeRegion.name}</p>
                </div>
              )}
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1C1917]/85 via-[#1C1917]/40 to-transparent p-4 text-xs text-[#FBF8F3]">
                بافت خشتی و قنات کهن {activeRegion.name} · آرشیو دیداری گویش‌نامه
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Operational Utility Strip: Multi-City Architecture Switcher & Real Counts */}
        <div className="mt-8 pt-5 border-t border-b border-[#E5DDD0] py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#57534E] ml-2">گستره شهرها و گویش‌ها:</span>
            {regions.map((r) => {
              const isSelected = r.id === activeRegion.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    if (r.status === 'upcoming' && !isAdmin) {
                      onNotify(`گویش ${r.name} در نقشه توسعه گویش‌نامه است و به‌زودی با کمک پژوهشگران بومی فعال می‌شود.`, 'ok');
                      return;
                    }
                    onSelectRegion(r.id);
                    setSelectedSubRegion('all');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#0E6B74] text-white'
                      : r.status === 'active'
                        ? 'bg-[#F3EDE2] text-[#1C1917] hover:bg-[#E5DDD0]'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {r.name}
                  {r.status === 'upcoming' ? ' (به‌زودی)' : ''}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#57534E] tabular-nums">
            <span>{words.length} واژه تاییدشده</span>
            <span aria-hidden="true">·</span>
            <span>{folklore.length} اثر فرهنگی و ضرب‌المثل</span>
            <span aria-hidden="true">·</span>
            <span>{activeRegion.subRegions.length} زیرگویش محلی</span>
          </div>
        </div>
      </section>

      {/* Curatorial Highlights: Word of the Day + Proverb of the Day */}
      {(wordOfTheDay || proverbOfTheDay) && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {wordOfTheDay && (
              <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs text-[#57534E]">
                    <span>واژه روز {activeRegion.name}</span>
                    <span className="mx-1.5">·</span>
                    <span>{wordOfTheDay.category}</span>
                  </p>
                  <div className="flex items-baseline gap-3">
                    <h2 className="text-3xl font-bold text-[#1C1917] font-literary">
                      {wordOfTheDay.term}
                    </h2>
                    {wordOfTheDay.phonetic && (
                      <span className="text-xs text-[#57534E] font-mono" dir="ltr">
                        /{wordOfTheDay.phonetic}/
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#1C1917] leading-7">{wordOfTheDay.meaning}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#E5DDD0]">
                  <span className="text-xs text-[#57534E] truncate">
                    {wordOfTheDay.variants?.length || 0} گونه منطقه‌ای ثبت‌شده
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectWord(wordOfTheDay.id)}
                    className="text-xs font-semibold text-[#0E6B74] hover:text-[#0A535A] cursor-pointer whitespace-nowrap"
                  >
                    مشاهده مدخل کامل و تلفظ ←
                  </button>
                </div>
              </div>
            )}

            {proverbOfTheDay && (
              <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs text-[#57534E]">
                    <span>ضرب‌المثل روز</span>
                    <span className="mx-1.5">·</span>
                    <span>{proverbOfTheDay.poetOrSource}</span>
                  </p>
                  <h2 className="text-2xl font-bold text-[#A34832] font-literary leading-10">
                    «{proverbOfTheDay.dialectText}»
                  </h2>
                  <p className="text-sm text-[#57534E] leading-7">
                    {proverbOfTheDay.persianTranslation}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#E5DDD0]">
                  <span className="text-xs text-[#57534E]">آرشیو ادب شفاهی</span>
                  <button
                    type="button"
                    onClick={() => onJumpToSection('folklore')}
                    className="text-xs font-semibold text-[#0E6B74] hover:text-[#0A535A] cursor-pointer whitespace-nowrap"
                  >
                    مرور همه ضرب‌المثل‌ها و اشعار ←
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Filter Bar + Archival Lexicon List */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E5DDD0]">
          <div>
            <h2 className="text-2xl font-bold text-[#1C1917]">فهرست واژگان {activeRegion.name}</h2>
            <p className="text-xs text-[#57534E] mt-1 tabular-nums">
              نمایش {filteredWords.length} از {words.length} مدخل تاییدشده
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="فیلتر دسته‌بندی موضوعی"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="rounded-lg border border-[#E5DDD0] bg-white px-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:border-[#0E6B74]"
            >
              <option value="all">همه دسته‌بندی‌ها</option>
              {WORD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="فیلتر منطقه و روستا"
              value={selectedSubRegion}
              onChange={(e) => setSelectedSubRegion(e.target.value)}
              className="rounded-lg border border-[#E5DDD0] bg-white px-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:border-[#0E6B74]"
            >
              <option value="all">همه مناطق و روستاها</option>
              {activeRegion.subRegions.map((sr) => (
                <option key={sr} value={sr}>
                  {sr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredWords.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredWords.map((word) => {
              const clipCount = getWordPronunciations(word.id).length;
              return (
                <button
                  key={word.id}
                  type="button"
                  onClick={() => onSelectWord(word.id)}
                  className="text-right bg-white/80 hover:bg-white border border-[#E5DDD0] hover:border-[#0E6B74]/60 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer group"
                >
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#57534E]">
                      <span>{word.category}</span>
                      {word.variants && word.variants.length > 0 && (
                        <>
                          <span className="mx-1.5">·</span>
                          <span className="tabular-nums">{word.variants.length} گویش محلی</span>
                        </>
                      )}
                    </p>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-2xl font-bold text-[#1C1917] group-hover:text-[#0E6B74] transition-colors font-literary">
                        {word.term}
                      </h3>
                      {word.phonetic && (
                        <span className="text-xs text-[#57534E] font-mono shrink-0" dir="ltr">
                          /{word.phonetic}/
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#57534E] leading-7 line-clamp-2">
                      {word.meaning}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E5DDD0]/80 text-xs text-[#57534E]">
                    <span className="truncate max-w-[70%]">{word.sourceTitle}</span>
                    {clipCount > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[#0E6B74] font-medium tabular-nums">
                        <Volume2 className="w-3.5 h-3.5" />
                        {clipCount}
                      </span>
                    ) : (
                      <span className="text-[#0E6B74] font-medium">جزئیات ←</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-10 text-center space-y-4">
            <h3 className="text-xl font-bold text-[#1C1917] font-literary">
              واژه «{searchQuery}» هنوز در گویش‌نامه {activeRegion.name} ثبت نشده است
            </h3>
            <p className="text-sm text-[#57534E] max-w-md mx-auto leading-7">
              می‌توانید همین حالا این واژه را به عنوان پیشنهاد جدید ثبت کنید یا در بخش کتابخانه از هوش مصنوعی بخواهید آن را در منابع وب جستجو کند.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (!isSignedIn) {
                    onRequireLogin();
                    return;
                  }
                  onOpenContribution('new_word', null, searchQuery.trim());
                }}
                className="px-5 py-2.5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] transition-colors cursor-pointer"
              >
                ثبت «{searchQuery.trim() || 'واژه جدید'}» در واژه‌نامه
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setSelectedSubRegion('all');
                }}
                className="px-4 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] text-sm font-medium text-[#1C1917] cursor-pointer"
              >
                پاک کردن فیلترها
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
