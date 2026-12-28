import type {
  AngleAnalysis,
  AnglePerspective,
  CaseFile,
  CollaboratorRecord,
  CourtSession,
  ExperienceTemplate,
  LawyerProfile,
  LegalFormDraft,
  SyncQueueItem,
  VaultSnapshot,
} from '../types/almizan';
import { DEFAULT_EGYPT_HOLIDAYS } from './legalEngine';

const DB_NAME = 'ala_mizan_vault_v1';
const DB_VERSION = 1;
const STORE_KEY = 'ala_mizan_state_v1';

export const DEFAULT_PROFILE: LawyerProfile = {
  fullName: 'الأستاذ محمد زكريا السيد',
  barNumber: '',
  barGrade: 'المحامي',
  phone: '',
  officeAddress: '',
  whatsappSignature: 'مع خالص التقدير — مكتب الأستاذ محمد زكريا السيد المحامي (آل ميزان)',
  customHolidays: DEFAULT_EGYPT_HOLIDAYS,
  updatedAt: new Date().toISOString(),
};

export function createEmptyAngles(): Record<AnglePerspective, AngleAnalysis> {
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
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: DEFAULT_PROFILE,
    cases: [],
    sessions: [],
    forms: [],
    templates: [],
    collaborators: [],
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
    createdAt: now,
    updatedAt: now,
  };

  const sampleTemplate: ExperienceTemplate = {
    id: 'tpl_demo_1',
    title: 'صيغة دفع بعدم تنفيذ الالتزام المقابل (منزوعة البيانات)',
    category: 'مدني وتجاري',
    bodyRedacted:
      'يلتمس الدفاع عن [الطرف #1 — محجوب] القضاء برفض المطالبة فيما يجاوز المسلم فعلياً، حيث إن الثابت من محضر الاستلام المؤرخ [تاريخ] عدم استكمال [الطرف #2 — محجوب] لالتزامه بالتسليم الكامل، ومن ثم يحق الامتناع عن الوفاء بما يقابل الجزء غير المنفذ.',
    legalBasis: 'تُراجع المواد الحاكمة لعقد البيع/التوريد والدفع بعدم التنفيذ في القانون المدني المصري قبل الإيداع.',
    redactionCount: 2,
    syncState: 'local',
    createdAt: now,
    updatedAt: now,
  };

  return { sampleCase, sampleSession, sampleTemplate };
}

function openVaultDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export interface PersistedLocalState {
  snapshot: VaultSnapshot;
  syncQueue: SyncQueueItem[];
}

export async function loadLocalState(): Promise<PersistedLocalState> {
  const fallback: PersistedLocalState = {
    snapshot: createInitialSnapshot(),
    syncQueue: [],
  };

  const db = await openVaultDB();
  if (db) {
    try {
      const data = await new Promise<PersistedLocalState | undefined>((resolve) => {
        const tx = db.transaction('kv', 'readonly');
        const req = tx.objectStore('kv').get(STORE_KEY);
        req.onsuccess = () => resolve(req.result as PersistedLocalState | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (data && data.snapshot) {
        return {
          snapshot: {
            ...createInitialSnapshot(),
            ...data.snapshot,
            profile: {
              ...DEFAULT_PROFILE,
              ...(data.snapshot.profile || {}),
              customHolidays:
                data.snapshot.profile?.customHolidays?.length
                  ? data.snapshot.profile.customHolidays
                  : DEFAULT_EGYPT_HOLIDAYS,
            },
          },
          syncQueue: Array.isArray(data.syncQueue) ? data.syncQueue : [],
        };
      }
    } catch {
      // fall through to localStorage
    }
  }

  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedLocalState;
      if (parsed?.snapshot) return parsed;
    }
  } catch {
    // ignore storage errors
  }

  return fallback;
}

export async function saveLocalState(state: PersistedLocalState): Promise<void> {
  const db = await openVaultDB();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(state, STORE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    } catch {
      // fallback below
    }
  }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // quota full or unavailable
  }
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
    createdAt: now,
    updatedAt: now,
  };
}
