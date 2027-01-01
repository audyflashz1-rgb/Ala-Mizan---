import type {
  BackupRecord,
  CaseFile,
  CollaboratorRecord,
  CourtSession,
  ExperienceTemplate,
  LawyerProfile,
  LegalFormDraft,
  StorageHealth,
  SyncConflictRecord,
  SyncLogEntry,
  SyncQueueItem,
  VaultDocumentRecord,
  VaultMeta,
  VaultSnapshot,
} from '../types/almizan';
import type { LegislationUserState } from '../types/legislation';
import { DEFAULT_EGYPT_HOLIDAYS } from './legalEngine';
import {
  createEmptyLegislationUserState,
  normalizeLegislationUserState,
} from './legislationEngine';

export const DB_NAME = 'ala_mizan_vault_v1';
export const DB_VERSION = 3;
const LEGACY_STORE_KEY = 'ala_mizan_state_v1';
const PRE_MIGRATION_BACKUP_KEY = 'ala_mizan_pre_v2_backup';
const MAX_SYNC_LOG_ENTRIES = 200;
const MAX_BACKUP_HISTORY = 30;

export function stripLawyerHonorific(name: string): string {
  return (name || '')
    .trim()
    .replace(/^(?:الأستاذ|الاستاذ|أستاذ|استاذ|أ\.|أ\/)\s+/u, '')
    .replace(/^(?:الأستاذ|الاستاذ|أستاذ|استاذ|أ\.|أ\/)\s+/u, '')
    .trim();
}

export const DEFAULT_PROFILE: LawyerProfile = {
  fullName: '',
  barNumber: '',
  barGrade: 'المحامي',
  phone: '',
  officeAddress: '',
  whatsappSignature: '',
  customHolidays: DEFAULT_EGYPT_HOLIDAYS,
  backupReminderDays: 7,
  revision: 0,
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_VAULT_META: VaultMeta = {
  schemaVersion: DB_VERSION,
  backupReminderDays: 7,
  backupHistory: [],
};

export function createEmptyAngles(): Record<
  'claimant' | 'defense' | 'court',
  {
    perspective: 'claimant' | 'defense' | 'court';
    provenFacts: string;
    disputedFacts: string;
    strengths: string;
    weaknessesAndRisks: string;
    keyArgumentsOrRequests: string;
    missingOrToVerify: string;
    updatedAt: string;
  }
> {
  const now = new Date().toISOString();
  return {
    claimant: {
      perspective: 'claimant',
      provenFacts: '',
      disputedFacts: '',
      strengths: '',
      weaknessesAndRisks: '',
      keyArgumentsOrRequests: '',
      missingOrToVerify: '',
      updatedAt: now,
    },
    defense: {
      perspective: 'defense',
      provenFacts: '',
      disputedFacts: '',
      strengths: '',
      weaknessesAndRisks: '',
      keyArgumentsOrRequests: '',
      missingOrToVerify: '',
      updatedAt: now,
    },
    court: {
      perspective: 'court',
      provenFacts: '',
      disputedFacts: '',
      strengths: '',
      weaknessesAndRisks: '',
      keyArgumentsOrRequests: '',
      missingOrToVerify: '',
      updatedAt: now,
    },
  };
}

export function createInitialSnapshot(): VaultSnapshot {
  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    profile: DEFAULT_PROFILE,
    cases: [],
    sessions: [],
    forms: [],
    templates: [],
    collaborators: [],
    documents: [],
    legislationState: createEmptyLegislationUserState(),
  };
}

/**
 * Optional clearly labelled training/demonstration case so the lawyer can explore
 * all features immediately — NEVER loaded silently without explicit user click.
 */
