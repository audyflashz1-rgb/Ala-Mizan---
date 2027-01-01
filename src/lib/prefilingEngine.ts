import type { CaseFile, CaseType } from '../types/almizan';

export type LegalOutcome =
  | 'inadmissibility'
  | 'nullity'
  | 'merits_rejection'
  | 'lack_of_jurisdiction';

export type TriState = 'yes' | 'no' | 'unknown';

export type CitationKind = 'statute' | 'principle' | 'opinion' | 'drafting';
export type SourceVerification = 'verified' | 'manual_review';

export const CITATION_KIND_LABELS: Record<CitationKind, string> = {
  statute: 'نص قانوني',
  principle: 'مبدأ قضائي',
  opinion: 'رأي قانوني',
  drafting: 'اقتراح صياغي',
};

export const VERIFICATION_LABELS: Record<SourceVerification, string> = {
  verified: 'مُتحقَّق منه',
  manual_review: 'يحتاج مراجعة يدوية',
};

export type PreFilingDisputeType =
  | 'civil'
  | 'labor'
  | 'family'
  | 'economic_companies'
  | 'admin'
  | 'misdemeanor'
  | 'felony'
  | 'violation';

export interface LegalOutcomeMeta {
  id: LegalOutcome;
  label: string;
  shortDesc: string;
  toneClass: string;
  badgeClass: string;
}

export const LEGAL_OUTCOME_META: Record<LegalOutcome, LegalOutcomeMeta> = {
  inadmissibility: {
    id: 'inadmissibility',
    label: 'عدم القبول',
    shortDesc: 'تخلّف شرط لقبول الدعوى أو الطلب قبل بحث الموضوع.',
    toneClass: 'border-amber-500/40 bg-amber-500/10 text-amber-100',
    badgeClass: 'text-amber-300',
  },
  nullity: {
    id: 'nullity',
    label: 'البطلان',
    shortDesc: 'عيب شكلي أو إجرائي رتّب القانون عليه البطلان (مثل الإعلان).',
    toneClass: 'border-red-500/40 bg-red-500/10 text-red-100',
    badgeClass: 'text-red-300',
  },
  merits_rejection: {
    id: 'merits_rejection',
    label: 'الرفض موضوعاً',
    shortDesc: 'نقص في أركان الحق أو الدليل المؤيد له أمام المحكمة.',
    toneClass: 'border-sky-500/40 bg-sky-500/10 text-sky-100',
    badgeClass: 'text-sky-300',
  },
  lack_of_jurisdiction: {
    id: 'lack_of_jurisdiction',
    label: 'عدم الاختصاص',
    shortDesc: 'طرح النزاع أمام جهة أو محكمة أو دائرة غير مختصة.',
    toneClass: 'border-purple-400/40 bg-purple-500/10 text-purple-100',
    badgeClass: 'text-purple-300',
  },
};

export const DISPUTE_TYPE_LABELS: Record<PreFilingDisputeType, string> = {
  civil: 'مدني / عقاري',
  labor: 'عمالي (قانون 14/2025)',
  family: 'محاكم الأسرة',
  economic_companies: 'اقتصادي / شركات',
  admin: 'إداري (مجلس الدولة)',
  misdemeanor: 'جنحة',
  felony: 'جناية',
  violation: 'مخالفة',
};

export interface PreFilingCheckInput {
  disputeType: PreFilingDisputeType;
  filingDate: string; // YYYY-MM-DD
  hasCapacityAndInterest: TriState; // 1. الصفة والمصلحة والأهلية
  hasJurisdictionChecked: TriState; // 2. الاختصاص بأنواعه (ولائي/نوعي/قيمي/محلي)
  hasDeadlinesChecked: TriState; // 3. المواعيد والتقادم والسقوط
  hasPriorProcedure: TriState; // 4. الإجراءات السابقة (مكتب التسوية / التظلم)
  hasProperServiceDetails: TriState; // 5. صحة بيانات الأطراف والإعلان
  hasReliefSpecificity: TriState; // 6. تحديد الطلبات وسندها القانوني
  hasCoreEvidence: TriState; // 7. اكتمال المستندات والأدلة
  hasNoticeOrWarning: TriState; // الإعذار الرسمي (م 219 مدني أو العقد)
  requiresRealEstateRegistration: TriState; // 8. الشهر والتسجيل والعلنية
  hasDefensesReviewed: TriState; // 9. استعراض الدفوع المحتملة من الخصم
  filedByWorker: TriState; // خاص بالعمالي
  isDisciplinaryDismissal: TriState; // خاص بالعمالي
  isCompanyLaw159: TriState; // خاص بالاقتصادي/الشركات
}

