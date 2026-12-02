import type { Timestamp } from 'firebase/firestore';

export type AppSection = 'dictionary' | 'folklore' | 'ai' | 'library' | 'quiz' | 'admin';

export type UserRole = 'user' | 'admin';

export type WordCategory =
  | 'طبیعت و آب‌وهوا'
  | 'کشاورزی و قنات'
  | 'زندگی روزمره'
  | 'خوراک و خوراکی'
  | 'آداب و فرهنگ'
  | 'فعل و اصطلاح'
  | 'خویشاوندی و صفات';

export const WORD_CATEGORIES: WordCategory[] = [
  'طبیعت و آب‌وهوا',
  'کشاورزی و قنات',
  'زندگی روزمره',
  'خوراک و خوراکی',
  'آداب و فرهنگ',
  'فعل و اصطلاح',
  'خویشاوندی و صفات',
];

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  approvedContributions: number;
  bestQuizScore: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Region {
  id: string;
  name: string;
  englishName: string;
  province: string;
  description: string;
  status: 'active' | 'upcoming';
  subRegions: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface RegionalVariant {
  subRegion: string;
  spelling: string;
  phonetic: string;
  note: string;
}

export interface WordEntry {
  id: string;
  regionId: string;
  term: string;
  phonetic: string;
  meaning: string;
  category: string;
  exampleDialect: string;
  examplePersian: string;
  poetryCouplet: string;
  culturalNote: string;
  sourceTitle: string;
  variants: RegionalVariant[];
  authorId: string;
  authorName: string;
  revisionCount: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface PronunciationEntry {
  id: string;
  wordId: string;
  regionId: string;
  subRegion: string;
  speakerName: string;
  audioData: string;
  mimeType: string;
  durationSec: number;
  status: 'pending' | 'approved' | 'rejected';
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type FolkloreType = 'proverb' | 'poem' | 'tradition';

export interface FolkloreItem {
  id: string;
  regionId: string;
  type: FolkloreType;
  title: string;
  dialectText: string;
  persianTranslation: string;
  culturalExplanation: string;
  poetOrSource: string;
  relatedTerms: string[];
  authorId: string;
  authorName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type BookSourceType = 'encyclopedia' | 'poetry' | 'research' | 'oral';

export interface ReferenceBook {
  id: string;
  regionId: string;
  title: string;
  author: string;
  publishYear: string;
  sourceType: BookSourceType;
  permissionNote: string;
  summary: string;
  excerptText: string;
  extractedWordsCount: number;
  uploadedBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type SubmissionKind = 'new_word' | 'edit_word' | 'variant_note' | 'new_folklore';

export interface SubmissionEntry {
  id: string;
  regionId: string;
  kind: SubmissionKind;
  targetWordId: string;
  title: string;
  term: string;
  phonetic: string;
  meaning: string;
  category: string;
  exampleDialect: string;
  examplePersian: string;
  poetryCouplet: string;
  culturalNote: string;
  sourceTitle: string;
  subRegion: string;
  folkloreType: string;
  summaryNote: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  authorId: string;
  authorName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ExtractedBookPayload {
  bookSummary: string;
  extractedExcerpt: string;
  words: Array<{
    term: string;
    phonetic: string;
    meaning: string;
    category: string;
    exampleDialect: string;
    examplePersian: string;
    poetryCouplet: string;
    culturalNote: string;
  }>;
  folklore: Array<{
    type: FolkloreType;
    title: string;
    dialectText: string;
    persianTranslation: string;
    culturalExplanation: string;
  }>;
}

// Validation limits synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  id: 128,
  regionId: 64,
  term: 120,
  phonetic: 160,
  meaning: 600,
  category: 80,
  example: 400,
  poetryCouplet: 500,
  culturalNote: 1500,
  sourceTitle: 200,
  subRegion: 80,
  summaryNote: 600,
  adminNote: 400,
  bookTitle: 200,
  bookAuthor: 160,
  bookExcerpt: 40000,
  audioData: 220000,
  audioMaxSec: 8,
  title: 160,
  dialectText: 1200,
} as const;

export const BOOTSTRAP_ADMIN_EMAIL = 'mesbah.6074@gmail.com';
