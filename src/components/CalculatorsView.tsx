import { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Calculator, CalendarClock, Scale, ShieldCheck, Users } from 'lucide-react';
import type { HolidayEntry } from '../types/almizan';
import {
  DEADLINE_RULES,
  type DeadlineRuleId,
  calculateJurisdiction,
  calculateProceduralDeadline,
  calculateSimpleInheritance,
  estimateJudicialFees,
  formatArabicDate,
} from '../lib/legalEngine';
import { PreFilingGateCard } from './PreFilingGateCard';
import { ARTWORK_MAP, CALCULATOR_TAB_VISUALS } from '../lib/visualAssets';
import { IllustratedOptionCard, SculptedSectionHeader } from './IllustratedOptionCard';

type CalcTab = 'prefiling' | 'deadlines' | 'jurisdiction' | 'fees' | 'inheritance';

interface CalculatorsViewProps {
  holidays: HolidayEntry[];
}

export function CalculatorsView({ holidays }: CalculatorsViewProps) {
  const [tab, setTab] = useState<CalcTab>('prefiling');

  // Deadline state
  const [startDate, setStartDate] = useState('2026-01-01');
  const [ruleId, setRuleId] = useState<DeadlineRuleId>('civil_appeal_40');
  const [customDays, setCustomDays] = useState(30);
  const [distanceDays, setDistanceDays] = useState(0);
  const [extendHolidays, setExtendHolidays] = useState(true);

  // Jurisdiction state
  const [claimValue, setClaimValue] = useState(180000);
  const [isUnestimated, setIsUnestimated] = useState(false);
  const [filingPeriod, setFilingPeriod] = useState<'from_oct_2024' | 'before_oct_2024'>(
    'from_oct_2024',
  );

  // Fees state
  const [feeClaimValue, setFeeClaimValue] = useState(100000);

  // Inheritance state
  const [estateAmount, setEstateAmount] = useState(1000000);
  const [deceasedGender, setDeceasedGender] = useState<'male' | 'female'>('male');
  const [hasSpouse, setHasSpouse] = useState(true);
  const [hasFather, setHasFather] = useState(false);
  const [hasMother, setHasMother] = useState(true);
  const [sons, setSons] = useState(1);
  const [daughters, setDaughters] = useState(2);

  const selectedRule =
    DEADLINE_RULES.find((r) => r.id === ruleId) || DEADLINE_RULES[0];

  const deadlineResult = useMemo(
    () =>
      calculateProceduralDeadline(
        startDate,
        ruleId === 'custom_days' ? customDays : selectedRule.days,
        selectedRule,
        holidays,
        distanceDays,
        extendHolidays,
      ),
    [startDate, ruleId, customDays, selectedRule, holidays, distanceDays, extendHolidays],
  );

  const jurisdictionResult = useMemo(
    () => calculateJurisdiction(claimValue, isUnestimated, filingPeriod),
    [claimValue, isUnestimated, filingPeriod],
  );

  const feeResult = useMemo(() => estimateJudicialFees(feeClaimValue), [feeClaimValue]);

  const inheritanceResult = useMemo(
    () =>
      calculateSimpleInheritance({
        estateAmount,
        deceasedGender,
        hasSpouse,
        hasFather,
        hasMother,
        sons,
        daughters,
      }),
    [estateAmount, deceasedGender, hasSpouse, hasFather, hasMother, sons, daughters],
  );

  const calcTabs: { id: CalcTab; label: string; icon: React.ReactNode }[] = [
    { id: 'prefiling', label: 'بوابة الفحص الإجرائي', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'deadlines', label: 'مواعيد الطعن والمدد', icon: <CalendarClock className="w-4 h-4" /> },
    { id: 'jurisdiction', label: 'الاختصاص القيمي', icon: <Scale className="w-4 h-4" /> },
    { id: 'fees', label: 'تقدير الرسوم القضائية', icon: <Calculator className="w-4 h-4" /> },
    { id: 'inheritance', label: 'المواريث المبسطة', icon: <Users className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 pb-8">
      <SculptedSectionHeader
        visual={ARTWORK_MAP.calculators}
        eyebrow="أدوات حسابية موثّقة أوفلاين"
        title="الحاسبات القانونية والفاحص الإجرائي"
        subtitle="لا يعرض «آل ميزان» أي نتيجة رقمية دون بيان القاعدة القانونية، التعديلات السارية، وتنبيهات عدم التحقق."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {calcTabs.map((t) => (
          <IllustratedOptionCard
            key={t.id}
            visual={CALCULATOR_TAB_VISUALS[t.id]}
            variant="compact"
            active={tab === t.id}
            icon={t.icon}
            title={t.label}
            onClick={() => setTab(t.id)}
          />
        ))}
      </div>

      {tab === 'prefiling' && <PreFilingGateCard />}

      {tab === 'deadlines' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F5D982]">معطيات الميعاد</h2>
            <label className="block space-y-1.5 text-xs">
              <span className="text-[#C8BFA8]">نوع الميعاد الإجرائي</span>
              <select
                value={ruleId}
                onChange={(e) => setRuleId(e.target.value as DeadlineRuleId)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              >
                {DEADLINE_RULES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-xs">
              <span className="text-[#C8BFA8]">تاريخ بداية الميعاد (صدور الحكم / الإعلان)</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              {ruleId === 'custom_days' && (
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">عدد الأيام</span>
                  <input
                    type="number"
                    min={1}
                    value={customDays}
                    onChange={(e) => setCustomDays(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
              )}
              <label className="space-y-1.5 text-xs">
                <span className="text-[#C8BFA8]">ميعاد مسافة إضافي (أيام)</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={distanceDays}
                  onChange={(e) => setDistanceDays(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </label>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-[#F7F3E8] pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={extendHolidays}
                onChange={(e) => setExtendHolidays(e.target.checked)}
                className="accent-[#D4AF37] w-4 h-4"
              />
              <span>تطبيق قاعدة الامتداد عند وقوع آخر يوم في عطلة أسبوعية أو إجازة رسمية (م 18)</span>
            </label>
          </section>

          <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-5">
            <div className="space-y-1">
              <p className="text-xs text-[#F0CB68]">آخر يوم عمل قانوني للطعن / الإجراء</p>
              <p className="font-display text-3xl sm:text-4xl gold-text-foil">
                {formatArabicDate(deadlineResult.finalDeadlineDate)}
              </p>
              <p className="text-sm text-[#C8BFA8] tabular-nums-ar">
                {deadlineResult.finalDeadlineDate}
              </p>
            </div>
            <div className="gold-hairline" />

            <dl className="grid sm:grid-cols-3 gap-4 text-xs">
              <div>
                <dt className="text-[#9E9788]">تاريخ البداية</dt>
                <dd className="text-[#F7F3E8] tabular-nums-ar mt-1">{deadlineResult.startDate}</dd>
              </div>
              <div>
                <dt className="text-[#9E9788]">المدة المحتسبة</dt>
                <dd className="text-[#F7F3E8] mt-1">
                  <span className="tabular-nums-ar">{deadlineResult.daysAdded}</span> يوماً
                </dd>
              </div>
              <div>
                <dt className="text-[#9E9788]">نهاية الحساب الخام</dt>
                <dd className="text-[#F7F3E8] tabular-nums-ar mt-1">
                  {deadlineResult.rawEndDate}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/20 p-4 space-y-2 text-xs">
              <p className="text-[#F5D982] font-semibold flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>الأساس القانوني وطريقة الوصول للنتيجة</span>
              </p>
              <p className="text-[#E6DEC9] leading-relaxed">{deadlineResult.legalBasis}</p>
              <p className="text-[#9E9788] leading-relaxed">{selectedRule.caveat}</p>
            </div>

            {deadlineResult.extendedDays.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <p className="text-[#F0CB68] font-medium">الأيام المُمتد عنها في نهاية الميعاد:</p>
                <ul className="space-y-1 text-[#C8BFA8]">
                  {deadlineResult.extendedDays.map((ex) => (
                    <li key={ex.date}>
                      <span className="tabular-nums-ar text-[#F7F3E8]">{ex.date}</span> — {ex.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {deadlineResult.holidaysInRange.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <p className="text-[#9E9788]">
                  إجازات رسمية وقعت أثناء الميعاد ({deadlineResult.holidaysInRange.length} — لا تُستبعد
                  إلا إذا صادفت اليوم الأخير):
                </p>
                <p className="text-[#B8B1A1] leading-relaxed">
                  {deadlineResult.holidaysInRange.map((h) => `${h.name} (${h.date})`).join(' · ')}
                </p>
              </div>
            )}

            {deadlineResult.warnings.length > 0 && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 p-4 space-y-1.5 text-xs text-amber-200">
                {deadlineResult.warnings.map((w, i) => (
                  <p key={i} className="flex items-start gap-2 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'jurisdiction' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F5D982]">معطيات الاختصاص القيمي</h2>
            <label className="block space-y-1.5 text-xs">
              <span className="text-[#C8BFA8]">تاريخ رفع الدعوى (لتحديد التشريع الساري)</span>
              <select
                value={filingPeriod}
                onChange={(e) =>
                  setFilingPeriod(e.target.value as 'from_oct_2024' | 'before_oct_2024')
                }
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              >
                <option value="from_oct_2024">من 1 أكتوبر 2024 فأحدث (القانون 157 لسنة 2024)</option>
                <option value="before_oct_2024">
                  أكتوبر 2020 — سبتمبر 2024 (القانون 191 لسنة 2020)
                </option>
              </select>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-[#F7F3E8] cursor-pointer">
              <input
                type="checkbox"
                checked={isUnestimated}
                onChange={(e) => setIsUnestimated(e.target.checked)}
                className="accent-[#D4AF37] w-4 h-4"
              />
              <span>الدعوى غير مقدرة القيمة</span>
            </label>
            {!isUnestimated && (
              <label className="block space-y-1.5 text-xs">
                <span className="text-[#C8BFA8]">قيمة المطالبة بالجنيه المصري</span>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={claimValue}
                  onChange={(e) => setClaimValue(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </label>
            )}
          </section>

          <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-4">
            <p className="text-xs text-[#F0CB68]">{jurisdictionResult.regimeTitle}</p>
            <h3 className="font-display text-3xl gold-text-foil">
              {jurisdictionResult.competentCourt}
            </h3>
            <p className="text-sm text-[#E6DEC9]">
              درجة التقاضي والاستئناف: <span className="font-semibold">{jurisdictionResult.appealCourt}</span>
            </p>
            <div className="gold-hairline" />
            <div className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/20 p-4 space-y-2 text-xs">
              <p className="text-[#F5D982] font-semibold">السند التشريعي الموثق:</p>
              <p className="text-[#E6DEC9] leading-relaxed">{jurisdictionResult.legalBasis}</p>
              <p className="text-[#B8B1A1] leading-relaxed">{jurisdictionResult.comparisonNote}</p>
            </div>
            <div className="overflow-x-auto pt-1">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="border-b border-[#D4AF37]/25 text-[#F0CB68]">
                    <th className="py-2 pl-3">النصاب</th>
                    <th className="py-2 px-3">القانون 191 لسنة 2020</th>
                    <th className="py-2 pr-3">القانون 157 لسنة 2024 (الساري)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4AF37]/10 text-[#C8BFA8]">
                  <tr>
                    <td className="py-2.5 pl-3">الحكم الانتهائي (الجزئية)</td>
                    <td className="py-2.5 px-3 tabular-nums-ar">≤ 15,000 EGP</td>
                    <td className="py-2.5 pr-3 tabular-nums-ar text-[#F7F3E8] font-medium">≤ 30,000 EGP</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pl-3">اختصاص المحكمة الجزئية</td>
                    <td className="py-2.5 px-3 tabular-nums-ar">≤ 100,000 EGP</td>
                    <td className="py-2.5 pr-3 tabular-nums-ar text-[#F7F3E8] font-medium">≤ 200,000 EGP</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pl-3">اختصاص المحكمة الابتدائية</td>
                    <td className="py-2.5 px-3 tabular-nums-ar">&gt; 100,000 EGP</td>
                    <td className="py-2.5 pr-3 tabular-nums-ar text-[#F7F3E8] font-medium">&gt; 200,000 EGP</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'fees' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F5D982]">قيمة المطالبة</h2>
            <input
              type="number"
              min={0}
              step={1000}
              value={feeClaimValue}
              onChange={(e) => setFeeClaimValue(Math.max(0, Number(e.target.value) || 0))}
              className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
            />
            <p className="text-xs text-[#9E9788] leading-relaxed">
              تُحسب الرسوم النهائية فعلياً بقلم تقدير الرسوم داخل المحكمة حسب نوع الدعوى والطلبات
              والدمغات المحلية.
            </p>
          </section>

          <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-4">
            <p className="text-xs text-emerald-300">
              حساب تشريعي جزئي موثق (م 1 قانون 90 لسنة 1944 + م 1 مكرراً قانون 36 لسنة 1975) — لا يشمل
              الدمغات والرسوم الثابتة
            </p>
            <p className="font-display text-4xl gold-text-foil tabular-nums-ar">
              {feeResult.totalApprox.toLocaleString('en-US')} EGP
            </p>
            <div className="grid sm:grid-cols-2 gap-4 text-xs pt-1">
              <div className="bg-[#0B0B0D] border border-[#D4AF37]/18 rounded-xl p-3.5">
                <p className="text-[#9E9788]">رسم نسبي تقريبي</p>
                <p className="text-lg font-semibold text-[#F7F3E8] tabular-nums-ar mt-1">
                  {feeResult.proportionalFeeApprox.toLocaleString('en-US')} EGP
                </p>
              </div>
              <div className="bg-[#0B0B0D] border border-[#D4AF37]/18 rounded-xl p-3.5">
                <p className="text-[#9E9788]">صندوق الخدمات (تقديري 50%)</p>
                <p className="text-lg font-semibold text-[#F7F3E8] tabular-nums-ar mt-1">
                  {feeResult.servicesFundApprox.toLocaleString('en-US')} EGP
                </p>
              </div>
            </div>
            <ul className="space-y-1.5 text-xs text-[#C8BFA8] leading-relaxed list-disc pr-4">
              {feeResult.breakdown.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 p-4 text-xs text-amber-200 flex items-start gap-2 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{feeResult.disclaimer}</span>
            </div>
          </section>
        </div>
      )}

      {tab === 'inheritance' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F5D982]">بيانات التركة والورثة (الحالات القياسية)</h2>
            <label className="block space-y-1 text-xs">
              <span className="text-[#C8BFA8]">صافي التركة بالجنيه (بعد سداد الديون والتجهيز والوصية)</span>
              <input
                type="number"
                min={0}
                step={10000}
                value={estateAmount}
                onChange={(e) => setEstateAmount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
              />
            </label>
            <select
              value={deceasedGender}
              onChange={(e) => setDeceasedGender(e.target.value as 'male' | 'female')}
              className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
            >
              <option value="male">المتوفى: رجل</option>
              <option value="female">المتوفاة: امرأة</option>
            </select>
            <div className="flex flex-wrap gap-4 text-xs text-[#F7F3E8]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasSpouse}
                  onChange={(e) => setHasSpouse(e.target.checked)}
                  className="accent-[#D4AF37] w-4 h-4"
                />
                <span>{deceasedGender === 'male' ? 'زوجة' : 'زوج'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasFather}
                  onChange={(e) => setHasFather(e.target.checked)}
                  className="accent-[#D4AF37] w-4 h-4"
                />
                <span>الأب</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasMother}
                  onChange={(e) => setHasMother(e.target.checked)}
                  className="accent-[#D4AF37] w-4 h-4"
                />
                <span>الأم</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-[#C8BFA8]">عدد الأبناء الذكور</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={sons}
                  onChange={(e) => setSons(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8BFA8]">عدد البنات</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={daughters}
                  onChange={(e) => setDaughters(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </label>
            </div>
          </section>

          <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-2xl gold-text-foil">توزيع الأنصبة الاسترشادي</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="border-b border-[#D4AF37]/25 text-[#F0CB68]">
                    <th className="py-2 pl-3">الوارث</th>
                    <th className="py-2 px-3">الفرض / الوصف</th>
                    <th className="py-2 px-3">النسبة</th>
                    <th className="py-2 pr-3">القيمة (ج.م)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4AF37]/10">
                  {inheritanceResult.shares.map((sh) => (
                    <tr key={sh.heir}>
                      <td className="py-3 pl-3 font-medium text-[#F7F3E8]">{sh.heir}</td>
                      <td className="py-3 px-3 text-[#C8BFA8]">{sh.fractionLabel}</td>
                      <td className="py-3 px-3 tabular-nums-ar text-[#F0CB68]">
                        {sh.percentage.toFixed(2)}%
                      </td>
                      <td className="py-3 pr-3 tabular-nums-ar text-[#F7F3E8]">
                        {Math.round(sh.amount).toLocaleString('en-US')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div
              className={`rounded-xl p-4 text-xs leading-relaxed border ${
                inheritanceResult.isComplexCase
                  ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                  : 'bg-[#0B0B0D] border-[#D4AF37]/20 text-[#C8BFA8]'
              }`}
            >
              {inheritanceResult.note}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