export interface PreFilingAlert {
  id: string;
  axis: string;
  outcome: LegalOutcome;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  explanation: string;
  remedy: string;
  legalSource: string;
  sourceDate?: string;
  citationKind: CitationKind;
  verification: SourceVerification;
}

export interface PreFilingEvaluation {
  alerts: PreFilingAlert[];
  counts: Record<LegalOutcome, number>;
  activeFrameworkNote: string;
  checkedAxesCount: number;
  totalAxesCount: number;
}

export const DEFAULT_PREFILING_INPUT: PreFilingCheckInput = {
  disputeType: 'labor',
  filingDate: new Date().toISOString().slice(0, 10),
  hasCapacityAndInterest: 'yes',
  hasJurisdictionChecked: 'unknown',
  hasDeadlinesChecked: 'unknown',
  hasPriorProcedure: 'unknown',
  hasProperServiceDetails: 'yes',
  hasReliefSpecificity: 'unknown',
  hasCoreEvidence: 'unknown',
  hasNoticeOrWarning: 'unknown',
  requiresRealEstateRegistration: 'unknown',
  hasDefensesReviewed: 'unknown',
  filedByWorker: 'yes',
  isDisciplinaryDismissal: 'unknown',
  isCompanyLaw159: 'yes',
};

export function mapCaseTypeToDispute(caseType: CaseType): PreFilingDisputeType {
  switch (caseType) {
    case 'labor':
      return 'labor';
    case 'family':
      return 'family';
    case 'economic':
      return 'economic_companies';
    case 'admin':
      return 'admin';
    case 'felony':
      return 'felony';
    case 'violation':
      return 'violation';
    case 'misdemeanor':
    case 'criminal':
      return 'misdemeanor';
    default:
      return 'civil';
  }
}

export function buildPreFilingInputFromCase(
  caseFile: CaseFile,
  vaultDocsCount: number,
): PreFilingCheckInput {
  const hasAddress = caseFile.parties.some((p) => Boolean(p.address?.trim()));
  const hasDefenses =
    caseFile.nodes.some((n) => n.kind === 'defense') ||
    Boolean(caseFile.angles?.defense?.keyArgumentsOrRequests?.trim());
  const hasEvidence = vaultDocsCount > 0 || caseFile.nodes.some((n) => n.kind === 'document' || n.kind === 'evidence');
  const hasRelief = Boolean(caseFile.subject?.trim()) && caseFile.subject.trim().length > 10;

  return {
    ...DEFAULT_PREFILING_INPUT,
    disputeType: mapCaseTypeToDispute(caseFile.caseType),
    filingDate: caseFile.filingDate || new Date().toISOString().slice(0, 10),
    hasCapacityAndInterest: caseFile.parties.length > 0 ? 'yes' : 'unknown',
    hasJurisdictionChecked: caseFile.courtName?.trim() ? 'unknown' : 'no',
    hasDeadlinesChecked: caseFile.filingDate ? 'unknown' : 'unknown',
    hasProperServiceDetails: caseFile.parties.length === 0 ? 'unknown' : hasAddress ? 'yes' : 'no',
    hasReliefSpecificity: hasRelief ? 'yes' : 'unknown',
    hasCoreEvidence: hasEvidence ? 'yes' : 'no',
    hasDefensesReviewed: hasDefenses ? 'yes' : 'unknown',
    filedByWorker: caseFile.caseType === 'labor' ? 'yes' : 'unknown',
  };
}

