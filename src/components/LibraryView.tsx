import React, { useState } from 'react';
import { BookOpen, Check, ExternalLink, FileUp, Globe, Plus } from 'lucide-react';
import type { BookSourceType, ExtractedBookPayload, ReferenceBook, Region } from '../types';

const LIBRARY_IMAGE = '/src/assets/images/khorasan_manuscript_archive_1795858189541.jpg';

interface LibraryViewProps {
  region: Region;
  books: ReferenceBook[];
  isAdmin: boolean;
  isSignedIn: boolean;
  onRequireLogin: () => void;
  onPublishBook: (
    meta: {
      title: string;
      author: string;
      publishYear: string;
      sourceType: BookSourceType;
      permissionNote: string;
    },
    extracted: ExtractedBookPayload,
    selectedWordIndices: number[],
    selectedFolkloreIndices: number[],
  ) => Promise<void>;
  onSendWebFindingToProposal: (term: string, meaning: string, source: string) => void;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
}

const SOURCE_LABELS: Record<BookSourceType, string> = {
  encyclopedia: 'دایره‌المعارف و فرهنگ لغت',
  poetry: 'دیوان و دفتر شعر محلی',
  research: 'پژوهش و مقاله زبان‌شناسی',
  oral: 'گردآوری تاریخ شفاهی',
};

