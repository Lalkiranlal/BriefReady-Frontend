import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseDb } from './firebase';
import type {
  AnalysisResponse,
  DomainPreset,
  SessionMessage,
  UploadedFileMeta,
} from '@/types/brief';

export interface UserProfileDoc {
  uid: string;
  email: string | null;
  displayName: string | null;
  domainMode: DomainPreset;
  customDomainHint?: string;
  updatedAt: number;
}

export interface StoredAuditSession {
  id: string;
  title: string;
  domain: string;
  domainMode: DomainPreset;
  customDomainHint?: string;
  readinessScore: number;
  rawRequest: string;
  uploadedFiles?: UploadedFileMeta[];
  messages: SessionMessage[];
  messageCount?: number;
  blockerNotes?: Record<string, string>;
  analysis: AnalysisResponse | null;
  updatedAt: number;
}

export interface ActiveDraftCache {
  sessionId: string | null;
  rawRequest: string;
  uploadedFiles: UploadedFileMeta[];
  messages: SessionMessage[];
  blockerNotes: Record<string, string>;
  analysis: AnalysisResponse | null;
  domainMode: DomainPreset;
  customDomainHint: string;
  updatedAt: number;
}

const SESSIONS_STORAGE_PREFIX = 'briefready_sessions_v1_';
const DRAFT_CACHE_PREFIX = 'briefready_active_draft_v1_';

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

export function saveActiveDraftCache(uid: string | null, draft: ActiveDraftCache): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${DRAFT_CACHE_PREFIX}${uid || 'anon'}`;
    window.localStorage.setItem(key, JSON.stringify(stripUndefined(draft)));
  } catch {
    // Ignore localStorage quota errors
  }
}

export function loadActiveDraftCache(uid: string | null): ActiveDraftCache | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = `${DRAFT_CACHE_PREFIX}${uid || 'anon'}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveDraftCache;
  } catch {
    return null;
  }
}

export function clearActiveDraftCache(uid: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${DRAFT_CACHE_PREFIX}${uid || 'anon'}`;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

function readLocalSessions(uid: string | null): StoredAuditSession[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${SESSIONS_STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredAuditSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalSessions(uid: string | null, sessions: StoredAuditSession[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(
      `${SESSIONS_STORAGE_PREFIX}${uid}`,
      JSON.stringify(sessions.slice(0, 25))
    );
  } catch {
    // Ignore quota errors in localStorage
  }
}

export async function saveUserProfile(
  profile: UserProfileDoc
): Promise<{ ok: boolean; error?: string }> {
  if (!profile.uid) return { ok: false, error: 'Missing uid' };
  try {
    const db = getFirebaseDb();
    await setDoc(doc(db, 'users', profile.uid), stripUndefined(profile), { merge: true });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firestore profile write failed';
    console.warn('Firestore saveUserProfile failed:', err);
    return { ok: false, error: msg };
  }
}

export async function loadUserSessions(uid: string | null): Promise<StoredAuditSession[]> {
  if (!uid) return [];
  if (uid === 'guest') return readLocalSessions('guest');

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
      if (
        data &&
        (data.analysis ||
          data.rawRequest ||
          (data.uploadedFiles && data.uploadedFiles.length > 0) ||
          (data.messages && data.messages.length > 0))
      ) {
        sessions.push({ ...data, id: d.id });
      }
    });
    writeLocalSessions(uid, sessions);
    return sessions;
  } catch (err) {
    console.warn('Firestore loadUserSessions failed, falling back to local cache:', err);
    return readLocalSessions(uid);
  }
}

export async function loadSessionMessages(
  uid: string | null,
  sessionId: string
): Promise<SessionMessage[]> {
  if (!uid || !sessionId) return [];
  try {
    const db = getFirebaseDb();
    const q = query(
      collection(db, 'users', uid, 'sessions', sessionId, 'messages'),
      orderBy('timestamp', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    const msgs: SessionMessage[] = [];
    snap.forEach((d) => {
      const data = d.data() as SessionMessage;
      if (data && data.content) {
        msgs.push({ ...data, id: d.id });
      }
    });
    return msgs;
  } catch {
    return [];
  }
}

export async function saveUserSession(
  uid: string | null,
  session: StoredAuditSession
): Promise<{ ok: boolean; error?: string }> {
  if (!uid) return { ok: false, error: 'Not signed in' };
  const cleanSession = stripUndefined({
    ...session,
    messageCount: session.messages.length,
  });

  // Always keep a per-user local fallback copy so reload/offline works seamlessly
  const existing = readLocalSessions(uid).filter((s) => s.id !== cleanSession.id);
  writeLocalSessions(uid, [cleanSession, ...existing]);

  if (uid === 'guest') {
    return { ok: true };
  }

  try {
    const db = getFirebaseDb();
    const batch = writeBatch(db);
    const sessionRef = doc(db, 'users', uid, 'sessions', cleanSession.id);
    batch.set(sessionRef, cleanSession, { merge: true });

    // Also persist every message in users/{uid}/sessions/{sessionId}/messages/{msgId}
    for (const msg of cleanSession.messages) {
      const msgRef = doc(db, 'users', uid, 'sessions', cleanSession.id, 'messages', msg.id);
      batch.set(msgRef, stripUndefined(msg), { merge: true });
    }

    // Also persist uploaded file metadata in users/{uid}/sessions/{sessionId}/files/{fileId}
    for (const file of cleanSession.uploadedFiles ?? []) {
      const fileRef = doc(db, 'users', uid, 'sessions', cleanSession.id, 'files', file.id);
      batch.set(fileRef, stripUndefined(file), { merge: true });
    }

    await batch.commit();
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firestore write failed';
    console.warn('Firestore saveUserSession failed (check Firestore rules/init):', err);
    return { ok: false, error: msg };
  }
}

export async function renameUserSession(
  uid: string | null,
  sessionId: string,
  newTitle: string
): Promise<void> {
  const trimmed = newTitle.trim();
  if (!uid || !sessionId || !trimmed) return;

  const updated = readLocalSessions(uid).map((s) =>
    s.id === sessionId ? { ...s, title: trimmed, updatedAt: Date.now() } : s
  );
  writeLocalSessions(uid, updated);

  if (uid === 'guest') return;

  try {
    const db = getFirebaseDb();
    await updateDoc(doc(db, 'users', uid, 'sessions', sessionId), {
      title: trimmed,
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.warn('Firestore renameUserSession failed:', err);
  }
}

export async function deleteUserSession(uid: string | null, sessionId: string): Promise<void> {
  if (!uid || !sessionId) return;

  const filtered = readLocalSessions(uid).filter((s) => s.id !== sessionId);
  writeLocalSessions(uid, filtered);

  if (uid === 'guest') return;

  try {
    const db = getFirebaseDb();
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (err) {
    console.warn('Firestore deleteUserSession failed:', err);
  }
}
