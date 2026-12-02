import React, { useState } from 'react';
import { Check, Database, Globe2, LogOut, Play, Plus, ShieldCheck, X } from 'lucide-react';
import type { PronunciationEntry, Region, SubmissionEntry, UserProfile } from '../types';

interface AdminPanelViewProps {
  profile: UserProfile | null;
  isAdmin: boolean;
  isUsingSeedPreview: boolean;
  seeding: boolean;
  regions: Region[];
  submissions: SubmissionEntry[];
  pendingPronunciations: PronunciationEntry[];
  onSeedArchive: () => Promise<void>;
  onApproveSubmission: (sub: SubmissionEntry, note: string) => Promise<void>;
  onRejectSubmission: (sub: SubmissionEntry, note: string) => Promise<void>;
  onModeratePronunciation: (pron: PronunciationEntry, status: 'approved' | 'rejected') => Promise<void>;
  onSaveRegion: (region: {
    id: string;
    name: string;
    englishName: string;
    province: string;
    description: string;
    status: 'active' | 'upcoming';
    subRegions: string[];
  }) => Promise<void>;
  onLogout: () => Promise<void>;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
}

const KIND_LABELS: Record<SubmissionEntry['kind'], string> = {
  new_word: 'واژه جدید',
  edit_word: 'ویرایش واژه',
  variant_note: 'تلفظ منطقه‌ای',
  new_folklore: 'ضرب‌المثل / شعر / آیین',
};

