import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  WORD_CATEGORIES,
  type FolkloreType,
  type Region,
  type SubmissionKind,
  type WordEntry,
} from '../types';

interface ContributionModalProps {
  mode: SubmissionKind;
  region: Region;
  targetWord?: WordEntry | null;
  prefillTerm?: string;
  prefillMeaning?: string;
  prefillSource?: string;
  onClose: () => void;
  onSubmit: (payload: {
    kind: SubmissionKind;
    targetWordId?: string;
    title: string;
    term?: string;
    phonetic?: string;
    meaning?: string;
    category?: string;
    exampleDialect?: string;
    examplePersian?: string;
    poetryCouplet?: string;
    culturalNote?: string;
    sourceTitle?: string;
    subRegion?: string;
    folkloreType?: string;
    summaryNote?: string;
  }) => Promise<void>;
}

const MODE_TITLES: Record<SubmissionKind, string> = {
  new_word: 'پیشنهاد ثبت واژه جدید',
  edit_word: 'پیشنهاد ویرایش و تکمیل واژه',
  variant_note: 'افزودن گویش و تلفظ منطقه‌ای',
  new_folklore: 'ثبت ضرب‌المثل، شعر یا آیین محلی',
};

export const ContributionModal: React.FC<ContributionModalProps> = ({
  mode,
  region,
  targetWord,
  prefillTerm = '',
  prefillMeaning = '',
  prefillSource = '',
  onClose,
  onSubmit,
}) => {
  const [term, setTerm] = useState(targetWord?.term || prefillTerm);
  const [phonetic, setPhonetic] = useState(targetWord?.phonetic || '');
  const [meaning, setMeaning] = useState(targetWord?.meaning || prefillMeaning);
  const [category, setCategory] = useState(targetWord?.category || WORD_CATEGORIES[2]);
  const [exampleDialect, setExampleDialect] = useState(targetWord?.exampleDialect || '');
  const [examplePersian, setExamplePersian] = useState(targetWord?.examplePersian || '');
  const [poetryCouplet, setPoetryCouplet] = useState(targetWord?.poetryCouplet || '');
  const [culturalNote, setCulturalNote] = useState(targetWord?.culturalNote || '');
  const [sourceTitle, setSourceTitle] = useState(targetWord?.sourceTitle || prefillSource);
  const [subRegion, setSubRegion] = useState(region.subRegions[0] || region.name);
  const [folkloreType, setFolkloreType] = useState<FolkloreType>('proverb');
  const [title, setTitle] = useState('');
  const [summaryNote, setSummaryNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'new_folklore') {
      if (!title.trim() || !exampleDialect.trim() || !examplePersian.trim()) {
        setError('لطفاً عنوان، متن به گویش محلی و برگردان فارسی آن را کامل کنید.');
        return;
      }
    } else if (mode === 'variant_note') {
      if (!subRegion.trim() || !term.trim()) {
        setError('لطفاً نام منطقه و شکل تلفظ واژه در آن منطقه را وارد کنید.');
        return;
      }
    } else if (!term.trim() || !meaning.trim()) {
      setError('لطفاً واژه و معنای فارسی معیار آن را وارد کنید.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        kind: mode,
        targetWordId: targetWord?.id || '',
        title:
          mode === 'new_folklore'
            ? title.trim()
            : mode === 'variant_note'
              ? `گویش ${subRegion} برای «${targetWord?.term || term}»`
              : mode === 'edit_word'
                ? `ویرایش واژه «${targetWord?.term || term}»`
                : term.trim(),
        term: term.trim(),
        phonetic: phonetic.trim(),
        meaning: meaning.trim(),
        category,
        exampleDialect: exampleDialect.trim(),
        examplePersian: examplePersian.trim(),
        poetryCouplet: poetryCouplet.trim(),
        culturalNote: culturalNote.trim(),
        sourceTitle: sourceTitle.trim(),
        subRegion,
        folkloreType,
        summaryNote: summaryNote.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت پیشنهاد با خطا مواجه شد.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#FBF8F3] border border-[#E5DDD0] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-xl">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E5DDD0]">
          <div>
            <p className="text-xs text-[#57534E]">
              <span>گویش {region.name}</span>
              <span className="mx-1.5">·</span>
              <span>ارسال به صف بررسی مدیر</span>
            </p>
            <h3 className="text-2xl font-bold text-[#1C1917] mt-1 font-literary">
              {MODE_TITLES[mode]}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {mode === 'new_folklore' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">نوع اثر فرهنگی</span>
                  <select
                    value={folkloreType}
                    onChange={(e) => setFolkloreType(e.target.value as FolkloreType)}
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  >
                    <option value="proverb">ضرب‌المثل و کنایه</option>
                    <option value="poem">شعر و دو‌بیتی محلی</option>
                    <option value="tradition">آیین، تاریخ شفاهی و آداب</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">عنوان کوتاه *</span>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثلاً: ضرب‌المثل شب یلدا یا آیین برداشت زعفران"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">متن به گویش {region.name} *</span>
                <textarea
                  required
                  rows={3}
                  maxLength={400}
                  value={exampleDialect}
                  onChange={(e) => setExampleDialect(e.target.value)}
                  placeholder="متن ضرب‌المثل، بیت شعر یا روایت بومی..."
                  className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm leading-7 focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">برگردان فارسی معیار *</span>
                <textarea
                  required
                  rows={2}
                  maxLength={400}
                  value={examplePersian}
                  onChange={(e) => setExamplePersian(e.target.value)}
                  placeholder="معادل روان به فارسی معیار..."
                  className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm leading-7 focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">توضیح فرهنگی، کاربرد یا پیشینه</span>
                <textarea
                  rows={3}
                  maxLength={1400}
                  value={culturalNote}
                  onChange={(e) => setCulturalNote(e.target.value)}
                  placeholder="در چه موقعیتی به کار می‌رود و چه ریشه تاریخی دارد؟"
                  className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm leading-7 focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">نام شاعر، راوی یا منبع کتابی</span>
                <input
                  type="text"
                  maxLength={200}
                  value={sourceTitle}
                  onChange={(e) => setSourceTitle(e.target.value)}
                  placeholder="مثلاً: روایت شفاهی روستای زیبد یا نام دیوان شعر"
                  className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
            </>
          ) : mode === 'variant_note' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">شهر یا روستای زیرگویش *</span>
                  <select
                    value={subRegion}
                    onChange={(e) => setSubRegion(e.target.value)}
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  >
                    {region.subRegions.map((sr) => (
                      <option key={sr} value={sr}>
                        {sr}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">شکل نوشتاری و تلفظ در این منطقه *</span>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    placeholder="مثلاً: نِماشو"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">آوانویسی (لاتین یا فارسی با اعراب)</span>
                <input
                  type="text"
                  maxLength={160}
                  value={phonetic}
                  onChange={(e) => setPhonetic(e.target.value)}
                  placeholder="مثلاً: nemāshu"
                  className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">توضیح تفاوت لحن یا کاربرد در این منطقه *</span>
                <textarea
                  required
                  rows={3}
                  maxLength={500}
                  value={summaryNote}
                  onChange={(e) => setSummaryNote(e.target.value)}
                  placeholder="توضیح دهید این واژه در این روستا یا محله چه تفاوتی در تلفظ یا کاربرد دارد..."
                  className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm leading-7 focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">واژه به گویش {region.name} *</span>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    placeholder="مثلاً: اَخکوک"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">آوانویسی تلفظ</span>
                  <input
                    type="text"
                    maxLength={160}
                    value={phonetic}
                    onChange={(e) => setPhonetic(e.target.value)}
                    placeholder="مثلاً: akhkuk"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">معنای دقیق فارسی معیار *</span>
                <textarea
                  required
                  rows={2}
                  maxLength={600}
                  value={meaning}
                  onChange={(e) => setMeaning(e.target.value)}
                  placeholder="معادل فارسی معیار و توضیح کوتاه..."
                  className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm leading-7 focus:outline-none focus:border-[#0E6B74]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">دسته‌بندی موضوعی</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  >
                    {WORD_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">منطقه رایج</span>
                  <select
                    value={subRegion}
                    onChange={(e) => setSubRegion(e.target.value)}
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  >
                    {region.subRegions.map((sr) => (
                      <option key={sr} value={sr}>
                        {sr}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">مثال در جمله (به گویش محلی)</span>
                  <input
                    type="text"
                    maxLength={400}
                    value={exampleDialect}
                    onChange={(e) => setExampleDialect(e.target.value)}
                    placeholder="جمله نمونه با همین واژه..."
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">معنای فارسی مثال</span>
                  <input
                    type="text"
                    maxLength={400}
                    value={examplePersian}
                    onChange={(e) => setExamplePersian(e.target.value)}
                    placeholder="ترجمه جمله بالا..."
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">بیت شاهد یا شعر مرتبط (اختیاری)</span>
                <input
                  type="text"
                  maxLength={500}
                  value={poetryCouplet}
                  onChange={(e) => setPoetryCouplet(e.target.value)}
                  placeholder="مصراع اول / مصراع دوم"
                  className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">توضیح ریشه‌شناختی یا فرهنگی</span>
                <textarea
                  rows={2}
                  maxLength={1400}
                  value={culturalNote}
                  onChange={(e) => setCulturalNote(e.target.value)}
                  placeholder="نکات تاریخی، فرهنگی یا ریشه واژه..."
                  className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm leading-7 focus:outline-none focus:border-[#0E6B74]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">منبع (کتاب، مولف یا روایت بومی)</span>
                  <input
                    type="text"
                    maxLength={200}
                    value={sourceTitle}
                    onChange={(e) => setSourceTitle(e.target.value)}
                    placeholder="نام کتاب یا منبع شفاهی"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#1C1917]">یادداشت برای مدیر (دلیل ویرایش یا توضیح)</span>
                  <input
                    type="text"
                    maxLength={400}
                    value={summaryNote}
                    onChange={(e) => setSummaryNote(e.target.value)}
                    placeholder="توضیح کوتاه درباره تغییر پیشنهادی..."
                    className="w-full rounded-lg border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                  />
                </label>
              </div>
            </>
          )}

          {error && (
            <div className="text-xs text-[#A34832] bg-[#A34832]/10 border border-[#A34832]/25 rounded-lg px-4 py-2.5">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5DDD0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-[#E5DDD0] text-sm font-medium text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'در حال ارسال...' : 'ارسال برای بررسی و انتشار'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
