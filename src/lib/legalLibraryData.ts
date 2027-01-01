import type {
  CitationKind,
  LegalOutcome,
  PreFilingDisputeType,
  SourceVerification,
} from './prefilingEngine';
import {
  INDEXED_CATALOG_STUBS,
  LIBRARY_CATEGORY_LABELS,
  LIBRARY_CATEGORY_ORDER,
  PARAGRAPH_ROLE_LABELS,
  type IndexedCatalogStub,
  type LibraryCategory,
  type LibraryDocKind,
  type ParagraphRole,
  type ProcedureStage,
  type VerificationTier,
  VERIFICATION_TIER_COLOR,
  VERIFICATION_TIER_DESC,
  VERIFICATION_TIER_LABELS,
} from './legalClaimsTaxonomy';
import { DEEP_TEMPLATES_BATCH_1B } from './legalClaimsBatch1B';
import { DEEP_TEMPLATES_BATCH_1C } from './legalClaimsBatch1C';

export {
  INDEXED_CATALOG_STUBS,
  LIBRARY_CATEGORY_LABELS,
  LIBRARY_CATEGORY_ORDER,
  PARAGRAPH_ROLE_LABELS,
  VERIFICATION_TIER_COLOR,
  VERIFICATION_TIER_DESC,
  VERIFICATION_TIER_LABELS,
};
export type {
  IndexedCatalogStub,
  LibraryCategory,
  LibraryDocKind,
  ParagraphRole,
  ProcedureStage,
  VerificationTier,
};

export interface LibraryCitation {
  label: string;
  ref: string;
  date?: string;
  citationKind: CitationKind;
  verification: SourceVerification | VerificationTier;
}

export interface LibraryFatalError {
  outcome: LegalOutcome;
  text: string;
  source: string;
  citationKind: CitationKind;
  verification: SourceVerification | VerificationTier;
}

export interface LibraryDynamicField {
  key: string;
  label: string;
  placeholder?: string;
  type?: 'text' | 'textarea' | 'date' | 'number';
  required?: boolean;
}

export interface LibraryParagraph {
  id: string;
  heading: string;
  body: string;
  role?: ParagraphRole;
  warnText?: string;
}

export interface LegalLibraryTemplate {
  id: string;
  title: string;
  category: LibraryCategory;
  docKind: LibraryDocKind;
  disputeType: PreFilingDisputeType;
  verification: SourceVerification | VerificationTier;
  summary: string;
  prerequisites: string[];
  requiredDocs: string[];
  relatedDefenses: string[];
  fatalErrors: LibraryFatalError[];
  sources: LibraryCitation[];
  dynamicFields: LibraryDynamicField[];
  defaultParagraphs: LibraryParagraph[];
  /** حقول التوسعة (الثمانية أقسام وبطاقة المعلومات قبل الفتح) */
  authority?: string;
  stage?: ProcedureStage;
  contentStatus?: 'complete' | 'indexed_pending';
  lastReviewedAt?: string;
  supportingDocs?: string[];
  specialConditions?: string[];
  /** ملاحظة صريحة تظهر داخل البطاقة القانونية عند وجود جزء يحتاج مراجعة يدوية */
  reviewNote?: string;
}

/** توحيد حالات التحقق القديمة والجديدة في الأربع درجات الصريحة */
export function normalizeVerificationTier(
  raw: SourceVerification | VerificationTier | undefined,
): VerificationTier {
  if (raw === 'legislative_verified') return 'legislative_verified';
  if (raw === 'judicial_verified') return 'judicial_verified';
  if (raw === 'needs_review') return 'needs_review';
  if (raw === 'unverified') return 'unverified';
  if (raw === 'verified') return 'legislative_verified';
  return 'needs_review';
}

export interface LibraryTemplateContext {
  courtName: string;
  circuit: string;
  caseNumber: string;
  caseYear: string;
  clientName: string;
  clientCapacity: string;
  clientAddress: string;
  opponentName: string;
  opponentCapacity: string;
  opponentAddress: string;
  lawyerName: string;
  lawyerGrade: string;
  lawyerPhone: string;
  lawyerAddress: string;
  todayDate: string;
  openingPhrase?: string;
  values: Record<string, string>;
}

/**
 * استبدال العناصر النائبة داخل النص القانوني دون اختلاق بيانات ناقصة.
 * أي قيمة غير متوفرة تُترك بعلامة واضحة ليملأها المحامي بنفسه.
 */
export function interpolateLegalText(
  text: string,
  ctx: LibraryTemplateContext,
  fieldLabels: Record<string, string> = {},
): string {
  const dict: Record<string, string> = {
    courtName: ctx.courtName || '[اسم المحكمة]',
    circuit: ctx.circuit || '[الدائرة]',
    caseNumber: ctx.caseNumber || '[رقم القضية]',
    caseYear: ctx.caseYear || '[السنة]',
    clientName: ctx.clientName || '[اسم الموكل]',
    clientCapacity: ctx.clientCapacity || '[صفته]',
    clientAddress: ctx.clientAddress || '[عنوان الموكل]',
    opponentName: ctx.opponentName || '[اسم الخصم]',
    opponentCapacity: ctx.opponentCapacity || '[صفته]',
    opponentAddress: ctx.opponentAddress || '[عنوان الخصم]',
    lawyerName: ctx.lawyerName || '[اسم المحامي]',
    lawyerGrade: ctx.lawyerGrade || '',
    lawyerPhone: ctx.lawyerPhone || '[هاتف المكتب]',
    lawyerAddress: ctx.lawyerAddress || '[عنوان المكتب]',
    todayDate: ctx.todayDate || new Date().toISOString().slice(0, 10),
    openingPhrase: ctx.openingPhrase !== undefined ? ctx.openingPhrase : 'بناءً على طلب',
  };

  for (const [k, v] of Object.entries(ctx.values)) {
    dict[k] = v && v.trim() ? v.trim() : `[${fieldLabels[k] || k}]`;
  }

  const rendered = text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    if (key in dict) return dict[key];
    return `[${fieldLabels[key] || key}]`;
  });

  // تنظيف المسافات المزدوجة إن أفرغ المحامي عبارة الافتتاح أو درجة القيد
  return rendered.replace(/[ \t]{2,}/g, ' ').replace(/،\s*،/g, '،');
}

/**
 * الدفعة الأولى من مكتبة النماذج والمذكرات القضائية المصرية الموثّقة (18 نموذجاً).
 * ضابط الأمان القانوني:
 * - لا توجد أي أرقام طعون نقض مختلقة أو مواد غير متحقَّق منها.
 * - كل مرجع يحمل نوعه المعرفي (نص قانوني / مبدأ قضائي / رأي قانوني / اقتراح صياغي)
 *   وحالة التحقق (مُتحقَّق منه / يحتاج مراجعة يدوية).
 */
