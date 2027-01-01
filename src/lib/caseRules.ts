import type {
  CaseFinancialItem,
  CaseRulingAndAppeal,
  CaseType,
  LawyerProfile,
  PartyRole,
  RulingPresence,
} from '../types/almizan';

/**
 * Single deterministic source of truth for case-type-dependent form fields,
 * sanitization when switching types, searchable offense taxonomies, and
 * Egyptian statutory appeal/opposition/retrial rules.
 *
 * Verified legal baseline (checked 2026):
 * - Criminal Procedure Law No. 150 of 1950 (with amendments) remains active
 *   until 30 September 2027 after Law No. 160 of 2026 postponed Law No. 174 of 2025
 *   to 1 October 2027.
 * - Misdemeanor opposition: Art. 398 (10 days from personal service).
 * - Misdemeanor appeal: Art. 406 (10 days accused / 30 days Prosecutor General).
 * - Felony in-absentia retrial: Art. 395 (amended Law 11/2017 — NO opposition in felonies).
 * - Felony appeal: Art. 419 bis 4 (added Law 1/2024 — 40 days accused / 60 days PG).
 * - Cassation (criminal): Law 57/1959 Art. 34 (60 days for filing notice and grounds).
 */

export const QUICK_CREATE_CASE_TYPES: Exclude<CaseType, 'criminal'>[] = [
  'misdemeanor',
  'felony',
  'violation',
  'civil',
  'family',
  'economic',
  'labor',
  'admin',
];

export const DEFAULT_MISDEMEANOR_TYPES: string[] = [
  'إيصال أمانة / تبديد',
  'شيك بدون رصيد',
  'ضرب بسيط',
  'سب وقذف',
  'نصب واحتيال',
  'سرقة',
  'تبديد منقولات زوجية',
  'إتلاف',
  'تهديد',
  'تعدٍ على حيازة',
  'بلاغ كاذب',
  'تزوير محرر عرفي',
  'إصابة خطأ / حادث مرور',
  'قيادة بدون رخصة',
  'إخفاء أشياء مسروقة',
  'عدم تنفيذ حكم قضائي',
];

export const DEFAULT_FELONY_TYPES: string[] = [
  'قتل عمد / شروع في قتل',
  'ضرب أفضى إلى موت',
  'مخدرات (حيازة / تعاطٍ / اتجار)',
  'سلاح ناري وذخيرة بدون ترخيص',
  'تزوير في محرر رسمي',
  'اختلاس / استيلاء على مال عام',
  'رشوة',
  'سرقة بالإكراه',
  'هتك عرض / خطف',
  'حريق عمد',
  'استعراض قوة وتلويح بالعنف',
  'غسل أموال',
  'تزييف عملة',
  'جناية تقنية معلومات / إلكترونية',
];

export const DEFAULT_VIOLATION_TYPES: string[] = [
  'مخالفة مرورية',
  'مخالفة بناء أو تنظيم',
  'إشغال طريق',
  'مخالفة بيئية / نظافة',
  'مخالفة تموينية بسيطة',
  'مخالفة لوائح محلية',
];

export function isCriminalCaseType(caseType: CaseType): boolean {
  return (
    caseType === 'misdemeanor' ||
    caseType === 'felony' ||
    caseType === 'violation' ||
    caseType === 'criminal'
  );
}

/**
 * Claim value in EGP ("قيمة النزاع بالجنيه") is ONLY valid for non-criminal cases.
 * Criminal cases (جنحة / جناية / مخالفة) MUST NOT display or require this field.
 */
export function showsClaimValueField(caseType: CaseType): boolean {
  return !isCriminalCaseType(caseType);
}

export interface OffenseFieldConfig {
  label: string;
  searchPlaceholder: string;
  addNewLabelPrefix: string;
  defaults: string[];
  profileKey: 'customMisdemeanorTypes' | 'customFelonyTypes' | 'customViolationTypes';
}