export function buildSampleData(): {
  sampleCase: CaseFile;
  sampleSession: CourtSession;
  sampleTemplate: ExperienceTemplate;
} {
  const now = new Date().toISOString();
  const caseId = 'case_demo_1542';
  const sampleCase: CaseFile = {
    id: caseId,
    caseNumber: '1542',
    caseYear: '2026',
    caseType: 'civil',
    courtName: 'محكمة جنوب القاهرة الابتدائية',
    circuit: 'الدائرة 12 مدني كلي',
    clientRole: 'مدعى عليه',
    subject: 'مطالبة مالية بقيمة عقد توريد مع نزاع حول محاضر التسليم (ملف تدريبي للعرض)',
    stage: 'مرحلة تبادل المذكرات والمستندات',
    claimValueEgp: 265000,
    filingDate: '2026-09-14',
    status: 'active',
    syncState: 'local',
    isSample: true,
    revision: 0,
    parties: [
      {
        id: 'p_demo_1',
        name: 'شركة النيل للتجارة والتوريد',
        nationalId: '',
        role: 'claimant',
        phone: '',
        address: 'القاهرة — بيانات تدريبية',
        notes: 'المدعي — يطالب ببقية قيمة التوريد',
      },
      {
        id: 'p_demo_2',
        name: 'محمود عبد الرحمن حسن',
        nationalId: '',
        role: 'defendant',
        phone: '01000000000',
        address: 'المعادي، القاهرة — بيانات تدريبية',
        notes: 'الموكل — يدفع بعدم مطابقة جزء من البضاعة',
      },
    ],
    timeline: [
      {
        id: 't_demo_1',
        date: '2026-09-14',
        title: 'قيد صحيفة الدعوى',
        description: 'إيداع الصحيفة بقيمة مطالبة 265,000 ج.م — اختصاص ابتدائي وفق القانون 157 لسنة 2024.',
        kind: 'filing',
      },
      {
        id: 't_demo_2',
        date: '2026-11-22',
        title: 'جلسة أولى — تأجيل للاطلاع',
        description: 'تأجلت الجلسة للمستندات والرد بمذكرة دفاع.',
        kind: 'decision',
      },
    ],
    nodes: [
      {
        id: 'n_demo_fact_1',
        kind: 'fact',
        title: 'الادعاء بتسليم كامل الكمية المتعاقد عليها',
        content: 'يزعم المدعي أنه سلّم 100 وحدة كاملة في تاريخ 10/06/2026.',
        sourceRef: 'صحيفة الدعوى — ص 2 بند 3 (بيان تدريبي)',
        epistemicKind: 'extracted',
        verification: 'requires_review',
        createdAt: now,
      },
      {
        id: 'n_demo_doc_1',
        kind: 'document',
        title: 'محضر الاستلام المبدئي المؤرّخ 10/06/2026',
        content: 'يثبت استلام 70 وحدة فقط وتأجيل 30 وحدة لحين استبدال العيوب الظاهرة.',
        sourceRef: 'حافظة المدعى عليه — مستند 1 (بيان تدريبي)',
        epistemicKind: 'extracted',
        verification: 'confirmed',
        createdAt: now,
      },
      {
        id: 'n_demo_statute_1',
        kind: 'statute',
        title: 'الاختصاص القيمي — القانون 157 لسنة 2024',
        content: 'تختص المحكمة الابتدائية بالدعاوى المدنية والتجارية التي تجاوز قيمتها 200,000 ج.م اعتباراً من 1 أكتوبر 2024.',
        sourceRef: 'تعديل قانون المرافعات رقم 13 لسنة 1968 بالقانون 157 لسنة 2024',
        epistemicKind: 'extracted',
        verification: 'confirmed',
        createdAt: now,
      },
      {
        id: 'n_demo_def_1',
        kind: 'defense',
        title: 'الدفع بعدم تنفيذ الالتزام المقابل وبراءة الذمة جزئياً',
        content: 'انخفاض المستحق الفعلي تبعاً لنقص التسليم المثبت بمحضر الفحص.',
        sourceRef: 'تحليل دفاع أولي — يتطلب مراجعة العقد الأصلي قبل الجلسة',
        epistemicKind: 'analysis',
        verification: 'requires_review',
        createdAt: now,
      },
    ],
    links: [
      {
        id: 'l_demo_1',
        fromNodeId: 'n_demo_doc_1',
        toNodeId: 'n_demo_fact_1',
        relation: 'contradicts',
        note: 'فارق كمي (70 مقابل 100 وحدة)',
      },
      {
        id: 'l_demo_2',
        fromNodeId: 'n_demo_def_1',
        toNodeId: 'n_demo_doc_1',
        relation: 'grounds',
        note: 'يبني الدفاع على محضر الاستلام الفعلي',
      },
    ],
    angles: {
      claimant: {
        perspective: 'claimant',
        provenFacts: 'وجود عقد توريد موقع بين الطرفين.',
        disputedFacts: 'إتمام تسليم كامل الـ 100 وحدة وعدم وجود عيوب.',
        strengths: 'مطالبة مستندة لعقد مكتوب.',
        weaknessesAndRisks: 'غياب توقيع استلام نهائي للـ 30 وحدة المتبقية.',
        keyArgumentsOrRequests: 'إلزام المدعى عليه بباقي الثمن والفوائد القانونية (تُراجع النسبة والمادة).',
        missingOrToVerify: 'أصل إذن الصرف وفاتورة الضريبة المختومة.',
        updatedAt: now,
      },
      defense: {
        perspective: 'defense',
        provenFacts: 'استلام 70 وحدة فقط وفق المحضر المبدئي.',
        disputedFacts: 'استحقاق كامل المبلغ المطلوب.',
        strengths: 'مستند موقع يثبت نقص التسليم.',
        weaknessesAndRisks: 'يلزم التحقق من عدم انقضاء مدة الإخطار بالعيب المحددة في العقد.',
        keyArgumentsOrRequests: 'رفض الشق الزائد عن المسلم فعلياً واحتياطياً ندب خبير حسابي/فني.',
        missingOrToVerify: 'مراجعة شرط التحكيم أو بند الإخطار الزمني داخل العقد الأصلي.',
        updatedAt: now,
      },
      court: {
        perspective: 'court',
        provenFacts: 'الاختصاص القيمي ينعقد للمحكمة الابتدائية (القيمة 265,000 > 200,000 ج.م).',
        disputedFacts: 'كمية التسليم الفعلية وحالة الوحدات محل الاعتراض.',
        strengths: 'وضوح المستند الأولي للتسليم الجزئي.',
        weaknessesAndRisks: 'تضارب رواية الصحيفة مع محضر الاستلام يحتاج فحصاً فنياً أو مستندياً حاسماً.',
        keyArgumentsOrRequests: 'الوقائع بحاجة لإثبات فني أو استكمال أصول المستندات من الطرفين.',
        missingOrToVerify: 'مطابقة أصول الفواتير والتوكيلات وصحة الإعلان.',
        updatedAt: now,
      },
    },
    createdAt: now,
    updatedAt: now,
  };

  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 5);
  const nextIso = nextWeek.toISOString().slice(0, 10);

  const sampleSession: CourtSession = {
    id: 'sess_demo_1',
    caseId,
    date: nextIso,
    time: '09:30',
    court: 'محكمة جنوب القاهرة الابتدائية',
    hall: 'قاعة 4 — الدور الثاني',
    rollNumber: '17',
    decision: 'تأجلت للاطلاع وتقديم حافظة مستندات ومذكرة رد.',
    nextDate: '',
    requiredAction: 'تجهيز أصل محضر الاستلام ومذكرة الدفاع مع مراجعة المحامي قبل الجلسة.',
    appealNote: 'الدعوى لم يصدر فيها حكم نهائي بعد.',
    syncState: 'local',
    revision: 0,
    createdAt: now,
    updatedAt: now,
  };

  const sampleTemplate: ExperienceTemplate = {
    id: 'tpl_demo_1',
    title: 'صيغة دفع بعدم تنفيذ الالتزام المقابل (منزوعة البيانات)',
    category: 'مدني وتجاري',
    bodyRedacted:
      'يلتمس الدفاع عن [الطرف #1 — محجوب] القضاء برفض المطالبة فيما يجاوز المسلم فعلياً، حيث إن الثابت من محضر الاستلام المؤرخ [تاريخ] عدم استكمال [الطرف #2 — محجوب] لالتزامه بالتسليم الكامل، ومن ثم يحق الامتناع عن الوفاء بما يقابل الجزء غير المنفذ.',
    legalBasis: 'المادة 161 من القانون المدني المصري رقم 131 لسنة 1948 (الدفع بعدم التنفيذ في العقود الملزمة للجانبين).',
    redactionCount: 2,
    syncState: 'local',
    revision: 0,
    createdAt: now,
    updatedAt: now,
  };

  return { sampleCase, sampleSession, sampleTemplate };
}

