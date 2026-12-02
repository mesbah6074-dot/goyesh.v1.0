import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  makeSafeId,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from '../lib/firebase';
import { SEED_BOOKS, SEED_FOLKLORE, SEED_REGIONS, SEED_WORDS } from '../data/gonabadSeed';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  LIMITS,
  type ExtractedBookPayload,
  type FolkloreItem,
  type PronunciationEntry,
  type ReferenceBook,
  type Region,
  type RegionalVariant,
  type SubmissionEntry,
  type SubmissionKind,
  type UserProfile,
  type WordEntry,
} from '../types';

function clamp(str: string | undefined, max: number): string {
  return String(str ?? '').trim().slice(0, max);
}

export function useArchiveStore() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeRegionId, setActiveRegionId] = useState<string>('gonabad');

  const [dbRegions, setDbRegions] = useState<Region[]>([]);
  const [dbWords, setDbWords] = useState<WordEntry[]>([]);
  const [dbFolklore, setDbFolklore] = useState<FolkloreItem[]>([]);
  const [dbBooks, setDbBooks] = useState<ReferenceBook[]>([]);
  const [approvedPronunciations, setApprovedPronunciations] = useState<PronunciationEntry[]>([]);
  const [pendingPronunciations, setPendingPronunciations] = useState<PronunciationEntry[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionEntry[]>([]);

  const [loadingArchive, setLoadingArchive] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const autoSeededRef = useRef(false);

  const isBootstrapAdmin = Boolean(
    user?.email && user.email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified,
  );
  const isAdmin = isBootstrapAdmin || profile?.role === 'admin';

  // Use live Firestore collections when populated; show curated authentic Gonabad starter archive until admin seeds DB.
  const isUsingSeedPreview = dbRegions.length === 0;
  const regions = useMemo(() => (dbRegions.length > 0 ? dbRegions : SEED_REGIONS), [dbRegions]);
  const words = useMemo(() => {
    if (!isUsingSeedPreview) return dbWords;
    return SEED_WORDS.filter((w) => w.regionId === activeRegionId);
  }, [isUsingSeedPreview, dbWords, activeRegionId]);
  const folklore = useMemo(() => {
    if (!isUsingSeedPreview) return dbFolklore;
    return SEED_FOLKLORE.filter((f) => f.regionId === activeRegionId);
  }, [isUsingSeedPreview, dbFolklore, activeRegionId]);
  const books = useMemo(() => {
    if (!isUsingSeedPreview) return dbBooks;
    return SEED_BOOKS.filter((b) => b.regionId === activeRegionId);
  }, [isUsingSeedPreview, dbBooks, activeRegionId]);

  const activeRegion = useMemo(
    () => regions.find((r) => r.id === activeRegionId) || regions[0] || SEED_REGIONS[0],
    [regions, activeRegionId],
  );

  // 1. Validate Firestore connectivity on mount
  useEffect(() => {
    void testConnection();
  }, []);

  // 2. Auth listener & user profile sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setProfile(null);
        return;
      }

      const userPath = `users/${firebaseUser.uid}`;
      try {
        const ref = doc(db, 'users', firebaseUser.uid);
        const snap = await getDoc(ref);
        const defaultRole =
          firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified ? 'admin' : 'user';

        if (!snap.exists()) {
          const newProfile: Record<string, unknown> = {
            uid: firebaseUser.uid,
            displayName: clamp(firebaseUser.displayName || 'کاربر گویش‌نامه', 120),
            email: clamp(firebaseUser.email || 'unknown@local', 200),
            role: defaultRole,
            approvedContributions: 0,
            bestQuizScore: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (firebaseUser.photoURL) {
            newProfile.photoURL = clamp(firebaseUser.photoURL, 500);
          }
          await setDoc(ref, newProfile);
          setProfile({
            uid: firebaseUser.uid,
            displayName: String(newProfile.displayName),
            email: String(newProfile.email),
            photoURL: firebaseUser.photoURL || undefined,
            role: defaultRole,
            approvedContributions: 0,
            bestQuizScore: 0,
          });
        } else {
          setProfile(snap.data() as UserProfile);
        }
      } catch (error) {
        console.error('User profile sync error:', error);
      }
    });

    return () => unsubscribe();
  }, []);

  // 3. Public catalog subscriptions (regions, words, folklore, books, approved pronunciations)
  useEffect(() => {
    setLoadingArchive(true);

    const unsubRegions = onSnapshot(
      query(collection(db, 'regions'), where('status', 'in', ['active', 'upcoming'])),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Region);
        list.sort((a, b) => (a.status === 'active' ? -1 : b.status === 'active' ? 1 : a.name.localeCompare(b.name, 'fa')));
        setDbRegions(list);
        setLoadingArchive(false);
      },
      (error) => {
        setLoadingArchive(false);
        handleFirestoreError(error, OperationType.LIST, 'regions');
      },
    );

    return () => unsubRegions();
  }, []);

  useEffect(() => {
    const unsubWords = onSnapshot(
      query(collection(db, 'words'), where('regionId', '==', activeRegionId)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as WordEntry);
        list.sort((a, b) => a.term.localeCompare(b.term, 'fa'));
        setDbWords(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'words'),
    );

    const unsubFolklore = onSnapshot(
      query(collection(db, 'folklore'), where('regionId', '==', activeRegionId)),
      (snap) => {
        setDbFolklore(snap.docs.map((d) => d.data() as FolkloreItem));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'folklore'),
    );

    const unsubBooks = onSnapshot(
      query(collection(db, 'books'), where('regionId', '==', activeRegionId)),
      (snap) => {
        setDbBooks(snap.docs.map((d) => d.data() as ReferenceBook));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'books'),
    );

    const unsubApprovedPron = onSnapshot(
      query(collection(db, 'pronunciations'), where('status', '==', 'approved')),
      (snap) => {
        setApprovedPronunciations(snap.docs.map((d) => d.data() as PronunciationEntry));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'pronunciations'),
    );

    return () => {
      unsubWords();
      unsubFolklore();
      unsubBooks();
      unsubApprovedPron();
    };
  }, [activeRegionId]);

  // 4. Authenticated listeners: user's own submissions or admin full queues
  useEffect(() => {
    if (!authReady || !user) {
      setSubmissions([]);
      setPendingPronunciations([]);
      return;
    }

    const subQuery = isBootstrapAdmin
      ? collection(db, 'submissions')
      : query(collection(db, 'submissions'), where('authorId', '==', user.uid));

    const unsubSubs = onSnapshot(
      subQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as SubmissionEntry);
        list.sort((a, b) => {
          const at = typeof a.createdAt === 'object' && a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
          const bt = typeof b.createdAt === 'object' && b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
          return bt - at;
        });
        setSubmissions(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'submissions'),
    );

    const pronQuery = isBootstrapAdmin
      ? collection(db, 'pronunciations')
      : query(collection(db, 'pronunciations'), where('authorId', '==', user.uid));

    const unsubPendingPron = onSnapshot(
      pronQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PronunciationEntry)
          .filter((p) => p.status === 'pending');
        setPendingPronunciations(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'pronunciations'),
    );

    return () => {
      unsubSubs();
      unsubPendingPron();
    };
  }, [authReady, user, isBootstrapAdmin]);

  // 5. Seed starter Gonabad archive into Firestore (Admin only, 2-step batch so parent region exists first)
  const seedInitialArchive = useCallback(async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      // Step 1: Write regions first so exists(/regions/{regionId}) passes in rules
      const regionBatch = writeBatch(db);
      for (const r of SEED_REGIONS) {
        regionBatch.set(doc(db, 'regions', r.id), {
          id: r.id,
          name: clamp(r.name, 80),
          englishName: clamp(r.englishName, 80),
          province: clamp(r.province, 80),
          description: clamp(r.description, 1000),
          status: r.status,
          subRegions: r.subRegions.slice(0, 25),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await regionBatch.commit();

      // Step 2: Seed words, folklore, and starter book
      const contentBatch = writeBatch(db);
      for (const w of SEED_WORDS) {
        contentBatch.set(doc(db, 'words', w.id), {
          id: w.id,
          regionId: w.regionId,
          term: clamp(w.term, LIMITS.term),
          phonetic: clamp(w.phonetic, LIMITS.phonetic),
          meaning: clamp(w.meaning, LIMITS.meaning),
          category: clamp(w.category, LIMITS.category),
          exampleDialect: clamp(w.exampleDialect, LIMITS.example),
          examplePersian: clamp(w.examplePersian, LIMITS.example),
          poetryCouplet: clamp(w.poetryCouplet, LIMITS.poetryCouplet),
          culturalNote: clamp(w.culturalNote, LIMITS.culturalNote),
          sourceTitle: clamp(w.sourceTitle, LIMITS.sourceTitle),
          variants: w.variants.slice(0, 15),
          authorId: user.uid,
          authorName: clamp(w.authorName, 120),
          revisionCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const f of SEED_FOLKLORE) {
        contentBatch.set(doc(db, 'folklore', f.id), {
          id: f.id,
          regionId: f.regionId,
          type: f.type,
          title: clamp(f.title, LIMITS.title),
          dialectText: clamp(f.dialectText, LIMITS.dialectText),
          persianTranslation: clamp(f.persianTranslation, LIMITS.dialectText),
          culturalExplanation: clamp(f.culturalExplanation, LIMITS.culturalNote),
          poetOrSource: clamp(f.poetOrSource, LIMITS.sourceTitle),
          relatedTerms: f.relatedTerms.slice(0, 10),
          authorId: user.uid,
          authorName: clamp(f.authorName, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const b of SEED_BOOKS) {
        contentBatch.set(doc(db, 'books', b.id), {
          id: b.id,
          regionId: b.regionId,
          title: clamp(b.title, LIMITS.bookTitle),
          author: clamp(b.author, LIMITS.bookAuthor),
          publishYear: clamp(b.publishYear, 30),
          sourceType: b.sourceType,
          permissionNote: clamp(b.permissionNote, 300),
          summary: clamp(b.summary, 1200),
          excerptText: clamp(b.excerptText, LIMITS.bookExcerpt),
          extractedWordsCount: b.extractedWordsCount,
          uploadedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await contentBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'regions/words/folklore/books');
    } finally {
      setSeeding(false);
    }
  }, [user, isAdmin]);

  // Automatically seed once when the admin signs in on a fresh empty database
  useEffect(() => {
    if (authReady && !loadingArchive && isAdmin && dbRegions.length === 0 && !seeding && !autoSeededRef.current) {
      autoSeededRef.current = true;
      void seedInitialArchive();
    }
  }, [authReady, loadingArchive, isAdmin, dbRegions.length, seeding, seedInitialArchive]);

  // --- Mutations ---
  const submitProposal = useCallback(
    async (input: {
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
    }) => {
      if (!user) throw new Error('برای ثبت پیشنهاد ابتدا با حساب گوگل وارد شوید.');
      if (isUsingSeedPreview) {
        throw new Error('پایگاه داده هنوز توسط مدیر پلتفرم مقداردهی اولیه نشده است. پس از ورود مدیر، ثبت مشارکت فعال می‌شود.');
      }

      const id = makeSafeId('sub');
      const path = `submissions/${id}`;
      try {
        await setDoc(doc(db, 'submissions', id), {
          id,
          regionId: activeRegionId,
          kind: input.kind,
          targetWordId: clamp(input.targetWordId || '', 128),
          title: clamp(input.title || input.term || 'پیشنهاد جدید', LIMITS.title),
          term: clamp(input.term || '', LIMITS.term),
          phonetic: clamp(input.phonetic || '', LIMITS.phonetic),
          meaning: clamp(input.meaning || '', LIMITS.meaning),
          category: clamp(input.category || 'زندگی روزمره', LIMITS.category),
          exampleDialect: clamp(input.exampleDialect || '', LIMITS.example),
          examplePersian: clamp(input.examplePersian || '', LIMITS.example),
          poetryCouplet: clamp(input.poetryCouplet || '', LIMITS.poetryCouplet),
          culturalNote: clamp(input.culturalNote || '', LIMITS.culturalNote),
          sourceTitle: clamp(input.sourceTitle || 'مشارکت مردمی', LIMITS.sourceTitle),
          subRegion: clamp(input.subRegion || activeRegion.subRegions[0] || '', LIMITS.subRegion),
          folkloreType: clamp(input.folkloreType || 'proverb', 30),
          summaryNote: clamp(input.summaryNote || '', LIMITS.summaryNote),
          status: 'pending',
          adminNote: '',
          authorId: user.uid,
          authorName: clamp(user.displayName || profile?.displayName || 'کاربر گویش‌نامه', 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, profile, activeRegionId, activeRegion, isUsingSeedPreview],
  );

  const submitPronunciation = useCallback(
    async (input: {
      wordId: string;
      subRegion: string;
      speakerName: string;
      audioData: string;
      mimeType: string;
      durationSec: number;
    }) => {
      if (!user) throw new Error('برای ضبط و ثبت تلفظ ابتدا وارد شوید.');
      if (isUsingSeedPreview) {
        throw new Error('پایگاه داده هنوز توسط مدیر فعال‌سازی نشده است.');
      }
      if (input.audioData.length > LIMITS.audioData) {
        throw new Error('حجم فایل صوتی بیش از حد مجاز است. لطفاً تلفظ کوتاه‌تر (حداکثر ۶ ثانیه) ضبط کنید.');
      }

      const id = makeSafeId('pron');
      const path = `pronunciations/${id}`;
      try {
        await setDoc(doc(db, 'pronunciations', id), {
          id,
          wordId: input.wordId,
          regionId: activeRegionId,
          subRegion: clamp(input.subRegion, LIMITS.subRegion),
          speakerName: clamp(input.speakerName || user.displayName || 'گویشور بومی', 120),
          audioData: input.audioData,
          mimeType: clamp(input.mimeType || 'audio/webm', 60),
          durationSec: Math.min(LIMITS.audioMaxSec, Math.max(0.5, Number(input.durationSec.toFixed(1)))),
          status: isAdmin ? 'approved' : 'pending',
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, isAdmin, activeRegionId, isUsingSeedPreview],
  );

  const approveSubmission = useCallback(
    async (sub: SubmissionEntry, adminNote = '') => {
      if (!user || !isAdmin) throw new Error('دسترسی مدیریتی لازم است.');

      try {
        if (sub.kind === 'new_word') {
          const wordId = makeSafeId('w');
          const variants: RegionalVariant[] = sub.subRegion
            ? [
                {
                  subRegion: sub.subRegion,
                  spelling: sub.term,
                  phonetic: sub.phonetic,
                  note: sub.summaryNote || 'تلفظ ثبت‌شده توسط کاربر بومی',
                },
              ]
            : [];

          await setDoc(doc(db, 'words', wordId), {
            id: wordId,
            regionId: sub.regionId,
            term: clamp(sub.term || sub.title, LIMITS.term),
            phonetic: clamp(sub.phonetic, LIMITS.phonetic),
            meaning: clamp(sub.meaning || 'معنا ثبت شده است', LIMITS.meaning),
            category: clamp(sub.category || 'زندگی روزمره', LIMITS.category),
            exampleDialect: clamp(sub.exampleDialect, LIMITS.example),
            examplePersian: clamp(sub.examplePersian, LIMITS.example),
            poetryCouplet: clamp(sub.poetryCouplet, LIMITS.poetryCouplet),
            culturalNote: clamp(sub.culturalNote, LIMITS.culturalNote),
            sourceTitle: clamp(sub.sourceTitle || `پیشنهاد ${sub.authorName}`, LIMITS.sourceTitle),
            variants,
            authorId: sub.authorId,
            authorName: clamp(sub.authorName, 120),
            revisionCount: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (sub.kind === 'edit_word' && sub.targetWordId) {
          const targetRef = doc(db, 'words', sub.targetWordId);
          const snap = await getDoc(targetRef);
          if (snap.exists()) {
            const current = snap.data() as WordEntry;
            await updateDoc(targetRef, {
              term: clamp(sub.term || current.term, LIMITS.term),
              phonetic: clamp(sub.phonetic || current.phonetic, LIMITS.phonetic),
              meaning: clamp(sub.meaning || current.meaning, LIMITS.meaning),
              category: clamp(sub.category || current.category, LIMITS.category),
              exampleDialect: clamp(sub.exampleDialect || current.exampleDialect, LIMITS.example),
              examplePersian: clamp(sub.examplePersian || current.examplePersian, LIMITS.example),
              poetryCouplet: clamp(sub.poetryCouplet || current.poetryCouplet, LIMITS.poetryCouplet),
              culturalNote: clamp(sub.culturalNote || current.culturalNote, LIMITS.culturalNote),
              sourceTitle: clamp(sub.sourceTitle || current.sourceTitle, LIMITS.sourceTitle),
              revisionCount: (current.revisionCount || 1) + 1,
              updatedAt: serverTimestamp(),
            });
          }
        } else if (sub.kind === 'variant_note' && sub.targetWordId) {
          const targetRef = doc(db, 'words', sub.targetWordId);
          const snap = await getDoc(targetRef);
          if (snap.exists()) {
            const current = snap.data() as WordEntry;
            const existingVariants = Array.isArray(current.variants) ? current.variants : [];
            const nextVariants: RegionalVariant[] = [
              ...existingVariants.filter((v) => v.subRegion !== sub.subRegion),
              {
                subRegion: clamp(sub.subRegion || 'منطقه محلی', LIMITS.subRegion),
                spelling: clamp(sub.term || current.term, LIMITS.term),
                phonetic: clamp(sub.phonetic || current.phonetic, LIMITS.phonetic),
                note: clamp(sub.summaryNote || sub.culturalNote || 'توضیح منطقه‌ای تاییدشده', 300),
              },
            ].slice(0, 15);
            await updateDoc(targetRef, {
              variants: nextVariants,
              revisionCount: (current.revisionCount || 1) + 1,
              updatedAt: serverTimestamp(),
            });
          }
        } else if (sub.kind === 'new_folklore') {
          const itemId = makeSafeId('f');
          const safeType =
            sub.folkloreType === 'poem' || sub.folkloreType === 'tradition' ? sub.folkloreType : 'proverb';
          await setDoc(doc(db, 'folklore', itemId), {
            id: itemId,
            regionId: sub.regionId,
            type: safeType,
            title: clamp(sub.title, LIMITS.title),
            dialectText: clamp(sub.exampleDialect || sub.term || sub.title, LIMITS.dialectText),
            persianTranslation: clamp(sub.examplePersian || sub.meaning || sub.title, LIMITS.dialectText),
            culturalExplanation: clamp(sub.culturalNote || sub.summaryNote, LIMITS.culturalNote),
            poetOrSource: clamp(sub.sourceTitle || `ارسالی ${sub.authorName}`, LIMITS.sourceTitle),
            relatedTerms: sub.term ? [clamp(sub.term, 40)] : [],
            authorId: sub.authorId,
            authorName: clamp(sub.authorName, 120),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await updateDoc(doc(db, 'submissions', sub.id), {
          status: 'approved',
          adminNote: clamp(adminNote || 'تایید و در گویش‌نامه منتشر شد.', LIMITS.adminNote),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `submissions/${sub.id}`);
      }
    },
    [user, isAdmin],
  );

  const rejectSubmission = useCallback(
    async (sub: SubmissionEntry, adminNote: string) => {
      if (!user || !isAdmin) throw new Error('دسترسی مدیریتی لازم است.');
      try {
        await updateDoc(doc(db, 'submissions', sub.id), {
          status: 'rejected',
          adminNote: clamp(adminNote || 'نیازمند بررسی بیشتر یا منبع معتبرتر.', LIMITS.adminNote),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `submissions/${sub.id}`);
      }
    },
    [user, isAdmin],
  );

  const moderatePronunciation = useCallback(
    async (pron: PronunciationEntry, status: 'approved' | 'rejected') => {
      if (!user || !isAdmin) throw new Error('دسترسی مدیریتی لازم است.');
      try {
        if (status === 'rejected') {
          await deleteDoc(doc(db, 'pronunciations', pron.id));
        } else {
          await updateDoc(doc(db, 'pronunciations', pron.id), {
            status: 'approved',
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `pronunciations/${pron.id}`);
      }
    },
    [user, isAdmin],
  );

  const publishBookAndItems = useCallback(
    async (
      meta: {
        title: string;
        author: string;
        publishYear: string;
        sourceType: 'encyclopedia' | 'poetry' | 'research' | 'oral';
        permissionNote: string;
      },
      extracted: ExtractedBookPayload,
      selectedWordIndices: number[],
      selectedFolkloreIndices: number[],
    ) => {
      if (!user || !isAdmin) throw new Error('فقط مدیر پلتفرم می‌تواند کتاب و منبع جدید منتشر کند.');
      if (isUsingSeedPreview) {
        await seedInitialArchive();
      }

      const bookId = makeSafeId('book');
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'books', bookId), {
          id: bookId,
          regionId: activeRegionId,
          title: clamp(meta.title, LIMITS.bookTitle),
          author: clamp(meta.author, LIMITS.bookAuthor),
          publishYear: clamp(meta.publishYear || 'نامشخص', 30),
          sourceType: meta.sourceType,
          permissionNote: clamp(meta.permissionNote || 'ثبت‌شده با اجازه مولف', 300),
          summary: clamp(extracted.bookSummary || 'منبع مکتوب بارگذاری‌شده در کتابخانه گویش‌نامه.', 1200),
          excerptText: clamp(extracted.extractedExcerpt || '', LIMITS.bookExcerpt),
          extractedWordsCount: selectedWordIndices.length,
          uploadedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        for (const idx of selectedWordIndices) {
          const w = extracted.words[idx];
          if (!w || !w.term?.trim()) continue;
          const wordId = makeSafeId('w');
          batch.set(doc(db, 'words', wordId), {
            id: wordId,
            regionId: activeRegionId,
            term: clamp(w.term, LIMITS.term),
            phonetic: clamp(w.phonetic, LIMITS.phonetic),
            meaning: clamp(w.meaning || 'معنای مستخرج از منبع', LIMITS.meaning),
            category: clamp(w.category || 'زندگی روزمره', LIMITS.category),
            exampleDialect: clamp(w.exampleDialect, LIMITS.example),
            examplePersian: clamp(w.examplePersian, LIMITS.example),
            poetryCouplet: clamp(w.poetryCouplet, LIMITS.poetryCouplet),
            culturalNote: clamp(w.culturalNote, LIMITS.culturalNote),
            sourceTitle: clamp(`${meta.title} — ${meta.author}`, LIMITS.sourceTitle),
            variants: [
              {
                subRegion: activeRegion.subRegions[0] || activeRegion.name,
                spelling: clamp(w.term, LIMITS.term),
                phonetic: clamp(w.phonetic, LIMITS.phonetic),
                note: `مستخرج از ${clamp(meta.title, 80)}`,
              },
            ],
            authorId: user.uid,
            authorName: clamp(meta.author || user.displayName || 'مدیر پلتفرم', 120),
            revisionCount: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        for (const idx of selectedFolkloreIndices) {
          const f = extracted.folklore[idx];
          if (!f || !f.dialectText?.trim()) continue;
          const itemId = makeSafeId('f');
          const safeType = f.type === 'poem' || f.type === 'tradition' ? f.type : 'proverb';
          batch.set(doc(db, 'folklore', itemId), {
            id: itemId,
            regionId: activeRegionId,
            type: safeType,
            title: clamp(f.title || f.dialectText.slice(0, 60), LIMITS.title),
            dialectText: clamp(f.dialectText, LIMITS.dialectText),
            persianTranslation: clamp(f.persianTranslation || f.dialectText, LIMITS.dialectText),
            culturalExplanation: clamp(f.culturalExplanation, LIMITS.culturalNote),
            poetOrSource: clamp(`${meta.title} — ${meta.author}`, LIMITS.sourceTitle),
            relatedTerms: [],
            authorId: user.uid,
            authorName: clamp(meta.author || user.displayName || 'مدیر پلتفرم', 120),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `books/${bookId}`);
      }
    },
    [user, isAdmin, isUsingSeedPreview, seedInitialArchive, activeRegionId, activeRegion],
  );

  const addOrActivateRegion = useCallback(
    async (input: {
      id: string;
      name: string;
      englishName: string;
      province: string;
      description: string;
      status: 'active' | 'upcoming';
      subRegions: string[];
    }) => {
      if (!user || !isAdmin) throw new Error('دسترسی مدیریتی لازم است.');
      const safeId = input.id.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64);
      if (!safeId) throw new Error('شناسه لاتین شهر نامعتبر است.');

      try {
        const ref = doc(db, 'regions', safeId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            name: clamp(input.name, 80),
            englishName: clamp(input.englishName, 80),
            province: clamp(input.province, 80),
            description: clamp(input.description, 1000),
            status: input.status,
            subRegions: input.subRegions.map((s) => s.trim()).filter(Boolean).slice(0, 25),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            id: safeId,
            name: clamp(input.name, 80),
            englishName: clamp(input.englishName, 80),
            province: clamp(input.province, 80),
            description: clamp(input.description, 1000),
            status: input.status,
            subRegions: input.subRegions.map((s) => s.trim()).filter(Boolean).slice(0, 25),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `regions/${safeId}`);
      }
    },
    [user, isAdmin],
  );

  const saveQuizScore = useCallback(
    async (scorePercent: number) => {
      if (!user || !profile) return;
      const clamped = Math.max(0, Math.min(100, Math.round(scorePercent)));
      if (clamped <= (profile.bestQuizScore || 0)) return;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          bestQuizScore: clamped,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, bestQuizScore: clamped } : prev));
      } catch (error) {
        console.error('Quiz score update error:', error);
      }
    },
    [user, profile],
  );

  const login = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const logout = useCallback(async () => {
    await signOutUser();
  }, []);

  return {
    authReady,
    user,
    profile,
    isAdmin,
    isBootstrapAdmin,
    isUsingSeedPreview,
    loadingArchive,
    seeding,
    regions,
    activeRegion,
    activeRegionId,
    setActiveRegionId,
    words,
    folklore,
    books,
    approvedPronunciations,
    pendingPronunciations,
    submissions,
    login,
    logout,
    seedInitialArchive,
    submitProposal,
    submitPronunciation,
    approveSubmission,
    rejectSubmission,
    moderatePronunciation,
    publishBookAndItems,
    addOrActivateRegion,
    saveQuizScore,
  };
}