export function getOffenseFieldConfig(caseType: CaseType): OffenseFieldConfig | null {
  if (caseType === 'misdemeanor') {
    return {
      label: 'نوع الجنحة',
      searchPlaceholder: 'ابحث أو اكتب نوع الجنحة (مثال: إيصال أمانة)...',
      addNewLabelPrefix: 'إضافة نوع جنحة جديد',
      defaults: DEFAULT_MISDEMEANOR_TYPES,
      profileKey: 'customMisdemeanorTypes',
    };
  }
  if (caseType === 'felony') {
    return {
      label: 'نوع الجناية',
      searchPlaceholder: 'ابحث أو اكتب نوع الجناية (مثال: مخدرات / سلاح)...',
      addNewLabelPrefix: 'إضافة نوع جناية جديد',
      defaults: DEFAULT_FELONY_TYPES,
      profileKey: 'customFelonyTypes',
    };
  }
  if (caseType === 'violation') {
    return {
      label: 'نوع المخالفة',
      searchPlaceholder: 'ابحث أو اكتب نوع المخالفة...',
      addNewLabelPrefix: 'إضافة نوع مخالفة جديد',
      defaults: DEFAULT_VIOLATION_TYPES,
      profileKey: 'customViolationTypes',
    };
  }
  return null;
}

export function mergeCustomOffenseTypes(defaults: string[], custom?: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...defaults, ...(Array.isArray(custom) ? custom : [])]) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function filterOffenseTypes(options: string[], query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  return options.filter((opt) => opt.toLowerCase().includes(q));
}

export function getProfileCustomOffenseTypes(
  profile: LawyerProfile,
  caseType: CaseType,
): string[] {
  const cfg = getOffenseFieldConfig(caseType);
  if (!cfg) return [];
  const raw = profile[cfg.profileKey];
  return Array.isArray(raw) ? raw : [];
}

export function getDefaultClientRoles(caseType: CaseType): string[] {
  if (isCriminalCaseType(caseType)) {
    return ['متهم / مشكو في حقه', 'شاكي', 'مجني عليه', 'مدعي بالحق المدني'];
  }
  return ['مدعي', 'مدعى عليه', 'مستأنف', 'مستأنف ضده'];
}

export function getDefaultClientRole(caseType: CaseType): string {
  return isCriminalCaseType(caseType) ? 'متهم / مشكو في حقه' : 'مدعي';
}

export function mapPartyRoleFromLabel(
  caseType: CaseType,
  roleLabel: string,
  isOpponent: boolean,
): PartyRole {
  const clean = roleLabel.trim();
  if (isCriminalCaseType(caseType)) {
    const clientIsAccused = clean.includes('متهم') || clean.includes('مشكو');
    if (!isOpponent) {
      if (clientIsAccused) return 'accused';
      if (clean.includes('مجني')) return 'victim';
      return 'complainant';
    }
    return clientIsAccused ? 'victim' : 'accused';
  }
  const clientIsDefendant = clean.includes('مدعى عليه') || clean.includes('مستأنف ضده');
  if (!isOpponent) {
    return clientIsDefendant ? 'defendant' : 'claimant';
  }
  return clientIsDefendant ? 'claimant' : 'defendant';
}

export interface AppealPathGuide {
  title: string;
  summary: string;
  legalBasis: string;
  warning?: string;
  allowOpposition: boolean;
  allowRetrial: boolean;
  allowAppealQuestion: boolean;
  appealLabel: string;
}