export interface PersistedLocalState {
  snapshot: VaultSnapshot;
  syncQueue: SyncQueueItem[];
  syncLog: SyncLogEntry[];
  conflicts: SyncConflictRecord[];
  meta: VaultMeta;
}

export interface SaveResult {
  ok: boolean;
  savedAt: string;
  error?: string;
  isQuotaExceeded?: boolean;
}

const V2_STORES = [
  'cases',
  'sessions',
  'forms',
  'templates',
  'collaborators',
  'documents',
  'syncQueue',
  'syncLog',
  'conflicts',
  'meta',
] as const;

const DOCUMENT_BLOBS_STORE = 'documentBlobs';

export function normalizeSnapshot(input?: Partial<VaultSnapshot> | null): VaultSnapshot {
  const base = createInitialSnapshot();
  if (!input) return base;
  const profile: LawyerProfile = {
    ...DEFAULT_PROFILE,
    ...(input.profile || {}),
    customHolidays:
      Array.isArray(input.profile?.customHolidays) && input.profile.customHolidays.length > 0
        ? input.profile.customHolidays
        : DEFAULT_EGYPT_HOLIDAYS,
    customMisdemeanorTypes: Array.isArray(input.profile?.customMisdemeanorTypes)
      ? input.profile.customMisdemeanorTypes.filter((x): x is string => typeof x === 'string')
      : [],
    customFelonyTypes: Array.isArray(input.profile?.customFelonyTypes)
      ? input.profile.customFelonyTypes.filter((x): x is string => typeof x === 'string')
      : [],
    customViolationTypes: Array.isArray(input.profile?.customViolationTypes)
      ? input.profile.customViolationTypes.filter((x): x is string => typeof x === 'string')
      : [],
    backupReminderDays:
      typeof input.profile?.backupReminderDays === 'number' && input.profile.backupReminderDays >= 1
        ? input.profile.backupReminderDays
        : 7,
    revision: typeof input.profile?.revision === 'number' ? input.profile.revision : 0,
  };
  return {
    version: 3,
    exportedAt: input.exportedAt || base.exportedAt,
    profile,
    cases: Array.isArray(input.cases) ? input.cases : [],
    sessions: Array.isArray(input.sessions) ? input.sessions : [],
    forms: Array.isArray(input.forms) ? input.forms : [],
    templates: Array.isArray(input.templates) ? input.templates : [],
    collaborators: Array.isArray(input.collaborators) ? input.collaborators : [],
    documents: Array.isArray(input.documents) ? input.documents : [],
    legislationState: normalizeLegislationUserState(input.legislationState),
  };
}