export function evaluatePreFilingGate(input: PreFilingCheckInput): PreFilingEvaluation {
  const alerts: PreFilingAlert[] = [];
  const d = input.filingDate || new Date().toISOString().slice(0, 10);

  const isCriminal =
    input.disputeType === 'misdemeanor' ||
    input.disputeType === 'felony' ||
    input.disputeType === 'violation';

  // Framework header based on filing date & dispute type
  let activeFrameworkNote =
    'قانون المرافعات 13 لسنة 1968 المعدّل بالقانون 157 لسنة 2024 (نافذ من 1 أكتوبر 2024).';
  if (d < '2024-10-01' && input.disputeType === 'civil') {
    activeFrameworkNote =
      'دعوى سابقة على 1 أكتوبر 2024: تُطبّق القواعد الانتقالية وحدود النصاب القديمة قبل القانون 157 لسنة 2024.';
  } else if (input.disputeType === 'labor') {
    activeFrameworkNote =
      d >= '2025-10-01'
        ? 'قانون العمل الجديد 14 لسنة 2025 والمحاكم العمالية المتخصصة (فعّالة من 1 أكتوبر 2025).'
        : 'دعوى سابقة على 1 أكتوبر 2025: تحقّق من الانتقال التشريعي بين قانون 12/2003 وقانون 14/2025.';
  } else if (input.disputeType === 'family') {
    activeFrameworkNote = 'قانون محاكم الأسرة رقم 10 لسنة 2004 وقانون 1 لسنة 2000.';
  } else if (input.disputeType === 'economic_companies') {
    activeFrameworkNote =
      d >= '2026-11-26'
        ? 'قانون المحاكم الاقتصادية 120/2008 المعدّل بالقانون 156/2024 · ولائحة قانون الشركات 159/1981 المعدّلة بالقرار 457/2026.'
        : 'قانون المحاكم الاقتصادية 120/2008 المعدّل بالقانون 156/2024 (نافذ من 2024).';
  } else if (isCriminal) {
    activeFrameworkNote =
      d >= '2027-10-01'
        ? 'تنبيه زمني: تاريخ 1 أكتوبر 2027 هو الموعد المؤجَّل لبدء قانون الإجراءات الجنائية 174 لسنة 2025 (وفق القانون 160 لسنة 2026).'
        : 'قانون الإجراءات الجنائية رقم 150 لسنة 1950 هو الساري حالياً (تأجل قانون 174/2025 إلى 1 أكتوبر 2027 بالقانون 160/2026).';
  } else if (input.disputeType === 'admin') {
    activeFrameworkNote = 'قانون مجلس الدولة رقم 47 لسنة 1972 وقواعد الطعن والتظلم الإداري.';
  }

  // Axis 1: Capacity & Interest (الصفة والمصلحة والأهلية) -> عدم القبول
  if (input.hasCapacityAndInterest === 'no') {
    alerts.push({
      id: 'capacity_missing',
      axis: 'الصفة والمصلحة والأهلية',
      outcome: 'inadmissibility',
      severity: 'critical',
      title: 'خطر عدم قبول لانتفاء الصفة أو المصلحة',
      explanation:
        'لا تُقبل الدعوى أو الطلب إذا رُفعت من غير ذي صفة أو دون مصلحة قانونية قائمة ومشروعة.',
      remedy:
        'تحقّق من التوكيل وسند الصفة (وارث، ممثل قانوني، مدير شركة، شريك) وأضفه قبل الإيداع.',
      legalSource: 'قانون المرافعات 13 لسنة 1968 — مادة 3 (شرط المصلحة والصفة)',
      citationKind: 'statute',
      verification: 'verified',
    });
  } else if (input.hasCapacityAndInterest === 'unknown') {
    alerts.push({
      id: 'capacity_unknown',
      axis: 'الصفة والمصلحة والأهلية',
      outcome: 'inadmissibility',
      severity: 'warning',
      title: 'استكمال التحقق من الصفة والمصلحة والأهلية',
      explanation: 'حالة الصفة والمصلحة ما زالت «غير معلومة»، ما قد يعرّض الدعوى لدفع بعدم القبول.',
      remedy: 'راجع صورة التوكيل الرسمي ومستند الصفة لكل طرف قبل تحرير الصحيفة.',
      legalSource: 'قانون المرافعات 13 لسنة 1968 — مادة 3',
      citationKind: 'statute',
      verification: 'verified',
    });
  }

  // Axis 2: Jurisdiction (الاختصاص بأنواعه) -> عدم الاختصاص
  if (input.hasJurisdictionChecked === 'no') {
    alerts.push({
      id: 'jurisdiction_unchecked',
      axis: 'الاختصاص بأنواعه',
      outcome: 'lack_of_jurisdiction',
      severity: 'critical',
      title: 'لم يُحدّد الاختصاص القضائي والمحلي بدقة',
      explanation:
        'رفع النزاع أمام جهة قضاء أو محكمة غير مختصة ولائياً أو نوعياً أو قيمياً أو محلياً قد يرتب حكماً بعدم الاختصاص والإحالة.',
      remedy: 'حدّد جهة القضاء المختصة ثم طابق النصاب القيمي وموطن المدعى عليه أو مكان العقار/العمل.',
      legalSource: 'قانون المرافعات 13 لسنة 1968 المعدّل بالقانون 157 لسنة 2024',
      sourceDate: '2024-10-01',
      citationKind: 'statute',
      verification: 'verified',
    });
  }

  if (input.disputeType === 'civil') {
    if (d < '2024-10-01') {
      alerts.push({
        id: 'civil_transitional',
        axis: 'الاختصاص بأنواعه',
        outcome: 'lack_of_jurisdiction',
        severity: 'warning',
        title: 'مراجعة النصاب القيمي الانتقالي قبل أكتوبر 2024',
        explanation:
          'الدعوى مؤرخة قبل سريان القانون 157 لسنة 2024، لذا لا يجوز إسقاط حدود النصاب الجديدة عليها تلقائياً.',
        remedy: 'ارجع لتاريخ قيد الدعوى الفعلي وطابق النصاب من حاسبة الاختصاص القيمي.',
        legalSource: 'القانون 157 لسنة 2024 (نُشر 10 يوليو 2024 — نافذ 1 أكتوبر 2024)',
        sourceDate: '2024-10-01',
        citationKind: 'statute',
        verification: 'verified',
      });
    } else {
      alerts.push({
        id: 'civil_check_economic',
        axis: 'الاختصاص بأنواعه',
        outcome: 'lack_of_jurisdiction',
        severity: 'info',
        title: 'استبعد الاختصاص الاقتصادي والعمالي أولاً',
        explanation:
          'قبل رفع النزاع أمام المحكمة المدنية العادية، تأكد أنه لا يدخل ضمن منازعات المحاكم الاقتصادية أو العمالية المتخصصة.',
        remedy: 'تحقق من موضوع النزاع ضد قائمة القوانين المنصوص عليها بقانون المحاكم الاقتصادية 120/2008.',
        legalSource: 'قانون 120 لسنة 2008 المعدّل بالقانون 156 لسنة 2024',
        sourceDate: '2024-07-10',
        citationKind: 'statute',
        verification: 'verified',
      });
    }
  }

  if (input.disputeType === 'labor') {
    alerts.push({
      id: 'labor_specialized_court',
      axis: 'الاختصاص بأنواعه',
      outcome: 'lack_of_jurisdiction',
      severity: 'info',
      title: 'الاختصاص للمحكمة العمالية المتخصصة دون غيرها',
      explanation:
        'بموجب قانون العمل الجديد 14 لسنة 2025، أُنشئت محاكم عمالية مستقلة متخصصة بدأت عملها في 1 أكتوبر 2025.',
      remedy: 'قيّد الدعوى أمام المحكمة العمالية الابتدائية المختصة بدلاً من الدائرة المدنية العادية.',
      legalSource: 'قانون العمل 14 لسنة 2025 (المادتان 176 و177)',
      sourceDate: '2025-10-01',
      citationKind: 'statute',
      verification: 'verified',
    });

    if (input.isDisciplinaryDismissal === 'yes') {
      alerts.push({
        id: 'labor_dismissal_court_only',
        axis: 'الإجراءات السابقة',
        outcome: 'nullity',
        severity: 'critical',
        title: 'الفصل التأديبي من اختصاص المحكمة العمالية وحدها',
        explanation:
          'لا يملك صاحب العمل توقيع جزاء الفصل منفرداً في الخطأ الجسيم؛ القرار يصدر من المحكمة العمالية وحدها بناءً على طلبه.',
        remedy: 'وثّق ما إذا صدر فصل إداري منفرد أم أُقيم طلب أمام المحكمة العمالية خلال المهلة القانونية.',
        legalSource: 'قانون العمل 14 لسنة 2025 (أحكام الجزاءات والفصل التأديبي)',
        sourceDate: '2025-09-01',
        citationKind: 'statute',
        verification: 'manual_review',
      });
    }

    if (input.filedByWorker === 'yes') {
      alerts.push({
        id: 'labor_worker_fee_exemption',
        axis: 'الرسوم والقبول',
        outcome: 'inadmissibility',
        severity: 'info',
        title: 'إعفاء العامل من الرسوم القضائية وضريبة الدمغة',
        explanation:
          'الدعاوى العمالية التي يرفعها العاملون والمتدرجون وعمال التلمذة الصناعية أو المستحقون عنهم معفاة من الرسوم والمصاريف القضائية وضريبة الدمغة في جميع مراحل التقاضي؛ وللمحكمة في حالة الرفض أن تحكم على رافعها بالمصروفات كلها أو بعضها.',
        remedy: 'أثبت صفة العامل أو المستحق في الصحيفة للاستفادة من الإعفاء والنفاذ المعجل حيث ينطبق.',
        legalSource: 'قانون العمل 14 لسنة 2025 — مادة (7) من قانون الإصدار',
        sourceDate: '2025-09-01',
        citationKind: 'statute',
        verification: 'verified',
      });
    }
  }

  if (input.disputeType === 'economic_companies') {
    alerts.push({
      id: 'economic_jurisdiction_check',
      axis: 'الاختصاص بأنواعه',
      outcome: 'lack_of_jurisdiction',
      severity: 'info',
      title: 'تأكيد اختصاص الدائرة الاقتصادية ومراجعة نصابها بعد 156/2024',
      explanation:
        'منازعات الشركات والاستثمار والتجارة والملكية الفكرية والأنشطة المحددة بالقانون قد تختص بها المحاكم الاقتصادية وجوباً.',
      remedy: 'راجع قانون المحاكم الاقتصادية المعدّل لتحديد ما إذا كان النزاع أمام الدائرة الابتدائية أم الاستئنافية الاقتصادية.',
      legalSource: 'قانون 120 لسنة 2008 المعدّل بالقانون 156 لسنة 2024',
      sourceDate: '2024-07-10',
      citationKind: 'statute',
      verification: 'verified',
    });

    if (input.isCompanyLaw159 === 'yes') {
      alerts.push({
        id: 'companies_decree_457_2026',
        axis: 'الشهر والتسجيل والعلنية',
        outcome: 'nullity',
        severity: d >= '2026-11-26' ? 'warning' : 'info',
        title: 'تحديث لائحة الشركات بالقرار الوزاري 457 لسنة 2026',
        explanation:
          'عُدّلت اللائحة التنفيذية لقانون الشركات 159/1981 (القيمة الاسمية، الحصص العينية، تحويل المنشأة الفردية، وإلغاء لجان فحص التأسيس) مع مهلة سنة لتوفيق الأوضاع.',
        remedy:
          'تجنّب الاعتماد على محاضر جمعيات أو أنظمة أساسية قديمة قبل مطابقتها مع القرار 457 لسنة 2026.',
        legalSource: 'قرار وزير الاستثمار 457 لسنة 2026 (نُشر 25 نوفمبر 2026 — نافذ 26 نوفمبر 2026)',
        sourceDate: '2026-11-26',
        citationKind: 'statute',
        verification: 'verified',
      });
    }
  }

  if (isCriminal) {
    alerts.push({
      id: 'criminal_active_law_150',
      axis: 'المواعيد والتقادم والسقوط',
      outcome: 'nullity',
      severity: d >= '2027-10-01' ? 'warning' : 'info',
      title:
        d >= '2027-10-01'
          ? 'تاريخ الإجراء بعد الموعد المؤجل لقانون الإجراءات الجديد'
          : 'العمل حالياً بقانون الإجراءات الجنائية 150 لسنة 1950',
      explanation:
        d >= '2027-10-01'
          ? 'تم تأجيل سريان قانون 174 لسنة 2025 بالقانون 160 لسنة 2026 ليبدأ في 1 أكتوبر 2027.'
          : 'لا يجوز صياغة أو تأسيس الطلبات الجنائية اليوم على مواد قانون 174 لسنة 2025 قبل نفاذه في 1 أكتوبر 2027.',
      remedy: 'اعتمد النصوص السارية في قانون 150 لسنة 1950 وتعديلاته (مثل القانون 1 لسنة 2024 لاستئناف الجنايات).',
      legalSource: 'قانون 150/1950 · قانون 160 لسنة 2026 بتأجيل 174/2025 حتى 2027-10-01',
      sourceDate: '2026',
      citationKind: 'statute',
      verification: 'verified',
    });
  }

  // Axis 3: Deadlines, Limitations & Forfeiture (المواعيد والتقادم والسقوط)
  if (input.hasDeadlinesChecked === 'no') {
    alerts.push({
      id: 'deadlines_risk',
      axis: 'المواعيد والتقادم والسقوط',
      outcome: 'inadmissibility',
      severity: 'critical',
      title: 'خطر سقوط الحق في الطعن أو التقادم',
      explanation:
        'عدم مراجعة تاريخ نشوء الحق أو تاريخ الإعلان/الحكم قد يؤدي إلى عدم قبول الطعن شكلاً أو سقوط الحق بالتقادم.',
      remedy: isCriminal
        ? 'راجع مواعيد المعارضة في الجنح (10 أيام — م 398)، واستئناف الجنح (م 406)، واستئناف الجنايات (40 يوماً للمتهم و60 للنائب العام — م 419 مكرراً 4).'
        : 'احسب الميعاد من حاسبة المواعيد الإجرائية مع مراعاة الإجازات الرسمية وميعاد المسافة.',
      legalSource: isCriminal
        ? 'قانون 150 لسنة 1950 (م 398، 406) · قانون 1 لسنة 2024 (م 419 مكرراً 4)'
        : 'قانون المرافعات 13 لسنة 1968 — قواعد المواعيد والإجازات (م 18)',
      citationKind: 'statute',
      verification: 'verified',
    });
  } else if (input.hasDeadlinesChecked === 'unknown') {
    alerts.push({
      id: 'deadlines_unknown',
      axis: 'المواعيد والتقادم والسقوط',
      outcome: 'inadmissibility',
      severity: 'warning',
      title: 'تحقق من المواعيد الإجرائية والتقادم قبل الإيداع',
      explanation: 'لم يتم تأكيد سلامة المدة القانونية أو مواعيد الطعن والتظلم أو انقطاع التقادم.',
      remedy: 'طابق تاريخ بداية الميعاد مع حاسبة «مواعيد الطعن والمدد» المدمجة في قسم الحاسبات.',
      legalSource: 'تقدير إجرائي وقائي — تُراجع المادة الخاصة بكل نوع نزاع يدوياً',
      citationKind: 'drafting',
      verification: 'manual_review',
    });
  }

  // Axis 4: Prior Procedure
  if (input.disputeType === 'labor' && input.hasPriorProcedure !== 'yes') {
    alerts.push({
      id: 'labor_optional_settlement',
      axis: 'الإجراءات السابقة',
      outcome: 'inadmissibility',
      severity: 'info',
      title: 'التسوية الودية العمالية مسار اختياري وليست شرطاً مانعاً للتقاضي',
      explanation:
        'استهلت المادة (149) من قانون 14 لسنة 2025 بعبارة «مع عدم الإخلال بحق التقاضي»؛ فيجوز لأي طرف طلب التسوية خلال 10 أيام وتنهي اللجنة عملها خلال 21 يوماً، دون أن يسقط حق رفع الدعوى مباشرة.',
      remedy:
        'إن رغب الموكل في التسوية السريعة قدّم طلباً لمديرية العمل وأرفق محضرها، وإلا فيمكن رفع الدعوى مباشرة للمحكمة العمالية المختصة.',
      legalSource: 'قانون العمل 14 لسنة 2025 (مادة 149) · قرار وزير العمل 299 لسنة 2025',
      sourceDate: '2025',
      citationKind: 'statute',
      verification: 'verified',
    });
  } else if (input.disputeType === 'family' || input.disputeType === 'admin') {
    const procLabel =
      input.disputeType === 'family'
        ? 'اللجوء إلى مكتب تسوية المنازعات الأسرية (قانون 10 لسنة 2004، المواد 5–6، مع مراجعة الاستثناءات القانونية)'
        : 'التظلم الإداري المسبق عند وجوبه في دعوى الإلغاء (قانون مجلس الدولة 47 لسنة 1972)';

    if (input.hasPriorProcedure === 'no') {
      alerts.push({
        id: 'prior_proc_missing',
        axis: 'الإجراءات السابقة',
        outcome: 'inadmissibility',
        severity: 'critical',
        title: 'احتمال عدم قبول لعدم سلوك الطريق الإجرائي السابق',
        explanation: `يلزم فحص شرط: ${procLabel}.`,
        remedy: 'أرفق ما يثبت استيفاء الإجراء السابق (أو سند الاستثناء القانوني منه إن وجد).',
        legalSource:
          input.disputeType === 'family'
            ? 'قانون محاكم الأسرة 10 لسنة 2004 (المادتان 5 و6)'
            : 'قانون مجلس الدولة 47 لسنة 1972',
        citationKind: 'statute',
        verification: input.disputeType === 'family' ? 'verified' : 'manual_review',
      });
    } else if (input.hasPriorProcedure === 'unknown') {
      alerts.push({
        id: 'prior_proc_unknown',
        axis: 'الإجراءات السابقة',
        outcome: 'inadmissibility',
        severity: 'warning',
        title: 'تحقّق من استيفاء الطريق الإجرائي السابق',
        explanation: `لم يُحسم بعد موقف: ${procLabel}.`,
        remedy: 'راجع الأوراق وأثبت رقم وتاريخ طلب التسوية أو التظلم قبل القيد.',
        legalSource:
          input.disputeType === 'family'
            ? 'قانون محاكم الأسرة 10 لسنة 2004 (المادتان 5 و6)'
            : 'قانون مجلس الدولة 47 لسنة 1972',
        citationKind: 'statute',
        verification: input.disputeType === 'family' ? 'verified' : 'manual_review',
      });
    }
  }

  // Axis 5: Service Details (الإعلان) -> البطلان
  if (input.hasProperServiceDetails === 'no') {
    alerts.push({
      id: 'service_nullity',
      axis: 'صحة الأطراف والإعلان',
      outcome: 'nullity',
      severity: 'critical',
      title: 'خطر بطلان الإعلان والصحيفة',
      explanation:
        'تخلف البيانات الجوهرية في الإعلان أو مخالفة قواعد تسليم الأوراق يرتّب البطلان بنص القانون.',
      remedy: 'استوفِ عنوان المُعلَن إليه الصحيح وكامل بيانات المحضر والمحكمة وتاريخ الجلسة وفق المادتين 10 و11 مرافعات.',
      legalSource: 'قانون المرافعات 13 لسنة 1968 — المواد 10 و11 و19',
      citationKind: 'statute',
      verification: 'verified',
    });
  } else if (input.hasProperServiceDetails === 'unknown') {
    alerts.push({
      id: 'service_unknown',
      axis: 'صحة الأطراف والإعلان',
      outcome: 'nullity',
      severity: 'warning',
      title: 'مراجعة بيانات الإعلان لتجنّب البطلان',
      explanation: 'عدم التأكد من دقة عنوان الخصم أو بيانات الإعلان قد يضيع الجلسة الأولى أو يبطل الإجراء.',
      remedy: 'راجع العنوان الموثّق ومحل الإقامة المختار قبل تسليم الصحيفة لقلم المحضرين.',
      legalSource: 'قانون المرافعات 13 لسنة 1968 — المواد 10 و11 و19',
      citationKind: 'statute',
      verification: 'verified',
    });
  }

  // Axis 6: Relief Specificity & Basis (تحديد الطلبات وسندها)
  if (input.hasReliefSpecificity === 'no' || input.hasReliefSpecificity === 'unknown') {
    alerts.push({
      id: 'relief_specificity',
      axis: 'تحديد الطلبات وسندها',
      outcome: 'merits_rejection',
      severity: input.hasReliefSpecificity === 'no' ? 'critical' : 'warning',
      title: 'دقة الطلبات الختامية وربطها بالسند القانوني',
      explanation:
        'الطلبات الغامضة أو المرسلة أو غير المطابقة للوقائع تضعف مركز الدعوى وقد تؤدي إلى عدم قبول أو رفض الشق المجهول.',
      remedy: 'حدّد كل طلب أصلي واحتياطي بصيغة قاطعة (المبلغ/العقار/الفترة/الالتزام) واربطه بالمادة السارية.',
      legalSource: 'إرشاد صياغي قضائي — يجب مطابقة الطلب مع كل مادة منصوص عليها',
      citationKind: 'drafting',
      verification: 'manual_review',
    });
  }

  // Axis 7: Core Evidence -> الرفض موضوعاً
  if (input.hasCoreEvidence === 'no') {
    alerts.push({
      id: 'evidence_missing',
      axis: 'اكتمال المستندات والأدلة',
      outcome: 'merits_rejection',
      severity: 'critical',
      title: 'خطر رفض الدعوى موضوعاً لنقص الدليل المؤيد',
      explanation:
        'البينة على من ادّعى؛ غياب المستند الجوهري لكل عنصر من الطلبات يضعف احتمالية الحكم بصالح الموكل.',
      remedy: 'أرفق المستندات داخل «خزينة المستندات» ورتّبها في «حافظة المستندات A4» مع بيان وجه الاستدلال لكل مستند.',
      legalSource: 'قانون الإثبات رقم 25 لسنة 1968 — مادة 1',
      citationKind: 'statute',
      verification: 'verified',
    });
  } else if (input.hasCoreEvidence === 'unknown') {
    alerts.push({
      id: 'evidence_unknown',
      axis: 'اكتمال المستندات والأدلة',
      outcome: 'merits_rejection',
      severity: 'warning',
      title: 'ربط كل طلب بدليله قبل الجلسة الأولى',
      explanation: 'لم يتأكد بعد اكتمال المستندات المؤيدة لعناصر الحق أو الدفع الجوهري.',
      remedy: 'حصر المستندات المتوفرة والناقصة وإعداد طلبات التصريح باستخراج ما ليس تحت يد الموكل.',
      legalSource: 'قانون الإثبات رقم 25 لسنة 1968',
      citationKind: 'statute',
      verification: 'verified',
    });
  }

  // Notice / Warning (الإعذار الرسمي) -> الرفض موضوعاً أو عدم القبول
  if (!isCriminal && input.hasNoticeOrWarning === 'no') {
    alerts.push({
      id: 'notice_missing',
      axis: 'الإجراءات السابقة',
      outcome: 'merits_rejection',
      severity: 'warning',
      title: 'غياب الإعذار الرسمي قد يضعف طلب الفسخ أو التعويض',
      explanation:
        'حيث يشترط العقد أو المادة 219 من القانون المدني الإعذار قبل المطالبة (كما في الفسخ م 157)، قد يؤدي غيابه إلى رفض الشق الموضوعي أو عدم قبوله.',
      remedy: 'تأكّد مما إذا كان العقد يعفي من الإعذار أو أرسل إنذاراً رسمياً على يد محضر قبل الرفع.',
      legalSource: 'القانون المدني 131 لسنة 1948 — المادتان 157 و219',
      citationKind: 'statute',
      verification: 'verified',
    });
  }

  // Axis 8: Real estate registration check (Civil only)
  if (input.disputeType === 'civil' && input.requiresRealEstateRegistration === 'yes') {
    alerts.push({
      id: 'civil_registration_check',
      axis: 'الشهر والتسجيل والعلنية',
      outcome: 'inadmissibility',
      severity: 'warning',
      title: 'تحقّق من شهر صحيفة الدعوى أو التسجيل العقاري عند وجوبه',
      explanation:
        'بعض الدعاوى العينية العقارية (مثل صحة ونفاذ أو قسمة أو استحقاق) تشترط إجراءات شهر/تسجيل لتفادي عدم القبول.',
      remedy: 'تأكّد من مطابقة بيانات العقار وكشف التحديد والمساحة قبل قيد الصحيفة.',
      legalSource: 'قانون الشهر العقاري وتعديلاته · يحتاج مراجعة يدوية لنوع العقار والمنطقة',
      citationKind: 'statute',
      verification: 'manual_review',
    });
  }

  // Axis 9: Potential defenses review (الدفوع المحتملة)
  if (input.hasDefensesReviewed === 'no' || input.hasDefensesReviewed === 'unknown') {
    alerts.push({
      id: 'defenses_unreviewed',
      axis: 'الدفوع المحتملة',
      outcome: 'merits_rejection',
      severity: input.hasDefensesReviewed === 'no' ? 'warning' : 'info',
      title: 'استباق دفوع الخصم الشكلية والموضوعية قبل الإيداع',
      explanation:
        'فحص الملف بعقلية الخصم يكشف مبكراً دفوعاً محتملة (مثل شرط التحكيم، عدم قبول لتعدد طلبات بلا ارتباط، براءة ذمة، تقادم، عدم تنفيذ مقابل م 161 مدني).',
      remedy: 'دوّن نقاط الضعف والدفوع المتوقعة في تبويب «الزوايا الثلاث» أو «خريطة القضية» وأعد الرد والمستند لها.',
      legalSource: 'رأي عملي ومنهجي — «آل ميزان» لا يفترض صحة أي رواية دون اختبارها أمام دليل الخصم',
      citationKind: 'opinion',
      verification: 'manual_review',
    });
  }

  const counts: Record<LegalOutcome, number> = {
    inadmissibility: 0,
    nullity: 0,
    merits_rejection: 0,
    lack_of_jurisdiction: 0,
  };
  for (const a of alerts) {
    counts[a.outcome] += 1;
  }

  const axisStates: TriState[] = [
    input.hasCapacityAndInterest,
    input.hasJurisdictionChecked,
    input.hasDeadlinesChecked,
    input.hasPriorProcedure,
    input.hasProperServiceDetails,
    input.hasReliefSpecificity,
    input.hasCoreEvidence,
    input.requiresRealEstateRegistration,
    input.hasDefensesReviewed,
  ];
  const checkedAxesCount = axisStates.filter((v) => v !== 'unknown').length;

  return {
    alerts,
    counts,
    activeFrameworkNote,
    checkedAxesCount,
    totalAxesCount: 9,
  };
}