export function getAppealPathGuide(
  caseType: CaseType,
  rulingPresence: RulingPresence = 'unknown',
): AppealPathGuide {
  if (caseType === 'misdemeanor') {
    if (rulingPresence === 'in_absentia') {
      return {
        title: 'مسار الجنحة الغيابية: المعارضة أولاً ثم الاستئناف',
        summary:
          'ميعاد المعارضة 10 أيام من تاريخ إعلان المحكوم عليه شخصياً (ولا يُعتد بالإعلان لجهة الإدارة). ميعاد الاستئناف 10 أيام للمتهم و30 يوماً للنائب العام، والنقض 60 يوماً.',
        legalBasis:
          'المواد 398 و406 من قانون الإجراءات الجنائية 150/1950 (الساري حتى 30 سبتمبر 2027 بعد تأجيل القانون 174/2025 بالقانون 160/2026) — والنقض م 34 ق 57/1959.',
        allowOpposition: true,
        allowRetrial: false,
        allowAppealQuestion: true,
        appealLabel: 'هل تم استئناف الحكم؟',
      };
    }
    return {
      title: 'مسار استئناف الجنح',
      summary:
        'ميعاد الاستئناف 10 أيام من تاريخ النطق بالحكم الحضوري (أو الإعلان في الحضوري الاعتباري) للمتهم، و30 يوماً للنائب العام. ميعاد الطعن بالنقض 60 يوماً للتقرير وإيداع الأسباب معاً.',
      legalBasis:
        'المادة 406 من قانون الإجراءات الجنائية 150/1950 (الساري بعد القانون 160/2026) — والمادة 34 من القانون 57/1959 للنّقض.',
      allowOpposition: false,
      allowRetrial: false,
      allowAppealQuestion: true,
      appealLabel: 'هل تم استئناف الحكم؟',
    };
  }

  if (caseType === 'felony') {
    if (rulingPresence === 'in_absentia') {
      return {
        title: 'لا توجد معارضة في الجنايات — المسار هو إعادة الإجراءات',
        summary:
          'الحكم الغيابي الصادر في الجناية لا يُطعن عليه بالمعارضة، بل يُعاد نظر الدعوى بإعادة الإجراءات أمام محكمة الجنايات ويسقط الحكم الغيابي حتماً عند المثول/القبض.',
        legalBasis:
          'المادة 395 من قانون الإجراءات الجنائية 150/1950 المعدّلة بالقانون 11 لسنة 2017 (السارية بعد القانون 160/2026).',
        warning:
          'انتبه: مسار الجناية الغيابية مختلف جذرياً عن الجنحة الغيابية ولا تُرفع فيه معارضة.',
        allowOpposition: false,
        allowRetrial: true,
        allowAppealQuestion: false,
        appealLabel: 'هل تم استئناف الحكم؟',
      };
    }
    return {
      title: 'مسار استئناف الجنايات (قانون 1 لسنة 2024)',
      summary:
        'ميعاد استئناف الجنايات 40 يوماً من تاريخ صدور الحكم للمتهم و60 يوماً للنائب العام. ميعاد الطعن بالنقض 60 يوماً للتقرير وإيداع الأسباب معاً.',
      legalBasis:
        'المادة 419 مكرراً (4) من قانون الإجراءات الجنائية 150/1950 المضافة بالقانون 1 لسنة 2024 — والنقض م 34 ق 57/1959.',
      warning:
        'استئناف الجنايات لا يوقف تنفيذ العقوبة المقيدة للحرية تلقائياً إلا في عقوبة الإعدام أو إذا أمرت المحكمة بوقف التنفيذ.',
      allowOpposition: false,
      allowRetrial: false,
      allowAppealQuestion: true,
      appealLabel: 'هل تم استئناف الحكم (أمام جنايات مستأنفة)؟',
    };
  }

  if (caseType === 'violation') {
    return {
      title: 'مسار الطعن في المخالفات',
      summary:
        'تخضع المخالفات لقواعد المعارضة والاستئناف وفق العقوبة المقضي بها وشروط قانون الإجراءات الجنائية (يُرجى التحقق من نص القرار والعقوبة قبل اعتماد الميعاد).',
      legalBasis:
        'قانون الإجراءات الجنائية رقم 150 لسنة 1950 وتعديلاته (الساري حتى 30 سبتمبر 2027).',
      allowOpposition: rulingPresence === 'in_absentia',
      allowRetrial: false,
      allowAppealQuestion: true,
      appealLabel: 'هل تم استئناف الحكم؟',
    };
  }

  if (caseType === 'criminal') {
    return {
      title: 'ملف جنائي قديم غير محدد النوع',
      summary:
        'يُرجى تحديد هل هذا الملف القديم «جنحة» أم «جناية» لأن طرق الطعن والمواعيد تختلف جوهرياً بينهما (معارضة واستئناف 10 أيام للجنحة مقابل إعادة إجراءات واستئناف 40 يوماً للجناية).',
      legalBasis: 'قانون الإجراءات الجنائية رقم 150 لسنة 1950 وتعديلاته.',
      warning: 'لا تعتمد على مسار طعن موحّد قبل تحديد نوع الدعوى الجنائية بدقة.',
      allowOpposition: false,
      allowRetrial: false,
      allowAppealQuestion: true,
      appealLabel: 'هل تم استئناف الحكم؟',
    };
  }

  // Non-criminal cases
  const civilBasis =
    caseType === 'admin'
      ? 'قانون مجلس الدولة رقم 47 لسنة 1972 (مواعيد الطعن الإداري مستقلة عن قانون الإجراءات الجنائية).'
      : 'قانون المرافعات المدنية والتجارية رقم 13 لسنة 1968 وتعديلاته (تُرجى مراجعة الميعاد من حاسبة المواعيد الموثقة).';

  return {
    title: 'مسار الاستئناف غير الجنائي',
    summary:
      'لا تنطبق قواعد المعارضة أو إعادة الإجراءات الجنائية على هذا النوع من القضايا. استخدم حاسبة المواعيد للتحقق من المدة القانونية الدقيقة حسب نوع الحكم وتاريخه.',
    legalBasis: civilBasis,
    allowOpposition: false,
    allowRetrial: false,
    allowAppealQuestion: true,
    appealLabel: 'هل تم استئناف الحكم؟',
  };
}

