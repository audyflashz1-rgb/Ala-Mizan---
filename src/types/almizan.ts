import type { LegislationUserState } from './legislation';

export type CaseType =
  | 'misdemeanor'
  | 'felony'
  | 'violation'
  | 'criminal' // legacy backward-compatibility for previously saved records
  | 'civil'
  | 'family'
  | 'admin'
  | 'economic'
  | 'labor';

export type CaseFinancialItemKind =
  | 'bail'
  | 'fine'
  | 'temporary_civil_comp'
  | 'expenses'
  | 'other';

export type FinancialPaymentStatus = 'unpaid' | 'paid' | 'partial' | 'unknown';

export interface CaseFinancialItem {
  id: string;
  kind: CaseFinancialItemKind;
  amountEgp: number;
  paymentStatus: FinancialPaymentStatus;
  note?: string;
  date?: string;
}

export type RulingStatus = 'none' | 'issued' | 'unknown';
export type RulingPresence = 'in_person' | 'in_absentia' | 'constructive_presence' | 'unknown';
export type YesNoUnknown = 'yes' | 'no' | 'unknown';

export interface CaseAppealDetails {
  appealNumber?: string;
  appealYear?: string;
  filingDate?: string;
  courtName?: string;
  result?: string;
  cassationNote?: string;
}

export interface CaseOppositionDetails {
  status: YesNoUnknown;
  oppositionNumber?: string;
  filingDate?: string;
  personalServiceDate?: string;
  result?: string;
}

export interface CaseRetrialDetails {
  status: YesNoUnknown;
  filingDate?: string;
  note?: string;
}

export interface CaseRulingAndAppeal {
  rulingStatus: RulingStatus;
  rulingPresence?: RulingPresence;
  rulingDate?: string;
  rulingSummary?: string;
  opposition?: CaseOppositionDetails;
  retrial?: CaseRetrialDetails;
  appealStatus?: YesNoUnknown;
  appeal?: CaseAppealDetails;
}

export type CaseStatus = 'active' | 'pending_ruling' | 'appeal' | 'archived';

export type SyncState = 'local' | 'pending' | 'synced' | 'failed' | 'conflict';

export type PartyRole =
  | 'claimant'
  | 'defendant'
  | 'complainant'
  | 'accused'
  | 'victim'
  | 'witness'
  | 'expert';

export type CaseNodeKind =
  | 'fact'
  | 'evidence'
  | 'witness'
  | 'document'
  | 'statute'
  | 'defense'
  | 'request'
  | 'procedure';

export type EpistemicKind = 'extracted' | 'analysis' | 'unverified';

export type VerificationStatus = 'confirmed' | 'unverified' | 'requires_review';

export type AnglePerspective = 'claimant' | 'defense' | 'court';

export interface LawyerProfile {
  fullName: string;
  barNumber: string;
  barGrade: string;
  phone: string;
  officeAddress: string;
  nationalId?: string;
  poaNumberAndYear?: string;
  poaTypeAndOffice?: string;
  whatsappSignature: string;
  customHolidays: HolidayEntry[];
  customMisdemeanorTypes?: string[];
  customFelonyTypes?: string[];
  customViolationTypes?: string[];
  backupReminderDays?: number;
  revision?: number;
  lastSyncedUpdatedAt?: string;
  updatedAt: string;
}

export type FormSourceStatus = 'official_attached' | 'draft_no_source';

export interface ProsecutionFormData {
  // Top line
  applicantFullName: string;
  applicantCapacity: '' | 'محامي' | 'بشخصه';

  // Section 1: بيانات صاحب الطلب
  ownerFullName: string;
  ownerRole: '' | 'شاكي' | 'مشكو في حقة';
  idType: '' | 'بطاقة رقم قومي' | 'جواز سفر' | 'شهادة ميلاد' | 'رخصة قيادة';
  idNumber: string;
  nationality: string;
  address: string;
  occupation: string;
  otherData: string;
  ownerPhone: string;

  // Section 2: بيانات المحامي ان وجدت
  lawyerFullName: string;
  lawyerCardNumber: string;
  lawyerDegree: '' | 'جدول عام' | 'ابتدائي' | 'استئناف' | 'نقض';
  poaNumberAndYear: string;
  lawyerNationalId: string;
  lawyerPhone: string;
  poaTypeAndOffice: string;

