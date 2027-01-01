import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Compass,
  Info,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import {
  CITATION_KIND_LABELS,
  DEFAULT_PREFILING_INPUT,
  DISPUTE_TYPE_LABELS,
  LEGAL_OUTCOME_META,
  type LegalOutcome,
  type PreFilingCheckInput,
  type PreFilingDisputeType,
  type TriState,
  VERIFICATION_LABELS,
  evaluatePreFilingGate,
} from '../lib/prefilingEngine';

function TriToggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: TriState;
  onChange: (next: TriState) => void;
}) {
  const opts: { id: TriState; text: string }[] = [
    { id: 'yes', text: 'نعم' },
    { id: 'no', text: 'لا' },
    { id: 'unknown', text: 'غير معلوم' },
  ];

  return (
    <div className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/15 p-3.5 space-y-2.5">
      <div className="space-y-0.5">
        <p className="text-xs font-semibold text-[#F7F3E8] leading-snug">{label}</p>
        {hint && <p className="text-[11px] text-[#9E9788] leading-relaxed">{hint}</p>}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {opts.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-pressed={active}
              className={`rounded-lg py-2 px-2 text-xs font-medium border transition-colors min-h-[40px] ${
                active
                  ? opt.id === 'yes'
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 font-bold'
                    : opt.id === 'no'
                      ? 'bg-red-500/20 border-red-400/60 text-red-200 font-bold'
                      : 'bg-amber-500/20 border-amber-400/60 text-amber-200 font-bold'
                  : 'bg-[#0B0B0D] border-[#D4AF37]/12 text-[#B8B1A1] hover:text-white'
              }`}
            >
              {opt.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function outcomeIcon(outcome: LegalOutcome) {
  switch (outcome) {
    case 'inadmissibility':
      return <ShieldAlert className="w-4 h-4 shrink-0 text-amber-300" />;
    case 'nullity':
      return <AlertOctagon className="w-4 h-4 shrink-0 text-red-300" />;
    case 'merits_rejection':
      return <Scale className="w-4 h-4 shrink-0 text-sky-300" />;
    case 'lack_of_jurisdiction':
      return <Compass className="w-4 h-4 shrink-0 text-purple-300" />;
  }
}

interface PreFilingGateCardProps {
  initialInput?: PreFilingCheckInput;
  contextLabel?: string;
}

export function PreFilingGateCard({ initialInput, contextLabel }: PreFilingGateCardProps) {
  const [input, setInput] = useState<PreFilingCheckInput>(
    initialInput || DEFAULT_PREFILING_INPUT,
  );
  const [filterOutcome, setFilterOutcome] = useState<'all' | LegalOutcome>('all');

  useEffect(() => {
    if (initialInput) {
      setInput(initialInput);
    }
  }, [initialInput]);

  const evaluation = useMemo(() => evaluatePreFilingGate(input), [input]);

  const set = <K extends keyof PreFilingCheckInput>(key: K, val: PreFilingCheckInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: val }));
  };

  const isCriminal =
    input.disputeType === 'misdemeanor' ||
    input.disputeType === 'felony' ||
    input.disputeType === 'violation';

  const visibleAlerts =
    filterOutcome === 'all'
      ? evaluation.alerts
      : evaluation.alerts.filter((a) => a.outcome === filterOutcome);

  const outcomeOrder: LegalOutcome[] = [
    'lack_of_jurisdiction',
    'inadmissibility',
    'nullity',
    'merits_rejection',
  ];

  return (
    <div className="space-y-5">
      {/* Non-blocking disclaimer note */}
      <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#14120C]/85 px-4 py-3 flex items-start gap-2.5 text-xs text-[#E6DEC9] leading-relaxed">
        <Info className="w-4 h-4 text-[#F0CB68] shrink-0 mt-0.5" />
        <p>
          <strong>فحص استرشادي غير مانع ({evaluation.checkedAxesCount}/{evaluation.totalAxesCount} محاور محسومة):</strong>{' '}
          {contextLabel ? `${contextLabel} — ` : ''}
          يكشف النقص المحتمل قبل رفع الدعوى أو الطباعة مع تصنيف كل مصدر (نص قانوني / رأي قانوني /
          اقتراح صياغي) وحالة التحقق، دون حجب الحفظ أو الطباعة.
        </p>
      </div>

      {/* Step 1: Dispute Type & Filing Date */}
      <section className="gold-surface-card rounded-2xl p-5 space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#F5D982]">١. نوع النزاع أو القضية</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(Object.keys(DISPUTE_TYPE_LABELS) as PreFilingDisputeType[]).map((dt) => {
              const active = input.disputeType === dt;
              return (
                <button
                  key={dt}
                  type="button"
                  onClick={() => {
                    set('disputeType', dt);
                    setFilterOutcome('all');
                  }}
                  aria-pressed={active}
                  className={`rounded-xl px-3 py-2.5 text-xs font-medium border transition-colors min-h-[42px] text-center ${
                    active
                      ? 'gold-btn-metallic font-bold border-transparent'
                      : 'bg-[#0B0B0D] border-[#D4AF37]/20 text-[#C8BFA8] hover:border-[#D4AF37]/45'
                  }`}
                >
                  {DISPUTE_TYPE_LABELS[dt]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 pt-1 items-end">
          <label className="space-y-1 text-xs">
            <span className="text-[#C8BFA8] block">
              ٢. تاريخ رفع الدعوى / الإجراء (لتحديد القانون الساري)
            </span>
            <input
              type="date"
              value={input.filingDate}
              onChange={(e) => set('filingDate', e.target.value)}
              className="w-full bg-[#0B0B0D] border border-[#D4AF37]/30 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
            />
          </label>
          <div className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/20 px-3.5 py-2.5 text-xs text-[#F5D982] leading-relaxed">
            <span className="text-[#9E9788] block text-[11px]">الإطار التشريعي المطابق للتاريخ:</span>
            {evaluation.activeFrameworkNote}
          </div>
        </div>
      </section>

      {/* Step 2: 9-Axis Checklist */}
      <section className="gold-surface-card rounded-2xl p-5 space-y-3">
        <p className="text-xs font-semibold text-[#F5D982]">
          ٣. فحص المحاور التسعة (اترك ما لم تتأكد منه «غير معلوم»)
        </p>

        <div className="grid sm:grid-cols-2 gap-3">
          <TriToggle
            label="١. هل الصفة والمصلحة والأهلية متحققة؟"
            hint="التوكيل الرسمي وسند الصفة لكل طرف."
            value={input.hasCapacityAndInterest}
            onChange={(v) => set('hasCapacityAndInterest', v)}
          />

          <TriToggle
            label="٢. هل حُدّد الاختصاص بأنواعه بدقة؟"
            hint="ولائي / نوعي / قيمي / محلي."
            value={input.hasJurisdictionChecked}
            onChange={(v) => set('hasJurisdictionChecked', v)}
          />

          <TriToggle
            label="٣. هل روجعت المواعيد والتقادم والسقوط؟"
            hint="مواعيد الطعن والتظلم أو انقطاع التقادم."
            value={input.hasDeadlinesChecked}
            onChange={(v) => set('hasDeadlinesChecked', v)}
          />

          {(input.disputeType === 'family' ||
            input.disputeType === 'labor' ||
            input.disputeType === 'admin') && (
            <TriToggle
              label={
                input.disputeType === 'family'
                  ? '٤. هل تم اللجوء لمكتب تسوية الأسرة؟'
                  : input.disputeType === 'labor'
                    ? '٤. هل تم طلب تسوية ودية بمديرية العمل؟ (اختياري)'
                    : '٤. هل تم التظلم الإداري السابق (إن وجب)؟'
              }
              value={input.hasPriorProcedure}
              onChange={(v) => set('hasPriorProcedure', v)}
            />
          )}

          <TriToggle
            label="٥. هل بيانات الأطراف والإعلان صحيحة ومستوفاة؟"
            hint="لتجنب البطلان وفق المواد 10 و11 و19 مرافعات."
            value={input.hasProperServiceDetails}
            onChange={(v) => set('hasProperServiceDetails', v)}
          />

          <TriToggle
            label="٦. هل الطلبات الختامية محددة ومربوطة بسندها؟"
            hint="وضوح المبلغ أو العقار أو الحق المطلوب أصلياً واحتياطياً."
            value={input.hasReliefSpecificity}
            onChange={(v) => set('hasReliefSpecificity', v)}
          />

          <TriToggle
            label="٧. هل المستندات والأدلة المؤيدة مكتملة؟"
            hint="الربط مع خزينة المستندات وحافظة المستندات A4."
            value={input.hasCoreEvidence}
            onChange={(v) => set('hasCoreEvidence', v)}
          />

          {input.disputeType === 'civil' && (
            <TriToggle
              label="٨. هل الدعوى عقارية تتطلب شهراً أو تسجيلاً؟"
              value={input.requiresRealEstateRegistration}
              onChange={(v) => set('requiresRealEstateRegistration', v)}
            />
          )}

          <TriToggle
            label="٩. هل روجعت الدفوع المحتملة من الخصم؟"
            hint="تحكيم، تقادم، براءة ذمة، عدم تنفيذ مقابل، أو بطلان إجرائي."
            value={input.hasDefensesReviewed}
            onChange={(v) => set('hasDefensesReviewed', v)}
          />

          {!isCriminal && (
            <TriToggle
              label="هل وُجّه إعذار رسمي (إن اشترطه النص أو العقد)؟"
              value={input.hasNoticeOrWarning}
              onChange={(v) => set('hasNoticeOrWarning', v)}
            />
          )}

          {input.disputeType === 'labor' && (
            <>
              <TriToggle
                label="هل الدعوى مرفوعة من العامل / المستحق؟"
                hint="تحديد الإعفاء من الرسوم القضائية (م 7 إصدار ق 14/2025)."
                value={input.filedByWorker}
                onChange={(v) => set('filedByWorker', v)}
              />
              <TriToggle
                label="هل النزاع يتعلق بفصل تأديبي؟"
                hint="في ق 14/2025 تختص المحكمة العمالية وحدها بتوقيع الفصل."
                value={input.isDisciplinaryDismissal}
                onChange={(v) => set('isDisciplinaryDismissal', v)}
              />
            </>
          )}

          {input.disputeType === 'economic_companies' && (
            <TriToggle
              label="هل الشركة خاضعة لقانون 159/1981 ولائحته؟"
              hint="للتحقق من تعديل اللائحة بالقرار 457 لسنة 2026."
              value={input.isCompanyLaw159}
              onChange={(v) => set('isCompanyLaw159', v)}
            />
          )}
        </div>
      </section>

      {/* Step 3: 4-Outcome Summary Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl text-[#F5D982]">
            نتائج الفحص حسب الأثر القانوني
          </h2>
          {filterOutcome !== 'all' && (
            <button
              type="button"
              onClick={() => setFilterOutcome('all')}
              className="text-xs text-[#F0CB68] underline"
            >
              عرض الكل ({evaluation.alerts.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {outcomeOrder.map((key) => {
            const meta = LEGAL_OUTCOME_META[key];
            const count = evaluation.counts[key];
            const active = filterOutcome === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilterOutcome(active ? 'all' : key)}
                className={`rounded-2xl p-3.5 text-right border transition-colors min-h-[78px] space-y-1 ${
                  active
                    ? 'bg-[#D4AF37]/18 border-[#D4AF37]'
                    : 'bg-[#121216]/90 border-[#D4AF37]/18 hover:border-[#D4AF37]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  {outcomeIcon(key)}
                  <span className="text-xl font-bold tabular-nums-ar text-[#F7F3E8]">
                    {count}
                  </span>
                </div>
                <p className={`text-xs font-bold ${meta.badgeClass}`}>{meta.label}</p>
              </button>
            );
          })}
        </div>

        {/* Alert Cards */}
        <div className="space-y-2.5">
          {visibleAlerts.length === 0 ? (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200 text-center">
              لا توجد تنبيهات ضمن هذا التصنيف بناءً على الاختيارات الحالية.
            </div>
          ) : (
            visibleAlerts.map((alert) => {
              const meta = LEGAL_OUTCOME_META[alert.outcome];
              return (
                <article
                  key={alert.id}
                  className={`rounded-2xl border p-4 space-y-2 text-xs ${meta.toneClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-sm flex items-center gap-2">
                      {alert.severity === 'critical' ? (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                      ) : (
                        outcomeIcon(alert.outcome)
                      )}
                      <span>{alert.title}</span>
                    </p>
                    <span className={`font-semibold ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-[11px] opacity-80">
                    المحور: {alert.axis} · {CITATION_KIND_LABELS[alert.citationKind]} ·{' '}
                    <span
                      className={
                        alert.verification === 'verified' ? 'text-emerald-300' : 'text-amber-300'
                      }
                    >
                      {VERIFICATION_LABELS[alert.verification]}
                    </span>
                  </p>
                  <p className="leading-relaxed opacity-95">{alert.explanation}</p>
                  <p className="leading-relaxed text-[#F7F3E8]">
                    <strong>التدارك المقترح:</strong> {alert.remedy}
                  </p>
                  <p className="text-[11px] opacity-85 flex items-start gap-1.5 pt-1 border-t border-white/10">
                    <BookOpen className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      {alert.legalSource}
                      {alert.sourceDate ? ` · سريان/نشر: ${alert.sourceDate}` : ''}
                    </span>
                  </p>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