/**
 * Pure deterministic migration helper (v1 single-blob -> v2 normalized state)
 * Preserves every existing entity, field, and sync queue record intact.
 */
export function migrateLegacyV1State(legacy: {
  snapshot?: Partial<VaultSnapshot>;
  syncQueue?: SyncQueueItem[];
  syncLog?: SyncLogEntry[];
  conflicts?: SyncConflictRecord[];
  meta?: Partial<VaultMeta>;
}): PersistedLocalState {
  const normalizedSnapshot = normalizeSnapshot(legacy.snapshot);
  const meta: VaultMeta = {
    ...DEFAULT_VAULT_META,
    ...(legacy.meta || {}),
    schemaVersion: DB_VERSION,
    backupReminderDays: normalizedSnapshot.profile.backupReminderDays || 7,
    backupHistory: Array.isArray(legacy.meta?.backupHistory)
      ? legacy.meta.backupHistory.slice(0, MAX_BACKUP_HISTORY)
      : [],
  };
  return {
    snapshot: normalizedSnapshot,
    syncQueue: Array.isArray(legacy.syncQueue) ? legacy.syncQueue : [],
    syncLog: Array.isArray(legacy.syncLog)
      ? legacy.syncLog.slice(0, MAX_SYNC_LOG_ENTRIES)
      : [],
    conflicts: Array.isArray(legacy.conflicts) ? legacy.conflicts : [],
    meta,
  };
}

function openVaultDB(): Promise<{ db: IDBDatabase | null; error?: string }> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve({ db: null, error: 'متصفحك لا يدعم قاعدة البيانات المحلية IndexedDB.' });
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        // Preserve legacy kv store untouched for pre-migration safety backups
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
        for (const storeName of V2_STORES) {
          if (!db.objectStoreNames.contains(storeName)) {
            if (storeName === 'meta') {
              db.createObjectStore(storeName);
            } else {
              db.createObjectStore(storeName, { keyPath: 'id' });
            }
          }
        }
        if (!db.objectStoreNames.contains(DOCUMENT_BLOBS_STORE)) {
          const blobStore = db.createObjectStore(DOCUMENT_BLOBS_STORE, { keyPath: 'versionId' });
          blobStore.createIndex('documentId', 'documentId', { unique: false });
        }
      };
      req.onsuccess = () => resolve({ db: req.result });
      req.onerror = () =>
        resolve({
          db: null,
          error: req.error?.message || 'تعذّر فتح قاعدة البيانات المحلية IndexedDB.',
        });
      req.onblocked = () =>
        resolve({
          db: null,
          error: 'قاعدة البيانات المحلية قيد الاستخدام في نافذة أخرى — أعد تحميل الصفحة.',
        });
    } catch (err) {
      resolve({
        db: null,
        error: err instanceof Error ? err.message : 'خطأ غير متوقع عند فتح التخزين المحلي.',
      });
    }
  });
}

