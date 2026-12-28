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
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  deleteDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CaseFile,
  CollaboratorRecord,
  CourtSession,
  ExperienceTemplate,
  LawyerProfile,
  SyncQueueItem,
} from '../types/almizan';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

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
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on default-deny test doc still proves Firestore backend is reachable
    return true;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function safeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export async function pushSyncItem(
  userId: string,
  item: SyncQueueItem,
  sources: {
    profile: LawyerProfile;
    cases: CaseFile[];
    sessions: CourtSession[];
    templates: ExperienceTemplate[];
    collaborators: CollaboratorRecord[];
  },
): Promise<void> {
  if (item.entityType === 'profile') {
    const path = `users/${userId}`;
    try {
      await setDoc(doc(db, 'users', userId), {
        ownerId: userId,
        fullName: sources.profile.fullName.slice(0, 160) || 'محامي',
        barNumber: sources.profile.barNumber.slice(0, 64),
        barGrade: sources.profile.barGrade.slice(0, 80),
        phone: sources.profile.phone.slice(0, 40),
        officeAddress: sources.profile.officeAddress.slice(0, 300),
        whatsappSignature: sources.profile.whatsappSignature.slice(0, 200),
        localUpdatedAt: sources.profile.updatedAt.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    return;
  }

  if (item.entityType === 'case') {
    const id = safeId(item.entityId);
    const path = `users/${userId}/cases/${id}`;
    if (item.operation === 'delete') {
      try {
        await deleteDoc(doc(db, 'users', userId, 'cases', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
      return;
    }
    const c = sources.cases.find((x) => x.id === item.entityId);
    if (!c) return;
    const serialized = JSON.stringify(c);
    if (serialized.length > 179000) {
      throw new Error('حجم ملف القضية تجاوز الحد السحابي الآمن للمزامنة الفردية.');
    }
    try {
      await setDoc(doc(db, 'users', userId, 'cases', id), {
        id,
        ownerId: userId,
        caseNumber: c.caseNumber.slice(0, 64),
        caseYear: c.caseYear.slice(0, 8),
        caseType: c.caseType,
        courtName: (c.courtName || 'غير محددة').slice(0, 200),
        status: c.status,
        clientRole: (c.clientRole || '').slice(0, 80),
        subject: (c.subject || '').slice(0, 400),
        payload: serialized,
        localUpdatedAt: c.updatedAt.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    return;
  }

  if (item.entityType === 'session') {
    const id = safeId(item.entityId);
    const path = `users/${userId}/sessions/${id}`;
    if (item.operation === 'delete') {
      try {
        await deleteDoc(doc(db, 'users', userId, 'sessions', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
      return;
    }
    const s = sources.sessions.find((x) => x.id === item.entityId);
    if (!s) return;
    try {
      await setDoc(doc(db, 'users', userId, 'sessions', id), {
        id,
        ownerId: userId,
        caseId: safeId(s.caseId),
        date: s.date.slice(0, 32),
        time: (s.time || '').slice(0, 32),
        court: (s.court || '').slice(0, 200),
        hall: (s.hall || '').slice(0, 80),
        rollNumber: (s.rollNumber || '').slice(0, 40),
        decision: (s.decision || '').slice(0, 1200),
        nextDate: (s.nextDate || '').slice(0, 32),
        requiredAction: (s.requiredAction || '').slice(0, 1000),
        localUpdatedAt: s.updatedAt.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    return;
  }

  if (item.entityType === 'template') {
    const id = safeId(item.entityId);
    const path = `users/${userId}/templates/${id}`;
    if (item.operation === 'delete') {
      try {
        await deleteDoc(doc(db, 'users', userId, 'templates', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
      return;
    }
    const t = sources.templates.find((x) => x.id === item.entityId);
    if (!t) return;
    try {
      await setDoc(doc(db, 'users', userId, 'templates', id), {
        id,
        ownerId: userId,
        title: t.title.slice(0, 200),
        category: t.category.slice(0, 80),
        bodyRedacted: t.bodyRedacted.slice(0, 40000),
        legalBasis: (t.legalBasis || '').slice(0, 600),
        localUpdatedAt: t.updatedAt.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    return;
  }

  if (item.entityType === 'collaborator') {
    const id = safeId(item.entityId);
    const path = `users/${userId}/collaborators/${id}`;
    if (item.operation === 'delete') {
      try {
        await deleteDoc(doc(db, 'users', userId, 'collaborators', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
      return;
    }
    const c = sources.collaborators.find((x) => x.id === item.entityId);
    if (!c) return;
    try {
      await setDoc(doc(db, 'users', userId, 'collaborators', id), {
        id,
        ownerId: userId,
        name: c.name.slice(0, 140),
        email: (c.email || '').slice(0, 180),
        role: c.role,
        status: c.status,
        assignedCaseIds: JSON.stringify(c.assignedCaseIds).slice(0, 4000),
        localUpdatedAt: c.updatedAt.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function pullCloudCases(userId: string): Promise<CaseFile[]> {
  const path = `users/${userId}/cases`;
  try {
    const q = query(
      collection(db, 'users', userId, 'cases'),
      where('ownerId', '==', userId),
      limit(50),
    );
    const snap = await getDocs(q);
    const out: CaseFile[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data.payload === 'string') {
        try {
          const parsed = JSON.parse(data.payload) as CaseFile;
          out.push({ ...parsed, syncState: 'synced' });
        } catch {
          // ignore malformed payload
        }
      }
    });
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
