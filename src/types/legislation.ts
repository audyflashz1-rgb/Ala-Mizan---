export type LegislationStatus =
  | 'active'
  | 'active_deferred_repeal'
  | 'upcoming'
  | 'repealed'
  | 'needs_review';

export type LegislationInstrumentKind =
  | 'law'
  | 'decree_law'
  | 'presidential_decree'
  | 'prime_minister_decree'
  | 'executive_regulation'
  | 'ministerial_decree';

export type LegislationSector =
  | 'criminal'
  | 'civil_procedural'
  | 'family'
  | 'advocacy_judiciary_admin'
  | 'commercial_economic'
  | 'labor_insurance'
  | 'tax_finance'
  | 'rent_real_estate'
  // Expandable future sectors
  | 'environment'
  | 'health'
  | 'education'
  | 'banking_insurance'
  | 'telecom_data'
  | 'nationality'
  | 'customs'
  | 'ngos_associations'
  | 'public_authorities';

export type LegislationContentStatus =
  | 'verified_full'
  | 'verified_partial'
  | 'metadata_only'
  | 'imported_pending_review'
  | 'imported_approved';

export type ArticleStatus =
  | 'original'
  | 'amended'
  | 'replaced'
  | 'repealed'
  | 'added';

export type SourceAuthorityRank = 1 | 2 | 3 | 4 | 5 | 6;

export interface LegislationSource {
  label: string;
  url: string;
  rank: SourceAuthorityRank;
  note?: string;
}

export interface ArticleRevision {
  id: string;
  amendingLawId?: string;
  amendingLawTitle: string;
  publishedDate: string;
  effectiveDate: string;
  action: 'amend' | 'replace' | 'repeal' | 'add' | 'postpone';
  sourceRef: string;
  newText: string;
  transitionalNote?: string;
  reviewStatus: 'verified' | 'pending_review' | 'approved_by_lawyer';
  reviewerName?: string;
  reviewedAt?: string;
}

export interface LegislationArticle {
  id: string;
  number: string; // e.g., "1", "9", "2 مكرر", "الأولى"
  title?: string;
  chapter?: string;
  section?: string;
  isIssuanceArticle?: boolean;
  originalText: string;
  revisions: ArticleRevision[];
  status: ArticleStatus;
  sourceVerified?: boolean;
  sourceRef?: string;
}

export interface LegislationRelation {
  targetLawId?: string;
  label: string;
  kind: 'amends' | 'amended_by' | 'repeals' | 'repealed_by' | 'deferred_repeal_by' | 'postponed_by' | 'related';
  effectiveDate?: string;
  note?: string;
}

export interface LegislationReviewMeta {
  reviewerName: string;
  officialSource: string;
  publishedDate: string;
  effectiveDate: string;
  affectedNotes?: string;
  approvedAt: string;
}

export interface LegislationRecord {
  id: string;
  title: string;
  shortTitle?: string;
  lawNumber: string;
  lawYear: string;
  instrumentKind: LegislationInstrumentKind;
  sector: LegislationSector;
  issuedDate?: string;
  publishedDate?: string;
  gazetteRef?: string;
  effectiveDate?: string;
  effectiveNote?: string;
  repealDate?: string;
  baseStatus: LegislationStatus;
  contentStatus: LegislationContentStatus;
  summary: string;
  relations: LegislationRelation[];
  sources: LegislationSource[];
  lastReviewedAt?: string;
  articles: LegislationArticle[];
  appendices?: string[];
  tags?: string[];
  isCustom?: boolean;
  isFrequentlyUsed?: boolean;
  reviewMeta?: LegislationReviewMeta;
  createdAt?: string;
  updatedAt?: string;
}

export interface BookmarkedArticle {
  key: string; // `${lawId}::${articleId}`
  lawId: string;
  lawTitle: string;
  articleId: string;
  articleNumber: string;
  excerpt: string;
  savedAt: string;
}

export interface ArticleNote {
  key: string; // `${lawId}::${articleId}`
  lawId: string;
  articleId: string;
  text: string;
  updatedAt: string;
}

export interface RecentlyReadEntry {
  lawId: string;
  lawTitle: string;
  articleId?: string;
  articleNumber?: string;
  readAt: string;
}

export interface LegislationUpdateLogEntry {
  id: string;
  date: string;
  lawId?: string;
  title: string;
  description: string;
  kind: 'gazette_update' | 'import' | 'approval' | 'revision' | 'review';
}