function readAllFromStore<T>(store: IDBObjectStore): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function readKey<T>(store: IDBObjectStore, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function syncStoreContents<T extends { id: string }>(store: IDBObjectStore, items: T[]): void {
  store.clear();
  for (const item of items) {
    if (item && typeof item.id === 'string' && item.id.length > 0) {
      store.put(item);
    }
  }
}

export async function loadLocalState(): Promise<{
  state: PersistedLocalState;
  migratedFrom?: 'v1_idb' | 'legacy_localstorage';
  loadError?: string;
}> {
  const emptyState: PersistedLocalState = {
    snapshot: createInitialSnapshot(),
    syncQueue: [],
    syncLog: [],
    conflicts: [],
    meta: { ...DEFAULT_VAULT_META },
  };

  const { db, error } = await openVaultDB();
  if (!db) {
    // Only attempt read-only legacy recovery if IndexedDB itself is unavailable
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LEGACY_STORE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedLocalState>;
        if (parsed?.snapshot) {
          return {
            state: migrateLegacyV1State(parsed),
            migratedFrom: 'legacy_localstorage',
            loadError: error,
          };
        }
      }
    } catch {
      // ignore read errors
    }
    return { state: emptyState, loadError: error };
  }

  try {
    // Check if v2/v3 meta exists
    const readTx = db.transaction(['meta', 'kv', 'cases', 'sessions', 'forms', 'templates', 'collaborators', 'documents', 'syncQueue', 'syncLog', 'conflicts'], 'readonly');
    const [
      metaRec,
      profileRec,
      legislationRec,
      cases,
      sessions,
      forms,
      templates,
      collaborators,
      documents,
      syncQueue,
      syncLog,
      conflicts,
      legacyBlob,
    ] = await Promise.all([
      readKey<VaultMeta>(readTx.objectStore('meta'), 'vaultMeta'),
      readKey<LawyerProfile>(readTx.objectStore('meta'), 'profile'),
      readKey<LegislationUserState>(readTx.objectStore('meta'), 'legislationState'),
      readAllFromStore<CaseFile>(readTx.objectStore('cases')),
      readAllFromStore<CourtSession>(readTx.objectStore('sessions')),
      readAllFromStore<LegalFormDraft>(readTx.objectStore('forms')),
      readAllFromStore<ExperienceTemplate>(readTx.objectStore('templates')),
      readAllFromStore<CollaboratorRecord>(readTx.objectStore('collaborators')),
      readAllFromStore<VaultDocumentRecord>(readTx.objectStore('documents')),
      readAllFromStore<SyncQueueItem>(readTx.objectStore('syncQueue')),
      readAllFromStore<SyncLogEntry>(readTx.objectStore('syncLog')),
      readAllFromStore<SyncConflictRecord>(readTx.objectStore('conflicts')),
      readKey<Partial<PersistedLocalState>>(readTx.objectStore('kv'), LEGACY_STORE_KEY),
    ]);

    const hasV2Data = Boolean(
      metaRec ||
        profileRec ||
        legislationRec ||
        cases.length > 0 ||
        sessions.length > 0 ||
        forms.length > 0 ||
        templates.length > 0 ||
        collaborators.length > 0 ||
        documents.length > 0,
    );

    if (hasV2Data) {
      db.close();
      return {
        state: {
          snapshot: normalizeSnapshot({
            version: 3,
            exportedAt: new Date().toISOString(),
            profile: profileRec || DEFAULT_PROFILE,
            cases,
            sessions,
            forms,
            templates,
            collaborators,
            documents,
            legislationState: normalizeLegislationUserState(legislationRec),
          }),
          syncQueue: syncQueue.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
          syncLog: syncLog.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, MAX_SYNC_LOG_ENTRIES),
          conflicts,
          meta: {
            ...DEFAULT_VAULT_META,
            ...(metaRec || {}),
            schemaVersion: DB_VERSION,
          },
        },
      };
    }

    // Safe v1 -> v2 upgrade: freeze pre-migration snapshot first, never delete legacy kv blob
    if (legacyBlob && legacyBlob.snapshot) {
      const migrated = migrateLegacyV1State(legacyBlob);
      migrated.syncLog = appendSyncLog(migrated.syncLog, {
        level: 'info',
        action: 'db_migration',
        message: `تمت ترقية الخزنة المحلية بأمان إلى الإصدار ${DB_VERSION} (${migrated.snapshot.cases.length} قضية، ${migrated.snapshot.sessions.length} جلسة، ${migrated.snapshot.forms.length} مسودة) مع حفظ نسخة أمان داخلية.`,
      });
      // Save pre-migration snapshot inside kv store
      await new Promise<void>((resolve, reject) => {
        const migTx = db.transaction(['kv', ...V2_STORES], 'readwrite');
        migTx.objectStore('kv').put(
          { savedAt: new Date().toISOString(), reason: 'pre_v2_migration', data: legacyBlob },
          PRE_MIGRATION_BACKUP_KEY,
        );
        migTx.objectStore('meta').put(migrated.snapshot.profile, 'profile');
        migTx.objectStore('meta').put(migrated.meta, 'vaultMeta');
        syncStoreContents(migTx.objectStore('cases'), migrated.snapshot.cases);
        syncStoreContents(migTx.objectStore('sessions'), migrated.snapshot.sessions);
        syncStoreContents(migTx.objectStore('forms'), migrated.snapshot.forms);
        syncStoreContents(migTx.objectStore('templates'), migrated.snapshot.templates);
        syncStoreContents(migTx.objectStore('collaborators'), migrated.snapshot.collaborators);
        syncStoreContents(migTx.objectStore('documents'), migrated.snapshot.documents || []);
        syncStoreContents(migTx.objectStore('syncQueue'), migrated.syncQueue);
        syncStoreContents(migTx.objectStore('syncLog'), migrated.syncLog);
        syncStoreContents(migTx.objectStore('conflicts'), migrated.conflicts);
        migTx.oncomplete = () => resolve();
        migTx.onerror = () => reject(migTx.error);
      });
      db.close();
      return { state: migrated, migratedFrom: 'v1_idb' };
    }

    db.close();

    // One-time legacy localStorage recovery if IndexedDB is completely blank
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LEGACY_STORE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedLocalState>;
        if (parsed?.snapshot) {
          const migrated = migrateLegacyV1State(parsed);
          migrated.syncLog = appendSyncLog(migrated.syncLog, {
            level: 'info',
            action: 'legacy_recovery',
            message: 'تم استرداد بيانات قديمة من localStorage وترحيلها بأمان إلى IndexedDB.',
          });
          await saveLocalState(migrated);
          return { state: migrated, migratedFrom: 'legacy_localstorage' };
        }
      }
    } catch {
      // ignore legacy parse error
    }

    return { state: emptyState };
  } catch (err) {
    db.close();
    return {
      state: emptyState,
      loadError: err instanceof Error ? err.message : 'تعذّر قراءة الخزنة المحلية.',
    };
  }
}