const STATUS_LABELS: Record<SubmissionEntry['status'], string> = {
  pending: 'در انتظار بررسی',
  approved: 'تایید و منتشر شد',
  rejected: 'رد شد',
};

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  profile,
  isAdmin,
  isUsingSeedPreview,
  seeding,
  regions,
  submissions,
  pendingPronunciations,
  onSeedArchive,
  onApproveSubmission,
  onRejectSubmission,
  onModeratePronunciation,
  onSaveRegion,
  onLogout,
  onNotify,
}) => {
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add/Activate Region Form
  const [showRegionForm, setShowRegionForm] = useState(false);
  const [regionId, setRegionId] = useState('');
  const [regionName, setRegionName] = useState('');
  const [regionEnglish, setRegionEnglish] = useState('');
  const [regionProvince, setRegionProvince] = useState('');
  const [regionDesc, setRegionDesc] = useState('');
  const [regionSubs, setRegionSubs] = useState('');
  const [savingRegion, setSavingRegion] = useState(false);

  const pendingSubs = submissions.filter((s) => s.status === 'pending');
  const historySubs = submissions.filter((s) => s.status !== 'pending');

  const handleAction = async (
    sub: SubmissionEntry,
    action: 'approve' | 'reject',
  ) => {
    setBusyId(sub.id);
    try {
      const note = adminNotes[sub.id] || '';
      if (action === 'approve') {
        await onApproveSubmission(sub, note);
        onNotify(`پیشنهاد «${sub.title}» تایید و در گویش‌نامه منتشر شد.`, 'ok');
      } else {
        await onRejectSubmission(sub, note);
        onNotify(`پیشنهاد «${sub.title}» با یادداشت شما رد شد.`, 'ok');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'عملیات با خطا مواجه شد.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateRegion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRegion(true);
    try {
      await onSaveRegion({
        id: regionId.trim().toLowerCase(),
        name: regionName.trim(),
        englishName: regionEnglish.trim() || regionId.trim(),
        province: regionProvince.trim(),
        description: regionDesc.trim(),
        status: 'active',
        subRegions: regionSubs
          .split('،')
          .flatMap((s) => s.split(','))
          .map((s) => s.trim())
          .filter(Boolean),
      });
      onNotify(`منطقه و گویش «${regionName.trim()}» با موفقیت فعال شد.`, 'ok');
      setShowRegionForm(false);
      setRegionId('');
      setRegionName('');
      setRegionEnglish('');
      setRegionProvince('');
      setRegionDesc('');
      setRegionSubs('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت منطقه جدید.', 'err');
    } finally {
      setSavingRegion(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E5DDD0]">
        <div className="space-y-1.5">
          <p className="text-xs text-[#57534E]">
            <span>{isAdmin ? 'پنل مدیریت و نظارت علمی' : 'حساب کاربری و مشارکت‌های من'}</span>
            {profile?.email && (
              <>
                <span className="mx-2">·</span>
                <span dir="ltr">{profile.email}</span>
              </>
            )}
          </p>
          <h1 className="text-3xl font-bold text-[#1C1917]">
            {profile?.displayName || 'کاربر گویش‌نامه'}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {isAdmin && isUsingSeedPreview && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void onSeedArchive()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0E6B74] text-white text-xs font-medium hover:bg-[#0A535A] disabled:opacity-50 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'در حال ذخیره‌سازی...' : 'ثبت آرشیو اولیه گناباد در پایگاه داده'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E5DDD0] bg-white text-xs font-medium text-[#57534E] hover:text-[#A34832] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج از حساب</span>
          </button>
        </div>
      </header>

      {/* Pending Moderation Queue */}
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-[#1C1917] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0E6B74]" />
            <span>
              {isAdmin
                ? `صف بررسی پیشنهادهای مردمی (${pendingSubs.length})`
                : `پیشنهادهای در انتظار بررسی شما (${pendingSubs.length})`}
            </span>
          </h2>
        </div>

        {pendingSubs.length > 0 ? (
          <div className="space-y-4">
            {pendingSubs.map((sub) => (
              <article
                key={sub.id}
                className="bg-white/85 border border-[#E5DDD0] rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs text-[#57534E]">
                      <span className="text-[#0E6B74] font-medium">{KIND_LABELS[sub.kind]}</span>
                      <span className="mx-2">·</span>
                      <span>پیشنهاددهنده: {sub.authorName}</span>
                      {sub.subRegion && (
                        <>
                          <span className="mx-2">·</span>
                          <span>منطقه: {sub.subRegion}</span>
                        </>
                      )}
                    </p>
                    <h3 className="text-xl font-bold text-[#1C1917] font-literary">{sub.title}</h3>
                  </div>
                  <span className="text-xs font-medium text-[#A34832]">
                    {STATUS_LABELS[sub.status]}
                  </span>
                </div>

                <div className="bg-[#F3EDE2] rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#1C1917] leading-6">
                  {sub.term && (
                    <p>
                      <span className="text-[#57534E]">واژه: </span>
                      <strong>{sub.term}</strong> {sub.phonetic ? `(${sub.phonetic})` : ''}
                    </p>
                  )}
                  {sub.meaning && (
                    <p>
                      <span className="text-[#57534E]">معنا: </span>
                      {sub.meaning}
                    </p>
                  )}
                  {sub.exampleDialect && (
                    <p>
                      <span className="text-[#57534E]">نمونه بومی: </span>
                      {sub.exampleDialect}
                    </p>
                  )}
                  {sub.examplePersian && (
                    <p>
                      <span className="text-[#57534E]">برگردان فارسی: </span>
                      {sub.examplePersian}
                    </p>
                  )}
                  {sub.culturalNote && (
                    <p className="md:col-span-2">
                      <span className="text-[#57534E]">توضیح فرهنگی: </span>
                      {sub.culturalNote}
                    </p>
                  )}
                  {sub.summaryNote && (
                    <p className="md:col-span-2">
                      <span className="text-[#57534E]">یادداشت پیشنهاددهنده: </span>
                      {sub.summaryNote}
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                    <input
                      type="text"
                      value={adminNotes[sub.id] || ''}
                      onChange={(e) =>
                        setAdminNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                      }
                      placeholder="یادداشت کوتاه مدیر (اختیاری)..."
                      className="flex-1 rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E6B74]"
                    />
                    <button
                      type="button"
                      disabled={busyId === sub.id}
                      onClick={() => void handleAction(sub, 'approve')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E6B74] text-white text-xs font-medium hover:bg-[#0A535A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>تایید و انتشار</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sub.id}
                      onClick={() => void handleAction(sub, 'reject')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#A34832]/40 text-[#A34832] text-xs font-medium hover:bg-[#A34832]/10 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>رد پیشنهاد</span>
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#57534E] bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-6">
            هم‌اکنون پیشنهادی در صف انتظار وجود ندارد.
          </p>
        )}
      </div>

      {/* Pending Native Audio Pronunciations */}
      {pendingPronunciations.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-[#1C1917]">
            تلفظ‌های صوتی در انتظار تایید ({pendingPronunciations.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingPronunciations.map((clip) => (
              <div
                key={clip.id}
                className="bg-white/85 border border-[#E5DDD0] rounded-xl p-5 flex items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-[#1C1917] text-sm">
                    {clip.subRegion} · {clip.speakerName}
                  </p>
                  <p className="text-[#57534E] tabular-nums">مدت: {clip.durationSec.toFixed(1)} ثانیه</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const a = new Audio(clip.audioData);
                      void a.play();
                    }}
                    className="p-2 rounded-lg border border-[#E5DDD0] bg-[#F3EDE2] text-[#1C1917] hover:border-[#0E6B74] cursor-pointer"
                    aria-label="شنیدن تلفظ"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => void onModeratePronunciation(clip, 'approved')}
                        className="px-3 py-1.5 rounded-lg bg-[#0E6B74] text-white text-xs font-medium cursor-pointer"
                      >
                        تایید
                      </button>
                      <button
                        type="button"
                        onClick={() => void onModeratePronunciation(clip, 'rejected')}
                        className="px-3 py-1.5 rounded-lg border border-[#A34832]/40 text-[#A34832] text-xs font-medium cursor-pointer"
                      >
                        حذف
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admin: Multi-City Expansion Manager */}
      {isAdmin && (
        <div className="space-y-5 pt-4 border-t border-[#E5DDD0]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-[#1C1917] flex items-center gap-2">
                <Globe2 className="w-5 h-5 text-[#0E6B74]" />
                <span>مدیریت شهرها و گسترش ملی گویش‌نامه</span>
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                می‌توانید شهرهای جدید ایران را همراه با زیرگویش‌هایشان فعال کنید.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRegionForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E6B74] text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showRegionForm ? 'بستن فرم' : 'افزودن یا فعال‌سازی شهر'}</span>
            </button>
          </div>

          {showRegionForm && (
            <form
              onSubmit={handleCreateRegion}
              className="bg-white/85 border border-[#E5DDD0] rounded-xl p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">شناسه لاتین (مثلاً: birjand) *</span>
                  <input
                    type="text"
                    required
                    value={regionId}
                    onChange={(e) => setRegionId(e.target.value)}
                    placeholder="birjand"
                    dir="ltr"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">نام فارسی شهر/گویش *</span>
                  <input
                    type="text"
                    required
                    value={regionName}
                    onChange={(e) => setRegionName(e.target.value)}
                    placeholder="بیرجند"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">استان *</span>
                  <input
                    type="text"
                    required
                    value={regionProvince}
                    onChange={(e) => setRegionProvince(e.target.value)}
                    placeholder="خراسان جنوبی"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">نام انگلیسی</span>
                  <input
                    type="text"
                    value={regionEnglish}
                    onChange={(e) => setRegionEnglish(e.target.value)}
                    placeholder="Birjand"
                    dir="ltr"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">زیرمناطق و روستاها (با ویرگول جدا کنید)</span>
                  <input
                    type="text"
                    value={regionSubs}
                    onChange={(e) => setRegionSubs(e.target.value)}
                    placeholder="شهر بیرجند، خوسف، مود، بجد"
                    className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium">معرفی کوتاه گویش *</span>
                <textarea
                  required
                  rows={2}
                  value={regionDesc}
                  onChange={(e) => setRegionDesc(e.target.value)}
                  className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3 py-2 text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={savingRegion}
                className="px-5 py-2.5 rounded-lg bg-[#0E6B74] text-white text-xs font-medium cursor-pointer"
              >
                {savingRegion ? 'در حال ذخیره...' : 'ذخیره و فعال‌سازی شهر'}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {regions.map((r) => (
              <div
                key={r.id}
                className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-4 space-y-2"
              >
                <p className="text-xs text-[#57534E]">
                  <span>{r.province}</span>
                  <span className="mx-1.5">·</span>
                  <span className={r.status === 'active' ? 'text-[#0E6B74] font-medium' : ''}>
                    {r.status === 'active' ? 'فعال' : 'به‌زودی'}
                  </span>
                </p>
                <h3 className="text-lg font-bold text-[#1C1917] font-literary">{r.name}</h3>
                <p className="text-xs text-[#57534E] tabular-nums">
                  {r.subRegions.length} زیرگویش تعریف‌شده
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Submission History */}
      {historySubs.length > 0 && (
        <div className="space-y-4 pt-4 border-t border-[#E5DDD0]">
          <h2 className="text-xl font-bold text-[#1C1917]">سابقه پیشنهادهای بررسی‌شده</h2>
          <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-xl bg-white/75">
            {historySubs.slice(0, 15).map((sub) => (
              <div key={sub.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#1C1917] text-sm">{sub.title}</p>
                  <p className="text-[#57534E] mt-0.5">
                    {KIND_LABELS[sub.kind]} · {sub.authorName}
                    {sub.adminNote ? ` · یادداشت مدیر: ${sub.adminNote}` : ''}
                  </p>
                </div>
                <span
                  className={
                    sub.status === 'approved'
                      ? 'text-[#0E6B74] font-semibold'
                      : 'text-[#A34832] font-semibold'
                  }
                >
                  {STATUS_LABELS[sub.status]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