export const LibraryView: React.FC<LibraryViewProps> = ({
  region,
  books,
  isAdmin,
  isSignedIn,
  onRequireLogin,
  onPublishBook,
  onSendWebFindingToProposal,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'upload' | 'web'>('catalog');
  const [expandedBookId, setExpandedBookId] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  // Book Upload & Extraction State
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [publishYear, setPublishYear] = useState('');
  const [sourceType, setSourceType] = useState<BookSourceType>('encyclopedia');
  const [permissionNote, setPermissionNote] = useState('ثبت‌شده با اجازه رسمی مولف محترم');
  const [pastedText, setPastedText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [fileBase64, setFileBase64] = useState('');
  const [fileMimeType, setFileMimeType] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedBookPayload | null>(null);
  const [selectedWords, setSelectedWords] = useState<number[]>([]);
  const [selectedFolklore, setSelectedFolklore] = useState<number[]>([]);
  const [publishing, setPublishing] = useState(false);

  // Web Research State (Google Search Grounding)
  const [webQuery, setWebQuery] = useState('');
  const [webLoading, setWebLoading] = useState(false);
  const [webError, setWebError] = useState<string | null>(null);
  const [webResult, setWebResult] = useState<{
    answer: string;
    sources: Array<{ title: string; uri: string }>;
  } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setExtractError(null);

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      if (file.size > 8 * 1024 * 1024) {
        setExtractError('حجم فایل PDF نباید بیشتر از ۸ مگابایت باشد.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        const base64 = res.includes(',') ? res.split(',')[1] : res;
        setFileBase64(base64);
        setFileMimeType('application/pdf');
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const txt = typeof reader.result === 'string' ? reader.result : '';
        setPastedText(txt.slice(0, 35000));
        setFileBase64('');
        setFileMimeType('');
      };
      reader.readAsText(file, 'utf-8');
    }
  };

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookTitle.trim() || !bookAuthor.trim()) {
      setExtractError('لطفاً عنوان کتاب و نام مولف را وارد کنید.');
      return;
    }
    if (!pastedText.trim() && !fileBase64) {
      setExtractError('لطفاً فایل کتاب (PDF/TXT/MD) را انتخاب کنید یا بخشی از متن کتاب را وارد نمایید.');
      return;
    }

    setExtracting(true);
    setExtractError(null);
    setExtracted(null);

    try {
      const res = await fetch('/api/ai/extract-book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookTitle: bookTitle.trim(),
          author: bookAuthor.trim(),
          regionName: region.name,
          textContent: pastedText.trim(),
          fileBase64,
          fileMimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا در تحلیل کتاب.');

      const payload: ExtractedBookPayload = {
        bookSummary: data.bookSummary || '',
        extractedExcerpt: data.extractedExcerpt || pastedText.slice(0, 8000),
        words: Array.isArray(data.words) ? data.words : [],
        folklore: Array.isArray(data.folklore) ? data.folklore : [],
      };
      setExtracted(payload);
      setSelectedWords(payload.words.map((_, i) => i));
      setSelectedFolklore(payload.folklore.map((_, i) => i));
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'تحلیل متن با خطا مواجه شد.');
    } finally {
      setExtracting(false);
    }
  };

  const handlePublish = async () => {
    if (!extracted) return;
    setPublishing(true);
    try {
      await onPublishBook(
        {
          title: bookTitle.trim(),
          author: bookAuthor.trim(),
          publishYear: publishYear.trim() || 'نامشخص',
          sourceType,
          permissionNote: permissionNote.trim(),
        },
        extracted,
        selectedWords,
        selectedFolklore,
      );
      onNotify(
        `کتاب «${bookTitle.trim()}» و ${selectedWords.length} واژه استخراج‌شده با موفقیت در گویش‌نامه منتشر شد.`,
        'ok',
      );
      setBookTitle('');
      setBookAuthor('');
      setPublishYear('');
      setPastedText('');
      setUploadedFileName('');
      setFileBase64('');
      setExtracted(null);
      setActiveTab('catalog');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در انتشار کتاب.', 'err');
    } finally {
      setPublishing(false);
    }
  };

  const runWebResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webQuery.trim() || webLoading) return;
    setWebLoading(true);
    setWebError(null);
    setWebResult(null);

    try {
      const res = await fetch('/api/ai/web-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: webQuery.trim(),
          regionName: region.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا در جستجوی وب.');
      setWebResult(data);
    } catch (err) {
      setWebError(err instanceof Error ? err.message : 'کاوش وب با خطا روبه‌رو شد.');
    } finally {
      setWebLoading(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-10">
      {/* Header Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-8 border-b border-[#E5DDD0]">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <p className="text-xs text-[#57534E]">
              <span>کتابخانه منابع مکتوب و کاوشگر هوشمند</span>
              <span className="mx-2">·</span>
              <span>حفظ حقوق معنوی مولفان</span>
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917] leading-tight">
              منابع، دایره‌المعارف‌ها و دیوان‌های شعر {region.name}
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] leading-8 max-w-2xl">
              کتاب‌های فرهنگ لغت و اشعار بومی با اجازه مولفان گرامی در این کتابخانه ثبت می‌شوند تا هم به عنوان سند علمی برای واژه‌نامه استفاده شوند و هم هوش مصنوعی مستقیماً از آن‌ها بیاموزد.
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F3EDE2] border border-[#E5DDD0] w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'catalog' ? 'bg-[#FBF8F3] text-[#0E6B74]' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>فهرست کتاب‌ها ({books.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'upload' ? 'bg-[#FBF8F3] text-[#0E6B74]' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>آپلود کتاب و استخراج هوشمند</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('web')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'web' ? 'bg-[#FBF8F3] text-[#0E6B74]' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>جستجوی هوشمند وب</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <figure className="h-full min-h-[210px] rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#F3EDE2] relative">
            {!imgFailed ? (
              <img
                src={LIBRARY_IMAGE}
                alt="نسخه‌ها، کتاب‌های فرهنگ و دوات فیروزه‌ای در آرشیو گویش‌نامه"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover min-h-[210px] lg:h-full"
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-8">
                <BookOpen className="w-8 h-8 text-[#0E6B74] mb-2" />
                <p className="font-literary text-lg">کتابخانه منابع {region.name}</p>
              </div>
            )}
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1C1917]/80 via-[#1C1917]/30 to-transparent p-3.5 text-xs text-[#FBF8F3]">
              مخزن اسناد و فرهنگ‌های مکتوب · پشتوانه علمی هوش مصنوعی
            </figcaption>
          </figure>
        </div>
      </div>

      {/* Tab 1: Books Catalog */}
      {activeTab === 'catalog' && (
        <div className="space-y-5">
          {books.map((book) => {
            const isOpen = expandedBookId === book.id;
            return (
              <article
                key={book.id}
                className="bg-white/80 border border-[#E5DDD0] rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-xs text-[#57534E]">
                      <span className="text-[#0E6B74] font-medium">{SOURCE_LABELS[book.sourceType]}</span>
                      <span className="mx-2">·</span>
                      <span>تالیف: {book.author}</span>
                      {book.publishYear && (
                        <>
                          <span className="mx-2">·</span>
                          <span className="tabular-nums">سال {book.publishYear}</span>
                        </>
                      )}
                    </p>
                    <h2 className="text-2xl font-bold text-[#1C1917] font-literary">
                      {book.title}
                    </h2>
                    <p className="text-sm text-[#57534E] leading-7 max-w-3xl">{book.summary}</p>
                  </div>

                  <div className="text-xs text-[#57534E] shrink-0 space-y-2 sm:text-left">
                    <p className="tabular-nums font-medium text-[#1C1917]">
                      {book.extractedWordsCount} واژه استخراج‌شده
                    </p>
                    <button
                      type="button"
                      onClick={() => setExpandedBookId(isOpen ? null : book.id)}
                      className="text-[#0E6B74] font-medium hover:text-[#0A535A] cursor-pointer"
                    >
                      {isOpen ? 'بستن گزیده متن' : 'مطالعه گزیده متن منبع'}
                    </button>
                  </div>
                </div>

                <p className="text-xs text-[#A34832] pt-3 border-t border-[#E5DDD0]">
                  وضعیت حق نشر و اجازه مولف: {book.permissionNote}
                </p>

                {isOpen && book.excerptText && (
                  <div className="bg-[#F3EDE2] rounded-lg p-5 text-sm text-[#1C1917] leading-8 whitespace-pre-line max-h-80 overflow-y-auto">
                    {book.excerptText}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Tab 2: Book Upload & AI Extraction */}
      {activeTab === 'upload' && (
        <div className="space-y-8">
          {!isAdmin && (
            <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-[#1C1917] leading-7">
                شما می‌توانید متن یا فایل کتاب را برای تحلیل آزمایشی بررسی کنید، اما انتشار نهایی کتاب و افزودن دسته‌جمعی واژگان به پایگاه داده ویژه <strong>مدیر پلتفرم</strong> است.
              </p>
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="px-4 py-2 rounded-lg bg-[#0E6B74] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  ورود مدیر
                </button>
              )}
            </div>
          )}

          <form
            onSubmit={handleExtract}
            className="bg-white/80 border border-[#E5DDD0] rounded-xl p-6 sm:p-8 space-y-5"
          >
            <h2 className="text-2xl font-bold text-[#1C1917] font-literary">
              بارگذاری کتاب فرهنگ، دیوان شعر یا سند پژوهشی
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">عنوان کتاب یا دیوان شعر *</span>
                <input
                  type="text"
                  required
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  placeholder="مثلاً: فرهنگ جامع گویش گنابادی"
                  className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">نام مولف یا شاعر *</span>
                <input
                  type="text"
                  required
                  value={bookAuthor}
                  onChange={(e) => setBookAuthor(e.target.value)}
                  placeholder="نام و نام خانوادگی مولف"
                  className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">نوع منبع</span>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as BookSourceType)}
                  className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                >
                  <option value="encyclopedia">دایره‌المعارف و فرهنگ لغت</option>
                  <option value="poetry">دیوان شعر محلی</option>
                  <option value="research">مقاله و پژوهش</option>
                  <option value="oral">تاریخ شفاهی</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">سال انتشار</span>
                <input
                  type="text"
                  value={publishYear}
                  onChange={(e) => setPublishYear(e.target.value)}
                  placeholder="مثلاً: ۱۳۹۸"
                  className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#1C1917]">یادداشت اجازه مولف</span>
                <input
                  type="text"
                  value={permissionNote}
                  onChange={(e) => setPermissionNote(e.target.value)}
                  className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-[#1C1917] block">
                بارگذاری فایل کتاب (PDF، TXT یا Markdown تا ۸ مگابایت)
              </span>
              <label className="flex items-center justify-between gap-4 border border-dashed border-[#0E6B74]/50 rounded-xl p-4 bg-[#F3EDE2]/60 hover:bg-[#F3EDE2] transition-colors cursor-pointer">
                <div className="flex items-center gap-3 text-xs text-[#1C1917]">
                  <FileUp className="w-5 h-5 text-[#0E6B74]" />
                  <span>
                    {uploadedFileName
                      ? `فایل انتخاب‌شده: ${uploadedFileName}`
                      : 'برای انتخاب فایل کتاب کلیک کنید (PDF، TXT، MD)'}
                  </span>
                </div>
                <input
                  type="file"
                  accept=".pdf,.txt,.md,text/plain,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#1C1917]">
                یا چسباندن مستقیم متن کتاب / شعر (در صورت نبود فایل PDF)
              </span>
              <textarea
                rows={6}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="بخشی از فرهنگ لغت، ابیات شعر محلی یا یادداشت‌های میدانی را اینجا وارد کنید..."
                className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] p-4 text-sm leading-7 focus:outline-none focus:border-[#0E6B74]"
              />
            </label>

            {extractError && (
              <p className="text-xs text-[#A34832] bg-[#A34832]/10 border border-[#A34832]/25 rounded-lg p-3">
                {extractError}
              </p>
            )}

            <button
              type="submit"
              disabled={extracting}
              className="px-6 py-2.5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {extracting ? 'در حال تحلیل و استخراج هوشمند واژگان و اشعار...' : 'تحلیل کتاب و استخراج واژگان'}
            </button>
          </form>

          {/* Preview Extracted Candidates */}
          {extracted && (
            <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-6 sm:p-8 space-y-6">
              <div className="space-y-2 pb-4 border-b border-[#E5DDD0]">
                <h3 className="text-2xl font-bold text-[#1C1917] font-literary">
                  نتایج استخراج‌شده از «{bookTitle}»
                </h3>
                <p className="text-sm text-[#57534E] leading-7">{extracted.bookSummary}</p>
              </div>

              {extracted.words.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-[#1C1917] tabular-nums">
                    واژگان پیشنهادی ({selectedWords.length} از {extracted.words.length} انتخاب‌شده)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {extracted.words.map((w, idx) => {
                      const checked = selectedWords.includes(idx);
                      return (
                        <label
                          key={`${w.term}-${idx}`}
                          className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#FBF8F3] border-[#0E6B74]'
                              : 'bg-[#FBF8F3]/50 border-[#E5DDD0] opacity-70'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedWords((prev) =>
                                prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
                              )
                            }
                            className="mt-1 accent-[#0E6B74]"
                          />
                          <div className="space-y-1 text-xs">
                            <p className="text-base font-bold text-[#1C1917] font-literary">
                              {w.term}{' '}
                              {w.phonetic && (
                                <span className="text-xs font-mono text-[#57534E] font-normal">
                                  /{w.phonetic}/
                                </span>
                              )}
                            </p>
                            <p className="text-[#1C1917] leading-6">{w.meaning}</p>
                            <p className="text-[#57534E]">{w.category}</p>
                            {w.poetryCouplet && (
                              <p className="text-[#A34832] font-literary text-sm">{w.poetryCouplet}</p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {extracted.folklore.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-[#1C1917] tabular-nums">
                    ضرب‌المثل‌ها و اشعار استخراج‌شده ({selectedFolklore.length} از {extracted.folklore.length})
                  </p>
                  <div className="space-y-2.5">
                    {extracted.folklore.map((f, idx) => {
                      const checked = selectedFolklore.includes(idx);
                      return (
                        <label
                          key={`${f.title}-${idx}`}
                          className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer ${
                            checked
                              ? 'bg-[#FBF8F3] border-[#0E6B74]'
                              : 'bg-[#FBF8F3]/50 border-[#E5DDD0] opacity-70'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedFolklore((prev) =>
                                prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
                              )
                            }
                            className="mt-1 accent-[#0E6B74]"
                          />
                          <div className="space-y-1 text-xs">
                            <p className="font-semibold text-[#1C1917]">{f.title}</p>
                            <p className="font-literary text-base text-[#A34832]">{f.dialectText}</p>
                            <p className="text-[#57534E]">{f.persianTranslation}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-[#57534E]">
                  پس از تایید، کتاب در آرشیو ذخیره و هم‌صحبت هوشمند نیز از متن آن بهره‌مند می‌شود.
                </span>
                <button
                  type="button"
                  disabled={!isAdmin || publishing}
                  onClick={handlePublish}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {publishing
                      ? 'در حال انتشار در پایگاه داده...'
                      : isAdmin
                        ? 'انتشار کتاب و موارد انتخاب‌شده'
                        : 'انتشار نیازمند دسترسی مدیر است'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Live Web Research with Google Search Grounding */}
      {activeTab === 'web' && (
        <div className="space-y-6">
          <form
            onSubmit={runWebResearch}
            className="bg-white/80 border border-[#E5DDD0] rounded-xl p-6 space-y-4"
          >
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold text-[#1C1917] font-literary">
                کاوش هوشمند واژگان و منابع {region.name} در اینترنت
              </h2>
              <p className="text-xs sm:text-sm text-[#57534E] leading-7">
                هوش مصنوعی در منابع معتبر فارسی وب جستجو می‌کند، واژگان، معانی و ضرب‌المثل‌های یافت‌شده را همراه با لینک منبع می‌آورد تا بتوانید به واژه‌نامه اضافه کنید.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={webQuery}
                onChange={(e) => setWebQuery(e.target.value)}
                placeholder="مثلاً: اصطلاحات قنات و کشاورزی در گویش گنابادی یا واژگان محلی بیدخت و کاخک"
                className="flex-1 rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-4 py-2.5 text-sm focus:outline-none focus:border-[#0E6B74]"
              />
              <button
                type="submit"
                disabled={webLoading || !webQuery.trim()}
                className="px-6 py-2.5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {webLoading ? 'در حال جستجو در وب...' : 'جستجو در منابع وب'}
              </button>
            </div>

            {webError && (
              <p className="text-xs text-[#A34832] bg-[#A34832]/10 border border-[#A34832]/25 rounded-lg p-3">
                {webError}
              </p>
            )}
          </form>

          {webResult && (
            <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5DDD0]">
                <h3 className="text-xl font-bold text-[#1C1917] font-literary">
                  یافته‌های پژوهشی وب برای «{webQuery}»
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    if (!isSignedIn) {
                      onRequireLogin();
                      return;
                    }
                    onSendWebFindingToProposal(
                      '',
                      '',
                      webResult.sources[0]?.title || `پژوهش وب: ${webQuery}`,
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E6B74] text-white text-xs font-medium hover:bg-[#0A535A] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>ثبت واژه از این پژوهش</span>
                </button>
              </div>

              <div className="text-sm text-[#1C1917] leading-8 whitespace-pre-line max-w-3xl">
                {webResult.answer}
              </div>

              {webResult.sources.length > 0 && (
                <div className="pt-4 border-t border-[#E5DDD0] space-y-2.5">
                  <h4 className="text-xs font-semibold text-[#57534E]">منابع و پیوندهای معتبر یافت‌شده:</h4>
                  <ul className="space-y-1.5">
                    {webResult.sources.map((src, idx) => (
                      <li key={`${src.uri}-${idx}`}>
                        <a
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-[#0E6B74] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>{src.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