export async function saveLocalState(state: PersistedLocalState): Promise<SaveResult> {
  const savedAt = new Date().toISOString();
  const { db, error } = await openVaultDB();
  if (!db) {
    return {
      ok: false,
      savedAt,
      error: error || 'تعذّر الوصول إلى قاعدة البيانات المحلية — لم يتم حفظ التعديل.',
      isQuotaExceeded: false,
    };
  }

  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([...V2_STORES], 'readwrite');
      tx.objectStore('meta').put(state.snapshot.profile, 'profile');
      tx.objectStore('meta').put(
        normalizeLegislationUserState(state.snapshot.legislationState),
        'legislationState',
      );
      tx.objectStore('meta').put(
        { ...state.meta, schemaVersion: DB_VERSION },
        'vaultMeta',
      );
      syncStoreContents(tx.objectStore('cases'), state.snapshot.cases);
      syncStoreContents(tx.objectStore('sessions'), state.snapshot.sessions);
      syncStoreContents(tx.objectStore('forms'), state.snapshot.forms);
      syncStoreContents(tx.objectStore('templates'), state.snapshot.templates);
      syncStoreContents(tx.objectStore('collaborators'), state.snapshot.collaborators);
      syncStoreContents(tx.objectStore('documents'), state.snapshot.documents || []);
      syncStoreContents(tx.objectStore('syncQueue'), state.syncQueue.slice(0, 300));
      syncStoreContents(tx.objectStore('syncLog'), state.syncLog.slice(0, MAX_SYNC_LOG_ENTRIES));
      syncStoreContents(tx.objectStore('conflicts'), state.conflicts);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('فشلت معاملة الحفظ في IndexedDB'));
      tx.onabort = () => reject(tx.error || new Error('تم إلغاء عملية الحفظ بسبب خطأ أو امتلاء الذاكرة'));
    });
    db.close();
    return { ok: true, savedAt };
  } catch (err) {
    db.close();
    const domErr = err as { name?: string; message?: string };
    const isQuotaExceeded =
      domErr?.name === 'QuotaExceededError' ||
      String(domErr?.message || '').toLowerCase().includes('quota');
    return {
      ok: false,
      savedAt,
      isQuotaExceeded,
      error: isQuotaExceeded
        ? 'مساحة التخزين على الجهاز ممتلئة! لم يتم حفظ التعديل الأخير — احفظ نسخة احتياطية مشفّرة فوراً وفرّغ مساحة.'
        : domErr?.message || 'فشل الحفظ المحلي في IndexedDB — راجع مساحة الجهاز.',
    };
  }
}

