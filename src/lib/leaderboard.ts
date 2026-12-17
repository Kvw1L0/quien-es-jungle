import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseDb, isFirebaseConfigured } from './firebase';

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatar: string;
  score: number;
  correctCount: number;
  maxStreak: number;
  createdAtMs: number;
}

export interface SubmitScoreInput {
  name: string;
  avatar: string;
  score: number;
  correctCount: number;
  maxStreak: number;
}

const LOCAL_STORAGE_KEY = 'quien_es_jungle_leaderboard_v1';
const COLLECTION_NAME = 'leaderboard';

function readLocalLeaderboard(): LeaderboardEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => b.score - a.score || a.createdAtMs - b.createdAtMs).slice(0, 50)
      : [];
  } catch {
    return [];
  }
}

function writeLocalLeaderboard(entries: LeaderboardEntry[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(entries.slice(0, 50)));
    window.dispatchEvent(new Event('local-leaderboard-updated'));
  } catch {
    // ignore quota errors
  }
}

export async function submitScore(input: SubmitScoreInput): Promise<{ id: string; mode: 'firestore' | 'local' }> {
  const cleanName = input.name.trim().slice(0, 24) || 'Jugador';
  const cleanAvatar = input.avatar.slice(0, 8) || '⚡';
  const cleanScore = Math.max(0, Math.min(10000, Math.round(input.score)));
  const cleanCorrect = Math.max(0, Math.min(5, Math.round(input.correctCount)));
  const cleanStreak = Math.max(0, Math.min(5, Math.round(input.maxStreak)));

  const db = getFirebaseDb();
  if (db && isFirebaseConfigured()) {
    try {
      const docRef = await addDoc(collection(db, COLLECTION_NAME), {
        name: cleanName,
        avatar: cleanAvatar,
        score: cleanScore,
        correctCount: cleanCorrect,
        maxStreak: cleanStreak,
        createdAt: serverTimestamp(),
      });
      return { id: docRef.id, mode: 'firestore' };
    } catch (err) {
      console.warn('Firestore write failed, falling back to localStorage:', err);
    }
  }

  const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const existing = readLocalLeaderboard();
  const next: LeaderboardEntry[] = [
    ...existing,
    {
      id,
      name: cleanName,
      avatar: cleanAvatar,
      score: cleanScore,
      correctCount: cleanCorrect,
      maxStreak: cleanStreak,
      createdAtMs: Date.now(),
    },
  ]
    .sort((a, b) => b.score - a.score || a.createdAtMs - b.createdAtMs)
    .slice(0, 50);

  writeLocalLeaderboard(next);
  return { id, mode: 'local' };
}

export function subscribeLeaderboard(
  onUpdate: (entries: LeaderboardEntry[], mode: 'firestore' | 'local') => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (db && isFirebaseConfigured()) {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('score', 'desc'),
      limit(25)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const entries: LeaderboardEntry[] = snapshot.docs.map((doc) => {
          const data = doc.data();
          const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
          return {
            id: doc.id,
            name: String(data.name ?? 'Jugador'),
            avatar: String(data.avatar ?? '⚡'),
            score: Number(data.score ?? 0),
            correctCount: Number(data.correctCount ?? 0),
            maxStreak: Number(data.maxStreak ?? 0),
            createdAtMs: ts,
          };
        });
        entries.sort((a, b) => b.score - a.score || a.createdAtMs - b.createdAtMs);
        onUpdate(entries, 'firestore');
      },
      (err) => {
        console.warn('Firestore listener error, falling back to localStorage:', err);
        onUpdate(readLocalLeaderboard(), 'local');
      }
    );
  }

  // Local mode
  onUpdate(readLocalLeaderboard(), 'local');
  const handler = () => onUpdate(readLocalLeaderboard(), 'local');
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handler);
    window.addEventListener('local-leaderboard-updated', handler);
  }
  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handler);
      window.removeEventListener('local-leaderboard-updated', handler);
    }
  };
}
