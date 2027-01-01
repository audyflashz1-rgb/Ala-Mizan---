import type { HolidayEntry } from '../types/almizan';
import { UNVERIFIED_NOTICE } from '../types/almizan';

/**
 * Official Egyptian public holidays for 2026 & early 2027 (shifted Cabinet schedule).
 * Lawyers can edit or append future dates inside Settings.
 */
export const DEFAULT_EGYPT_HOLIDAYS: HolidayEntry[] = [
  { date: '2026-01-07', name: 'عيد الميلاد المجيد', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-01-29', name: 'ثورة 25 يناير وعيد الشرطة (مرحّل)', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-03-19', name: 'إجازة عيد الفطر المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-03-20', name: 'إجازة عيد الفطر المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-03-21', name: 'إجازة عيد الفطر المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-03-22', name: 'إجازة عيد الفطر المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-03-23', name: 'إجازة عيد الفطر المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-04-13', name: 'عيد شم النسيم', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-04-25', name: 'عيد تحرير سيناء', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-05-07', name: 'عيد العمال (مرحّل)', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-05-26', name: 'وقفة عرفات', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-05-27', name: 'عيد الأضحى المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-05-28', name: 'عيد الأضحى المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-05-29', name: 'عيد الأضحى المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-05-30', name: 'عيد الأضحى المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-05-31', name: 'عيد الأضحى المبارك', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-06-18', name: 'رأس السنة الهجرية (مرحّل)', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-07-02', name: 'ذكرى ثورة 30 يونيو (مرحّل)', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-07-23', name: 'عيد ثورة 23 يوليو', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-08-27', name: 'المولد النبوي الشريف (مرحّل)', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2026-10-08', name: 'عيد القوات المسلحة 6 أكتوبر (مرحّل)', source: 'قرار مجلس الوزراء المصري — 2026', isOfficialDefault: true },
  { date: '2027-01-07', name: 'عيد الميلاد المجيد', source: 'إجازة رسمية متوقعة — الخميس 7 يناير 2027', isOfficialDefault: true },
];

export type DeadlineRuleId =
  | 'civil_appeal_40'
  | 'urgent_appeal_15'
  | 'prosecutor_general_appeal_60'
  | 'misdemeanor_opposition_10'
  | 'custom_days';

export interface DeadlineRule {
  id: DeadlineRuleId;
  label: string;
  days: number;
  legalBasis: string;
  verified: boolean;
  caveat: string;
}

export const DEADLINE_RULES: DeadlineRule[] = [
  {
    id: 'civil_appeal_40',
    label: 'استئناف حكم مدني / تجاري عادي (40 يوماً)',
    days: 40,
    legalBasis: 'المادة 227 من قانون المرافعات المدنية والتجارية رقم 13 لسنة 1968',
    verified: true,
    caveat: 'يُحسب الميعاد من تاريخ صدور الحكم الحضوري أو من تاريخ إعلانه في الأحوال التي يوجب فيها القانون الإعلان.',
  },
  {
    id: 'urgent_appeal_15',
    label: 'استئناف في المواد المستعجلة (15 يوماً)',
    days: 15,
    legalBasis: 'المادة 227 من قانون المرافعات المدنية والتجارية رقم 13 لسنة 1968',
    verified: true,
    caveat: 'يسري في المواد المستعجلة أياً كانت المحكمة التي أصدرت الحكم.',
  },
  {
    id: 'prosecutor_general_appeal_60',
    label: 'استئناف النائب العام أو من يقوم مقامه (60 يوماً)',
    days: 60,
    legalBasis: 'المادة 227 من قانون المرافعات المدنية والتجارية رقم 13 لسنة 1968',
    verified: true,
    caveat: 'ميعاد خاص بالنائب العام أو من يقوم مقامه فقط.',
  },
  {
    id: 'misdemeanor_opposition_10',
    label: 'المعارضة في الجنح (10 أيام — المادة 398 إجراءات جنائية)',
    days: 10,
    legalBasis:
      'المادة 398 من قانون الإجراءات الجنائية رقم 150 لسنة 1950 (الساري حالياً حتى 30 سبتمبر 2027 بعد تأجيل العمل بالقانون 174 لسنة 2025 بموجب القانون 160 لسنة 2026)',
    verified: true,
    caveat:
      'تبدأ الـ 10 أيام من تاريخ إعلان المتهم بالحكم الغيابي لشخصه، أو من تاريخ علمه اليقيني إذا لم يُعلن لشخصه. ولا يُعتد بالإعلان لجهة الإدارة لبدء الميعاد، وتُضاف مواعيد المسافة عند الاقتضاء. وبحكم المحكمة الدستورية العليا تجوز المعارضة في أحكام الحبس والغرامة.',
  },
  {
    id: 'custom_days',
    label: 'مدة إجرائية مخصصة (إدخال يدوي)',
    days: 30,
    legalBasis: 'إدخال يدوي بواسطة المحامي — يُرجى توثيق المادة الحاكمة',
    verified: false,
    caveat: 'لا يُغني الحساب العددي عن مراجعة القاعدة القانونية الحاكمة لبداية الميعاد ومواعيد المسافة.',
  },
];

function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatArabicDate(dateStr: string): string {
  if (!dateStr) return '—';
  const d = parseIsoDate(dateStr);
  return d.toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export interface DeadlineCalculationResult {
  startDate: string;
  rawEndDate: string;
  finalDeadlineDate: string;
  daysAdded: number;
  extendedDays: { date: string; reason: string }[];
  holidaysInRange: HolidayEntry[];
  legalBasis: string;
  ruleVerified: boolean;
  warnings: string[];
}

export function calculateProceduralDeadline(
  startDateStr: string,
  daysCount: number,
  rule: DeadlineRule,
  holidays: HolidayEntry[],
  distanceDays = 0,
  excludeWeekendsAtEnd = true,
): DeadlineCalculationResult {
  const start = parseIsoDate(startDateStr);
  const totalDays = Math.max(0, Math.floor(daysCount)) + Math.max(0, Math.floor(distanceDays));
  const rawEnd = new Date(start.getTime());
  rawEnd.setUTCDate(rawEnd.getUTCDate() + totalDays);

  const holidayMap = new Map<string, HolidayEntry>();
  for (const h of holidays) {
    holidayMap.set(h.date, h);
  }

  const holidaysInRange: HolidayEntry[] = [];
  const cursor = new Date(start.getTime());
  cursor.setUTCDate(cursor.getUTCDate() + 1);
  while (cursor <= rawEnd) {
    const key = formatIsoDate(cursor);
    const hit = holidayMap.get(key);
    if (hit) holidaysInRange.push(hit);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  // Article 18 of Law 13/1968: if last day is a weekend/official holiday, extend to next working day
  const finalDate = new Date(rawEnd.getTime());
  const extendedDays: { date: string; reason: string }[] = [];

  if (excludeWeekendsAtEnd) {
    for (let guard = 0; guard < 20; guard++) {
      const iso = formatIsoDate(finalDate);
      const dow = finalDate.getUTCDay(); // 5 = Friday, 6 = Saturday
      const hol = holidayMap.get(iso);
      if (dow === 5) {
        extendedDays.push({ date: iso, reason: 'عطلة أسبوعية (الجمعة)' });
        finalDate.setUTCDate(finalDate.getUTCDate() + 1);
      } else if (dow === 6) {
        extendedDays.push({ date: iso, reason: 'عطلة أسبوعية (السبت)' });
        finalDate.setUTCDate(finalDate.getUTCDate() + 1);
      } else if (hol) {
        extendedDays.push({ date: iso, reason: `إجازة رسمية: ${hol.name}` });
        finalDate.setUTCDate(finalDate.getUTCDate() + 1);
      } else {
        break;
      }
    }
  }

  const warnings: string[] = [];
  if (!rule.verified) {
    warnings.push(rule.caveat);
  }
  if (finalDate.getUTCFullYear() > 2027 || (finalDate.getUTCFullYear() === 2027 && finalDate.getUTCMonth() > 0)) {
    warnings.push(
      'تنبيه: قائمة الإجازات الرسمية المدمجة مغطاة حتى 7 يناير 2027 فقط؛ يُرجى تحديث الإجازات الرسمية الصادرة عن مجلس الوزراء قبل الاعتماد النهائي.',
    );
  }

  return {
    startDate: startDateStr,
    rawEndDate: formatIsoDate(rawEnd),
    finalDeadlineDate: formatIsoDate(finalDate),
    daysAdded: totalDays,
    extendedDays,
    holidaysInRange,
    legalBasis:
      extendedDays.length > 0
        ? `${rule.legalBasis} · قاعدة الامتداد للعطلة: المادة 18 مرافعات`
        : rule.legalBasis,
    ruleVerified: rule.verified,
    warnings,
  };
}

export interface JurisdictionResult {
  regimeTitle: string;
  competentCourt: string;
  isFinalWithoutAppeal: boolean;
  appealCourt: string;
  legalBasis: string;
  comparisonNote: string;
}

export function calculateJurisdiction(
  claimValueEgp: number,
  isUnestimated: boolean,
  filingPeriod: 'before_oct_2024' | 'from_oct_2024',
): JurisdictionResult {
  if (filingPeriod === 'from_oct_2024') {
    const base =
      'القانون رقم 157 لسنة 2024 (المعمول به اعتباراً من 1 أكتوبر 2024 بتعديل قانون المرافعات رقم 13 لسنة 1968)';
    if (isUnestimated) {
      return {
        regimeTitle: 'نظام القانون 157 لسنة 2024 (الحالي)',
        competentCourt: 'المحكمة الابتدائية (الكلية)',
        isFinalWithoutAppeal: false,
        appealCourt: 'محكمة الاستئناف العالي',
        legalBasis: base,
        comparisonNote: 'الدعاوى غير المقدرة القيمة تُعدّ قيمتها متجاوزة لنصاب المحكمة الجزئية.',
      };
    }
    if (claimValueEgp <= 30000) {
      return {
        regimeTitle: 'نظام القانون 157 لسنة 2024 (الحالي)',
        competentCourt: 'المحكمة الجزئية',
        isFinalWithoutAppeal: true,
        appealCourt: 'حكم انتهائي (لا يجوز استئنافه إلا لأسباب استثنائية ينص عليها القانون)',
        legalBasis: base,
        comparisonNote: 'مقارنةً بالقانون 191/2020: كان النصاب الانتهائي سابقاً 15,000 ج.م، ورُفع إلى 30,000 ج.م.',
      };
    }
    if (claimValueEgp <= 200000) {
      return {
        regimeTitle: 'نظام القانون 157 لسنة 2024 (الحالي)',
        competentCourt: 'المحكمة الجزئية (حكم ابتدائي قابل للاستئناف)',
        isFinalWithoutAppeal: false,
        appealCourt: 'المحكمة الابتدائية بهيئة استئنافية',
        legalBasis: base,
        comparisonNote: 'مقارنةً بالقانون 191/2020: كان نصاب الجزئية 100,000 ج.م، ورُفع إلى 200,000 ج.م.',
      };
    }
    return {
      regimeTitle: 'نظام القانون 157 لسنة 2024 (الحالي)',
      competentCourt: 'المحكمة الابتدائية (الكلية)',
      isFinalWithoutAppeal: false,
      appealCourt: 'محكمة الاستئناف العالي',
      legalBasis: base,
      comparisonNote: 'القيمة تجاوزت نصاب المحكمة الجزئية (200,000 ج.م) فيكون الاختصاص للمحكمة الابتدائية.',
    };
  }

  // Law 191/2020 (Oct 2020 - Sep 2024)
  const base191 =
    'القانون رقم 191 لسنة 2020 (ساري على الدعاوى المرفوعة من 1 أكتوبر 2020 حتى 30 سبتمبر 2024)';
  if (isUnestimated) {
    return {
      regimeTitle: 'نظام القانون 191 لسنة 2020 (السابق)',
      competentCourt: 'المحكمة الابتدائية (الكلية)',
      isFinalWithoutAppeal: false,
      appealCourt: 'محكمة الاستئناف العالي',
      legalBasis: base191,
      comparisonNote: 'تنبيه: للدعاوى المرفوعة منذ 1 أكتوبر 2024 يُطبَّق القانون 157 لسنة 2024.',
    };
  }
  if (claimValueEgp <= 15000) {
    return {
      regimeTitle: 'نظام القانون 191 لسنة 2020 (السابق)',
      competentCourt: 'المحكمة الجزئية',
      isFinalWithoutAppeal: true,
      appealCourt: 'حكم انتهائي غير قابل للاستئناف العادي',
      legalBasis: base191,
      comparisonNote: 'رُفع النصاب الانتهائي لاحقاً إلى 30,000 ج.م بالقانون 157 لسنة 2024.',
    };
  }
  if (claimValueEgp <= 100000) {
    return {
      regimeTitle: 'نظام القانون 191 لسنة 2020 (السابق)',
      competentCourt: 'المحكمة الجزئية (حكم ابتدائي قابل للاستئناف)',
      isFinalWithoutAppeal: false,
      appealCourt: 'المحكمة الابتدائية بهيئة استئنافية',
      legalBasis: base191,
      comparisonNote: 'رُفع نصاب الجزئية لاحقاً إلى 200,000 ج.م بالقانون 157 لسنة 2024.',
    };
  }
  return {
    regimeTitle: 'نظام القانون 191 لسنة 2020 (السابق)',
    competentCourt: 'المحكمة الابتدائية (الكلية)',
    isFinalWithoutAppeal: false,
    appealCourt: 'محكمة الاستئناف العالي',
    legalBasis: base191,
    comparisonNote: 'رُفع نصاب الابتدائية لاحقاً لما يجاوز 200,000 ج.م بالقانون 157 لسنة 2024.',
  };
}

export interface FeeEstimateResult {
  proportionalFeeApprox: number;
  servicesFundApprox: number;
  totalApprox: number;
  breakdown: string[];
  disclaimer: string;
}

/**
 * Provides an approximate preliminary estimate clearly flagged for official clerk verification.
 */
export function estimateJudicialFees(claimValueEgp: number): FeeEstimateResult {
  const val = Math.max(0, Number(claimValueEgp) || 0);
  // Progressive bracket rough illustration based on Law 90/1944 structure (explicitly flagged as estimate!)
  let proportional = 0;
  if (val > 0) {
    const t1 = Math.min(val, 250);
    const t2 = Math.min(Math.max(val - 250, 0), 1750);
    const t3 = Math.min(Math.max(val - 2000, 0), 2000);
    const t4 = Math.max(val - 4000, 0);
    proportional = t1 * 0.02 + t2 * 0.03 + t3 * 0.04 + t4 * 0.05;
  }
  const servicesFund = proportional * 0.5;
  const total = proportional + servicesFund;

  return {
    proportionalFeeApprox: Math.round(proportional * 100) / 100,
    servicesFundApprox: Math.round(servicesFund * 100) / 100,
    totalApprox: Math.round(total * 100) / 100,
    breakdown: [
      'الشرائح النسبية (المادة 1 من قانون الرسوم القضائية رقم 90 لسنة 1944 وتعديلاته): 2% لغاية 250 ج.م · 3% فيما زاد حتى 2,000 ج.م · 4% حتى 4,000 ج.م · 5% فيما زاد.',
      'صندوق الخدمات الصحية والاجتماعية لأعضاء الهيئات القضائية (المادة 1 مكرراً من القانون رقم 36 لسنة 1975 المعدل بالقانون 7 لسنة 1985): يعادل 50% من الرسم النسبي الأصلي.',
      'غير مشمول في هذه الحسبة: الرسوم الثابتة، الدمغات، رسم الإعلان، التصوير، صندوق أبنية المحاكم، وأمانة الخبير — لا يُخمن البرنامج هذه المبالغ المتغيرة.',
    ],
    disclaimer:
      'حساب تشريعي جزئي مستند إلى المادتين المشار إليهما أعلاه، ولا يشمل الرسوم الثابتة أو الدمغات أو المقررات الإضافية؛ المرجع النهائي لإجمالي السداد هو قلم تقدير الرسوم بالمحكمة المختصة.',
  };
}

export interface InheritanceInput {
  estateAmount: number;
  deceasedGender: 'male' | 'female';
  hasSpouse: boolean;
  hasFather: boolean;
  hasMother: boolean;
  sons: number;
  daughters: number;
}

export interface InheritanceShare {
  heir: string;
  fractionLabel: string;
  percentage: number;
  amount: number;
  basis: string;
}

export interface InheritanceResult {
  shares: InheritanceShare[];
  isComplexCase: boolean;
  note: string;
}

export function calculateSimpleInheritance(input: InheritanceInput): InheritanceResult {
  const estate = Math.max(0, Number(input.estateAmount) || 0);
  const sons = Math.max(0, Math.floor(input.sons));
  const daughters = Math.max(0, Math.floor(input.daughters));
  const hasChildren = sons + daughters > 0;
  const shares: InheritanceShare[] = [];

  let fixedSum = 0;

  if (input.hasSpouse) {
    if (input.deceasedGender === 'male') {
      const frac = hasChildren ? 1 / 8 : 1 / 4;
      fixedSum += frac;
      shares.push({
        heir: 'الزوجة',
        fractionLabel: hasChildren ? '١/٨' : '١/٤',
        percentage: frac * 100,
        amount: estate * frac,
        basis: hasChildren ? 'فرع وارث موجود (الربع عند عدمه، الثمن عند وجوده)' : 'عدم وجود فرع وارث',
      });
    } else {
      const frac = hasChildren ? 1 / 4 : 1 / 2;
      fixedSum += frac;
      shares.push({
        heir: 'الزوج',
        fractionLabel: hasChildren ? '١/٤' : '١/٢',
        percentage: frac * 100,
        amount: estate * frac,
        basis: hasChildren ? 'فرع وارث موجود' : 'عدم وجود فرع وارث',
      });
    }
  }

  if (input.hasMother) {
    const frac = hasChildren ? 1 / 6 : 1 / 3;
    fixedSum += frac;
    shares.push({
      heir: 'الأم',
      fractionLabel: hasChildren ? '١/٦' : '١/٣',
      percentage: frac * 100,
      amount: estate * frac,
      basis: hasChildren ? 'وجود فرع وارث (تنبيه: وجود أكثر من أخ يغيّر نصيبها إلى السدس)' : 'عدم وجود فرع وارث (بافتراض عدم تعدد الإخوة)',
    });
  }

  if (input.hasFather && hasChildren) {
    const frac = 1 / 6;
    fixedSum += frac;
    shares.push({
      heir: 'الأب',
      fractionLabel: sons > 0 ? '١/٦ فرضاً' : '١/٦ فرضاً + تعصيباً إن بقي باقٍ',
      percentage: frac * 100,
      amount: estate * frac,
      basis: 'وجود فرع وارث',
    });
  }

  const remaining = Math.max(0, 1 - fixedSum);

  if (hasChildren) {
    const units = sons * 2 + daughters;
    if (sons > 0) {
      const perSon = remaining * (2 / units);
      shares.push({
        heir: `الابن (${sons})`,
        fractionLabel: 'للذكر مثل حظ الأنثيين (تعصيباً)',
        percentage: perSon * sons * 100,
        amount: estate * perSon * sons,
        basis: 'المتبقي بعد أصحاب الفروض',
      });
    }
    if (daughters > 0) {
      if (sons > 0) {
        const perDaughter = remaining * (1 / units);
        shares.push({
          heir: `البنت (${daughters})`,
          fractionLabel: 'للذكر مثل حظ الأنثيين (تعصيباً بالغير)',
          percentage: perDaughter * daughters * 100,
          amount: estate * perDaughter * daughters,
          basis: 'المتبقي مع الابن للذكر مثل حظ الأنثيين',
        });
      } else {
        const daughterFixed = daughters === 1 ? 1 / 2 : 2 / 3;
        shares.push({
          heir: `البنت (${daughters})`,
          fractionLabel: daughters === 1 ? '١/٢' : '٢/٣',
          percentage: Math.min(daughterFixed, remaining) * 100,
          amount: estate * Math.min(daughterFixed, remaining),
          basis: daughters === 1 ? 'بنت واحدة دون معصب' : 'أكثر من بنت دون معصب',
        });
      }
    }
  } else if (input.hasFather && remaining > 0) {
    shares.push({
      heir: 'الأب (تعصيباً)',
      fractionLabel: 'الباقي تعصيباً',
      percentage: remaining * 100,
      amount: estate * remaining,
      basis: 'عدم وجود فرع وارث مذكر',
    });
  }

  const sumPct = shares.reduce((acc, s) => acc + s.percentage, 0);
  const isComplexCase = sumPct > 100.1 || (sumPct < 99.5 && !input.hasFather && sons === 0);

  return {
    shares,
    isComplexCase,
    note: isComplexCase
      ? 'تنبيه مهم: هذه الحالة تنطوي على (عول أو رد أو استحقاق بقية لعصبة أخرى غير مذكورين). يُرجى عدم الاعتماد على الحساب المبسط واستصدار إعلام وراثة شرعي ومراجعة متخصص.'
      : 'حسبة استرشادية للحالات القياسية فقط (قانون المواريث رقم 77 لسنة 1943). لا تغني عن إعلام الوراثة الشرعي أو فحص مسائل الإخوة والأجداد والوصية الواجبة.',
  };
}
