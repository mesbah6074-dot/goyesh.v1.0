import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DictionaryView } from './components/DictionaryView';
import { FolkloreView } from './components/FolkloreView';
import { AiStudioView } from './components/AiStudioView';
import { LibraryView } from './components/LibraryView';
import { QuizView } from './components/QuizView';
import { AdminPanelView } from './components/AdminPanelView';
import { ContributionModal } from './components/ContributionModal';
import { useArchiveStore } from './hooks/useArchiveStore';
import type { AppSection, SubmissionKind, WordEntry } from './types';

const NAV_ITEMS: Array<{ id: Exclude<AppSection, 'admin'>; label: string }> = [
  { id: 'dictionary', label: 'واژه‌نامه' },
  { id: 'folklore', label: 'فرهنگ و ادب' },
  { id: 'ai', label: 'هم‌صحبت هوشمند' },
  { id: 'library', label: 'کتابخانه منابع' },
  { id: 'quiz', label: 'چالش گویش' },
];

function GuyeshNamehApp() {
  const store = useArchiveStore();
  const [section, setSection] = useState<AppSection>('dictionary');
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [modalState, setModalState] = useState<{
    mode: SubmissionKind;
    targetWord?: WordEntry | null;
    prefillTerm?: string;
    prefillMeaning?: string;
    prefillSource?: string;
  } | null>(null);

  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const notify = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  const handleLogin = async () => {
    try {
      await store.login();
      notify('ورود با حساب گوگل با موفقیت انجام شد.', 'ok');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'ورود با حساب گوگل انجام نشد.',
        'err',
      );
    }
  };

  const pendingCount = store.isAdmin
    ? store.submissions.filter((s) => s.status === 'pending').length +
      store.pendingPronunciations.length
    : 0;

  const openWordFromAnywhere = (wordId: string) => {
    setSelectedWordId(wordId);
    setSection('dictionary');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigate = (next: AppSection) => {
    setSection(next);
    if (next !== 'dictionary') setSelectedWordId(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8F3] text-[#1C1917]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FBF8F3]/95 backdrop-blur-xs border-b border-[#E5DDD0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setSelectedWordId(null);
              navigate('dictionary');
            }}
            className="text-2xl font-bold text-[#1C1917] font-literary whitespace-nowrap shrink-0 cursor-pointer hover:text-[#0E6B74] transition-colors"
          >
            گویش‌نامه
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            aria-label="ناوبری اصلی"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
          >
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#0E6B74] border-[#0E6B74]'
                      : 'border-transparent hover:text-[#1C1917]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {store.user ? (
              <button
                type="button"
                onClick={() => navigate('admin')}
                className="px-4 py-2 rounded-lg bg-[#0E6B74] text-white text-xs font-medium hover:bg-[#0A535A] transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
              >
                {store.isAdmin
                  ? pendingCount > 0
                    ? `پنل مدیریت (${pendingCount})`
                    : 'پنل مدیریت'
                  : 'حساب من'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleLogin()}
                className="px-4 py-2 rounded-lg bg-[#0E6B74] text-white text-xs font-medium hover:bg-[#0A535A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                ورود با گوگل
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="منوی موبایل"
              className="md:hidden p-2 rounded-lg text-[#1C1917] hover:bg-[#F3EDE2] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E5DDD0] bg-[#FBF8F3] px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`block w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                  section === item.id
                    ? 'bg-[#F3EDE2] text-[#0E6B74]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {section === 'dictionary' && (
          <DictionaryView
            regions={store.regions}
            activeRegion={store.activeRegion}
            onSelectRegion={(id) => {
              store.setActiveRegionId(id);
              setSelectedWordId(null);
            }}
            words={store.words}
            folklore={store.folklore}
            pronunciations={store.approvedPronunciations}
            selectedWordId={selectedWordId}
            onSelectWord={setSelectedWordId}
            isSignedIn={Boolean(store.user)}
            isAdmin={store.isAdmin}
            userDisplayName={store.profile?.displayName || store.user?.displayName || ''}
            onRequireLogin={() => void handleLogin()}
            onOpenContribution={(mode, targetWord, prefillTerm) =>
              setModalState({ mode, targetWord, prefillTerm })
            }
            onSubmitAudio={store.submitPronunciation}
            onJumpToSection={(s) => navigate(s)}
            onNotify={notify}
          />
        )}

        {section === 'folklore' && (
          <FolkloreView
            region={store.activeRegion}
            folklore={store.folklore}
            words={store.words}
            isSignedIn={Boolean(store.user)}
            onRequireLogin={() => void handleLogin()}
            onAddFolklore={() => setModalState({ mode: 'new_folklore' })}
            onOpenWord={openWordFromAnywhere}
          />
        )}

        {section === 'ai' && (
          <AiStudioView
            region={store.activeRegion}
            words={store.words}
            books={store.books}
            onOpenWord={openWordFromAnywhere}
          />
        )}

        {section === 'library' && (
          <LibraryView
            region={store.activeRegion}
            books={store.books}
            isAdmin={store.isAdmin}
            isSignedIn={Boolean(store.user)}
            onRequireLogin={() => void handleLogin()}
            onPublishBook={store.publishBookAndItems}
            onSendWebFindingToProposal={(term, meaning, source) =>
              setModalState({
                mode: 'new_word',
                prefillTerm: term,
                prefillMeaning: meaning,
                prefillSource: source,
              })
            }
            onNotify={notify}
          />
        )}

        {section === 'quiz' && (
          <QuizView
            region={store.activeRegion}
            words={store.words}
            folklore={store.folklore}
            bestScore={store.profile?.bestQuizScore || 0}
            onFinishQuiz={(pct) => void store.saveQuizScore(pct)}
          />
        )}

        {section === 'admin' && (
          <AdminPanelView
            profile={store.profile}
            isAdmin={store.isAdmin}
            isUsingSeedPreview={store.isUsingSeedPreview}
            seeding={store.seeding}
            regions={store.regions}
            submissions={store.submissions}
            pendingPronunciations={store.pendingPronunciations}
            onSeedArchive={store.seedInitialArchive}
            onApproveSubmission={store.approveSubmission}
            onRejectSubmission={store.rejectSubmission}
            onModeratePronunciation={store.moderatePronunciation}
            onSaveRegion={store.addOrActivateRegion}
            onLogout={async () => {
              await store.logout();
              navigate('dictionary');
              notify('از حساب کاربری خارج شدید.', 'ok');
            }}
            onNotify={notify}
          />
        )}
      </main>

      {/* Clean Archival Footer */}
      <footer className="border-t border-[#E5DDD0] bg-[#F3EDE2]/60 py-8 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
          <p>
            <strong className="font-literary text-base text-[#1C1917] ml-2">گویش‌نامه</strong>
            آرشیو زنده واژگان، آواها و ادب بومی ایران — آغاز با گویش اصیل گناباد
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('library')}
              className="hover:text-[#0E6B74] cursor-pointer"
            >
              کتابخانه و حقوق مولفان
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                if (!store.user) {
                  void handleLogin();
                } else {
                  setModalState({ mode: 'new_word' });
                }
              }}
              className="hover:text-[#0E6B74] cursor-pointer"
            >
              مشارکت در ثبت واژه
            </button>
          </div>
        </div>
      </footer>

      {/* Contribution Modal */}
      {modalState && (
        <ContributionModal
          mode={modalState.mode}
          region={store.activeRegion}
          targetWord={modalState.targetWord}
          prefillTerm={modalState.prefillTerm}
          prefillMeaning={modalState.prefillMeaning}
          prefillSource={modalState.prefillSource}
          onClose={() => setModalState(null)}
          onSubmit={async (payload) => {
            await store.submitProposal(payload);
            notify('پیشنهاد شما با موفقیت ثبت شد و پس از تایید مدیر منتشر می‌گردد.', 'ok');
          }}
        />
      )}

      {/* Non-intrusive Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-5 z-50 max-w-md px-5 py-3.5 rounded-xl border text-xs font-medium shadow-lg ${
            toast.tone === 'err'
              ? 'bg-[#A34832] text-white border-[#8B3B28]'
              : 'bg-[#1C1917] text-[#FBF8F3] border-[#292524]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GuyeshNamehApp />
    </ErrorBoundary>
  );
}
