import { useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  ChevronDown,
  ChevronUp,
  Gavel,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  CaseFinancialItem,
  CaseFinancialItemKind,
  CaseRulingAndAppeal,
  CaseType,
  FinancialPaymentStatus,
  RulingPresence,
  RulingStatus,
  YesNoUnknown,
} from '../types/almizan';
import {
  FINANCIAL_ITEM_KIND_LABELS,
  PAYMENT_STATUS_LABELS,
  RULING_PRESENCE_LABELS,
  RULING_STATUS_LABELS,
  YES_NO_UNKNOWN_LABELS,
} from '../types/almizan';
import { getAppealPathGuide, isCriminalCaseType } from '../lib/caseRules';
import { uid } from '../lib/storage';

interface FinancialItemsSectionProps {
  caseType: CaseType;
  items: CaseFinancialItem[];
  onChange: (items: CaseFinancialItem[]) => void;
  defaultExpanded?: boolean;
}

export function CaseFinancialItemsSection({
  caseType,
  items,
  onChange,
  defaultExpanded = false,
}: FinancialItemsSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded || items.length > 0);
  const [kind, setKind] = useState<CaseFinancialItemKind>(
    isCriminalCaseType(caseType) ? 'bail' : 'expenses',
  );
  const [amount, setAmount] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<FinancialPaymentStatus>('unknown');
  const [note, setNote] = useState('');

  const handleAdd = () => {
    const num = Number(amount);
    if (!amount.trim() || !Number.isFinite(num) || num <= 0) return;
    const item: CaseFinancialItem = {
      id: uid('fin'),
      kind,
      amountEgp: num,
      paymentStatus,
      note: note.trim() || undefined,
      date: new Date().toISOString().slice(0, 10),
    };
    onChange([...items, item]);
    setAmount('');
    setNote('');
  };

  const handleRemove = (id: string) => {
    onChange(items.filter((i) => i.id !== id));
  };

  return (
    <div className="rounded-xl border border-[#D4AF37]/20 bg-[#0F0F14]/80 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-right hover:bg-white/[0.03] transition-colors min-h-[44px]"
      >
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[#F5D982]">
          <Banknote className="w-4 h-4 text-[#D4AF37]" />
          <span>
            {isCriminalCaseType(caseType)
              ? 'مبالغ مالية مرتبطة بالقضية (اختياري: كفالة / غرامة / تعويض / مصروفات)'
              : 'مبالغ إضافية مرتبطة (اختياري: رسوم / غرامة / مصروفات)'}
          </span>
          {items.length > 0 && (
            <span className="text-[11px] text-[#B8B1A1] tabular-nums-ar">({items.length})</span>
          )}
        </span>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-[#9E9788] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#9E9788] shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-1 space-y-3 border-t border-[#D4AF37]/12">
          <p className="text-[11px] text-[#9E9788] leading-relaxed">
            هذا القسم مستقل تماماً ولا يُسجَّل تحت مسمى «قيمة النزاع» — اتركه فارغاً إن لم توجد
            مبالغ معلومة حالياً.
          </p>

          <div className="grid sm:grid-cols-3 gap-2">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as CaseFinancialItemKind)}
              aria-label="نوع البند المالي"
              className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
            >
              {Object.entries(FINANCIAL_ITEM_KIND_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="المبلغ بالجنيه"
              className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[40px]"
            />
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as FinancialPaymentStatus)}
              aria-label="حالة السداد"
              className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
            >
              {Object.entries(PAYMENT_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ملاحظة (مثال: كفالة إخلاء سبيل على ذمة القضية — اختياري)"
              className="flex-1 bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
            />
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#D4AF37]/16 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-[#F8E39A] min-h-[40px] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة بند</span>
            </button>
          </div>

          {items.length > 0 && (
            <div className="divide-y divide-[#D4AF37]/12 rounded-xl border border-[#D4AF37]/15 bg-[#0B0B0D]/80 px-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-[#F5D982]">
                        {FINANCIAL_ITEM_KIND_LABELS[item.kind]}
                      </span>
                      <span className="text-[#F7F3E8] tabular-nums-ar">
                        {item.amountEgp.toLocaleString('en-US')} ج.م
                      </span>
                      <span className="text-[#9E9788]">
                        · {PAYMENT_STATUS_LABELS[item.paymentStatus]}
                      </span>
                    </div>
                    {item.note && <p className="text-[11px] text-[#B8B1A1] truncate">{item.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    aria-label="حذف البند المالي"
                    className="p-1.5 rounded-lg text-[#9E9788] hover:text-red-300 hover:bg-red-500/10 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface RulingAndAppealSectionProps {
  caseType: CaseType;
  value: CaseRulingAndAppeal;
  onChange: (next: CaseRulingAndAppeal) => void;
}

export function CaseRulingAndAppealSection({
  caseType,
  value,
  onChange,
}: RulingAndAppealSectionProps) {
  const guide = getAppealPathGuide(caseType, value.rulingPresence || 'unknown');

  const updateRulingStatus = (status: RulingStatus) => {
    if (status !== 'issued') {
      onChange({ rulingStatus: status });
      return;
    }
    onChange({
      ...value,
      rulingStatus: 'issued',
      rulingPresence: value.rulingPresence || 'unknown',
    });
  };

  const updatePresence = (presence: RulingPresence) => {
    const nextGuide = getAppealPathGuide(caseType, presence);
    onChange({
      ...value,
      rulingPresence: presence,
      opposition: nextGuide.allowOpposition ? value.opposition || { status: 'unknown' } : undefined,
      retrial: nextGuide.allowRetrial ? value.retrial || { status: 'unknown' } : undefined,
      appealStatus: nextGuide.allowAppealQuestion ? value.appealStatus || 'unknown' : undefined,
      appeal:
        nextGuide.allowAppealQuestion && value.appealStatus === 'yes' ? value.appeal : undefined,
    });
  };

  return (
    <div className="rounded-xl border border-[#D4AF37]/22 bg-[#0F0F14]/85 p-4 space-y-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#F5D982]">
        <Gavel className="w-4 h-4 text-[#D4AF37]" />
        <span>حالة الحكم وطرق الطعن (اختياري — يتغيّر حسب نوع القضية)</span>
      </div>

      {/* Primary Question: Was a ruling issued? */}
      <div className="space-y-1.5">
        <p className="text-xs text-[#C8BFA8]">هل صدر حكم في القضية؟</p>
        <div className="grid grid-cols-3 gap-2">
          {(['none', 'issued', 'unknown'] as RulingStatus[]).map((st) => {
            const active = value.rulingStatus === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => updateRulingStatus(st)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border min-h-[40px] transition-colors ${
                  active
                    ? 'bg-[#D4AF37]/22 border-[#D4AF37]/55 text-[#F8E39A]'
                    : 'bg-[#0B0B0D] border-[#D4AF37]/15 text-[#B8B1A1] hover:text-[#F7F3E8]'
                }`}
              >
                {RULING_STATUS_LABELS[st]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Only show ruling & appeal questions when ruling IS issued */}
      {value.rulingStatus === 'issued' && (
        <div className="space-y-4 pt-2 border-t border-[#D4AF37]/15">
          {/* Ruling presence + date */}
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1.5 text-xs">
              <span className="text-[#C8BFA8]">صفة الحكم</span>
              <select
                value={value.rulingPresence || 'unknown'}
                onChange={(e) => updatePresence(e.target.value as RulingPresence)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
              >
                {Object.entries(RULING_PRESENCE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 text-xs">
              <span className="text-[#C8BFA8]">تاريخ صدور الحكم (اختياري)</span>
              <input
                type="date"
                value={value.rulingDate || ''}
                onChange={(e) => onChange({ ...value, rulingDate: e.target.value || undefined })}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[42px]"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-xs">
            <span className="text-[#C8BFA8]">منطوق الحكم المختصر (اختياري)</span>
            <input
              type="text"
              value={value.rulingSummary || ''}
              onChange={(e) => onChange({ ...value, rulingSummary: e.target.value })}
              placeholder="مثال: حبس / غرامة / براءة / رفض الدعوى..."
              className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
            />
          </label>

          {/* Verified Statutory Guide */}
          <div className="rounded-xl bg-[#1A160B]/85 border border-[#D4AF37]/30 p-3 space-y-1.5 text-[11px]">
            <p className="font-semibold text-[#F8E39A]">{guide.title}</p>
            <p className="text-[#C8BFA8] leading-relaxed">{guide.summary}</p>
            <p className="text-[#9E9788] leading-relaxed">السند القانوني: {guide.legalBasis}</p>
            {guide.warning && (
              <p className="flex items-start gap-1.5 text-amber-300 pt-0.5 leading-relaxed">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{guide.warning}</span>
              </p>
            )}
          </div>

          {/* Misdemeanor/Violation In-Absentia Opposition (Art. 398) */}
          {guide.allowOpposition && (
            <div className="rounded-xl border border-[#D4AF37]/20 bg-[#0B0B0D]/70 p-3 space-y-3">
              <p className="text-xs font-medium text-[#F5D982]">
                هل تم عمل معارضة في الحكم الغيابي؟
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['yes', 'no', 'unknown'] as YesNoUnknown[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...value,
                        opposition: { ...(value.opposition || { status: opt }), status: opt },
                      })
                    }
                    className={`px-2.5 py-2 rounded-lg text-xs border min-h-[38px] ${
                      (value.opposition?.status || 'unknown') === opt
                        ? 'bg-[#D4AF37]/22 border-[#D4AF37]/55 text-[#F8E39A]'
                        : 'bg-[#121216] border-[#D4AF37]/15 text-[#B8B1A1]'
                    }`}
                  >
                    {YES_NO_UNKNOWN_LABELS[opt]}
                  </button>
                ))}
              </div>
              {value.opposition?.status === 'yes' && (
                <div className="grid sm:grid-cols-3 gap-2">
                  <input
                    value={value.opposition.oppositionNumber || ''}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        opposition: { ...value.opposition!, oppositionNumber: e.target.value },
                      })
                    }
                    placeholder="رقم المعارضة"
                    className="bg-[#121216] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[38px]"
                  />
                  <input
                    type="date"
                    value={value.opposition.filingDate || ''}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        opposition: { ...value.opposition!, filingDate: e.target.value },
                      })
                    }
                    aria-label="تاريخ التقرير بالمعارضة"
                    className="bg-[#121216] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[38px]"
                  />
                  <input
                    value={value.opposition.result || ''}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        opposition: { ...value.opposition!, result: e.target.value },
                      })
                    }
                    placeholder="نتيجة المعارضة (لاحقاً)"
                    className="bg-[#121216] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[38px]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Felony In-Absentia Retrial (Art. 395, amended Law 11/2017) */}
          {guide.allowRetrial && (
            <div className="rounded-xl border border-amber-500/35 bg-[#1B140A]/75 p-3 space-y-3">
              <p className="text-xs font-medium text-amber-200">
                هل تم اتخاذ إجراء إعادة الإجراءات (م 395 إ.ج)؟
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['yes', 'no', 'unknown'] as YesNoUnknown[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...value,
                        retrial: { ...(value.retrial || { status: opt }), status: opt },
                      })
                    }
                    className={`px-2.5 py-2 rounded-lg text-xs border min-h-[38px] ${
                      (value.retrial?.status || 'unknown') === opt
                        ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                        : 'bg-[#121216] border-[#D4AF37]/15 text-[#B8B1A1]'
                    }`}
                  >
                    {YES_NO_UNKNOWN_LABELS[opt]}
                  </button>
                ))}
              </div>
              {value.retrial?.status === 'yes' && (
                <div className="grid sm:grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={value.retrial.filingDate || ''}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        retrial: { ...value.retrial!, filingDate: e.target.value },
                      })
                    }
                    aria-label="تاريخ إعادة الإجراءات"
                    className="bg-[#121216] border border-amber-500/30 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[38px]"
                  />
                  <input
                    value={value.retrial.note || ''}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        retrial: { ...value.retrial!, note: e.target.value },
                      })
                    }
                    placeholder="ملاحظة عن جلسة إعادة الإجراءات (اختياري)"
                    className="bg-[#121216] border border-amber-500/30 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[38px]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Appeal Question (hidden for felony in-absentia where retrial applies) */}
          {guide.allowAppealQuestion && (
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#C8BFA8]">{guide.appealLabel}</p>
              <div className="grid grid-cols-3 gap-2">
                {(['yes', 'no', 'unknown'] as YesNoUnknown[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...value,
                        appealStatus: opt,
                        appeal: opt === 'yes' ? value.appeal || {} : undefined,
                      })
                    }
                    className={`px-3 py-2 rounded-xl text-xs font-medium border min-h-[40px] ${
                      (value.appealStatus || 'unknown') === opt
                        ? 'bg-[#D4AF37]/22 border-[#D4AF37]/55 text-[#F8E39A]'
                        : 'bg-[#0B0B0D] border-[#D4AF37]/15 text-[#B8B1A1] hover:text-[#F7F3E8]'
                    }`}
                  >
                    {YES_NO_UNKNOWN_LABELS[opt]}
                  </button>
                ))}
              </div>

              {value.appealStatus === 'yes' && (
                <div className="rounded-xl border border-[#D4AF37]/25 bg-[#0B0B0D]/80 p-3 space-y-2.5">
                  <p className="text-[11px] text-[#9E9788]">
                    تفاصيل الاستئناف (جميعها اختيارية ويمكن استكمالها لاحقاً من داخل الملف)
                  </p>
                  <div className="grid sm:grid-cols-3 gap-2">
                    <input
                      value={value.appeal?.appealNumber || ''}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          appeal: { ...(value.appeal || {}), appealNumber: e.target.value },
                        })
                      }
                      placeholder="رقم الاستئناف"
                      className="bg-[#121216] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[38px]"
                    />
                    <input
                      value={value.appeal?.appealYear || ''}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          appeal: { ...(value.appeal || {}), appealYear: e.target.value },
                        })
                      }
                      placeholder="سنة الاستئناف"
                      className="bg-[#121216] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[38px]"
                    />
                    <input
                      type="date"
                      value={value.appeal?.filingDate || ''}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          appeal: { ...(value.appeal || {}), filingDate: e.target.value },
                        })
                      }
                      aria-label="تاريخ التقرير بالاستئناف"
                      className="bg-[#121216] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[38px]"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      value={value.appeal?.courtName || ''}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          appeal: { ...(value.appeal || {}), courtName: e.target.value },
                        })
                      }
                      placeholder="المحكمة / الدائرة الاستئنافية"
                      className="bg-[#121216] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[38px]"
                    />
                    <input
                      value={value.appeal?.result || ''}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          appeal: { ...(value.appeal || {}), result: e.target.value },
                        })
                      }
                      placeholder="نتيجة الاستئناف (إن صدرت)"
                      className="bg-[#121216] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[38px]"
                    />
                  </div>
                  <input
                    value={value.appeal?.cassationNote || ''}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        appeal: { ...(value.appeal || {}), cassationNote: e.target.value },
                      })
                    }
                    placeholder="ملاحظة الطعن بالنقض لاحقاً (مثال: ميعاد 60 يوماً م34 ق57/1959)"
                    className="w-full bg-[#121216] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[38px]"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