export interface CaseTypeSwitchState {
  caseType: CaseType;
  criminalOffenseType: string;
  claimValue: string;
  clientRole: string;
  financialItems: CaseFinancialItem[];
  rulingAndAppeal: CaseRulingAndAppeal;
}

/**
 * Deterministic sanitizer invoked whenever the user switches caseType.
 * Guarantees no civil dispute value leaks into criminal records, and no
 * misdemeanor opposition state leaks into felony records or vice versa.
 */
export function sanitizeDraftOnCaseTypeChange(
  current: CaseTypeSwitchState,
  nextType: CaseType,
): CaseTypeSwitchState {
  const prevIsCriminal = isCriminalCaseType(current.caseType);
  const nextIsCriminal = isCriminalCaseType(nextType);

  const prevDefaultRoles = getDefaultClientRoles(current.caseType);
  const shouldSwapDefaultRole =
    !current.clientRole.trim() || prevDefaultRoles.includes(current.clientRole.trim());

  const prevRuling = current.rulingAndAppeal;
  const nextGuide = getAppealPathGuide(nextType, prevRuling.rulingPresence);

  const nextRuling: CaseRulingAndAppeal = {
    ...prevRuling,
    opposition: nextGuide.allowOpposition ? prevRuling.opposition : undefined,
    retrial: nextGuide.allowRetrial ? prevRuling.retrial : undefined,
    appealStatus: nextGuide.allowAppealQuestion ? prevRuling.appealStatus : undefined,
    appeal:
      nextGuide.allowAppealQuestion && prevRuling.appealStatus === 'yes'
        ? prevRuling.appeal
        : undefined,
  };

  return {
    caseType: nextType,
    // Clear offense subtype when changing between misdemeanor / felony / violation / non-criminal
    criminalOffenseType: nextType === current.caseType ? current.criminalOffenseType : '',
    // NEVER retain "قيمة النزاع" when switching into a criminal case
    claimValue: nextIsCriminal ? '' : current.claimValue,
    // Swap role only when blank or still holding a default label from the previous type
    clientRole:
      prevIsCriminal !== nextIsCriminal && shouldSwapDefaultRole
        ? getDefaultClientRole(nextType)
        : current.clientRole,
    financialItems: current.financialItems,
    rulingAndAppeal: nextRuling,
  };
}

export function createEmptyRulingState(): CaseRulingAndAppeal {
  return {
    rulingStatus: 'none',
  };
}