export async function savePreRestoreSafetySnapshot(state: PersistedLocalState): Promise<SaveResult> {
  const savedAt = new Date().toISOString();
  const { db, error } = await openVaultDB();
  if (!db) {
    return { ok: false, savedAt, error: error || 'تعذّر حفظ لقطة الأمان الداخلية.' };
  }
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(
        { savedAt, reason: 'pre_restore_safety', data: state },
        'ala_mizan_pre_restore_safety',
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return { ok: true, savedAt };
  } catch (err) {
    db.close();
    return {
      ok: false,
      savedAt,
      error: err instanceof Error ? err.message : 'تعذّر حفظ لقطة الأمان قبل الاستعادة.',
    };
  }
}

export async function clearAllLocalDataSafely(): Promise<SaveResult> {
  const savedAt = new Date().toISOString();
  const { db, error } = await openVaultDB();
  if (!db) return { ok: false, savedAt, error: error || 'تعذّر فتح القاعدة المحلية.' };
  try {
    await new Promise<void>((resolve, reject) => {
      const allStores = [...V2_STORES, DOCUMENT_BLOBS_STORE];
      const tx = db.transaction(allStores, 'readwrite');
      for (const name of allStores) {
        tx.objectStore(name).clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return { ok: true, savedAt };
  } catch (err) {
    db.close();
    return {
      ok: false,
      savedAt,
      error: err instanceof Error ? err.message : 'تعذّر مسح التخزين المحلي.',
    };
  }
}

export interface StoredDocumentBlob {
  versionId: string;
  documentId: string;
  blob: Blob;
  mimeType: string;
  sizeBytes: number;
  savedAt: string;
}

export async function saveDocumentBlob(
  versionId: string,
  documentId: string,
  blob: Blob,
): Promise<SaveResult> {
  const savedAt = new Date().toISOString();
  const { db, error } = await openVaultDB();
  if (!db) {
    return { ok: false, savedAt, error: error || 'تعذّر فتح خزينة الملفات المحلية.' };
  }
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DOCUMENT_BLOBS_STORE, 'readwrite');
      const entry: StoredDocumentBlob = {
        versionId,
        documentId,
        blob,
        mimeType: blob.type || 'application/octet-stream',
        sizeBytes: blob.size,
        savedAt,
      };
      tx.objectStore(DOCUMENT_BLOBS_STORE).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('فشل حفظ الملف المحلي.'));
      tx.onabort = () => reject(tx.error || new Error('أُلغي حفظ الملف — قد تكون المساحة ممتلئة.'));
    });
    db.close();
    return { ok: true, savedAt };
  } catch (err) {
    db.close();
    const domErr = err as { name?: string; message?: string };
    const isQuotaExceeded =
      domErr?.name === 'QuotaExceededError' ||
      String(domErr?.message || '').toLowerCase().includes('quota');
    return {
      ok: false,
      savedAt,
      isQuotaExceeded,
      error: isQuotaExceeded
        ? 'مساحة الجهاز ممتلئة — تعذّر حفظ ملف المستند محلياً. فرّغ مساحة ثم أعد المحاولة.'
        : domErr?.message || 'تعذّر حفظ الملف في الخزينة المحلية.',
    };
  }
}