const BASE_DEEP_TEMPLATES: LegalLibraryTemplate[] = [
  // ─────────────────── 1. مدني وعقاري ───────────────────
  {
    id: 'civil_financial_claim',
    title: 'صحيفة دعوى مطالبة مالية مدنية',
    category: 'civil',
    docKind: 'صحيفة دعوى',
    disputeType: 'civil',
    verification: 'verified',
    summary: 'صحيفة ابتدائية للمطالبة بمبلغ مالي مستحق الأداء مدنياً مع تحديد أساس الاستحقاق والإعذار.',
    prerequisites: [
      'ثبوت الصفة والمصلحة القانونية للرافع (المادة 3 مرافعات).',
      'التأكد من الاختصاص القيمي والنوعي والمحلي بعد تعديلات القانون 157 لسنة 2024.',
      'التحقق من عدم دخول النزاع في اختصاص المحاكم الاقتصادية.',
    ],
    requiredDocs: [
      'سند المديونية الأصلي (عقد / إقرار / إيصال).',
      'ما يفيد الإعذار الرسمي أو إعلان السداد إن كان واجباً.',
      'توكيل المحامي الرسمي.',
      'صورة بطاقة الرقم القومي للموكل.',
    ],
    relatedDefenses: [
      'الدفع بعدم القبول لانتفاء الصفة أو المصلحة.',
      'الدفع ببطلان صحيفة الدعوى لعيب في الإعلان أو البيانات الجوهرية.',
      'الدفع بانقضاء الدين بالوفاء أو المقاصة أو التقادم.',
    ],
    fatalErrors: [
      {
        outcome: 'lack_of_jurisdiction',
        text: 'رفع الدعوى أمام المحكمة العادية رغم اختصاص المحكمة الاقتصادية أو أمام دائرة غير مختصة قيمياً.',
        source: 'قانون المرافعات 13/1968 المعدّل بالقانون 157/2024 وقانون المحاكم الاقتصادية 120/2008 المعدّل بالقانون 156/2024',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'inadmissibility',
        text: 'إقامة الدعوى من غير ذي صفة أو قبل حلول أجل الدين أو بدون مصلحة قائمة يقرّها القانون.',
        source: 'المادة 3 من قانون المرافعات رقم 13 لسنة 1968',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'merits_rejection',
        text: 'إغفال إرفاق أصل أو صورة موثقة لسند المديونية وإثبات واقعة الاستحقاق.',
        source: 'المادة 1 من قانون الإثبات رقم 25 لسنة 1968',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'nullity',
        text: 'نقص بيانات الإعلان أو الخطأ الجوهري في موطن الخصم أو تاريخ الجلسة.',
        source: 'المواد 10 و11 و19 من قانون المرافعات رقم 13 لسنة 1968',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون المرافعات المدنية والتجارية (الصفة والمصلحة والإعلان)',
        ref: 'القانون 13 لسنة 1968 — المواد 3، 10، 11، 19 (المعدّل بالقانون 157 لسنة 2024)',
        date: '1 أكتوبر 2024',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'قانون الإثبات (عبء الإثبات)',
        ref: 'القانون 25 لسنة 1968 — المادة 1',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'قانون المحاكم الاقتصادية (فحص الاختصاص النوعي)',
        ref: 'القانون 120 لسنة 2008 المعدّل بالقانون 156 لسنة 2024',
        date: '10 يوليو 2024',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'debtAmount', label: 'المبلغ المطالب به (جنيه مصري)', type: 'number', required: true },
      { key: 'debtBasis', label: 'سند المديونية وتاريخه', placeholder: 'مثال: عقد قرض/توريد مؤرخ في ...', type: 'text', required: true },
      { key: 'dueDate', label: 'تاريخ الاستحقاق', type: 'date' },
      { key: 'noticeDetails', label: 'بيانات الإنذار أو الإعذار السابق (إن وُجد)', type: 'text' },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الديباجة والإعلان',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} {{clientName}} ({{clientCapacity}}) والمقيم في {{clientAddress}}، ومحله المختار مكتب الأستاذ {{lawyerName}} {{lawyerGrade}}، الكائن في {{lawyerAddress}}. أنا محضر محكمة {{courtName}} قد انتقلت وأعلنت {{opponentName}} ({{opponentCapacity}}) والمقيم في {{opponentAddress}}، بالآتي:',
      },
      {
        id: 'p2',
        heading: 'الوقائع',
        body: 'بموجب {{debtBasis}}، استحق في ذمة المعلن إليه لصالح الطالب مبلغ وقدره ({{debtAmount}}) جنيه مصري، يحل أداؤه بتاريخ {{dueDate}}. وقد تقاعس المعلن إليه عن السداد دون سند قانوني، رغم مطالبته ودياً ورسمياً ({{noticeDetails}}).',
      },
      {
        id: 'p3',
        heading: 'الأساس القانوني',
        body: 'لما كان المدين ملزماً بتنفيذ التزامه في الأجل المتفق عليه، وحيث يقع عبء إثبات الالتزام على الدائن وإثبات التخلص منه على المدين عملاً بالمادة 1 من قانون الإثبات رقم 25 لسنة 1968، فإن الطالب يلجأ إلى القضاء المختص لإلزام المعلن إليه بأداء الدين.',
      },
      {
        id: 'p4',
        heading: 'الطلبات الختامية',
        body: 'يلتمس الطالب القضاء له بـ:\nأولاً: قبول الدعوى شكلاً.\nثانياً: إلزام المعلن إليه بأن يؤدي للطالب مبلغاً وقدره ({{debtAmount}}) جنيه مصري، مع حفظ كافة حقوق الطالب الأخرى ومراجعة أي مطالبات تبعية أو فوائد قانونية إن انطبق شرطها.\nثالثاً: إلزام المعلن إليه بالمصروفات ومقابل أتعاب المحاماة.',
      },
    ],
  },
  {
    id: 'civil_contract_rescission',
    title: 'صحيفة دعوى فسخ عقد وتعويض',
    category: 'civil',
    docKind: 'صحيفة دعوى',
    disputeType: 'civil',
    verification: 'verified',
    summary: 'صحيفة طلب الفسخ القضائي لعقد ملزم للجانبين بسبب إخلال الطرف الآخر بعد إعذاره رسمياً.',
    prerequisites: [
      'وجود عقد ملزم للجانبين وإخلال جسيم من الخصم بالتزاماته.',
      'توجيه إعذار رسمي مسبق للخصم بالوفاء ما لم يُتفق أو يُنص على خلاف ذلك (المادتان 157 و219 مدني).',
      'التحقق من وجود شرط فاسخ صريح من عدمه لبيان طبيعة الفسخ المطلوب.',
    ],
    requiredDocs: [
      'أصل العقد الموقّع بين الطرفين.',
      'أصل الإنذار/الإعذار الرسمي المعلن على يد محضر أو ما يثبت الإعذار.',
      'المستندات المثبتة لإخلال الخصم بالتزامه وبما أصاب الموكل من ضرر.',
    ],
    relatedDefenses: [
      'الدفع بعدم التنفيذ (المادة 161 مدني) إن كان المدعي نفسه مخلاً بالتزامه المقابل.',
      'الدفع بعدم سبق الإعذار الرسمي.',
      'الدفع بتوافر القوة القاهرة أو ضآلة الإخلال مقارنة بالالتزام الأصلي.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'إغفال الإعذار الرسمي المسبق قبل رفع دعوى الفسخ القضائي في الحالات التي يستوجبها القانون.',
        source: 'المادتان 157 و219 من القانون المدني رقم 131 لسنة 1948',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'merits_rejection',
        text: 'عدم إثبات عناصر الضرر وعلاقة السببية عند طلب التعويض إلى جانب الفسخ.',
        source: 'المادة 157 والمادة 163 من القانون المدني رقم 131 لسنة 1948',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'inadmissibility',
        text: 'طلب فسخ عقد يتعلق بحق عيني عقاري دون مراعاة قواعد الشهر أو التسجيل إن كان النزاع يقتضيها.',
        source: 'قواعد الشهر العقاري السارية — يُراجع النص التطبيقي بحسب طبيعة العقد',
        citationKind: 'opinion',
        verification: 'manual_review',
      },
    ],
    sources: [
      {
        label: 'القانون المدني — الفسخ القضائي بعد الإعذار',
        ref: 'القانون 131 لسنة 1948 — المادة 157',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'القانون المدني — الدفع بعدم التنفيذ',
        ref: 'القانون 131 لسنة 1948 — المادة 161',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'القانون المدني — وسائل الإعذار',
        ref: 'القانون 131 لسنة 1948 — المادة 219',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'contractTitle', label: 'وصف العقد وتاريخه', required: true },
      { key: 'breachDetails', label: 'تفصيل واقعة الإخلال', type: 'textarea', required: true },
      { key: 'noticeDate', label: 'تاريخ ورقم الإعذار الرسمي', required: true },
      { key: 'compensationAmount', label: 'مبلغ التعويض المطلوب (إن وُجد)', type: 'number' },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الديباجة والإعلان',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} {{clientName}} ({{clientCapacity}}) وموطنه {{clientAddress}}، ومحله المختار مكتب الأستاذ {{lawyerName}}، انتقلت وأعلنت {{opponentName}} ({{opponentCapacity}}) وموطنه {{opponentAddress}}، بالآتي:',
      },
      {
        id: 'p2',
        heading: 'الوقائع والإخلال',
        body: 'أبرم الطالب مع المعلن إليه {{contractTitle}}، وقد وفّى الطالب بما عليه من التزامات تعاقدية، إلا أن المعلن إليه أخلّ بالتزاماته على النحو التالي: {{breachDetails}}. وقد جرى إعذاره رسمياً بموجب {{noticeDate}} دون جدوى.',
      },
      {
        id: 'p3',
        heading: 'الأساس القانوني',
        body: 'تنص المادة 157 من القانون المدني على أنه في العقود الملزمة للجانبين إذا لم يوفِّ أحد المتعاقدين بالتزامه جاز للمتعاقد الآخر بعد إعذاره أن يطلب تنفيذ العقد أو فسخه مع التعويض في الحالتين إن كان له مقتضٍ، ويتم الإعذار وفقاً للمادة 219 مدني.',
      },
      {
        id: 'p4',
        heading: 'الطلبات',
        body: 'يلتمس الطالب القضاء بـ:\nأولاً: قبول الدعوى شكلاً.\nثانياً: فسخ {{contractTitle}} وإعادة المتعاقدين إلى الحالة التي كانا عليها قبل التعاقد.\nثالثاً: إلزام المعلن إليه بأن يؤدي للطالب تعويضاً مقداره ({{compensationAmount}}) جنيه مصري جبراً للأضرار التي لحقت به.\nرابعاً: إلزام المعلن إليه بالمصروفات ومقابل أتعاب المحاماة.',
      },
    ],
  },
  {
    id: 'civil_tort_compensation',
    title: 'صحيفة دعوى تعويض عن عمل غير مشروع',
    category: 'civil',
    docKind: 'صحيفة دعوى',
    disputeType: 'civil',
    verification: 'verified',
    summary: 'مطالبة بالتعويض المدني استناداً إلى أركان المسؤولية التقصيرية (الخطأ، الضرر، علاقة السببية).',
    prerequisites: [
      'إثبات الأركان الثلاثة: الخطأ، والضرر المباشر، وعلاقة السببية (المادة 163 مدني).',
      'التأكد من عدم سقوط الحق بالتقادم الثلاثي أو الطويل وفقاً لنوع الواقعة (يُراجع الميعاد بدقة).',
    ],
    requiredDocs: [
      'محاضر التحقيق أو الأحكام الجنائية الباتة/النهائية المثبتة للخطأ إن وُجدت.',
      'التقارير الطبية أو الفنية أو الفواتير المثبتة للضرر المادي.',
      'ما يوضح الأضرار الأدبية المطلوبة وحسابها.',
    ],
    relatedDefenses: [
      'انتفاء الخطأ أو الضرر أو انقطاع علاقة السببية.',
      'خطأ المضرور أو تدخل الغير أو القوة القاهرة.',
      'الدفع بالتقادم (يُراجع التكييف الزمني الدقيق للواقعة).',
    ],
    fatalErrors: [
      {
        outcome: 'merits_rejection',
        text: 'الاكتفاء بسرد الواقعة دون ربطها بأدلة مباشرة على الضرر وعلاقة السببية.',
        source: 'المادة 163 من القانون المدني رقم 131 لسنة 1948',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'inadmissibility',
        text: 'رفع الدعوى بعد انقضاء مدة التقادم المقررة دون قاطع أو وقف صحيح.',
        source: 'قواعد التقادم في القانون المدني — يُراجع النص المنطبق على تاريخ العلم بالضرر ومُحدثه',
        citationKind: 'opinion',
        verification: 'manual_review',
      },
    ],
    sources: [
      {
        label: 'القانون المدني — أركان المسؤولية التقصيرية',
        ref: 'القانون 131 لسنة 1948 — المادة 163',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'قانون الإثبات — عبء الإثبات',
        ref: 'القانون 25 لسنة 1968 — المادة 1',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'incidentDate', label: 'تاريخ الواقعة الضارة', type: 'date', required: true },
      { key: 'faultDesc', label: 'وصف الخطأ المنسوب للمعلن إليه', type: 'textarea', required: true },
      { key: 'damageDesc', label: 'تفصيل الضرر المادي والأدبي', type: 'textarea', required: true },
      { key: 'claimAmount', label: 'إجمالي التعويض المطلوب (جنيه مصري)', type: 'number', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الديباجة',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} {{clientName}} ({{clientCapacity}}) وموطنه {{clientAddress}}، ومحله المختار مكتب الأستاذ {{lawyerName}}، أعلنت {{opponentName}} وموطنه {{opponentAddress}}، بالآتي:',
      },
      {
        id: 'p2',
        heading: 'الوقائع وأركان المسؤولية',
        body: 'بتاريخ {{incidentDate}}، ارتكب المعلن إليه خطأ تمثل في: {{faultDesc}}. وقد ترتب على هذا الخطأ مباشرة إصابة الطالب بأضرار مادية وأدبية بيانها: {{damageDesc}}.',
      },
      {
        id: 'p3',
        heading: 'السند القانوني',
        body: 'تنص المادة 163 من القانون المدني رقم 131 لسنة 1948 على أن كل خطأ سبب ضرراً للغير يلزم من ارتكبه بالتعويض، وقد توافرت في واقعة الدعوى أركان المسؤولية التقصيرية الثلاثة من خطأ وضرر وعلاقة سببية مباشرة.',
      },
      {
        id: 'p4',
        heading: 'الطلبات',
        body: 'يلتمس الطالب القضاء بإلزام المعلن إليه بأن يؤدي له تعويضاً مادياً وأدبياً مقداره ({{claimAmount}}) جنيه مصري، مع المصروفات ومقابل أتعاب المحاماة.',
      },
    ],
  },
  {
    id: 'civil_payment_order',
    title: 'عريضة استصدار أمر أداء',
    category: 'civil',
    docKind: 'طلب إجرائي',
    disputeType: 'civil',
    verification: 'verified',
    summary: 'طلب قضائي عاجل لتحصيل دين نقدي ثابت بالكتابة ومحال الأداء ومحدد المقدار بعد تكليف رسمي بـ 5 أيام على الأقل.',
    prerequisites: [
      'أن يكون الحق مبلغاً من النقود ثابتاً بالكتابة، وحالّ الأداء، ومحدد المقدار (أو منقولاً معيّناً بنوعه ومقداره).',
      'تكليف المدين رسمياً بالوفاء بميعاد لا يقل عن خمسة أيام قبل تقديم العريضة (المادة 202 مرافعات).',
      'تقديم العريضة من نسختين متطابقتين مرفقاً بها سند الدين وما يثبت التكليف بالوفاء.',
    ],
    requiredDocs: [
      'سند الدين الأصلي الثابت بالكتابة.',
      'أصل محضر التكليف الرسمي بالوفاء المنقضي عليه 5 أيام على الأقل.',
      'نسختان متطابقتان من العريضة.',
      'ما يثبت سداد الرسم القضائي المقرر.',
    ],
    relatedDefenses: [
      'التظلم من أمر الأداء خلال الميعاد القانوني.',
      'الدفع بعدم توافر شروط استصدار أمر الأداء (نزاع في مقدار الدين أو عدم كتابته).',
      'الدفع ببطلان التكليف بالوفاء أو عدم انقضاء مهلة الخمسة أيام.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'تقديم عريضة أمر الأداء قبل تكليف المدين رسمياً بالوفاء أو قبل انقضاء مهلة 5 أيام كاملة.',
        source: 'المواد 201 إلى 203 من قانون المرافعات رقم 13 لسنة 1968',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'inadmissibility',
        text: 'اللجوء لطريق أمر الأداء رغم عدم ثبوت الدين بالكتابة أو كونه غير محدد المقدار.',
        source: 'المادة 201 من قانون المرافعات رقم 13 لسنة 1968',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'lack_of_jurisdiction',
        text: 'تقديم العريضة لغير القاضي المختص قيمياً بعد تعديلات القانون 157 لسنة 2024.',
        source: 'قانون المرافعات المعدّل بالقانون 157 لسنة 2024',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون المرافعات — شروط وإجراءات أمر الأداء',
        ref: 'القانون 13 لسنة 1968 — المواد 201، 202، 203',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'تعديل النصاب القيمي والاختصاص',
        ref: 'القانون 157 لسنة 2024',
        date: '1 أكتوبر 2024',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'debtAmount', label: 'مقدار الدين النقدي (جنيه مصري)', type: 'number', required: true },
      { key: 'writtenInstrument', label: 'وصف السند الكتابي للدين وتاريخه', required: true },
      { key: 'demandNoticeDate', label: 'تاريخ التكليف الرسمي بالوفاء', type: 'date', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'مقدمة العريضة',
        body: 'السيد الأستاذ المستشار/ القاضي المختص بأوامر الأداء بمحكمة {{courtName}}\nتحية طيبة وبعد،\nمقدمه لسيادتكم {{clientName}} ({{clientCapacity}})، ومحله المختار مكتب الأستاذ {{lawyerName}} الكائن في {{lawyerAddress}}، ضد {{opponentName}} وموطنه {{opponentAddress}}.',
      },
      {
        id: 'p2',
        heading: 'الموضوع وتوافر الشروط',
        body: 'يتداين الطالب للمعروض ضده بمبلغ وقدره ({{debtAmount}}) جنيه مصري ثابت بالكتابة بموجب {{writtenInstrument}}، وهو دين نقدي حالّ الأداء ومحدد المقدار. وقد سبق تكليف المعروض ضده رسمياً بالوفاء بتاريخ {{demandNoticeDate}} ومضت مهلة الخمسة أيام القانونية دون سداد.',
      },
      {
        id: 'p3',
        heading: 'الطلبات',
        body: 'يلتمس الطالب، عملاً بالمواد 201 إلى 203 من قانون المرافعات، إصدار أمر أداء بإلزام المعروض ضده بأن يؤدي له مبلغ ({{debtAmount}}) جنيه مصري، والمصروفات ومقابل أتعاب المحاماة، مع مراعاة تسليم العريضة من نسختين متطابقتين ومرفقاً بها أصل السند ومحضر التكليف.',
      },
    ],
  },
  {
    id: 'civil_official_notice',
    title: 'إنذار رسمي / إعذار على يد محضر',
    category: 'civil',
    docKind: 'إنذار رسمي',
    disputeType: 'civil',
    verification: 'verified',
    summary: 'إعذار رسمي يعلن على يد محضر لوضع الخصم في حالة تأخير قانونية قبل الفسخ أو المطالبة أو أمر الأداء.',
    prerequisites: [
      'التأكد من العنوان الصحيح للمنذر إليه ومهلة الوفاء المتفق عليها أو المقررة قانوناً (مثل 5 أيام لأمر الأداء).',
    ],
    requiredDocs: [
      'صورة سند الالتزام المشار إليه بالإنذار.',
      'بطاقة الرقم القومي للمنذر أو توكيل المحامي.',
    ],
    relatedDefenses: [
      'اعتراض المنذر إليه ببطلان الإعلان لعدم تمامه في الموطن الصحيح.',
    ],
    fatalErrors: [
      {
        outcome: 'nullity',
        text: 'عدم استيفاء بيانات الموطن أو عدم تحديد الالتزام والمهلة المطلوبة بوضوح.',
        source: 'المادة 219 مدني والمواد 10 و11 و19 مرافعات',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'القانون المدني — وسائل الإعذار',
        ref: 'القانون 131 لسنة 1948 — المادة 219',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'obligationSummary', label: 'الالتزام المطلوب تنفيذه', type: 'textarea', required: true },
      { key: 'gracePeriodDays', label: 'المهلة الممنوحة بالأيام', type: 'number', required: true },
      { key: 'legalConsequence', label: 'الأثر المترتب على عدم التنفيذ', placeholder: 'مثال: رفع دعوى فسخ وتعويض / استصدار أمر أداء', type: 'text' },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الديباجة',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} {{clientName}} ({{clientCapacity}}) وموطنه {{clientAddress}}، ومحله المختار مكتب الأستاذ {{lawyerName}} الكائن في {{lawyerAddress}}. أنا محضر محكمة {{courtName}} قد انتقلت وأعلنت {{opponentName}} وموطنه {{opponentAddress}}، وأنذرته بالآتي:',
      },
      {
        id: 'p2',
        heading: 'موضوع الإنذار',
        body: 'ينبه المنذر على المنذر إليه بضرورة تنفيذ التزامه المتمثل في: {{obligationSummary}}، وذلك خلال مهلة قدرها ({{gracePeriodDays}}) يوماً من تاريخ إعلانه بهذا الإنذار الرسمي.',
      },
      {
        id: 'p3',
        heading: 'التنبيه القانوني',
        body: 'وفي حالة انقضاء المهلة المحددة دون تنفيذ، يُعد المنذر إليه في حالة تأخير قانونية، ويضطر المنذر لاتخاذ كافة الإجراءات القضائية اللازمة بما في ذلك ({{legalConsequence}})، مع حفظ كافة حقوقه القانونية قبل المنذر إليه.',
      },
    ],
  },
  {
    id: 'civil_defense_memo',
    title: 'مذكرة دفاع مدنية (شكلية وموضوعية)',
    category: 'civil',
    docKind: 'مذكرة دفاع',
    disputeType: 'civil',
    verification: 'verified',
    summary: 'هيكل دفاع مرتّب يبدأ بالدفوع الشكلية وعدم الاختصاص وعدم القبول قبل التطرق للموضوع.',
    prerequisites: [
      'مراجعة جميع صحف الإعلان ومواعيد الحضور والصفة والمصلحة قبل إبداء الدفوع الموضوعية حتى لا يسقط بعض الدفوع الشكلية.',
    ],
    requiredDocs: [
      'صورة رسمية من صحيفة الدعوى ومحاضر الجلسات.',
      'حافظة المستندات المؤيدة للدفوع.',
    ],
    relatedDefenses: [
      'الدفوع المتعلقة بالبطلان وعدم الاختصاص المحلي (تُبدى قبل التكلم في الموضوع).',
      'الدفع بعدم القبول لانتفاء الصفة أو المصلحة.',
      'الدفع بعدم التنفيذ (المادة 161 مدني) أو بالوفاء أو المقاصة.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'التكلم في الموضوع قبل إبداء الدفوع الشكلية غير المتعلقة بالنظام العام مما يعرّضها للسقوط.',
        source: 'قواعد ترتيب إبداء الدفوع في قانون المرافعات — يُراجع النص المنطبق على كل دفع',
        citationKind: 'opinion',
        verification: 'manual_review',
      },
    ],
    sources: [
      {
        label: 'القانون المدني — الدفع بعدم التنفيذ',
        ref: 'القانون 131 لسنة 1948 — المادة 161',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'قانون المرافعات — الصفة والمصلحة',
        ref: 'القانون 13 لسنة 1968 — المادة 3',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'formalDefenses', label: 'الدفوع الشكلية / عدم القبول', type: 'textarea' },
      { key: 'meritsDefenses', label: 'الدفوع الموضوعية ومناقشة الأدلة', type: 'textarea', required: true },
      { key: 'sessionDate', label: 'تاريخ الجلسة المحددة', type: 'date' },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'محكمة {{courtName}} — {{circuit}}\nمذكرة بدفاع {{clientName}} ({{clientCapacity}})\nضد {{opponentName}} ({{opponentCapacity}})\nفي الدعوى رقم {{caseNumber}} لسنة {{caseYear}} — جلسة {{sessionDate}}',
      },
      {
        id: 'p2',
        heading: 'أولاً: الدفوع الشكلية وبعدم القبول',
        body: '{{formalDefenses}}',
      },
      {
        id: 'p3',
        heading: 'ثانياً: في الموضوع ومناقشة المستندات',
        body: '{{meritsDefenses}}',
      },
      {
        id: 'p4',
        heading: 'الطلبات الختامية',
        body: 'يلتمس {{clientCapacity}} القضاء:\nأصلياً: بقبول الدفوع الشكلية وعدم القبول المثارة بصدر المذكرة.\nاحتياطياً: برفض الدعوى لعدم قيامها على سند من الواقع أو القانون، مع إلزام رافعها بالمصروفات ومقابل أتعاب المحاماة.',
      },
    ],
  },
  {
    id: 'civil_real_estate_claim',
    title: 'صحيفة دعوى عقارية (إطار تحريري)',
    category: 'civil',
    docKind: 'صحيفة دعوى',
    disputeType: 'civil',
    verification: 'manual_review',
    reviewNote: 'تتطلب الدعاوى العقارية مراجعة يدوية دقيقة لاشتراطات الشهر العقاري وقيد الصحيفة، ومواصفات المساحة والحدود، وأحدث تعليمات مصلحة الشهر العقاري.',
    summary: 'إطار صياغة لدعوى عقارية (تسليم / صحة ونفاذ / منع تعرض) مع تنبيه صريح لمراجعة متطلبات الشهر والتسجيل.',
    prerequisites: [
      'التحقق من حدود العقار الأربعة ومساحته ورقم القطعة/الشقة وموقعه الدقيق.',
      'مراجعة مدى وجوب شهر صحيفة الدعوى أو تقديم كشف تحديد مساحي قبل الصياغة النهائية.',
    ],
    requiredDocs: [
      'أصل سند الملكية أو العقد الابتدائي.',
      'كشف رسمي من الضرائب العقارية أو بيانات المساحة والحدود.',
      'ما يثبت قيد أو شهر الصحيفة إن كان النزاع يوجبه.',
    ],
    relatedDefenses: [
      'الدفع بعدم القبول لعدم شهر الصحيفة في الحالات التي يوجبها القانون.',
      'المنازعة في التسلسل الملكي أو الحدود والمساحة.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'إغفال شهر صحيفة الدعوى أو البيانات المساحية الدقيقة في الدعاوى العينية العقارية الواجب شهرها.',
        source: 'قواعد الشهر العقاري والتوثيق — يحتاج مراجعة يدوية لكل نوع دعوى عقارية',
        citationKind: 'opinion',
        verification: 'manual_review',
      },
    ],
    sources: [
      {
        label: 'قانون المرافعات — الصفة والمصلحة والاختصاص',
        ref: 'القانون 13 لسنة 1968 — المادة 3 (المعدّل بالقانون 157 لسنة 2024)',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'متطلبات الشهر العقاري وقيد الصحف العينية',
        ref: 'يحتاج مراجعة يدوية لأحدث النصوص المنطبقة على نوع الدعوى العقارية',
        citationKind: 'drafting',
        verification: 'manual_review',
      },
    ],
    dynamicFields: [
      { key: 'claimSubtype', label: 'نوع الدعوى العقارية (صحة ونفاذ / تسليم / طرد / فرز وتجنيب)', required: true },
      { key: 'propertyDesc', label: 'وصف العقار (العنوان، المساحة، الحدود الأربعة)', type: 'textarea', required: true },
      { key: 'ownershipBasis', label: 'سند الملكية أو الحيازة', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الديباجة والإعلان',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} {{clientName}} ({{clientCapacity}}) وموطنه {{clientAddress}}، ومحله المختار مكتب الأستاذ {{lawyerName}}، انتقلت وأعلنت {{opponentName}} وموطنه {{opponentAddress}}، بالآتي:',
      },
      {
        id: 'p2',
        heading: 'وصف العين والوقائع',
        body: 'بموجب {{ownershipBasis}}، يمتلك/يحوز الطالب العين الآتي بيانها: {{propertyDesc}}. ونظراً لما طرأ من منازعة قانونية، يقيم الطالب هذه الدعوى بطلب: {{claimSubtype}}.',
      },
      {
        id: 'p3',
        heading: 'تنبيه إجرائي للمراجعة قبل الإيداع',
        body: '[تُستكمل هذه الفقرة بعد مراجعة اشتراطات الشهر العقاري وكشف التحديد المساحي وسداد الرسم وقواعد قيد الصحيفة المنطبقة على ({{claimSubtype}})].',
      },
      {
        id: 'p4',
        heading: 'الطلبات',
        body: 'يلتمس الطالب القضاء بـ: {{claimSubtype}} بالنسبة للعين الموضحة الحدود والمعالم بصلب الصحيفة، مع المصروفات ومقابل أتعاب المحاماة.',
      },
    ],
  },

  // ─────────────────── 2. عمالي (قانون العمل الجديد 14/2025) ───────────────────
  {
    id: 'labor_worker_claim',
    title: 'صحيفة دعوى عمالية للعامل (قانون العمل 14/2025)',
    category: 'labor',
    docKind: 'صحيفة دعوى',
    disputeType: 'labor',
    verification: 'verified',
    summary: 'مطالبة بحقوق العامل أمام المحكمة العمالية المتخصصة وفق قانون العمل رقم 14 لسنة 2025 (التسوية الودية اختيارية).',
    prerequisites: [
      'مراعاة أن المحاكم العمالية المتخصصة باشرت عملها منذ 1 أكتوبر 2025.',
      'التسوية الودية وفق المادة 149 والقرار 299 لسنة 2025 اختيارية ولا تمنع حق التقاضي المباشر.',
      'إعفاء العامل من الرسوم القضائية وضريبة الدمغة في جميع مراحل التقاضي بموجب المادة 7 من قانون الإصدار (مع سلطة المحكمة في المصروفات عند رفض الدعوى).',
    ],
    requiredDocs: [
      'عقد العمل أو ما يثبت علاقة العمل والأجر.',
      'مفردات المرتب أو كشف التحويل البنكي / شهادة التأمينات.',
      'خطاب الإنهاء أو محضر إثبات الحالة إن وُجد.',
      'محضر تسوية مكتب العمل إن سُلك هذا المسار الاختياري.',
    ],
    relatedDefenses: [
      'منازعة صاحب العمل في قيام علاقة العمل أو مقدار الأجر الفعلي.',
      'الدفع بالتقادم العمالي (يُراجع الميعاد الدقيق في قانون 14/2025 قبل الإيداع).',
      'الدفع بوجود مخالفة تأديبية ثابتة.',
    ],
    fatalErrors: [
      {
        outcome: 'lack_of_jurisdiction',
        text: 'رفع الدعوى أمام محكمة مدنية عادية بدلاً من المحكمة العمالية المتخصصة.',
        source: 'قانون العمل 14 لسنة 2025 — المادتان 176 و177',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'merits_rejection',
        text: 'إغفال تحديد مفردات الأجر ومدة الخدمة وتواريخ المطالبات بدقة قابلة للفحص المحاسبي.',
        source: 'اقتراح صياغي قائم على قواعد الإثبات',
        citationKind: 'drafting',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون العمل الجديد — اختصاص المحاكم العمالية المتخصصة',
        ref: 'القانون 14 لسنة 2025 — المادتان 176 و177 (نافذة منذ 1 أكتوبر 2025)',
        date: '1 أكتوبر 2025',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'قانون إصدار قانون العمل — إعفاء العمال من الرسوم والدمغة',
        ref: 'القانون 14 لسنة 2025 — المادة 7 من قانون الإصدار',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'التسوية الودية الاختيارية (مع عدم الإخلال بحق التقاضي)',
        ref: 'المادة 149 من قانون 14 لسنة 2025 والقرار رقم 299 لسنة 2025',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'jobTitle', label: 'المسمى الوظيفي', required: true },
      { key: 'hireDate', label: 'تاريخ بداية العمل', type: 'date', required: true },
      { key: 'endDate', label: 'تاريخ انتهاء العلاقة (إن انتهت)', type: 'date' },
      { key: 'monthlyWage', label: 'الأجر الشهري الشامل (جنيه مصري)', type: 'number', required: true },
      { key: 'workerClaims', label: 'المطالبات العمالية التفصيلية', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الديباجة والإعلان',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} {{clientName}} (العامل) وموطنه {{clientAddress}}، ومحله المختار مكتب الأستاذ {{lawyerName}}، انتقلت وأعلنت {{opponentName}} (صاحب العمل / الممثل القانوني) ومقره {{opponentAddress}}، للحضور أمام المحكمة العمالية المتخصصة بمحكمة {{courtName}} — {{circuit}}.',
      },
      {
        id: 'p2',
        heading: 'الوقائع وعلاقة العمل',
        body: 'التحق الطالب بالعمل لدى المعلن إليه اعتباراً من تاريخ {{hireDate}} بوظيفة ({{jobTitle}}) بأجر شهري شامل قدره ({{monthlyWage}}) جنيه مصري، واستمر في عمله حتى {{endDate}} (إن انتهت العلاقة). إلا أنه لم يحصل على مستحقاته المتمثلة في: {{workerClaims}}.',
      },
      {
        id: 'p3',
        heading: 'الأساس القانوني والإعفاء من الرسوم',
        body: 'تختص المحكمة العمالية المتخصصة بنظر هذا النزاع عملاً بأحكام قانون العمل رقم 14 لسنة 2025 (المادتان 176 و177). كما يُعفى العامل من الرسوم القضائية وضريبة الدمغة في جميع مراحل التقاضي وفقاً للمادة 7 من قانون الإصدار، مع الإشارة إلى أن التسوية الودية وفق المادة 149 والقرار 299 لسنة 2025 اختيارية ولا تحجب حق التقاضي المباشر.',
      },
      {
        id: 'p4',
        heading: 'الطلبات',
        body: 'يلتمس الطالب القضاء بإلزام المعلن إليه بأن يؤدي له كافة مستحقاته العمالية الموضحة بصدر الصحيفة ({{workerClaims}}) مع تسليم مسوغات التعيين وشهادة الخبرة إن لم تُسلّم، ومقابل أتعاب المحاماة.',
      },
    ],
  },
  {
    id: 'labor_disciplinary_dismissal',
    title: 'طلب فصل تأديبي أمام المحكمة العمالية',
    category: 'labor',
    docKind: 'طلب إجرائي',
    disputeType: 'labor',
    verification: 'manual_review',
    reviewNote: 'الفصل التأديبي للعامل من اختصاص المحكمة العمالية وحدها وفق قانون العمل 14 لسنة 2025 — يجب مراجعة رقم المادة الدقيقة وإجراءات التحقيق ومواعيد العرض في النص الرسمي قبل الإيداع.',
    summary: 'إطار طلب صاحب العمل عرض واقعة مخالفة جسيمة على المحكمة العمالية المختصة للنظر في الفصل التأديبي.',
    prerequisites: [
      'إجراء تحقيق إداري رسمي موثق مع العامل وسماع أقواله.',
      'تذكّر أن قرار الفصل التأديبي يختص به القضاء العمالي وحده ولا يجوز توقيعه منفرداً بإرادة صاحب العمل.',
    ],
    requiredDocs: [
      'عقد العمل وملف خدمة العامل.',
      'محضر التحقيق الإداري ومذكرة العرض.',
      'الأدلة المادية على المخالفة المنسوبة للعامل.',
    ],
    relatedDefenses: [
      'بطلان التحقيق الإداري لعدم إخطار العامل أو عدم تمكينه من الدفاع.',
      'انتفاء جسامة المخالفة أو سقوط الحق التأديبي.',
    ],
    fatalErrors: [
      {
        outcome: 'nullity',
        text: 'توقيع فصل تأديبي بقرار إداري منفرد دون اللجوء للمحكمة العمالية المختصة.',
        source: 'قانون العمل رقم 14 لسنة 2025 — اختصاص الفصل للمحكمة العمالية (تُراجع المادة التفصيلية وميعاد الإحالة يدوياً)',
        citationKind: 'statute',
        verification: 'manual_review',
      },
    ],
    sources: [
      {
        label: 'قانون العمل الجديد — المحاكم العمالية المتخصصة',
        ref: 'القانون 14 لسنة 2025 — المادتان 176 و177',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'تفاصيل إجراءات ومواعيد طلب الفصل التأديبي',
        ref: 'يحتاج مراجعة يدوية لنص المادة المنظمة للجزاءات والفصل في القانون 14 لسنة 2025',
        citationKind: 'drafting',
        verification: 'manual_review',
      },
    ],
    dynamicFields: [
      { key: 'workerName', label: 'اسم العامل ووظيفته', required: true },
      { key: 'violationDetails', label: 'تفصيل المخالفة المنسوبة وتاريخها', type: 'textarea', required: true },
      { key: 'investigationDate', label: 'تاريخ التحقيق الإداري', type: 'date', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'السيد الأستاذ المستشار/ رئيس المحكمة العمالية المتخصصة بمحكمة {{courtName}}\nتحية طيبة وبعد،\nمقدمه لسيادتكم {{clientName}} (بصفته صاحب العمل)، ضـد {{opponentName}} ({{workerName}}).',
      },
      {
        id: 'p2',
        heading: 'وقائع المخالفة والتحقيق',
        body: 'بتاريخ التحقيق {{investigationDate}}، أُجري تحقيق إداري مع المعروض ضده بشأن ما نُسب إليه من: {{violationDetails}}.',
      },
      {
        id: 'p3',
        heading: 'الطلبات والمراجعة المطلوبة',
        body: 'إعمالاً لقواعد الفصل التأديبي الخاضع لاختصاص المحكمة العمالية في القانون رقم 14 لسنة 2025 [يُراجع رقم المادة وميعاد الإحالة بالنص الرسمي]، يلتمس الطالب القضاء بفصل المعروض ضده تأديبياً على ضوء ما ثبت بأوراق التحقيق.',
      },
    ],
  },
  {
    id: 'labor_defense_memo',
    title: 'مذكرة رد ودفاع عمالية',
    category: 'labor',
    docKind: 'مذكرة دفاع',
    disputeType: 'labor',
    verification: 'verified',
    summary: 'مذكرة دفاع متوازنة لصاحب العمل أو العامل أمام المحكمة العمالية لمناقشة الأجر والمدة والمستندات.',
    prerequisites: [
      'مراجعة كشوف الأجور والتأمينات ومستندات التحويل البنكي ومطابقتها بالطلبات.',
    ],
    requiredDocs: [
      'صورة صحيفة الدعوى العمالية.',
      'ملف الخدمة أو مفردات الأجر والتأمينات.',
    ],
    relatedDefenses: [
      'عدم ثبوت الأجر المدّعى به أو بدلاته.',
      'براءة الذمة من المستحقات بإيصالات أو تحويلات رسمية.',
    ],
    fatalErrors: [
      {
        outcome: 'merits_rejection',
        text: 'تقديم دفاع عام دون إرفاق مستندات الأجر والمدة الفعلية والحضور.',
        source: 'المادة 1 من قانون الإثبات رقم 25 لسنة 1968',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون العمل الجديد — اختصاص المحاكم العمالية',
        ref: 'القانون 14 لسنة 2025 — المادتان 176 و177',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'defenseRole', label: 'صفة مقدم المذكرة (العامل / صاحب العمل)', required: true },
      { key: 'defensePoints', label: 'أوجه الرد والمستندات المؤيدة', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'المحكمة العمالية المتخصصة بمحكمة {{courtName}} — {{circuit}}\nمذكرة بدفاع {{clientName}} ({{defenseRole}})\nضد {{opponentName}} في الدعوى رقم {{caseNumber}} لسنة {{caseYear}}',
      },
      {
        id: 'p2',
        heading: 'أوجه الدفاع والرد',
        body: '{{defensePoints}}',
      },
      {
        id: 'p3',
        heading: 'الطلبات',
        body: 'يلتمس مقدم المذكرة القضاء وفقاً لما ثبت بالمستندات المقدمة أمام عدالة المحكمة، مع حفظ كافة الحقوق الأخرى.',
      },
    ],
  },

  // ─────────────────── 3. محاكم الأسرة ───────────────────
  {
    id: 'family_settlement_request',
    title: 'طلب تسوية منازعات أسرية',
    category: 'family',
    docKind: 'طلب إجرائي',
    disputeType: 'family',
    verification: 'verified',
    summary: 'الطلب الإجرائي السابق على رفع دعاوى الأسرة أمام مكتب تسوية المنازعات الأسرية وفق القانون 10 لسنة 2004.',
    prerequisites: [
      'التأكد من عدم كون الدعوى ضمن الاستثناءات القانونية التي لا تستلزم اللجوء لمكتب التسوية (المادة 6 من قانون 10 لسنة 2004).',
      'إرفاق مستندات الزواج/الطلاق وشهادات ميلاد الصغار إن وجدوا.',
    ],
    requiredDocs: [
      'صورة بطاقة الرقم القومي لمقدم الطلب.',
      'صورة وثيقة الزواج أو الطلاق.',
      'صور شهادات ميلاد الصغار (إن تعلّق الطلب بهم).',
    ],
    relatedDefenses: [
      'الدفع بعدم قبول الدعوى لعدم سبق عرض النزاع على مكتب التسوية في الدعاوى الملزمة بذلك.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'رفع دعوى أسرة خاضعة للمادة 6 مباشرة دون سبق تقديم طلب تسوية أمام مكتب تسوية المنازعات الأسرية.',
        source: 'قانون إنشاء محاكم الأسرة رقم 10 لسنة 2004 — المادتان 5 و6',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون إنشاء محاكم الأسرة — مكتب تسوية المنازعات الأسرية',
        ref: 'القانون 10 لسنة 2004 — المادتان 5 و6',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'disputeSubject', label: 'موضوع الطلب الأسري (نفقة / رؤية / خلع / حضانة...)', required: true },
      { key: 'settlementGoal', label: 'ملخص الطلب المطلوب تسويته', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'السيد الأستاذ رئيس مكتب تسوية المنازعات الأسرية بمحكمة أسرة {{courtName}}\nتحية طيبة وبعد،\nمقدمه: {{clientName}} — ومقيم في: {{clientAddress}}\nضد: {{opponentName}} — ومقيم في: {{opponentAddress}}',
      },
      {
        id: 'p2',
        heading: 'موضوع طلب التسوية',
        body: 'يتقدم الطالب بطلب التسوية الودية عملاً بالمادتين 5 و6 من القانون رقم 10 لسنة 2004 بشأن: ({{disputeSubject}}).\nبيان الطلب: {{settlementGoal}}.',
      },
      {
        id: 'p3',
        heading: 'الختام',
        body: 'يلتمس مقدم الطلب تحديد جلسة لمحاولة التوفيق وإثبات ما يتم بالمحضر الرسمي، أو إصدار شهادة التسوية اللازمة لاتخاذ الإجراءات القضائية.',
      },
    ],
  },
  {
    id: 'family_khul_claim',
    title: 'صحيفة دعوى خلع (مادة 20 قانون 1/2000)',
    category: 'family',
    docKind: 'صحيفة دعوى',
    disputeType: 'family',
    verification: 'verified',
    summary: 'صحيفة دعوى تطليق خلعاً وفق المادة 20 من القانون رقم 1 لسنة 2000 مع بيان التنازل ورد عاجل الصداق.',
    prerequisites: [
      'التأكد من تقديم طلب التسوية الأسرية أولاً أمام مكتب تسوية المنازعات الأسرية (القانون 10 لسنة 2004).',
      'إقرار الزوجة الصريح ببغض الحياة الزوجية وخشية ألا تقيم حدود الله.',
      'التنازل عن جميع حقوقها المالية الشرعية ورد مقدم الصداق الذي أُعطي لها.',
    ],
    requiredDocs: [
      'أصل وثيقة الزواج الرسمية.',
      'شهادة/إفادة مكتب تسوية المنازعات الأسرية.',
      'إنذار عرض رسمي لمقدم الصداق المثبت بالوثيقة.',
      'شهادات ميلاد الصغار إن وجدوا.',
    ],
    relatedDefenses: [
      'الدفع بعدم القبول لعدم اللجوء لمكتب التسوية أو عدم عرض مقدم الصداق.',
      'المنازعة في الصورية أو في مقدار عاجل الصداق الحقيقي.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'إغفال اللجوء لمكتب تسوية المنازعات الأسرية أو إغفال الإقرار الصريح والتنازل ورد مقدم الصداق.',
        source: 'المادة 20 من القانون رقم 1 لسنة 2000 والمادتان 5 و6 من القانون رقم 10 لسنة 2004',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون تنظيم بعض أوضاع وإجراءات التقاضي في مسائل الأحوال الشخصية — الخلع',
        ref: 'القانون 1 لسنة 2000 — المادة 20',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'قانون محاكم الأسرة — التسوية السابقة',
        ref: 'القانون 10 لسنة 2004 — المادتان 5 و6',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'marriageDate', label: 'تاريخ عقد الزواج', type: 'date', required: true },
      { key: 'dowryAmount', label: 'مقدم الصداق المثبت بالوثيقة (جنيه مصري)', type: 'number', required: true },
      { key: 'settlementRef', label: 'رقم وتاريخ طلب التسوية', required: true },
      { key: 'tenderNoticeRef', label: 'بيانات إنذار عرض مقدم الصداق', type: 'text' },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الديباجة والإعلان',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} السيدة {{clientName}} وموطنها {{clientAddress}}، ومحله المختار مكتب الأستاذ {{lawyerName}}، انتقلت وأعلنت {{opponentName}} وموطنه {{opponentAddress}}، للحضور أمام محكمة أسرة {{courtName}} — {{circuit}}.',
      },
      {
        id: 'p2',
        heading: 'الوقائع والتسوية',
        body: 'الطالبة زوجة للمعلن إليه بموجب عقد الزواج الرسمي المؤرخ في {{marriageDate}} على مقدم صداق قدره ({{dowryAmount}}) جنيه مصري. وحيث تبغض الطالبة الحياة الزوجية معه وتخشى ألا تقيم حدود الله بسبب هذا البغض، ولا سبيل لاستمرار الحياة الزوجية بينهما، فقد تقدمت بطلب التسوية رقم {{settlementRef}} دون تمام الصلح، وعرضت مقدم الصداق رسمياً ({{tenderNoticeRef}}).',
      },
      {
        id: 'p3',
        heading: 'الأساس القانوني',
        body: 'تنص المادة 20 من القانون رقم 1 لسنة 2000 على أن للزوجين أن يتراضيا على الخلع، فإن لم يتراضيا وأقامت الزوجة دعواها بطلبه وافتدت نفسها وتنازلت عن جميع حقوقها المالية الشرعية وردت عليه الصداق الذي أعطاه لها حكمت المحكمة بتطليقها عليه طلقة بائنة غير قابلة للطعن.',
      },
      {
        id: 'p4',
        heading: 'الطلبات',
        body: 'تلتمس الطالبة القضاء بتطليقها على المعلن إليه خلعاً طلقة بائنة مقابل تنازلها عن كافة حقوقها المالية الشرعية ورد مقدم الصداق البالغ ({{dowryAmount}}) جنيه مصري، مع المصروفات ومقابل أتعاب المحاماة.',
      },
    ],
  },
  {
    id: 'family_alimony_claim',
    title: 'صحيفة دعوى نفقة (زوجية / صغار)',
    category: 'family',
    docKind: 'صحيفة دعوى',
    disputeType: 'family',
    verification: 'manual_review',
    reviewNote: 'تتعدد النصوص المنظمة لحالات النفقة وأنواعها وتقدير الدخل؛ راجع النصوص الموضوعية المحددة لنوع النفقة المطلوبة (زوجية / عدة / متعة / صغار) في قانون الأحوال الشخصية الساري.',
    summary: 'إطار صحيفة مطالبة بالنفقة أمام محكمة الأسرة مع التحقق من طلب التسوية وإثبات يسار الملتزم.',
    prerequisites: [
      'التأكد من تقديم طلب تسوية المنازعات الأسرية (القانون 10 لسنة 2004).',
      'تحديد نوع النفقة المطلوبة وتاريخ التوقف عن الإنفاق.',
    ],
    requiredDocs: [
      'وثيقة الزواج أو الطلاق وشهادات ميلاد الصغار.',
      'مستندات الدخل والتحريات أو طلب التصريح بالاستعلام عن الدخل.',
      'إفادة مكتب تسوية المنازعات الأسرية.',
    ],
    relatedDefenses: [
      'المنازعة في مقدار الدخل واليسار.',
      'إثبات الإنفاق الفعلي أو سقوط الحق في بعض الحالات.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'عدم اللجوء لمكتب تسوية المنازعات الأسرية قبل رفع الدعوى.',
        source: 'قانون محاكم الأسرة رقم 10 لسنة 2004 — المادتان 5 و6',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون محاكم الأسرة — التسوية السابقة',
        ref: 'القانون 10 لسنة 2004 — المادتان 5 و6',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'أحكام تقدير النفقة وحالاتها',
        ref: 'يحتاج مراجعة يدوية للنص الموضوعي المنطبق على نوع النفقة المطلوبة',
        citationKind: 'drafting',
        verification: 'manual_review',
      },
    ],
    dynamicFields: [
      { key: 'alimonyType', label: 'نوع النفقة (زوجية / صغار / مسكن / تعليم...)', required: true },
      { key: 'stopDate', label: 'تاريخ الامتناع عن الإنفاق', type: 'date', required: true },
      { key: 'incomeInfo', label: 'معلومات عن عمل ودخل المعلن إليه', type: 'textarea' },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الديباجة',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} {{clientName}} وموطنها {{clientAddress}}، ومحله المختار مكتب الأستاذ {{lawyerName}}، أعلنت {{opponentName}} وموطنه {{opponentAddress}}، للحضور أمام محكمة أسرة {{courtName}} — {{circuit}}.',
      },
      {
        id: 'p2',
        heading: 'الوقائع',
        body: 'يمتنع المعلن إليه عن الإنفاق على الطالب/الصغار اعتباراً من تاريخ {{stopDate}} رغم يساره وقدرته على الكسب ({{incomeInfo}}). وقد جرى عرض النزاع على مكتب تسوية المنازعات الأسرية دون تمام التسوية.',
      },
      {
        id: 'p3',
        heading: 'الطلبات',
        body: 'يلتمس الطالب القضاء بفرض ({{alimonyType}}) اعتباراً من تاريخ {{stopDate}} وأمر المعلن إليه بأدائها في مواعيدها، مع التصريح بالاستعلام عن دخله الحقيقي إن لزم، وإلزامه بالمصروفات ومقابل أتعاب المحاماة.',
      },
    ],
  },
  {
    id: 'family_defense_memo',
    title: 'مذكرة دفاع أسرية',
    category: 'family',
    docKind: 'مذكرة دفاع',
    disputeType: 'family',
    verification: 'verified',
    summary: 'مذكرة دفاع منظمة أمام محكمة الأسرة لمناقشة شروط القبول واليسار والحضانة ومستندات الدعوى.',
    prerequisites: [
      'مراجعة شهادة مكتب تسوية المنازعات الأسرية وحوافز الدخل الرسمية.',
    ],
    requiredDocs: [
      'صورة صحيفة الدعوى.',
      'المستندات المثبتة للالتزام أو الدخل أو المسكن.',
    ],
    relatedDefenses: [
      'عدم القبول لعدم عرض النزاع على مكتب التسوية.',
      'المبالغة في التقدير بما يجاوز القدرة الفعلية.',
    ],
    fatalErrors: [
      {
        outcome: 'merits_rejection',
        text: 'عدم إرفاق مستندات رسمية بالدخل الفعلي أو الأعباء العائلية الثابتة.',
        source: 'المادة 1 من قانون الإثبات رقم 25 لسنة 1968',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون محاكم الأسرة',
        ref: 'القانون 10 لسنة 2004 — المادتان 5 و6',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'defenseSummary', label: 'الدفوع الشكلية والموضوعية الأسرية', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'محكمة أسرة {{courtName}} — {{circuit}}\nمذكرة بدفاع {{clientName}} ({{clientCapacity}})\nضد {{opponentName}} في الدعوى رقم {{caseNumber}} لسنة {{caseYear}}',
      },
      {
        id: 'p2',
        heading: 'أوجه الدفاع',
        body: '{{defenseSummary}}',
      },
      {
        id: 'p3',
        heading: 'الطلبات',
        body: 'يلتمس مقدم المذكرة القضاء وفقاً للدفوع الثابتة بصدرها ومستندات الملف، مع حفظ كافة الحقوق.',
      },
    ],
  },

  // ─────────────────── 4. جنائي (القانون 150/1950 الساري + 1/2024) ───────────────────
  {
    id: 'criminal_misdemeanor_opposition',
    title: 'تقرير ومذكرة معارضة في جنحة غيابية',
    category: 'criminal',
    docKind: 'طعن / تقرير طعن',
    disputeType: 'misdemeanor',
    verification: 'verified',
    summary: 'الطعن بالمعارضة في حكم غيابي صادر في جنحة خلال 10 أيام من تاريخ الإعلان القانوني (المادة 398 إ.ج).',
    prerequisites: [
      'التأكد من سريان قانون الإجراءات الجنائية 150 لسنة 1950 (تأجّل نفاذ القانون 174 لسنة 2025 بالقانون 160 لسنة 2026 إلى 1 أكتوبر 2027).',
      'احتساب مهلة العشرة أيام من تاريخ الإعلان الصحيح للحكم الغيابي لا من تاريخ صدوره (مع مراعاة العطلات الرسمية).',
    ],
    requiredDocs: [
      'شهادة رسمية أو صورة الحكم الغيابي ومحضر الإعلان.',
      'توكيل جنائي رسمي للمحامي.',
    ],
    relatedDefenses: [
      'عدم قبول المعارضة شكلاً إذا تجاوزت 10 أيام من إعلان صحيح.',
      'بطلان إعلان الحكم الغيابي لفتح باب الميعاد.',
      'دفوع البراءة أو انقضاء الدعوى الجنائية بمضي المدة.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'التقرير بالمعارضة بعد فوات ميعاد 10 أيام من تاريخ إعلان الحكم الغيابي دون عذر مقبول أو بطلان بالإعلان.',
        source: 'المادة 398 من قانون الإجراءات الجنائية رقم 150 لسنة 1950',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون الإجراءات الجنائية الساري — ميعاد المعارضة',
        ref: 'القانون 150 لسنة 1950 — المادة 398 (سارٍ؛ قانون 174/2025 مؤجل بالقانون 160/2026 حتى 1 أكتوبر 2027)',
        date: '1 أكتوبر 2027 (موعد النفاذ المؤجل للقانون الجديد)',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'judgmentDate', label: 'تاريخ صدور الحكم الغيابي', type: 'date', required: true },
      { key: 'serviceDate', label: 'تاريخ إعلان الحكم الغيابي (إن أُعلن)', type: 'date' },
      { key: 'sentenceSummary', label: 'منطوق الحكم الغيابي', required: true },
      { key: 'defenseBasis', label: 'أوجه المعارضة والدفاع', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'محكمة جنح {{courtName}} — {{circuit}}\nمذكرة بأوجه المعارضة في الجنحة رقم {{caseNumber}} لسنة {{caseYear}}\nمقدمة من الدفاع عن المتهم: {{clientName}}',
      },
      {
        id: 'p2',
        heading: 'القبول الشكلي',
        body: 'صدر الحكم الغيابي بتاريخ {{judgmentDate}} قاضياً بـ: ({{sentenceSummary}}). وتاريخ الإعلان: {{serviceDate}}. وحيث إن المعارضة تُرفع خلال عشرة أيام من تاريخ الإعلان القانوني عملاً بالمادة 398 من قانون الإجراءات الجنائية رقم 150 لسنة 1950، فإن المعارضة مقبولة شكلاً.',
      },
      {
        id: 'p3',
        heading: 'في الموضوع وأوجه الدفاع',
        body: '{{defenseBasis}}',
      },
      {
        id: 'p4',
        heading: 'الطلبات',
        body: 'يلتمس الدفاع قبول المعارضة شكلاً وفي الموضوع بإلغاء الحكم المعارض فيه والقضاء ببراءة المتهم، واحتياطياً بما تراه المحكمة من أسباب الرأفة أو التحقيق.',
      },
    ],
  },
  {
    id: 'criminal_misdemeanor_appeal',
    title: 'مذكرة / تقرير استئناف جنحة',
    category: 'criminal',
    docKind: 'طعن / تقرير طعن',
    disputeType: 'misdemeanor',
    verification: 'verified',
    summary: 'استئناف حكم صادر من محكمة الجنح الجزئية أمام محكمة الجنح المستأنفة وفق المادة 406 من قانون الإجراءات الجنائية 150/1950.',
    prerequisites: [
      'مراجعة تاريخ صدور الحكم الحضوري أو تاريخ الفصل في المعارضة لاحتساب ميعاد الاستئناف القانوني.',
      'التأكد من إيداع التقرير بقلم الكتاب وفق الإجراءات المقررة.',
    ],
    requiredDocs: [
      'صورة رسمية من الحكم المستأنف ومنطوقه.',
      'محاضر الجلسات أمام محكمة أول درجة.',
      'توكيل جنائي رسمي.',
    ],
    relatedDefenses: [
      'الدفع بسقوط الاستئناف أو عدم قبوله شكلاً للتقرير خارج الميعاد.',
      'مناقشة كفاية الأدلة والخطأ في تطبيق القانون أو القصور في التسبيب.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'التأخر في التقرير بالاستئناف بعد الميعاد القانوني المقرر بالمادة 406 إجراءات جنائية.',
        source: 'المادة 406 من قانون الإجراءات الجنائية رقم 150 لسنة 1950',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون الإجراءات الجنائية الساري — استئناف الجنح',
        ref: 'القانون 150 لسنة 1950 — المادة 406',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'firstJudgmentDate', label: 'تاريخ حكم أول درجة', type: 'date', required: true },
      { key: 'verdictText', label: 'منطوق الحكم المستأنف', required: true },
      { key: 'appealGrounds', label: 'أسباب الاستئناف والدفوع', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'محكمة جنح مستأنف {{courtName}} — {{circuit}}\nمذكرة بأسباب استئناف الجنحة رقم {{caseNumber}} لسنة {{caseYear}}\nالمستأنف (المتهم): {{clientName}}',
      },
      {
        id: 'p2',
        heading: 'الواقع والحكم المستأنف',
        body: 'بتاريخ {{firstJudgmentDate}} أصدرت محكمة أول درجة حكمها القاضي بـ: ({{verdictText}}). ولما كان الحكم قد جانب الصواب في الواقع والقانون، فإن المستأنف يطعن عليه بالاستئناف وفقاً للمادة 406 من قانون الإجراءات الجنائية رقم 150 لسنة 1950.',
      },
      {
        id: 'p3',
        heading: 'أسباب الاستئناف',
        body: '{{appealGrounds}}',
      },
      {
        id: 'p4',
        heading: 'الطلبات',
        body: 'يلتمس الدفاع قبول الاستئناف شكلاً وفي الموضوع بإلغاء الحكم المستأنف والقضاء ببراءة المتهم.',
      },
    ],
  },
  {
    id: 'criminal_felony_appeal',
    title: 'تقرير / مذكرة استئناف جناية (قانون 1/2024)',
    category: 'criminal',
    docKind: 'طعن / تقرير طعن',
    disputeType: 'felony',
    verification: 'verified',
    summary: 'استئناف حكم محكمة جنايات أول درجة أمام محكمة الجنايات المستأنفة خلال 40 يوماً للمحكوم عليه (و60 يوماً للنائب العام).',
    prerequisites: [
      'التأكد من تاريخ صدور الحكم الحضوري: مهلة المحكوم عليه 40 يوماً، ومهلة النائب العام 60 يوماً (المادة 419 مكرراً 4).',
      'التنبّه إلى أن الاستئناف لا يوقف تنفيذ الحكم إلا في الإعدام أو إذا أمرت المحكمة بوقف التنفيذ (المادة 419 مكرراً 9).',
    ],
    requiredDocs: [
      'صورة رسمية كاملة من حكم جنايات أول درجة وأسبابه.',
      'محاضر جلسات المحاكمة والتحقيقات.',
      'توكيل رسمي يبيح التقرير بالاستئناف.',
    ],
    relatedDefenses: [
      'البطلان في إجراءات التحقيق أو القبض والتفتيش.',
      'القصور في التسبيب والفساد في الاستدلال ومخالفة الثابت بالأوراق.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'تجاوز مهلة 40 يوماً للمحكوم عليه عند التقرير باستئناف حكم الجناية.',
        source: 'المادتان 419 مكرراً و419 مكرراً 4 من قانون الإجراءات الجنائية المضافتين بالقانون 1 لسنة 2024',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'استئناف أحكام الجنايات — الحق في الاستئناف والميعاد ووقف التنفيذ',
        ref: 'القانون رقم 1 لسنة 2024 — المواد 419 مكرراً، 419 مكرراً 4 (40/60 يوماً)، 419 مكرراً 9',
        date: '17 يناير 2024',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    dynamicFields: [
      { key: 'felonyJudgmentDate', label: 'تاريخ صدور حكم الجنايات', type: 'date', required: true },
      { key: 'verdictSummary', label: 'منطوق الحكم المستأنف', required: true },
      { key: 'stayRequest', label: 'طلب وقف التنفيذ (إن كان له مقتضٍ)', type: 'text' },
      { key: 'appealReasons', label: 'أسباب الاستئناف القانونية والواقعية', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'محكمة الجنايات المستأنفة — {{courtName}} ({{circuit}})\nمذكرة بأسباب استئناف الجناية رقم {{caseNumber}} لسنة {{caseYear}}\nالمستأنف: {{clientName}}',
      },
      {
        id: 'p2',
        heading: 'الشكل والميعاد القانوني',
        body: 'بتاريخ {{felonyJudgmentDate}} صدر حكم محكمة جنايات أول درجة قاضياً بـ: ({{verdictSummary}}). ويُرفع هذا الاستئناف خلال الميعاد القانوني المقرر بـ 40 يوماً للمحكوم عليه عملاً بالمادتين 419 مكرراً و419 مكرراً 4 المضافتين بالقانون رقم 1 لسنة 2024.',
      },
      {
        id: 'p3',
        heading: 'أسباب الطعن بالاستئناف',
        body: '{{appealReasons}}',
      },
      {
        id: 'p4',
        heading: 'الطلبات وملحوظة وقف التنفيذ',
        body: 'يلتمس الدفاع قبول الاستئناف شكلاً وفي الموضوع بإلغاء الحكم المستأنف والقضاء ببراءة المستأنف. وبخصوص وقف التنفيذ يُراعى نص المادة 419 مكرراً 9 (لا يوقف التنفيذ تلقائياً إلا في الإعدام أو بأمر المحكمة): {{stayRequest}}.',
      },
    ],
  },
  {
    id: 'criminal_defense_memo',
    title: 'مذكرة دفاع جنائية (إطار عام)',
    category: 'criminal',
    docKind: 'مذكرة دفاع',
    disputeType: 'misdemeanor',
    verification: 'manual_review',
    reviewNote: 'القالب إطار دفاعي مرن لا يفرض مواد عقابية مسبقة — أضف نصوص قانون العقوبات أو الإجراءات المنطبقة تحديداً على وصف التهمة بأمر الإحالة.',
    summary: 'هيكل دفاع جنائي مرتب (بطلان إجراءات / دفوع موضوعية / مناقشة أدلة الإثبات / طلبات احتياطية).',
    prerequisites: [
      'مطابقة قيد ووصف الاتهام بدقة مع أوراق التحقيق وتجنّب الاستناد إلى أرقام مواد أو أحكام غير متحقَّق منها.',
    ],
    requiredDocs: [
      'صورة محضر الضبط والتحقيقات وتقارير المعمل/الطب الشرعي.',
      'أمر الإحالة أو ورقة التكليف بالحضور.',
    ],
    relatedDefenses: [
      'بطلان القبض والتفتيش (بحسب الواقعة وتوافر حالة التلبس من عدمه).',
      'التناقض بين الدليل القولي والفني، أو عدم معقولية تصوير الواقعة.',
      'انتفاء القصد الجنائي أو شيوع الاتهام.',
    ],
    fatalErrors: [
      {
        outcome: 'merits_rejection',
        text: 'إرسال دفوع نظرية عامة دون ربطها بصفحة وسطر من أوراق التحقيق والمحاضر.',
        source: 'اقتراح صياغي عملي',
        citationKind: 'drafting',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون الإجراءات الجنائية الساري',
        ref: 'القانون 150 لسنة 1950 (المعدّل بالقانون 1/2024 للجنايات؛ قانون 174/2025 مؤجل إلى 1 أكتوبر 2027)',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'مواد التجريم والعقاب والدفوع الخاصة بالتهمة',
        ref: 'يحتاج مراجعة يدوية بحسب قيد ووصف الاتهام في ملف القضية',
        citationKind: 'drafting',
        verification: 'manual_review',
      },
    ],
    dynamicFields: [
      { key: 'chargeText', label: 'قيد ووصف الاتهام كما ورد بالأوراق', type: 'textarea', required: true },
      { key: 'proceduralDefenses', label: 'الدفوع الشكلية والإجرائية', type: 'textarea' },
      { key: 'substantiveDefenses', label: 'الدفوع الموضوعية وتفنيد الأدلة', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'محكمة {{courtName}} — {{circuit}}\nمذكرة بدفاع المتهم: {{clientName}}\nفي القضية رقم {{caseNumber}} لسنة {{caseYear}}',
      },
      {
        id: 'p2',
        heading: 'موجز الاتهام',
        body: 'أُحيل المتهم للمحاكمة بتهمة: {{chargeText}}.',
      },
      {
        id: 'p3',
        heading: 'الدفوع الإجرائية والشكلية',
        body: '{{proceduralDefenses}}',
      },
      {
        id: 'p4',
        heading: 'الدفوع الموضوعية ومناقشة الأدلة',
        body: '{{substantiveDefenses}}',
      },
      {
        id: 'p5',
        heading: 'الطلبات',
        body: 'يلتمس الدفاع القضاء أصلياً ببراءة المتهم مما أُسند إليه، واحتياطياً بما تراه المحكمة من إجراءات تحقيق تكميلية أو أسباب قانونية مخففة.',
      },
    ],
  },

  // ─────────────────── 5. اقتصادي وشركات ───────────────────
  {
    id: 'companies_assembly_objection',
    title: 'صحيفة اعتراض / منازعة قرار جمعية عمومية لشركة',
    category: 'economic_companies',
    docKind: 'صحيفة دعوى',
    disputeType: 'economic_companies',
    verification: 'manual_review',
    reviewNote: 'راجع الاختصاص الاقتصادي وفق القانون 156 لسنة 2024، وأحدث تعديلات اللائحة التنفيذية لقانون الشركات 159 لسنة 1981 الصادرة بالقرار رقم 457 لسنة 2026 (المنشور 25 نوفمبر 2026 والنافذ 26 نوفمبر 2026).',
    summary: 'إطار صحيفة منازعة تجارية/شركات أمام الدائرة المختصة مع تنبيه فحص الاختصاص الاقتصادي واللائحة التنفيذية المحدّثة.',
    prerequisites: [
      'التأكد من الاختصاص النوعي والقيمي للمحكمة الاقتصادية (قانون 120 لسنة 2008 المعدّل بالقانون 156 لسنة 2024).',
      'التحقق من صفة المساهم/الشريك وأحكام الدعوة والنصاب وفق اللائحة التنفيذية المحدّثة بالقرار 457 لسنة 2026.',
    ],
    requiredDocs: [
      'مستخرج حديث من السجل التجاري للشركة.',
      'صورة محضر الجمعية العمومية محل المنازعة وإخطارات الدعوة.',
      'ما يثبت صفة المدعي ومقدار حصته/أسهمه.',
    ],
    relatedDefenses: [
      'عدم الاختصاص النوعي إن رُفعت أمام محكمة عادية بدلاً من المحكمة الاقتصادية.',
      'عدم القبول لانتفاء صفة المساهم أو تجاوز ميعاد الاعتراض.',
    ],
    fatalErrors: [
      {
        outcome: 'lack_of_jurisdiction',
        text: 'رفع منازعة تخضع لقانون الشركات أمام المحكمة المدنية العادية رغم اختصاص المحكمة الاقتصادية.',
        source: 'قانون المحاكم الاقتصادية 120/2008 المعدّل بالقانون 156/2024',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        outcome: 'inadmissibility',
        text: 'الاعتماد على نصوص لائحة تنفيذية قديمة دون مراجعة تعديلات القرار 457 لسنة 2026.',
        source: 'قرار تعديل اللائحة التنفيذية لقانون الشركات 159/1981 رقم 457 لسنة 2026',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون إنشاء المحاكم الاقتصادية (الاختصاص المحدّث)',
        ref: 'القانون 120 لسنة 2008 المعدّل بالقانون 156 لسنة 2024',
        date: '10 يوليو 2024',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'تعديل اللائحة التنفيذية لقانون الشركات 159 لسنة 1981',
        ref: 'القرار رقم 457 لسنة 2026 (منشور 25 نوفمبر 2026 — نافذ 26 نوفمبر 2026)',
        date: '26 نوفمبر 2026',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'مواعيد وإجراءات إبطال قرار الجمعية حسب شكل الشركة',
        ref: 'يحتاج مراجعة يدوية للنص التفصيلي في قانون 159/1981 أو قانون التجارة',
        citationKind: 'drafting',
        verification: 'manual_review',
      },
    ],
    dynamicFields: [
      { key: 'companyName', label: 'اسم الشركة وشكلها القانوني ورقم السجل التجاري', required: true },
      { key: 'assemblyDate', label: 'تاريخ انعقاد الجمعية العمومية محل النزاع', type: 'date', required: true },
      { key: 'objectionGrounds', label: 'مخالفات الدعوة أو النصاب أو القرار', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الديباجة والإعلان',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} {{clientName}} ({{clientCapacity}}) ومحله المختار مكتب الأستاذ {{lawyerName}}، انتقلت وأعلنت {{opponentName}} بصفته الممثل القانوني لـ ({{companyName}})، للحضور أمام المحكمة الاقتصادية المختصة {{courtName}} — {{circuit}}.',
      },
      {
        id: 'p2',
        heading: 'الوقائع ومحل الاعتراض',
        body: 'بتاريخ {{assemblyDate}} انعقدت الجمعية العمومية لشركة ({{companyName}})، وصدر عنها قرار مشوب بالمخالفات التالية: {{objectionGrounds}}.',
      },
      {
        id: 'p3',
        heading: 'الطلبات والمراجعة',
        body: 'يلتمس الطالب القضاء بوقف/إلغاء القرار المطعون فيه لعدم مشروعيته، مع مراجعة النصوص المحددة لشكل الشركة في القانون 159 لسنة 1981 واللائحة المعدّلة بالقرار 457 لسنة 2026، وإلزام المعلن إليه بالمصروفات ومقابل أتعاب المحاماة.',
      },
    ],
  },

  // ─────────────────── 6. إداري (مجلس الدولة) ───────────────────
  {
    id: 'admin_annulment_claim',
    title: 'صحيفة طعن بإلغاء قرار إداري (مجلس الدولة)',
    category: 'admin',
    docKind: 'صحيفة دعوى',
    disputeType: 'admin',
    verification: 'manual_review',
    reviewNote: 'يجب التحقق يدوياً من جهة الاختصاص داخل مجلس الدولة (القضاء الإداري / المحكمة الإدارية)، وميعاد التظلم الوجوبي إن وُجد، واحتساب ميعاد الستين يوماً بدقة قبل الإيداع.',
    summary: 'إطار عريضة طعن بإلغاء قرار إداري مع شق عاجل لوقف التنفيذ عند توافر ركني الجدية والاستعجال.',
    prerequisites: [
      'فحص مدى وجوب التظلم الإداري السابق قبل رفع الدعوى بحسب نوع القرار.',
      'التحقق من ميعاد رفع دعوى الإلغاء وبدء سريانه (النشر أو الإعلان أو العلم اليقيني).',
      'التأكد من المحكمة المختصة داخل هيئة مجلس الدولة (القانون 47 لسنة 1972).',
    ],
    requiredDocs: [
      'صورة القرار الإداري المطعون فيه أو ما يثبت صدوره/الامتناع.',
      'ما يثبت تقديم التظلم الإداري وتاريخه ونتيجته (إن وُجد).',
      'المستندات المثبتة للصفة والمصلحة وركن الاستعجال.',
    ],
    relatedDefenses: [
      'عدم القبول لرفع الدعوى بعد الميعاد أو لعدم سبق التظلم الوجوبي.',
      'انتفاء القرار الإداري النهائي أو عدم الاختصاص.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'تجاوز ميعاد دعوى الإلغاء أو إغفال التظلم الإداري الوجوبي في الحالات المنصوص عليها.',
        source: 'قانون مجلس الدولة رقم 47 لسنة 1972 — يُراجع النص الدقيق للميعاد والاستثناءات يدوياً',
        citationKind: 'statute',
        verification: 'manual_review',
      },
      {
        outcome: 'lack_of_jurisdiction',
        text: 'رفع الطعن أمام القضاء العادي بدلاً من محاكم مجلس الدولة.',
        source: 'قانون مجلس الدولة رقم 47 لسنة 1972',
        citationKind: 'statute',
        verification: 'verified',
      },
    ],
    sources: [
      {
        label: 'قانون مجلس الدولة',
        ref: 'القانون رقم 47 لسنة 1972',
        citationKind: 'statute',
        verification: 'verified',
      },
      {
        label: 'حالات التظلم الوجوبي والاستثناءات الزمنية الخاصة',
        ref: 'يحتاج مراجعة يدوية بحسب الجهة الإدارية وطبيعة القرار المطعون فيه',
        citationKind: 'drafting',
        verification: 'manual_review',
      },
    ],
    dynamicFields: [
      { key: 'decisionRef', label: 'رقم وتاريخ القرار الإداري المطعون فيه', required: true },
      { key: 'knowledgeDate', label: 'تاريخ العلم/الإعلان بالقرار', type: 'date', required: true },
      { key: 'grievanceDetails', label: 'بيانات التظلم الإداري (إن وُجد)', type: 'text' },
      { key: 'illegalityGrounds', label: 'أوجه مخالفة القرار للقانون وركن الاستعجال', type: 'textarea', required: true },
    ],
    defaultParagraphs: [
      {
        id: 'p1',
        heading: 'الترويسة',
        body: 'السيد الأستاذ المستشار/ رئيس محكمة {{courtName}} — مجلس الدولة ({{circuit}})\nتحية طيبة وبعد،\nمقدمه: {{clientName}} ({{clientCapacity}})، ومحله المختار مكتب الأستاذ {{lawyerName}} الكائن في {{lawyerAddress}}.\nضـد: {{opponentName}} (بصفته جهة إدارية).',
      },
      {
        id: 'p2',
        heading: 'الوقائع والتظلم',
        body: 'صدر القرار الإداري رقم ({{decisionRef}}) وعلم به الطالب بتاريخ {{knowledgeDate}}. وقد تظلم منه بتاريخ/بيان: ({{grievanceDetails}}).',
      },
      {
        id: 'p3',
        heading: 'أسباب الطعن والشق العاجل',
        body: '{{illegalityGrounds}}',
      },
      {
        id: 'p4',
        heading: 'الطلبات',
        body: 'يلتمس الطالب الحكم:\nأولاً: بقبول الدعوى شكلاً.\nثانياً: وبصفة مستعجلة بوقف تنفيذ القرار المطعون فيه، وفي الموضوع بإلغائه مع ما يترتب على ذلك من آثار، وإلزام الجهة الإدارية بالمصروفات ومقابل أتعاب المحاماة.',
      },
    ],
  },
];