  // Section 3: بيانات الطلب
  caseNumber: string;
  caseYear: string;
  registerType: '' | 'اداري' | 'جنح';
  stationKind: '' | 'قسم' | 'مركز';
  stationName: string;
  hasTotalNumber?: '' | 'yes' | 'no';
  totalNumber: string;
  totalYear: string;
  totalKind: '' | 'جنح مستأنف' | 'جنايات كلي';
  totalCourtName: string;
  copiesCount: string;
  pagesCount: string;
  researchYears: string;
  requestCertFromTable: boolean;
  requestPoliceReportCopy: boolean;
  requestJudgmentCopy: boolean;
  requestSessionMinutesCopy: boolean;
  requestOther: boolean;
  requestOtherText: string;

  // Section 4: الرسوم المستحقة (خانات يدوية/منقولة حرفياً من النموذج الورقي)
  feePerPage: string;
  feeBuildingExtra: string;
  feeServicesFund: string;
  feeResourceDev: string;
  feeExtractPerPage: string;
  feeResearchYears: string;
  feeMartyrTax: string;
  feeTotal: string;

  // Footer
  writtenDay: string;
  writtenMonth: string;
  writtenYear: string;
  applicantSignature: string;
  clerkName: string;
}

export interface HolidayEntry {
  date: string; // YYYY-MM-DD
  name: string;
  source: string;
  isOfficialDefault?: boolean;
}

export interface Party {
  id: string;
  name: string;
  nationalId: string; // Sensitive PII — auto-redacted outside vault
  role: PartyRole;
  phone: string;
  address: string;
  notes?: string;
}

export interface TimelineEvent {
  id: string;
  date: string;
  title: string;
  description: string;
  kind: 'filing' | 'session' | 'form' | 'note' | 'decision' | 'errand';
}

export interface CaseNode {
  id: string;
  kind: CaseNodeKind;
  title: string;
  content: string;
  sourceRef: string; // e.g., "محضر الشرطة ص 2 سطر 14" or empty if unknown
  epistemicKind: EpistemicKind;
  verification: VerificationStatus;
  createdAt: string;
}

export interface CaseLink {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  relation: 'supports' | 'contradicts' | 'grounds' | 'triggers' | 'related';
  note?: string;
}

export interface AngleAnalysis {
  perspective: AnglePerspective;
  provenFacts: string;
  disputedFacts: string;
  strengths: string;
  weaknessesAndRisks: string;
  keyArgumentsOrRequests: string;
  missingOrToVerify: string;
  updatedAt: string;
}

