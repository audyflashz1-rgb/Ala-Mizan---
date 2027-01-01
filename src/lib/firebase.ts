import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocFromServer,
  getDocs,
  initializeFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CaseFile,
  ChecklistItem,
  CollaboratorRecord,
  CourtSession,
  DriftEntitySummary,
  DriftReport,
  ExperienceTemplate,
  HolidayEntry,
  LawyerProfile,
  LegalFormDraft,
  SyncConflictRecord,
  SyncEntityPayload,
  SyncEntityType,
  SyncQueueItem,
  VaultSnapshot,
} from '../types/almizan';
import { DEFAULT_PROFILE, uid } from './storage';

const app = initializeApp(firebaseConfig);
// Auto-detect long polling prevents WebChannel "unavailable" disconnects inside mobile/iframe networks
export const db = initializeFirestore(
  app,
  { experimentalAutoDetectLongPolling: true },
  firebaseConfig.firestoreDatabaseId,
);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const PAGINATION_PAGE_SIZE = 50;
export const SINGLE_DOC_PAYLOAD_LIMIT = 160000;
export const CHUNK_SIZE = 140000;
export const MAX_CHUNKS = 40;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  if (!auth.currentUser) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    const msg = error instanceof Error ? error.message : String(error);
    // Permission denied on default-deny test doc confirms backend is reachable
    if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
      return true;
    }
    if (
      code === 'unavailable' ||
      msg.includes('the client is offline') ||
      msg.includes('Could not reach Cloud Firestore backend')
    ) {
      return false;
    }
    console.warn('Firestore connectivity check:', msg);
    return false;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function safeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export function splitPayloadIntoChunks(payload: string, chunkSize = CHUNK_SIZE): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < payload.length; i += chunkSize) {
    chunks.push(payload.slice(i, i + chunkSize));
  }
  return chunks;
}

/**
 * Pure deterministic cursor pagination helper (used by both Firestore queries and automated tests).
 */