function inferDefaultAuthority(category: LibraryCategory): string {
  switch (category) {
    case 'civil':
      return 'المحكمة المدنية المختصة (جزئية / ابتدائية)';
    case 'family':
      return 'محكمة الأسرة المختصة';
    case 'criminal':
      return 'النيابة العامة / المحكمة الجنائية المختصة';
    case 'economic_companies':
      return 'المحكمة الاقتصادية / الدائرة التجارية المختصة';
    case 'admin':
      return 'محاكم مجلس الدولة';
    case 'labor':
      return 'المحكمة العمالية المتخصصة (قانون 14/2025)';
    case 'procedural_requests':
      return 'قاضي الموضوع / رئيس الدائرة / قلم الكتاب';
    case 'enforcement':
      return 'قاضي التنفيذ / إدارة التنفيذ المختصة';
  }
}

function inferDefaultStage(docKind: LibraryDocKind): ProcedureStage {
  switch (docKind) {
    case 'إنذار رسمي':
    case 'بلاغ / شكوى':
      return 'قبل الدعوى';
    case 'طعن / تقرير طعن':
      return 'استئناف';
    default:
      return 'أول درجة';
  }
}

const NORMALIZED_BASE_DEEP_TEMPLATES: LegalLibraryTemplate[] = BASE_DEEP_TEMPLATES.map((t) => ({
  ...t,
  verification: normalizeVerificationTier(t.verification),
  authority: t.authority || inferDefaultAuthority(t.category),
  stage: t.stage || inferDefaultStage(t.docKind),
  contentStatus: 'complete',
  lastReviewedAt: t.lastReviewedAt || 'ديسمبر 2026',
  fatalErrors: t.fatalErrors.map((e) => ({
    ...e,
    verification: normalizeVerificationTier(e.verification),
  })),
  sources: t.sources.map((s) => ({
    ...s,
    verification: normalizeVerificationTier(s.verification),
  })),
  defaultParagraphs: t.defaultParagraphs.map((p, idx) => ({
    ...p,
    role: p.role || (idx === 0 ? 'auto' : 'core_warn'),
  })),
}));