export interface LegislationUserState {
  favoriteLawIds: string[];
  bookmarkedArticles: BookmarkedArticle[];
  articleNotes: Record<string, ArticleNote>;
  recentlyRead: RecentlyReadEntry[];
  customLaws: LegislationRecord[];
  customRevisions: Record<string, Record<string, ArticleRevision[]>>; // lawId -> articleId -> revisions[]
  approvedOverrides: Record<
    string,
    {
      contentStatus: LegislationContentStatus;
      reviewMeta: LegislationReviewMeta;
    }
  >;
  updateLog: LegislationUpdateLogEntry[];
  updatedAt: string;
}

export const LEGISLATION_STATUS_LABELS: Record<LegislationStatus, string> = {
  active: 'سارٍ ومعمول به',
  active_deferred_repeal: 'سارٍ مؤقتاً (إلغاء مؤجل)',
  upcoming: 'جديد — لم يبدأ العمل به بعد',
  repealed: 'تاريخي / ملغى',
  needs_review: 'يحتاج مراجعة تشريعية',
};

export const LEGISLATION_STATUS_SHORT: Record<LegislationStatus, string> = {
  active: 'سارٍ',
  active_deferred_repeal: 'إلغاء مؤجل',
  upcoming: 'مؤجل / لم يبدأ',
  repealed: 'تاريخي / ملغى',
  needs_review: 'يحتاج مراجعة',
};

export const INSTRUMENT_KIND_LABELS: Record<LegislationInstrumentKind, string> = {
  law: 'قانون',
  decree_law: 'قرار بقانون',
  presidential_decree: 'قرار رئيس الجمهورية',
  prime_minister_decree: 'قرار مجلس الوزراء',
  executive_regulation: 'لائحة تنفيذية',
  ministerial_decree: 'قرار وزاري',
};

export const LEGISLATION_SECTOR_LABELS: Record<LegislationSector, string> = {
  criminal: 'التشريعات الجنائية',
  civil_procedural: 'المدنية والإجرائية والإثبات',
  family: 'الأحوال الشخصية والأسرة',
  advocacy_judiciary_admin: 'المحاماة والقضاء والإدارية',
  commercial_economic: 'التجارية والاقتصادية والشركات',
  labor_insurance: 'العمل والتأمينات الاجتماعية',
  tax_finance: 'الضريبية والمالية',
  rent_real_estate: 'الإيجارات والعقارات',
  environment: 'البيئة',
  health: 'الصحة',
  education: 'التعليم',
  banking_insurance: 'البنوك والتأمين',
  telecom_data: 'الاتصالات وحماية البيانات',
  nationality: 'الجنسية والأجانب',
  customs: 'الجمارك',
  ngos_associations: 'الجمعيات والمؤسسات الأهلية',
  public_authorities: 'الهيئات العامة',
};

export const CORE_SECTORS: LegislationSector[] = [
  'criminal',
  'civil_procedural',
  'family',
  'advocacy_judiciary_admin',
  'commercial_economic',
  'labor_insurance',
  'tax_finance',
  'rent_real_estate',
];

export const EXPANSION_SECTORS: LegislationSector[] = [
  'environment',
  'health',
  'education',
  'banking_insurance',
  'telecom_data',
  'nationality',
  'customs',
  'ngos_associations',
  'public_authorities',
];

export const CONTENT_STATUS_LABELS: Record<LegislationContentStatus, string> = {
  verified_full: 'نص رسمي محقق ومطابَق',
  verified_partial: 'مواد رسمية محققة جزئياً (متاح استكمال النص)',
  metadata_only: 'فهرس رسمي — بانتظار استيراد النص الكامل',
  imported_pending_review: 'قيد المراجعة — لم يُطابق رسمياً بعد',
  imported_approved: 'مستورد ومعتمد بعد المراجعة اليدوية',
};

export const SOURCE_RANK_LABELS: Record<SourceAuthorityRank, string> = {
  1: 'المرتبة 1: الجريدة الرسمية / المطابع الأميرية',
  2: 'المرتبة 2: بوابة مجلس النواب / التشريعات الرسمية',
  3: 'المرتبة 3: الوزارة أو الهيئة المختصة رسمياً',
  4: 'المرتبة 4: محكمة النقض / المحكمة الدستورية / مجلس الدولة',
  5: 'المرتبة 5: الهيئة العامة للاستعلامات / منشورات موثوقة',
  6: 'المرتبة 6: مراجع قانونية استرشادية (تُراجع على الرسمي)',
};

export const ARTICLE_STATUS_LABELS: Record<ArticleStatus, string> = {
  original: 'نص أصلي',
  amended: 'مادة معدّلة',
  replaced: 'مادة مستبدلة',
  repealed: 'مادة ملغاة',
  added: 'مادة مضافة',
};
