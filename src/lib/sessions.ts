import { collection, doc, getDocs, limit, orderBy, query, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from './firebase';
import type { AnalysisResponse, DomainPreset, SessionMessage } from '@/types/brief';

export interface StoredAuditSession {
  id: string;
  title: string;
  domain: string;
  domainMode: DomainPreset;
  customDomainHint?: string;
  readinessScore: number;
  rawRequest: string;
  messages: SessionMessage[];
  blockerNotes?: Record<string, string>;
  analysis: AnalysisResponse;
  updatedAt: number;
}

const GUEST_STORAGE_KEY = 'briefready_guest_sessions_v1';

/** Recursively removes undefined values because Firestore rejects undefined fields. */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function readGuestSessions(): StoredAuditSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredAuditSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestSessions(sessions: StoredAuditSession[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(sessions.slice(0, 25)));
  } catch {
    // Ignore quota errors in localStorage
  }
}

export async function loadUserSessions(uid: string | null): Promise<StoredAuditSession[]> {
  if (!uid) {
    return readGuestSessions();
  }

  try {
    const db = getFirebaseDb();
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      orderBy('updatedAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    const sessions: StoredAuditSession[] = [];
    snap.forEach((d) => {
      const data = d.data() as StoredAuditSession;
      if (data && data.analysis) {
        sessions.push({ ...data, id: d.id });
      }
    });
    return sessions;
  } catch (err) {
    console.warn('Firestore loadUserSessions failed, falling back to local cache:', err);
    return readGuestSessions();
  }
}

export async function saveUserSession(
  uid: string | null,
  session: StoredAuditSession
): Promise<void> {
  const cleanSession = stripUndefined(session);

  // Always keep a local fallback copy so reload/offline works seamlessly
  const existing = readGuestSessions().filter((s) => s.id !== cleanSession.id);
  writeGuestSessions([cleanSession, ...existing]);

  if (!uid) return;

  try {
    const db = getFirebaseDb();
    await setDoc(doc(db, 'users', uid, 'sessions', cleanSession.id), cleanSession, {
      merge: true,
    });
  } catch (err) {
    console.warn('Firestore saveUserSession failed (check Firestore rules/init):', err);
  }
}
