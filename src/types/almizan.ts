export type CaseType = 'criminal' | 'civil' | 'family' | 'admin' | 'economic' | 'labor';

export type CaseStatus = 'active' | 'pending_ruling' | 'appeal' | 'archived';

export type SyncState = 'local' | 'pending' | 'synced' | 'failed';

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
  whatsappSignature: string;
  customHolidays: HolidayEntry[];
  updatedAt: string;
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
  claimValueEgp?: number;
  filingDate?: string;
  status: CaseStatus;
  parties: Party[];
  timeline: TimelineEvent[];
  nodes: CaseNode[];
  links: CaseLink[];
  angles: Record<AnglePerspective, AngleAnalysis>;
  syncState: SyncState;
  isSample?: boolean;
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
  createdAt: string;
  updatedAt: string;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'profile' | 'case' | 'session' | 'template' | 'collaborator';
  entityId: string;
  operation: 'upsert' | 'delete';
  label: string;
  status: SyncState;
  errorMessage?: string;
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
  createdAt: string;
  updatedAt: string;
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
}

export const CASE_TYPE_LABELS: Record<CaseType, string> = {
  criminal: 'جنائي / جنح',
  civil: 'مدني وتجاري',
  family: 'أسرة وأحوال شخصية',
  admin: 'قضاء إداري',
  economic: 'محكمة اقتصادية',
  labor: 'عمالي',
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
};

export const UNVERIFIED_NOTICE = 'لم أتمكن من التحقق من هذه المعلومة من مصدر موثوق';