export async function fetchAllPages<T>(
  fetchPage: (cursor: QueryDocumentSnapshot<DocumentData> | null) => Promise<{
    docs: QueryDocumentSnapshot<DocumentData>[];
    items: T[];
  }>,
  pageSize = PAGINATION_PAGE_SIZE,
  maxPages = 200,
): Promise<T[]> {
  const all: T[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  let pages = 0;
  while (pages < maxPages) {
    const res = await fetchPage(cursor);
    all.push(...res.items);
    pages++;
    if (res.docs.length < pageSize) break;
    cursor = res.docs[res.docs.length - 1];
  }
  return all;
}

/**
 * Pure deterministic conflict detector comparing local record vs remote cloud record.
 */
export function hasSyncConflict(params: {
  localUpdatedAt: string;
  localRevision?: number;
  lastSyncedUpdatedAt?: string;
  remoteLocalUpdatedAt: string;
  remoteRevision?: number;
  forceOverwrite?: boolean;
}): boolean {
  if (params.forceOverwrite) return false;
  const {
    localUpdatedAt,
    localRevision,
    lastSyncedUpdatedAt,
    remoteLocalUpdatedAt,
    remoteRevision,
  } = params;

  // If remote matches our last confirmed sync, no remote edit occurred concurrently
  if (lastSyncedUpdatedAt && remoteLocalUpdatedAt === lastSyncedUpdatedAt) {
    return false;
  }

  // If remote has the exact same timestamp, check revision mismatch only
  if (remoteLocalUpdatedAt === localUpdatedAt) {
    if (
      typeof remoteRevision === 'number' &&
      typeof localRevision === 'number' &&
      remoteRevision !== localRevision
    ) {
      return true;
    }
    return false;
  }

  // Remote differs from our last known sync (or we have never synced this item before and remote already exists with different updatedAt)
  if (!lastSyncedUpdatedAt) {
    return true;
  }

  // Both sides changed since last confirmed sync
  if (localUpdatedAt !== lastSyncedUpdatedAt && remoteLocalUpdatedAt !== lastSyncedUpdatedAt) {
    return true;
  }

  // If local was NOT changed since last sync, it's a clean fast-forward pull, not a push conflict
  if (typeof remoteRevision === 'number' && typeof localRevision === 'number' && remoteRevision > localRevision) {
    return true;
  }

  return false;
}

export type PushSyncOutcome =
  | { status: 'synced'; newRevision: number; syncedLocalUpdatedAt: string }
  | { status: 'deleted' }
  | { status: 'skipped' }
  | { status: 'conflict'; conflict: SyncConflictRecord };

function buildConflict(
  entityType: SyncEntityType,
  entityId: string,
  label: string,
  localData: SyncEntityPayload,
  remoteData: SyncEntityPayload,
  localRevision?: number,
  remoteRevision?: number,
): SyncConflictRecord {
  return {
    id: uid('conf'),
    entityType,
    entityId,
    label,
    detectedAt: new Date().toISOString(),
    localUpdatedAt: localData.updatedAt,
    remoteUpdatedAt: remoteData.updatedAt,
    localRevision,
    remoteRevision,
    localData,
    remoteData,
    source: 'cloud_sync',
  };
}

function parseRemoteProfile(data: DocumentData): LawyerProfile {
  return {
    ...DEFAULT_PROFILE,
    fullName: typeof data.fullName === 'string' ? data.fullName : DEFAULT_PROFILE.fullName,
    barNumber: typeof data.barNumber === 'string' ? data.barNumber : '',
    barGrade: typeof data.barGrade === 'string' ? data.barGrade : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    officeAddress: typeof data.officeAddress === 'string' ? data.officeAddress : '',
    nationalId: typeof data.nationalId === 'string' ? data.nationalId : '',
    poaNumberAndYear: typeof data.poaNumberAndYear === 'string' ? data.poaNumberAndYear : '',
    poaTypeAndOffice: typeof data.poaTypeAndOffice === 'string' ? data.poaTypeAndOffice : '',
    whatsappSignature:
      typeof data.whatsappSignature === 'string'
        ? data.whatsappSignature
        : DEFAULT_PROFILE.whatsappSignature,
    customHolidays: Array.isArray(data.customHolidays)
      ? (data.customHolidays as HolidayEntry[])
      : DEFAULT_PROFILE.customHolidays,
    customMisdemeanorTypes: Array.isArray(data.customMisdemeanorTypes)
      ? data.customMisdemeanorTypes.filter((x: unknown): x is string => typeof x === 'string')
      : [],
    customFelonyTypes: Array.isArray(data.customFelonyTypes)
      ? data.customFelonyTypes.filter((x: unknown): x is string => typeof x === 'string')
      : [],
    customViolationTypes: Array.isArray(data.customViolationTypes)
      ? data.customViolationTypes.filter((x: unknown): x is string => typeof x === 'string')
      : [],
    backupReminderDays:
      typeof data.backupReminderDays === 'number' ? data.backupReminderDays : 7,
    revision: typeof data.revision === 'number' ? data.revision : 0,
    lastSyncedUpdatedAt:
      typeof data.localUpdatedAt === 'string' ? data.localUpdatedAt : undefined,
    updatedAt:
      typeof data.localUpdatedAt === 'string' ? data.localUpdatedAt : new Date().toISOString(),
  };
}

async function fetchCaseChunks(userId: string, caseId: string, expectedCount: number): Promise<string> {
  const chunksCol = collection(db, 'users', userId, 'cases', caseId, 'chunks');
  const q = query(chunksCol, where('ownerId', '==', userId), limit(MAX_CHUNKS));
  const snap = await getDocs(q);
  const parts: { index: number; data: string }[] = [];
  snap.forEach((d) => {
    const data = d.data();
    if (typeof data.index === 'number' && typeof data.data === 'string') {
      parts.push({ index: data.index, data: data.data });
    }
  });
  parts.sort((a, b) => a.index - b.index);
  if (parts.length !== expectedCount) {
    throw new Error(`نقص في أجزاء القضية على السحابة (${parts.length}/${expectedCount}) — تم إيقاف الدمج لحماية البيانات.`);
  }
  for (let i = 0; i < expectedCount; i++) {
    if (parts[i].index !== i) {
      throw new Error('ترتيب أجزاء القضية السحابية غير مكتمل.');
    }
  }
  return parts.map((p) => p.data).join('');
}

async function parseRemoteCase(userId: string, data: DocumentData): Promise<CaseFile | null> {
  try {
    let rawPayload = typeof data.payload === 'string' ? data.payload : '';
    const chunkCount = typeof data.chunkCount === 'number' ? data.chunkCount : 0;
    if (chunkCount > 0 && typeof data.id === 'string') {
      rawPayload = await fetchCaseChunks(userId, safeId(data.id), chunkCount);
    }
    if (!rawPayload) return null;
    const parsed = JSON.parse(rawPayload) as CaseFile;
    return {
      ...parsed,
      revision: typeof data.revision === 'number' ? data.revision : parsed.revision || 0,
      lastSyncedUpdatedAt:
        typeof data.localUpdatedAt === 'string' ? data.localUpdatedAt : parsed.updatedAt,
      syncState: 'synced',
    };
  } catch (err) {
    console.warn('Skipping malformed remote case payload:', err);
    return null;
  }
}

function parseRemoteSession(data: DocumentData): CourtSession {
  const localUpdatedAt =
    typeof data.localUpdatedAt === 'string' ? data.localUpdatedAt : new Date().toISOString();
  return {
    id: String(data.id || ''),
    caseId: String(data.caseId || 'general'),
    date: String(data.date || ''),
    time: String(data.time || ''),
    court: String(data.court || ''),
    hall: String(data.hall || ''),
    rollNumber: String(data.rollNumber || ''),
    decision: String(data.decision || ''),
    nextDate: String(data.nextDate || ''),
    requiredAction: String(data.requiredAction || ''),
    appealNote: typeof data.appealNote === 'string' ? data.appealNote : undefined,
    clientNotifiedAt: typeof data.clientNotifiedAt === 'string' ? data.clientNotifiedAt : undefined,
    revision: typeof data.revision === 'number' ? data.revision : 0,
    lastSyncedUpdatedAt: localUpdatedAt,
    syncState: 'synced',
    createdAt: localUpdatedAt,
    updatedAt: localUpdatedAt,
  };
}

function parseRemoteForm(data: DocumentData): LegalFormDraft {
  const localUpdatedAt =
    typeof data.localUpdatedAt === 'string' ? data.localUpdatedAt : new Date().toISOString();
  return {
    id: String(data.id || ''),
    caseId: String(data.caseId || 'manual_case'),
    templateId: String(data.templateId || ''),
    title: String(data.title || 'مسودة طلب'),
    targetOffice: String(data.targetOffice || ''),
    copiesCount: typeof data.copiesCount === 'number' ? data.copiesCount : 1,
    filledFields:
      data.filledFields && typeof data.filledFields === 'object'
        ? (data.filledFields as Record<string, string>)
        : {},
    bodyText: typeof data.bodyText === 'string' ? data.bodyText : '',
    checklist: Array.isArray(data.checklist) ? (data.checklist as ChecklistItem[]) : [],
    reviewedByLawyer: Boolean(data.reviewedByLawyer),
    reviewedAt: typeof data.reviewedAt === 'string' ? data.reviewedAt : undefined,
    errandOutcome: typeof data.errandOutcome === 'string' ? data.errandOutcome : undefined,
    errandCompletedAt:
      typeof data.errandCompletedAt === 'string' ? data.errandCompletedAt : undefined,
    revision: typeof data.revision === 'number' ? data.revision : 0,
    lastSyncedUpdatedAt: localUpdatedAt,
    syncState: 'synced',
    createdAt: localUpdatedAt,
    updatedAt: localUpdatedAt,
  };
}

function parseRemoteTemplate(data: DocumentData): ExperienceTemplate {
  const localUpdatedAt =
    typeof data.localUpdatedAt === 'string' ? data.localUpdatedAt : new Date().toISOString();
  return {
    id: String(data.id || ''),
    title: String(data.title || ''),
    category: String(data.category || ''),
    bodyRedacted: String(data.bodyRedacted || ''),
    legalBasis: String(data.legalBasis || ''),
    redactionCount: typeof data.redactionCount === 'number' ? data.redactionCount : 0,
    revision: typeof data.revision === 'number' ? data.revision : 0,
    lastSyncedUpdatedAt: localUpdatedAt,
    syncState: 'synced',
    createdAt: localUpdatedAt,
    updatedAt: localUpdatedAt,
  };
}

function parseRemoteCollaborator(data: DocumentData): CollaboratorRecord {
  const localUpdatedAt =
    typeof data.localUpdatedAt === 'string' ? data.localUpdatedAt : new Date().toISOString();
  let assignedCaseIds: string[] = [];
  if (typeof data.assignedCaseIds === 'string' && data.assignedCaseIds.trim()) {
    try {
      const parsed = JSON.parse(data.assignedCaseIds);
      if (Array.isArray(parsed)) assignedCaseIds = parsed.map(String);
    } catch {
      assignedCaseIds = [];
    }
  }
  return {
    id: String(data.id || ''),
    name: String(data.name || ''),
    email: String(data.email || ''),
    role: data.role === 'partner' ? 'partner' : 'trainee',
    status: data.status === 'revoked' ? 'revoked' : 'active',
    assignedCaseIds,
    revision: typeof data.revision === 'number' ? data.revision : 0,
    lastSyncedUpdatedAt: localUpdatedAt,
    syncState: 'synced',
    createdAt: localUpdatedAt,
    updatedAt: localUpdatedAt,
  };
}

async function deleteCaseWithChunks(userId: string, caseId: string): Promise<void> {
  const path = `users/${userId}/cases/${caseId}`;
  try {
    const chunksSnap = await getDocs(
      query(
        collection(db, 'users', userId, 'cases', caseId, 'chunks'),
        where('ownerId', '==', userId),
        limit(MAX_CHUNKS),
      ),
    );
    const batch = writeBatch(db);
    chunksSnap.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', userId, 'cases', caseId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function pushSyncItem(
  userId: string,
  item: SyncQueueItem,
  snapshot: VaultSnapshot,
  options?: { forceOverwrite?: boolean },
): Promise<PushSyncOutcome> {
  const forceOverwrite = Boolean(options?.forceOverwrite);

  if (item.entityType === 'profile') {
    const path = `users/${userId}`;
    const ref = doc(db, 'users', userId);
    try {
      const existingSnap = await getDoc(ref);
      const localRev = snapshot.profile.revision || 0;
      let nextRev = localRev + 1;
      if (existingSnap.exists()) {
        const remoteData = existingSnap.data();
        const remoteRev = typeof remoteData.revision === 'number' ? remoteData.revision : 0;
        const remoteUpdatedAt = String(remoteData.localUpdatedAt || '');
        if (
          hasSyncConflict({
            localUpdatedAt: snapshot.profile.updatedAt,
            localRevision: localRev,
            lastSyncedUpdatedAt: snapshot.profile.lastSyncedUpdatedAt || item.baseUpdatedAt,
            remoteLocalUpdatedAt: remoteUpdatedAt,
            remoteRevision: remoteRev,
            forceOverwrite,
          })
        ) {
          return {
            status: 'conflict',
            conflict: buildConflict(
              'profile',
              'lawyer',
              'بيانات المحامي والمكتب',
              snapshot.profile,
              parseRemoteProfile(remoteData),
              localRev,
              remoteRev,
            ),
          };
        }
        nextRev = Math.max(localRev, remoteRev) + 1;
        await updateDoc(ref, {
          ownerId: userId,
          fullName: (snapshot.profile.fullName || 'محامي').slice(0, 160),
          barNumber: (snapshot.profile.barNumber || '').slice(0, 64),
          barGrade: (snapshot.profile.barGrade || '').slice(0, 80),
          phone: (snapshot.profile.phone || '').slice(0, 40),
          officeAddress: (snapshot.profile.officeAddress || '').slice(0, 300),
          nationalId: (snapshot.profile.nationalId || '').slice(0, 24),
          poaNumberAndYear: (snapshot.profile.poaNumberAndYear || '').slice(0, 120),
          poaTypeAndOffice: (snapshot.profile.poaTypeAndOffice || '').slice(0, 200),
          whatsappSignature: (snapshot.profile.whatsappSignature || '').slice(0, 200),
          customHolidays: (snapshot.profile.customHolidays || []).slice(0, 120),
          customMisdemeanorTypes: (snapshot.profile.customMisdemeanorTypes || []).slice(0, 120),
          customFelonyTypes: (snapshot.profile.customFelonyTypes || []).slice(0, 120),
          customViolationTypes: (snapshot.profile.customViolationTypes || []).slice(0, 120),
          backupReminderDays: Math.min(90, Math.max(1, snapshot.profile.backupReminderDays || 7)),
          revision: nextRev,
          localUpdatedAt: snapshot.profile.updatedAt.slice(0, 64),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: userId,
          fullName: (snapshot.profile.fullName || 'محامي').slice(0, 160),
          barNumber: (snapshot.profile.barNumber || '').slice(0, 64),
          barGrade: (snapshot.profile.barGrade || '').slice(0, 80),
          phone: (snapshot.profile.phone || '').slice(0, 40),
          officeAddress: (snapshot.profile.officeAddress || '').slice(0, 300),
          nationalId: (snapshot.profile.nationalId || '').slice(0, 24),
          poaNumberAndYear: (snapshot.profile.poaNumberAndYear || '').slice(0, 120),
          poaTypeAndOffice: (snapshot.profile.poaTypeAndOffice || '').slice(0, 200),
          whatsappSignature: (snapshot.profile.whatsappSignature || '').slice(0, 200),
          customHolidays: (snapshot.profile.customHolidays || []).slice(0, 120),
          customMisdemeanorTypes: (snapshot.profile.customMisdemeanorTypes || []).slice(0, 120),
          customFelonyTypes: (snapshot.profile.customFelonyTypes || []).slice(0, 120),
          customViolationTypes: (snapshot.profile.customViolationTypes || []).slice(0, 120),
          backupReminderDays: Math.min(90, Math.max(1, snapshot.profile.backupReminderDays || 7)),
          revision: nextRev,
          localUpdatedAt: snapshot.profile.updatedAt.slice(0, 64),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return {
        status: 'synced',
        newRevision: nextRev,
        syncedLocalUpdatedAt: snapshot.profile.updatedAt,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  if (item.entityType === 'case') {
    const id = safeId(item.entityId);
    const path = `users/${userId}/cases/${id}`;
    if (item.operation === 'delete') {
      await deleteCaseWithChunks(userId, id);
      return { status: 'deleted' };
    }
    const c = snapshot.cases.find((x) => x.id === item.entityId);
    if (!c) return { status: 'skipped' };

    const ref = doc(db, 'users', userId, 'cases', id);
    try {
      const existingSnap = await getDoc(ref);
      const localRev = c.revision || 0;
      let nextRev = localRev + 1;
      let oldChunkCount = 0;

      if (existingSnap.exists()) {
        const remoteData = existingSnap.data();
        const remoteRev = typeof remoteData.revision === 'number' ? remoteData.revision : 0;
        const remoteUpdatedAt = String(remoteData.localUpdatedAt || '');
        oldChunkCount = typeof remoteData.chunkCount === 'number' ? remoteData.chunkCount : 0;

        if (
          hasSyncConflict({
            localUpdatedAt: c.updatedAt,
            localRevision: localRev,
            lastSyncedUpdatedAt: c.lastSyncedUpdatedAt || item.baseUpdatedAt,
            remoteLocalUpdatedAt: remoteUpdatedAt,
            remoteRevision: remoteRev,
            forceOverwrite,
          })
        ) {
          const remoteCase = await parseRemoteCase(userId, remoteData);
          if (remoteCase) {
            return {
              status: 'conflict',
              conflict: buildConflict(
                'case',
                c.id,
                `قضية ${c.caseNumber}/${c.caseYear}`,
                c,
                remoteCase,
                localRev,
                remoteRev,
              ),
            };
          }
        }
        nextRev = Math.max(localRev, remoteRev) + 1;
      }

      const serialized = JSON.stringify({ ...c, revision: nextRev, syncState: 'synced' });
      const needsChunking = serialized.length > SINGLE_DOC_PAYLOAD_LIMIT;
      const chunks = needsChunking ? splitPayloadIntoChunks(serialized, CHUNK_SIZE) : [];
      if (chunks.length > MAX_CHUNKS) {
        throw new Error('حجم ملف القضية ضخم للغاية ويتجاوز الحد الأقصى للتقسيم السحابي — يُرجى حفظ نسخة مشفّرة مستقلة.');
      }

      const batch = writeBatch(db);
      const baseFields = {
        id,
        ownerId: userId,
        caseNumber: (c.caseNumber || '0').slice(0, 64),
        caseYear: (c.caseYear || String(new Date().getFullYear())).slice(0, 8),
        caseType: c.caseType,
        courtName: (c.courtName || 'غير محددة').slice(0, 200),
        status: c.status,
        clientRole: (c.clientRole || '').slice(0, 80),
        subject: (c.subject || '').slice(0, 400),
        payload: needsChunking ? '' : serialized,
        chunkCount: chunks.length,
        revision: nextRev,
        localUpdatedAt: c.updatedAt.slice(0, 64),
        updatedAt: serverTimestamp(),
      };

      if (existingSnap.exists()) {
        batch.update(ref, baseFields);
      } else {
        batch.set(ref, { ...baseFields, createdAt: serverTimestamp() });
      }

      // Write new chunks atomically in same batch
      for (let i = 0; i < chunks.length; i++) {
        const chunkId = `chunk_${i}`;
        const chunkRef = doc(db, 'users', userId, 'cases', id, 'chunks', chunkId);
        batch.set(chunkRef, {
          id: chunkId,
          ownerId: userId,
          caseId: id,
          index: i,
          totalChunks: chunks.length,
          data: chunks[i],
          revision: nextRev,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Clean up any leftover chunks if the case shrunk
      for (let j = chunks.length; j < oldChunkCount; j++) {
        batch.delete(doc(db, 'users', userId, 'cases', id, 'chunks', `chunk_${j}`));
      }

      await batch.commit();
      return { status: 'synced', newRevision: nextRev, syncedLocalUpdatedAt: c.updatedAt };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  if (item.entityType === 'session') {
    const id = safeId(item.entityId);
    const path = `users/${userId}/sessions/${id}`;
    if (item.operation === 'delete') {
      try {
        await deleteDoc(doc(db, 'users', userId, 'sessions', id));
        return { status: 'deleted' };
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
    const s = snapshot.sessions.find((x) => x.id === item.entityId);
    if (!s) return { status: 'skipped' };

    const ref = doc(db, 'users', userId, 'sessions', id);
    try {
      const existingSnap = await getDoc(ref);
      const localRev = s.revision || 0;
      let nextRev = localRev + 1;
      if (existingSnap.exists()) {
        const remoteData = existingSnap.data();
        const remoteRev = typeof remoteData.revision === 'number' ? remoteData.revision : 0;
        if (
          hasSyncConflict({
            localUpdatedAt: s.updatedAt,
            localRevision: localRev,
            lastSyncedUpdatedAt: s.lastSyncedUpdatedAt || item.baseUpdatedAt,
            remoteLocalUpdatedAt: String(remoteData.localUpdatedAt || ''),
            remoteRevision: remoteRev,
            forceOverwrite,
          })
        ) {
          return {
            status: 'conflict',
            conflict: buildConflict(
              'session',
              s.id,
              `جلسة ${s.date}`,
              s,
              parseRemoteSession(remoteData),
              localRev,
              remoteRev,
            ),
          };
        }
        nextRev = Math.max(localRev, remoteRev) + 1;
        await updateDoc(ref, {
          caseId: safeId(s.caseId || 'general'),
          date: s.date.slice(0, 32),
          time: (s.time || '').slice(0, 32),
          court: (s.court || '').slice(0, 200),
          hall: (s.hall || '').slice(0, 80),
          rollNumber: (s.rollNumber || '').slice(0, 40),
          decision: (s.decision || '').slice(0, 1200),
          nextDate: (s.nextDate || '').slice(0, 32),
          requiredAction: (s.requiredAction || '').slice(0, 1000),
          appealNote: (s.appealNote || '').slice(0, 800),
          clientNotifiedAt: (s.clientNotifiedAt || '').slice(0, 64),
          revision: nextRev,
          localUpdatedAt: s.updatedAt.slice(0, 64),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id,
          ownerId: userId,
          caseId: safeId(s.caseId || 'general'),
          date: s.date.slice(0, 32),
          time: (s.time || '').slice(0, 32),
          court: (s.court || '').slice(0, 200),
          hall: (s.hall || '').slice(0, 80),
          rollNumber: (s.rollNumber || '').slice(0, 40),
          decision: (s.decision || '').slice(0, 1200),
          nextDate: (s.nextDate || '').slice(0, 32),
          requiredAction: (s.requiredAction || '').slice(0, 1000),
          appealNote: (s.appealNote || '').slice(0, 800),
          clientNotifiedAt: (s.clientNotifiedAt || '').slice(0, 64),
          revision: nextRev,
          localUpdatedAt: s.updatedAt.slice(0, 64),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return { status: 'synced', newRevision: nextRev, syncedLocalUpdatedAt: s.updatedAt };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  if (item.entityType === 'form') {
    const id = safeId(item.entityId);
    const path = `users/${userId}/forms/${id}`;
    if (item.operation === 'delete') {
      try {
        await deleteDoc(doc(db, 'users', userId, 'forms', id));
        return { status: 'deleted' };
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
    const f = snapshot.forms.find((x) => x.id === item.entityId);
    if (!f) return { status: 'skipped' };

    const ref = doc(db, 'users', userId, 'forms', id);
    try {
      const existingSnap = await getDoc(ref);
      const localRev = f.revision || 0;
      let nextRev = localRev + 1;
      if (existingSnap.exists()) {
        const remoteData = existingSnap.data();
        const remoteRev = typeof remoteData.revision === 'number' ? remoteData.revision : 0;
        if (
          hasSyncConflict({
            localUpdatedAt: f.updatedAt,
            localRevision: localRev,
            lastSyncedUpdatedAt: f.lastSyncedUpdatedAt || item.baseUpdatedAt,
            remoteLocalUpdatedAt: String(remoteData.localUpdatedAt || ''),
            remoteRevision: remoteRev,
            forceOverwrite,
          })
        ) {
          return {
            status: 'conflict',
            conflict: buildConflict(
              'form',
              f.id,
              `مسودة: ${f.title}`,
              f,
              parseRemoteForm(remoteData),
              localRev,
              remoteRev,
            ),
          };
        }
        nextRev = Math.max(localRev, remoteRev) + 1;
      }

      const safeFieldsMap: Record<string, string> = {};
      const entries = Object.entries(f.filledFields || {}).slice(0, 100);
      for (const [k, v] of entries) {
        safeFieldsMap[k.slice(0, 100)] = String(v ?? '').slice(0, 20000);
      }

      const formPayload = {
        caseId: safeId(f.caseId || 'manual_case'),
        templateId: (f.templateId || 'custom').slice(0, 128),
        title: (f.title || 'مسودة طلب').slice(0, 240),
        targetOffice: (f.targetOffice || '').slice(0, 240),
        copiesCount: Math.min(500, Math.max(0, Math.floor(f.copiesCount || 1))),
        filledFields: safeFieldsMap,
        bodyText: (f.bodyText || '').slice(0, 40000),
        checklist: (f.checklist || []).slice(0, 100),
        reviewedByLawyer: Boolean(f.reviewedByLawyer),
        reviewedAt: (f.reviewedAt || '').slice(0, 64),
        errandOutcome: (f.errandOutcome || '').slice(0, 1000),
        errandCompletedAt: (f.errandCompletedAt || '').slice(0, 64),
        revision: nextRev,
        localUpdatedAt: f.updatedAt.slice(0, 64),
        updatedAt: serverTimestamp(),
      };

      if (existingSnap.exists()) {
        await updateDoc(ref, formPayload);
      } else {
        await setDoc(ref, { id, ownerId: userId, ...formPayload, createdAt: serverTimestamp() });
      }
      return { status: 'synced', newRevision: nextRev, syncedLocalUpdatedAt: f.updatedAt };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  if (item.entityType === 'template') {
    const id = safeId(item.entityId);
    const path = `users/${userId}/templates/${id}`;
    if (item.operation === 'delete') {
      try {
        await deleteDoc(doc(db, 'users', userId, 'templates', id));
        return { status: 'deleted' };
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
    const t = snapshot.templates.find((x) => x.id === item.entityId);
    if (!t) return { status: 'skipped' };

    const ref = doc(db, 'users', userId, 'templates', id);
    try {
      const existingSnap = await getDoc(ref);
      const localRev = t.revision || 0;
      let nextRev = localRev + 1;
      if (existingSnap.exists()) {
        const remoteData = existingSnap.data();
        const remoteRev = typeof remoteData.revision === 'number' ? remoteData.revision : 0;
        if (
          hasSyncConflict({
            localUpdatedAt: t.updatedAt,
            localRevision: localRev,
            lastSyncedUpdatedAt: t.lastSyncedUpdatedAt || item.baseUpdatedAt,
            remoteLocalUpdatedAt: String(remoteData.localUpdatedAt || ''),
            remoteRevision: remoteRev,
            forceOverwrite,
          })
        ) {
          return {
            status: 'conflict',
            conflict: buildConflict(
              'template',
              t.id,
              `صيغة: ${t.title}`,
              t,
              parseRemoteTemplate(remoteData),
              localRev,
              remoteRev,
            ),
          };
        }
        nextRev = Math.max(localRev, remoteRev) + 1;
        await updateDoc(ref, {
          title: t.title.slice(0, 200),
          category: (t.category || 'عام').slice(0, 80),
          bodyRedacted: t.bodyRedacted.slice(0, 40000),
          legalBasis: (t.legalBasis || '').slice(0, 600),
          redactionCount: Math.max(0, Math.floor(t.redactionCount || 0)),
          revision: nextRev,
          localUpdatedAt: t.updatedAt.slice(0, 64),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id,
          ownerId: userId,
          title: t.title.slice(0, 200),
          category: (t.category || 'عام').slice(0, 80),
          bodyRedacted: t.bodyRedacted.slice(0, 40000),
          legalBasis: (t.legalBasis || '').slice(0, 600),
          redactionCount: Math.max(0, Math.floor(t.redactionCount || 0)),
          revision: nextRev,
          localUpdatedAt: t.updatedAt.slice(0, 64),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return { status: 'synced', newRevision: nextRev, syncedLocalUpdatedAt: t.updatedAt };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  if (item.entityType === 'collaborator') {
    const id = safeId(item.entityId);
    const path = `users/${userId}/collaborators/${id}`;
    if (item.operation === 'delete') {
      try {
        await deleteDoc(doc(db, 'users', userId, 'collaborators', id));
        return { status: 'deleted' };
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
    const c = snapshot.collaborators.find((x) => x.id === item.entityId);
    if (!c) return { status: 'skipped' };

    const ref = doc(db, 'users', userId, 'collaborators', id);
    try {
      const existingSnap = await getDoc(ref);
      const localRev = c.revision || 0;
      let nextRev = localRev + 1;
      if (existingSnap.exists()) {
        const remoteData = existingSnap.data();
        const remoteRev = typeof remoteData.revision === 'number' ? remoteData.revision : 0;
        if (
          hasSyncConflict({
            localUpdatedAt: c.updatedAt,
            localRevision: localRev,
            lastSyncedUpdatedAt: c.lastSyncedUpdatedAt || item.baseUpdatedAt,
            remoteLocalUpdatedAt: String(remoteData.localUpdatedAt || ''),
            remoteRevision: remoteRev,
            forceOverwrite,
          })
        ) {
          return {
            status: 'conflict',
            conflict: buildConflict(
              'collaborator',
              c.id,
              `عضو: ${c.name}`,
              c,
              parseRemoteCollaborator(remoteData),
              localRev,
              remoteRev,
            ),
          };
        }
        nextRev = Math.max(localRev, remoteRev) + 1;
        await updateDoc(ref, {
          name: c.name.slice(0, 140),
          email: (c.email || '').slice(0, 180),
          role: c.role,
          status: c.status,
          assignedCaseIds: JSON.stringify(c.assignedCaseIds || []).slice(0, 4000),
          revision: nextRev,
          localUpdatedAt: c.updatedAt.slice(0, 64),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id,
          ownerId: userId,
          name: c.name.slice(0, 140),
          email: (c.email || '').slice(0, 180),
          role: c.role,
          status: c.status,
          assignedCaseIds: JSON.stringify(c.assignedCaseIds || []).slice(0, 4000),
          revision: nextRev,
          localUpdatedAt: c.updatedAt.slice(0, 64),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return { status: 'synced', newRevision: nextRev, syncedLocalUpdatedAt: c.updatedAt };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  return { status: 'skipped' };
}

export async function pullCloudProfile(userId: string): Promise<LawyerProfile | null> {
  const path = `users/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    if (!snap.exists()) return null;
    return parseRemoteProfile(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function pullCloudCases(userId: string): Promise<CaseFile[]> {
  const path = `users/${userId}/cases`;
  try {
    const colRef = collection(db, 'users', userId, 'cases');
    const rawDocs = await fetchAllPages<DocumentData>(async (cursor) => {
      const q = cursor
        ? query(
            colRef,
            where('ownerId', '==', userId),
            orderBy(documentId()),
            startAfter(cursor),
            limit(PAGINATION_PAGE_SIZE),
          )
        : query(
            colRef,
            where('ownerId', '==', userId),
            orderBy(documentId()),
            limit(PAGINATION_PAGE_SIZE),
          );
      const snap = await getDocs(q);
      return { docs: snap.docs, items: snap.docs.map((d) => d.data()) };
    });

    const out: CaseFile[] = [];
    for (const data of rawDocs) {
      const parsed = await parseRemoteCase(userId, data);
      if (parsed) out.push(parsed);
    }
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function pullSubcollectionPaginated<T>(
  userId: string,
  subcollection: 'sessions' | 'forms' | 'templates' | 'collaborators',
  parser: (data: DocumentData) => T,
): Promise<T[]> {
  const path = `users/${userId}/${subcollection}`;
  try {
    const colRef = collection(db, 'users', userId, subcollection);
    return await fetchAllPages<T>(async (cursor) => {
      const q = cursor
        ? query(
            colRef,
            where('ownerId', '==', userId),
            orderBy(documentId()),
            startAfter(cursor),
            limit(PAGINATION_PAGE_SIZE),
          )
        : query(
            colRef,
            where('ownerId', '==', userId),
            orderBy(documentId()),
            limit(PAGINATION_PAGE_SIZE),
          );
      const snap = await getDocs(q);
      return { docs: snap.docs, items: snap.docs.map((d) => parser(d.data())) };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export const pullCloudSessions = (userId: string) =>
  pullSubcollectionPaginated(userId, 'sessions', parseRemoteSession);

export const pullCloudForms = (userId: string) =>
  pullSubcollectionPaginated(userId, 'forms', parseRemoteForm);

export const pullCloudTemplates = (userId: string) =>
  pullSubcollectionPaginated(userId, 'templates', parseRemoteTemplate);

export const pullCloudCollaborators = (userId: string) =>
  pullSubcollectionPaginated(userId, 'collaborators', parseRemoteCollaborator);

export interface CloudFullSnapshot {
  profile: LawyerProfile | null;
  cases: CaseFile[];
  sessions: CourtSession[];
  forms: LegalFormDraft[];
  templates: ExperienceTemplate[];
  collaborators: CollaboratorRecord[];
}

export async function pullAllCloudData(userId: string): Promise<CloudFullSnapshot> {
  const [profile, cases, sessions, forms, templates, collaborators] = await Promise.all([
    pullCloudProfile(userId),
    pullCloudCases(userId),
    pullCloudSessions(userId),
    pullCloudForms(userId),
    pullCloudTemplates(userId),
    pullCloudCollaborators(userId),
  ]);
  return { profile, cases, sessions, forms, templates, collaborators };
}

/**
 * Pure drift detector comparing local VaultSnapshot vs CloudFullSnapshot.
 */
export function computeDriftReport(
  local: VaultSnapshot,
  remote: CloudFullSnapshot,
): DriftReport {
  function compare<T extends { id: string; updatedAt: string }>(
    entityType: SyncEntityType,
    label: string,
    localList: T[],
    remoteList: T[],
  ): DriftEntitySummary {
    const localMap = new Map(localList.map((x) => [x.id, x]));
    const remoteMap = new Map(remoteList.map((x) => [x.id, x]));
    const missingLocallyIds: string[] = [];
    const missingRemotelyIds: string[] = [];
    const divergentIds: string[] = [];

    for (const [id, r] of remoteMap) {
      const l = localMap.get(id);
      if (!l) missingLocallyIds.push(id);
      else if (l.updatedAt !== r.updatedAt) divergentIds.push(id);
    }
    for (const id of localMap.keys()) {
      if (!remoteMap.has(id)) missingRemotelyIds.push(id);
    }

    return {
      entityType,
      label,
      localCount: localList.length,
      remoteCount: remoteList.length,
      missingLocallyIds,
      missingRemotelyIds,
      divergentIds,
    };
  }

  const entities: DriftEntitySummary[] = [
    compare('case', 'القضايا', local.cases, remote.cases),
    compare('session', 'الجلسات', local.sessions, remote.sessions),
    compare('form', 'مسودات النماذج', local.forms, remote.forms),
    compare('template', 'صيغ الخبرة', local.templates, remote.templates),
    compare('collaborator', 'المتعاونون', local.collaborators, remote.collaborators),
  ];

  const isInSync = entities.every(
    (e) =>
      e.missingLocallyIds.length === 0 &&
      e.missingRemotelyIds.length === 0 &&
      e.divergentIds.length === 0,
  );

  return {
    checkedAt: new Date().toISOString(),
    isInSync,
    entities,
  };
}
