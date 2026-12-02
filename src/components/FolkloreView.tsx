import React, { useMemo, useState } from 'react';
import { BookMarked, Plus } from 'lucide-react';
import type { FolkloreItem, FolkloreType, Region, WordEntry } from '../types';

const VILLAGE_IMAGE = '/src/assets/images/kakhk_village_heritage_1795858202878.jpg';

interface FolkloreViewProps {
  region: Region;
  folklore: FolkloreItem[];
  words: WordEntry[];
  isSignedIn: boolean;
  onRequireLogin: () => void;
  onAddFolklore: () => void;
  onOpenWord: (wordId: string) => void;
}

const TYPE_LABELS: Record<FolkloreType, string> = {
  proverb: 'ضرب‌المثل و کنایه',
  poem: 'شعر و ادب محلی',
  tradition: 'آیین و تاریخ شفاهی',
};

export const FolkloreView: React.FC<FolkloreViewProps> = ({
  region,
  folklore,
  words,
  isSignedIn,
  onRequireLogin,
  onAddFolklore,
  onOpenWord,
}) => {
  const [filterType, setFilterType] = useState<'all' | FolkloreType>('all');
  const [imgFailed, setImgFailed] = useState(false);

  const items = useMemo(() => {
    if (filterType === 'all') return folklore;
    return folklore.filter((f) => f.type === filterType);
  }, [folklore, filterType]);

  const findWordIdByTerm = (term: string): string | null => {
    const clean = term.trim();
    const match = words.find((w) => w.term === clean || w.term.includes(clean));
    return match ? match.id : null;
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-10">
      {/* Editorial Intro Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-8 border-b border-[#E5DDD0]">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <p className="text-xs text-[#57534E]">
              <span>میراث ناملموس و ادبیات شفاهی</span>
              <span className="mx-2">·</span>
              <span>{region.name} و روستاهای تابعه</span>
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917] leading-tight">
              ضرب‌المثل‌ها، اشعار بومی و آیین‌های دیرین {region.name}
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] leading-8 max-w-2xl">
              زبان محلی تنها فهرست واژگان نیست؛ حافظه جمعی یک سرزمین در کنایه‌ها، دو‌بیتی‌های محلی، نظام قنات و قصه‌های شب‌نشینی زنده می‌ماند. هر اثر در این بخش با واژگان مرتبط در دیکشنری پیوند دارد.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3EDE2] border border-[#E5DDD0]">
              {(
                [
                  ['all', 'همه آثار'],
                  ['proverb', 'ضرب‌المثل‌ها'],
                  ['poem', 'اشعار محلی'],
                  ['tradition', 'آیین و تاریخ شفاهی'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterType(key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    filterType === key
                      ? 'bg-[#FBF8F3] text-[#0E6B74] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isSignedIn) {
                  onRequireLogin();
                  return;
                }
                onAddFolklore();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0E6B74] text-white text-xs font-medium hover:bg-[#0A535A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت ضرب‌المثل یا شعر</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <figure className="h-full min-h-[220px] rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#F3EDE2] relative">
            {!imgFailed ? (
              <img
                src={VILLAGE_IMAGE}
                alt="نمای بافت تاریخی روستاهای کوهپایه‌ای گناباد و کاخک در خراسان"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover min-h-[220px] lg:h-full"
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center">
                <BookMarked className="w-8 h-8 text-[#A34832] mb-2" />
                <p className="font-literary text-lg text-[#1C1917]">فرهنگ و ادب {region.name}</p>
              </div>
            )}
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1C1917]/80 via-[#1C1917]/35 to-transparent p-3.5 text-xs text-[#FBF8F3]">
              باغستان‌ها و روستاهای کوهپایه‌ای {region.name} · بستر فرهنگ و ادب شفاهی
            </figcaption>
          </figure>
        </div>
      </div>

      {/* Cultural Catalog */}
      {items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {items.map((item) => (
            <article
              key={item.id}
              className="bg-white/80 border border-[#E5DDD0] rounded-xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <p className="text-xs text-[#57534E]">
                  <span className="text-[#A34832] font-medium">{TYPE_LABELS[item.type]}</span>
                  <span className="mx-2">·</span>
                  <span>{item.poetOrSource || 'ادب شفاهی'}</span>
                </p>

                <h2 className="text-2xl font-bold text-[#1C1917] font-literary leading-10">
                  {item.title}
                </h2>

                <div className="bg-[#F3EDE2] rounded-lg p-4 space-y-2">
                  <p className="text-base font-literary text-[#1C1917] leading-9 whitespace-pre-line">
                    {item.dialectText}
                  </p>
                  <p className="text-xs sm:text-sm text-[#57534E] leading-7 pt-2 border-t border-[#E5DDD0]">
                    برگردان فارسی: {item.persianTranslation}
                  </p>
                </div>

                {item.culturalExplanation && (
                  <p className="text-sm text-[#57534E] leading-8">
                    {item.culturalExplanation}
                  </p>
                )}
              </div>

              {item.relatedTerms && item.relatedTerms.length > 0 && (
                <div className="pt-4 border-t border-[#E5DDD0] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="text-[#57534E]">واژگان مرتبط:</span>
                  {item.relatedTerms.map((term) => {
                    const matchedId = findWordIdByTerm(term);
                    return matchedId ? (
                      <button
                        key={term}
                        type="button"
                        onClick={() => onOpenWord(matchedId)}
                        className="text-[#0E6B74] font-medium underline underline-offset-4 hover:text-[#0A535A] cursor-pointer"
                      >
                        {term}
                      </button>
                    ) : (
                      <span key={term} className="text-[#1C1917]">
                        {term}
                      </span>
                    );
                  })}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-10 text-center space-y-3">
          <p className="text-base font-medium text-[#1C1917]">هنوز اثری در این دسته‌بندی ثبت نشده است.</p>
          <p className="text-xs text-[#57534E]">با ثبت نخستین ضرب‌المثل یا شعر بومی، این بخش را پربار کنید.</p>
        </div>
      )}
    </section>
  );
};