/** الدفعة الكاملة المراجَعة (النماذج الأساسية + التوسعة 1B + التوسعة 1C) */
export const LEGAL_LIBRARY_TEMPLATES: LegalLibraryTemplate[] = [
  ...NORMALIZED_BASE_DEEP_TEMPLATES,
  ...[...DEEP_TEMPLATES_BATCH_1B, ...DEEP_TEMPLATES_BATCH_1C].map((t) => ({
    ...t,
    verification: normalizeVerificationTier(t.verification),
    authority: t.authority || inferDefaultAuthority(t.category),
    stage: t.stage || inferDefaultStage(t.docKind),
    contentStatus: t.contentStatus || 'complete',
    lastReviewedAt: t.lastReviewedAt || 'ديسمبر 2026',
    fatalErrors: t.fatalErrors.map((e) => ({
      ...e,
      verification: normalizeVerificationTier(e.verification),
    })),
    sources: t.sources.map((s) => ({
      ...s,
      verification: normalizeVerificationTier(s.verification),
    })),
    defaultParagraphs: t.defaultParagraphs.map((p, idx) => ({
      ...p,
      role: p.role || (idx === 0 ? 'auto' : 'core_warn'),
    })),
  })),
];

/** تحويل عنصر الفهرس الموسّع إلى قالب محرر حر صادق بدون أي مواد أو أحكام مختلقة */
export function convertStubToTemplate(stub: IndexedCatalogStub): LegalLibraryTemplate {
  return {
    id: stub.id,
    title: stub.title,
    category: stub.category,
    docKind: stub.docKind,
    disputeType: stub.disputeType,
    verification: 'unverified',
    authority: stub.authority,
    stage: stub.stage,
    contentStatus: 'indexed_pending',
    lastReviewedAt: 'بانتظار المراجعة القانونية',
    summary: stub.summary,
    prerequisites: stub.prerequisites,
    requiredDocs: stub.requiredDocs,
    supportingDocs: stub.supportingDocs,
    specialConditions: stub.specialConditions,
    relatedDefenses: [
      'لم تُدرج دفوع تلقائية لهذه الصيغة بعد — راجع وقائع الملف والنص الرسمي المنطبق قبل الإيداع.',
    ],
    fatalErrors: [
      {
        outcome: 'inadmissibility',
        text: 'تحقّق يدوياً من الاختصاص والصفة والمصلحة والمواعيد القانونية والإعلانات قبل تقديم هذه الصيغة.',
        source: 'بانتظار توثيق المصدر الرسمي لهذه الصيغة في الدفعة التالية.',
        citationKind: 'drafting',
        verification: 'unverified',
      },
    ],
    sources: [
      {
        label: 'حالة التحقق لهذه الصيغة المفهرسة',
        ref: 'لا يوجد مصدر تشريعي أو قضائي معتمد مرفق بعد — يُمنع الاستشهاد بمواد أو أرقام طعون غير متحقَّق منها.',
        citationKind: 'drafting',
        verification: 'unverified',
      },
    ],
    reviewNote:
      'هذه الصيغة مفهرسة ضمن الهيكل الكامل بانتظار المراجعة القانونية التفصيلية — استخدم المحرر الحر دون افتراض مواد أو أحكام غير موثقة.',
    dynamicFields: [
      ...stub.hintFields.map((label, idx) => ({
        key: `hint_${idx + 1}`,
        label,
        type: idx === stub.hintFields.length - 1 ? ('textarea' as const) : ('text' as const),
      })),
      {
        key: 'legalGrounds',
        label: 'السند القانوني (بعد التحقق اليدوي من النص الرسمي)',
        type: 'textarea',
      },
      {
        key: 'reliefRequested',
        label: 'الطلبات الختامية',
        type: 'textarea',
      },
    ],
    defaultParagraphs: [
      {
        id: 'p_header',
        heading: 'الترويسة والديباجة',
        role: 'auto',
        body: 'إنه في يوم {{todayDate}}، {{openingPhrase}} {{clientName}} ({{clientCapacity}}) ومحله {{clientAddress}}، ومحله المختار مكتب الأستاذ {{lawyerName}}، ضد {{opponentName}} ({{opponentCapacity}}) وموطنه {{opponentAddress}} — أمام {{courtName}} ({{circuit}}).',
      },
      {
        id: 'p_body',
        heading: 'الوقائع والموضوع والطلبات',
        role: 'custom',
        body: `موضوع الصيغة: ${stub.title}\n\n${stub.hintFields.map((label, idx) => `${label}: {{hint_${idx + 1}}}`).join('\n')}\n\nالسند القانوني (يُكتب بعد التحقق اليدوي): {{legalGrounds}}\n\nالطلبات: {{reliefRequested}}`,
      },
    ],
  };
}