export interface CaseFile {
  id: string;
  caseNumber: string;
  caseYear: string;
  caseType: CaseType;
  courtName: string;
  circuit: string;
  clientRole: string;
  subject: string;
  stage: string;
  criminalOffenseType?: string;
  claimValueEgp?: number; // Non-criminal cases only (civil, economic, etc.)
  financialItems?: CaseFinancialItem[]; // Separate criminal/related amounts (bail, fine, temp civil comp, expenses)
  rulingAndAppeal?: CaseRulingAndAppeal;
  filingDate?: string;
  status: CaseStatus;
  parties: Party[];
  timeline: TimelineEvent[];
  nodes: CaseNode[];
  links: CaseLink[];
  angles: Record<AnglePerspective, AngleAnalysis>;
  syncState: SyncState;
  isSample?: boolean;
  revision?: number;
  lastSyncedUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourtSession {
  id: string;
  caseId: string;
  date: string; // YYYY-MM-DD
  time: string;
  court: string;
  hall: string;
  rollNumber: string;
  decision: string;
  nextDate: string;
  requiredAction: string;
  appealNote?: string;
  clientNotifiedAt?: string;
  syncState: SyncState;
  revision?: number;
  lastSyncedUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  note?: string;
}

export interface LegalFormDraft {
  id: string;
  caseId: string;
  templateId: string;
  title: string;
  targetOffice: string;
  copiesCount: number;
  filledFields: Record<string, string>;
  bodyText: string;
  checklist: ChecklistItem[];
  reviewedByLawyer: boolean;
  reviewedAt?: string;
  errandOutcome?: string;
  errandCompletedAt?: string;
  syncState: SyncState;
  revision?: number;
  lastSyncedUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExperienceTemplate {
  id: string;
  title: string;
  category: string;
  bodyRedacted: string;
  legalBasis: string;
  redactionCount: number;
  syncState: SyncState;
  revision?: number;
  lastSyncedUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type SyncEntityType = 'profile' | 'case' | 'session' | 'form' | 'template' | 'collaborator';

export interface SyncQueueItem {
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  operation: 'upsert' | 'delete';
  label: string;
  status: SyncState;
  errorMessage?: string;
  retryCount?: number;
  nextRetryAt?: string;
  baseUpdatedAt?: string;
  baseRevision?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CollaboratorRecord {
  id: string;
  name: string;
  email: string;
  role: 'partner' | 'trainee';
  status: 'active' | 'revoked';
  assignedCaseIds: string[];
  syncState: SyncState;
  revision?: number;
  lastSyncedUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type VaultDocumentCategory =
  | 'contract'
  | 'poa'
  | 'report'
  | 'ruling'
  | 'notice'
  | 'memo'
  | 'receipt'
  | 'evidence'
  | 'other';

export type VaultDocumentCopyType = 'أصل' | 'صورة ضوئية' | 'صورة رسمية' | 'صورة طبق الأصل';

export interface VaultDocumentVersion {
  id: string;
  documentId: string;
  versionNumber: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256?: string;
  note: string;
  hasBinaryBlob: boolean;
  createdAt: string;
}

export interface VaultDocumentRecord {
  id: string;
  title: string;
  category: VaultDocumentCategory;
  documentDate: string;
  copyType: VaultDocumentCopyType;
  caseId: string;
  clientName: string;
  purpose: string;
  tags: string[];
  currentVersionId: string;
  currentVersionNumber: number;
  versions: VaultDocumentVersion[];
  syncState: SyncState;
  revision?: number;
  createdAt: string;
  updatedAt: string;
}

export const DOCUMENT_CATEGORY_LABELS: Record<VaultDocumentCategory, string> = {
  contract: 'عقد / اتفاق',
  poa: 'توكيل رسمي',
  report: 'محضر / تحريات',
  ruling: 'حكم / قرار',
  notice: 'إنذار / إعلان',
  memo: 'مذكرة / صحيفة',
  receipt: 'إيصال / فاتورة',
  evidence: 'دليل / مستند فني',
  other: 'أخرى',
};

export interface BackupEntityCounts {
  cases: number;
  sessions: number;
  forms: number;
  templates: number;
  collaborators: number;
  documents?: number;
  legislationCustomLaws?: number;
  legislationNotes?: number;
}

export interface BackupManifest {
  version: 2;
  checksumSha256: string;
  exportedAt: string;
  label?: string;
  counts: BackupEntityCounts;
}

export interface BackupRecord {
  id: string;
  createdAt: string;
  filename: string;
  label?: string;
  version: 1 | 2;
  checksumSha256?: string;
  sizeBytes: number;
  counts: BackupEntityCounts;
}

export interface StorageHealth {
  supported: boolean;
  persisted: boolean;
  usageBytes: number;
  quotaBytes: number;
  usagePercent: number;
  status: 'healthy' | 'warning' | 'critical' | 'unknown';
  lastCheckedAt: string;
  lastSaveError?: string;
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warning' | 'error' | 'conflict';
  action: string;
  entityType?: SyncEntityType;
  entityId?: string;
  message: string;
}

export type SyncEntityPayload =
  | LawyerProfile
  | CaseFile
  | CourtSession
  | LegalFormDraft
  | ExperienceTemplate
  | CollaboratorRecord;

export interface SyncConflictRecord {
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  label: string;
  detectedAt: string;
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  localRevision?: number;
  remoteRevision?: number;
  localData: SyncEntityPayload;
  remoteData: SyncEntityPayload;
  source: 'cloud_sync' | 'backup_restore';
}

export interface DriftEntitySummary {
  entityType: SyncEntityType;
  label: string;
  localCount: number;
  remoteCount: number;
  missingLocallyIds: string[];
  missingRemotelyIds: string[];
  divergentIds: string[];
}

export interface DriftReport {
  checkedAt: string;
  isInSync: boolean;
  entities: DriftEntitySummary[];
}

export interface VaultMeta {
  schemaVersion: number;
  lastBackupAt?: string;
  backupReminderDays: number;
  backupHistory: BackupRecord[];
  lastFullSyncAt?: string;
  lastDriftReport?: DriftReport;
}

export interface VaultSnapshot {
  version: number;
  exportedAt: string;
  profile: LawyerProfile;
  cases: CaseFile[];
  sessions: CourtSession[];
  forms: LegalFormDraft[];
  templates: ExperienceTemplate[];
  collaborators: CollaboratorRecord[];
  documents?: VaultDocumentRecord[];
  legislationState?: LegislationUserState;
}

export const CASE_TYPE_LABELS: Record<CaseType, string> = {
  misdemeanor: 'جنحة',
  felony: 'جناية',
  violation: 'مخالفة',
  civil: 'مدني وتجاري',
  family: 'أسرة وأحوال شخصية',
  admin: 'قضاء إداري',
  economic: 'محكمة اقتصادية',
  labor: 'عمالي',
  criminal: 'جنائي (ملف قديم — يُرجى التحديد)',
};

export const FINANCIAL_ITEM_KIND_LABELS: Record<CaseFinancialItemKind, string> = {
  bail: 'كفالة',
  fine: 'غرامة',
  temporary_civil_comp: 'تعويض مدني مؤقت',
  expenses: 'رسوم ومصروفات',
  other: 'بند مالي آخر',
};

export const PAYMENT_STATUS_LABELS: Record<FinancialPaymentStatus, string> = {
  unknown: 'غير معلوم',
  unpaid: 'لم يُسدَّد بعد',
  partial: 'مسدّد جزئياً',
  paid: 'مسدّد بالكامل',
};

export const RULING_STATUS_LABELS: Record<RulingStatus, string> = {
  none: 'لم يصدر حكم',
  issued: 'نعم، صدر حكم',
  unknown: 'غير معلوم حالياً',
};

export const RULING_PRESENCE_LABELS: Record<RulingPresence, string> = {
  in_person: 'حضوري',
  in_absentia: 'غيابي',
  constructive_presence: 'حضوري اعتباري',
  unknown: 'غير معلوم',
};

export const YES_NO_UNKNOWN_LABELS: Record<YesNoUnknown, string> = {
  yes: 'نعم',
  no: 'لا',
  unknown: 'غير معلوم حالياً',
};

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  active: 'متداولة',
  pending_ruling: 'محجوزة للحكم',
  appeal: 'في مرحلة الطعن',
  archived: 'منتهية / مؤرشفة',
};

export const PARTY_ROLE_LABELS: Record<PartyRole, string> = {
  claimant: 'مدعي',
  defendant: 'مدعى عليه',
  complainant: 'شاكي / مدعي بالحق المدني',
  accused: 'متهم / مشكو في حقه',
  victim: 'مجني عليه',
  witness: 'شاهد',
  expert: 'خبير',
};

export const NODE_KIND_LABELS: Record<CaseNodeKind, string> = {
  fact: 'واقعة',
  evidence: 'دليل',
  witness: 'شاهد',
  document: 'مستند',
  statute: 'نص قانوني',
  defense: 'دفع',
  request: 'طلب',
  procedure: 'إجراء',
};

export const LINK_RELATION_LABELS: Record<CaseLink['relation'], string> = {
  supports: 'يدعم',
  contradicts: 'يناقض',
  grounds: 'يستند إلى',
  triggers: 'يترتب عليه',
  related: 'مرتبط بـ',
};

export const SYNC_STATE_LABELS: Record<SyncState, string> = {
  local: 'محلية',
  pending: 'معلّقة للمزامنة',
  synced: 'تمت مزامنتها',
  failed: 'فشلت المزامنة',
  conflict: 'تعارض يحتاج قرارك',
};

export const UNVERIFIED_NOTICE = 'لا يوجد مصدر موثوق لهذه المعلومة — يُرجى عدم الاعتماد عليها دون سند رسمي';
export const NO_SOURCE_PREFIX = 'لا يوجد مصدر رسمي مرفق لهذا البند — تخمين/اقتراح استرشادي غير ملزم';