export async function loadDocumentBlob(versionId: string): Promise<StoredDocumentBlob | null> {
  const { db } = await openVaultDB();
  if (!db) return null;
  try {
    const rec = await new Promise<StoredDocumentBlob | undefined>((resolve, reject) => {
      const tx = db.transaction(DOCUMENT_BLOBS_STORE, 'readonly');
      const req = tx.objectStore(DOCUMENT_BLOBS_STORE).get(versionId);
      req.onsuccess = () => resolve(req.result as StoredDocumentBlob | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rec || null;
  } catch {
    db.close();
    return null;
  }
}

export async function deleteDocumentBlobsForDocument(documentId: string): Promise<void> {
  const { db } = await openVaultDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DOCUMENT_BLOBS_STORE, 'readwrite');
      const store = tx.objectStore(DOCUMENT_BLOBS_STORE);
      const index = store.index('documentId');
      const req = index.getAllKeys(documentId);
      req.onsuccess = () => {
        for (const key of req.result || []) {
          store.delete(key);
        }
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    db.close();
  }
}

export async function getTotalDocumentBlobsBytes(): Promise<{ count: number; totalBytes: number }> {
  const { db } = await openVaultDB();
  if (!db) return { count: 0, totalBytes: 0 };
  try {
    const rows = await new Promise<StoredDocumentBlob[]>((resolve, reject) => {
      const tx = db.transaction(DOCUMENT_BLOBS_STORE, 'readonly');
      const req = tx.objectStore(DOCUMENT_BLOBS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredDocumentBlob[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return {
      count: rows.length,
      totalBytes: rows.reduce((sum, r) => sum + (r.sizeBytes || 0), 0),
    };
  } catch {
    db.close();
    return { count: 0, totalBytes: 0 };
  }
}

export async function requestPersistentStorage(): Promise<{ supported: boolean; persisted: boolean }> {
  if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.persist !== 'function') {
    return { supported: false, persisted: false };
  }
  try {
    const already =
      typeof navigator.storage.persisted === 'function' ? await navigator.storage.persisted() : false;
    if (already) return { supported: true, persisted: true };
    const granted = await navigator.storage.persist();
    return { supported: true, persisted: granted };
  } catch {
    return { supported: true, persisted: false };
  }
}

export async function checkStorageHealth(lastSaveError?: string): Promise<StorageHealth> {
  const now = new Date().toISOString();
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return {
      supported: false,
      persisted: false,
      usageBytes: 0,
      quotaBytes: 0,
      usagePercent: 0,
      status: lastSaveError ? 'critical' : 'unknown',
      lastCheckedAt: now,
      lastSaveError,
    };
  }
  try {
    const [estimate, persisted] = await Promise.all([
      typeof navigator.storage.estimate === 'function'
        ? navigator.storage.estimate()
        : Promise.resolve({ usage: 0, quota: 0 }),
      typeof navigator.storage.persisted === 'function'
        ? navigator.storage.persisted()
        : Promise.resolve(false),
    ]);
    const usageBytes = estimate.usage || 0;
    const quotaBytes = estimate.quota || 0;
    const usagePercent = quotaBytes > 0 ? Math.min(100, (usageBytes / quotaBytes) * 100) : 0;
    let status: StorageHealth['status'] = 'healthy';
    if (lastSaveError || usagePercent >= 90) status = 'critical';
    else if (usagePercent >= 75 || !persisted) status = 'warning';
    return {
      supported: true,
      persisted,
      usageBytes,
      quotaBytes,
      usagePercent,
      status,
      lastCheckedAt: now,
      lastSaveError,
    };
  } catch {
    return {
      supported: true,
      persisted: false,
      usageBytes: 0,
      quotaBytes: 0,
      usagePercent: 0,
      status: lastSaveError ? 'critical' : 'unknown',
      lastCheckedAt: now,
      lastSaveError,
    };
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 بايت';
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} ميجابايت`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} جيجابايت`;
}

export function appendSyncLog(
  current: SyncLogEntry[],
  entry: Omit<SyncLogEntry, 'id' | 'timestamp'>,
): SyncLogEntry[] {
  const next: SyncLogEntry = {
    id: uid('log'),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  return [next, ...current].slice(0, MAX_SYNC_LOG_ENTRIES);
}

export function addBackupRecord(history: BackupRecord[], record: BackupRecord): BackupRecord[] {
  return [record, ...history].slice(0, MAX_BACKUP_HISTORY);
}

export function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function upsertCollaboratorRecord(
  name: string,
  email: string,
  role: 'partner' | 'trainee',
  assignedCaseIds: string[],
): CollaboratorRecord {
  const now = new Date().toISOString();
  return {
    id: uid('collab'),
    name,
    email,
    role,
    status: 'active',
    assignedCaseIds,
    syncState: 'pending',
    revision: 0,
    createdAt: now,
    updatedAt: now,
  };
}