const DEEP_TEMPLATE_IDS = new Set(LEGAL_LIBRARY_TEMPLATES.map((t) => t.id));

export const INDEXED_CATALOG_TEMPLATES: LegalLibraryTemplate[] = INDEXED_CATALOG_STUBS.filter(
  (stub) => !DEEP_TEMPLATE_IDS.has(stub.id),
).map(convertStubToTemplate);

/** القائمة الكاملة للثمانية أقسام: النماذج العميقة المراجَعة + الفهرس الموسّع الكامل */
export const ALL_CATALOG_ITEMS: LegalLibraryTemplate[] = [
  ...LEGAL_LIBRARY_TEMPLATES,
  ...INDEXED_CATALOG_TEMPLATES,
];

/** قالب خاص للاستيراد الحر من نص سابق أو ملف نصي */
export function createImportedTemplate(title: string): LegalLibraryTemplate {
  const cleanTitle = title.trim() || 'مستند مستورد للتعديل';
  return {
    id: 'custom_imported',
    title: cleanTitle,
    category: 'procedural_requests',
    docKind: 'صيغة مستوردة',
    disputeType: 'civil',
    verification: 'unverified',
    authority: 'تُحدَّد يدوياً حسب نوع المستند',
    stage: 'أول درجة',
    contentStatus: 'indexed_pending',
    lastReviewedAt: 'مستورد من المستخدم',
    summary: 'نص سابق تم استيراده يدوياً مع حفظ نسخة أصلية غير معدّلة للرجوع إليها في أي وقت.',
    prerequisites: [
      'راجع جميع الأسماء والتواريخ وأرقام القضايا والمواد القانونية الواردة في النص المستورد.',
    ],
    requiredDocs: ['المستندات المؤيدة للموضوع بحسب طبيعة المحرر المستورد.'],
    relatedDefenses: ['أضف الدفوع والطلبات الملائمة لملف القضية يدوياً.'],
    fatalErrors: [
      {
        outcome: 'nullity',
        text: 'بقاء أسماء أو تواريخ أو أرقام قضايا قديمة من ملف سابق داخل النص المستورد.',
        source: 'مراجعة إجرائية عملية للنصوص المستوردة',
        citationKind: 'drafting',
        verification: 'unverified',
      },
    ],
    sources: [
      {
        label: 'نص مستورد بواسطة المحامي',
        ref: 'لم يخضع لمراجعة تشريعية أو قضائية آلية داخل التطبيق — تقع المراجعة القانونية على عاتق المحرر.',
        citationKind: 'drafting',
        verification: 'unverified',
      },
    ],
    reviewNote:
      'تم حفظ نسخة أصلية غير معدَّلة من النص المستورد — تأكد من تحديث الأسماء وأرقام القضايا والتحقق من أي مواد قانونية مذكورة داخله.',
    dynamicFields: [
      { key: 'customNotes', label: 'ملاحظات مراجعة داخلية (لا تُطبع)', type: 'textarea' },
    ],
    defaultParagraphs: [
      {
        id: 'p_imported',
        heading: 'النص المستورد',
        role: 'custom',
        body: '',
      },
    ],
  };
}

export function getLibraryItemById(id: string): LegalLibraryTemplate | undefined {
  if (id === 'custom_imported') return createImportedTemplate('مستند مستورد للتعديل');
  return ALL_CATALOG_ITEMS.find((t) => t.id === id);
}

