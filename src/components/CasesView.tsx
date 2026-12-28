import { useMemo, useState } from 'react';
import { ArrowLeft, FolderPlus, Search, Trash2, X } from 'lucide-react';
import type { CaseFile, CaseStatus, CaseType } from '../types/almizan';
import {
  CASE_STATUS_LABELS,
  CASE_TYPE_LABELS,
  SYNC_STATE_LABELS,
} from '../types/almizan';
import { createEmptyAngles, uid } from '../lib/storage';

interface CasesViewProps {
  cases: CaseFile[];
  showCreateModal: boolean;
  onCloseCreateModal: () => void;
  onOpenCreateModal: () => void;
  onSaveCase: (caseFile: CaseFile) => void;
  onDeleteCase: (caseId: string) => void;
  onSelectCase: (caseId: string) => void;
}

export function CasesView({
  cases,
  showCreateModal,
  onCloseCreateModal,
  onOpenCreateModal,
  onSaveCase,
  onDeleteCase,
  onSelectCase,
}: CasesViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CaseType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CaseStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create form state
  const [caseNumber, setCaseNumber] = useState('');
  const [caseYear, setCaseYear] = useState(String(new Date().getFullYear()));
  const [caseType, setCaseType] = useState<CaseType>('civil');
  const [courtName, setCourtName] = useState('');
  const [circuit, setCircuit] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientNationalId, setClientNationalId] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientRole, setClientRole] = useState('مدعي');
  const [opponentName, setOpponentName] = useState('');
  const [claimValue, setClaimValue] = useState('');
  const [filingDate, setFilingDate] = useState(new Date().toISOString().slice(0, 10));
  const [subject, setSubject] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...cases]
      .filter((c) => {
        if (typeFilter !== 'all' && c.caseType !== typeFilter) return false;
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (!q) return true;
        const partiesText = c.parties.map((p) => p.name).join(' ');
        return (
          c.caseNumber.toLowerCase().includes(q) ||
          c.caseYear.includes(q) ||
          c.courtName.toLowerCase().includes(q) ||
          c.subject.toLowerCase().includes(q) ||
          partiesText.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [cases, search, typeFilter, statusFilter]);

  const resetForm = () => {
    setCaseNumber('');
    setCaseYear(String(new Date().getFullYear()));
    setCaseType('civil');
    setCourtName('');
    setCircuit('');
    setClientName('');
    setClientNationalId('');
    setClientPhone('');
    setClientRole('مدعي');
    setOpponentName('');
    setClaimValue('');
    setFilingDate(new Date().toISOString().slice(0, 10));
    setSubject('');
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseNumber.trim() || !courtName.trim()) {
      setFormError('يُرجى إدخال رقم القضية واسم المحكمة أو النيابة على الأقل.');
      return;
    }
    const now = new Date().toISOString();
    const parties: CaseFile['parties'] = [];
    if (clientName.trim()) {
      parties.push({
        id: uid('party'),
        name: clientName.trim(),
        nationalId: clientNationalId.trim(),
        role:
          caseType === 'criminal'
            ? clientRole.includes('متهم')
              ? 'accused'
              : 'complainant'
            : clientRole.includes('مدعى عليه')
              ? 'defendant'
              : 'claimant',
        phone: clientPhone.trim(),
        address: '',
      });
    }
    if (opponentName.trim()) {
      parties.push({
        id: uid('party'),
        name: opponentName.trim(),
        nationalId: '',
        role:
          caseType === 'criminal'
            ? clientRole.includes('متهم')
              ? 'victim'
              : 'accused'
            : clientRole.includes('مدعى عليه')
              ? 'claimant'
              : 'defendant',
        phone: '',
        address: '',
      });
    }

    const newCase: CaseFile = {
      id: uid('case'),
      caseNumber: caseNumber.trim(),
      caseYear: caseYear.trim() || String(new Date().getFullYear()),
      caseType,
      courtName: courtName.trim(),
      circuit: circuit.trim(),
      clientRole: clientRole.trim() || 'موكل',
      subject: subject.trim(),
      stage: 'ملف قيد الدراسة والتحضير',
      claimValueEgp: claimValue ? Number(claimValue) : undefined,
      filingDate,
      status: 'active',
      parties,
      timeline: [
        {
          id: uid('ev'),
          date: filingDate || now.slice(0, 10),
          title: 'إنشاء ملف القضية في آل ميزان',
          description: `تم فتح الملف رقم ${caseNumber.trim()} لسنة ${caseYear.trim()} أمام ${courtName.trim()}.`,
          kind: 'filing',
        },
      ],
      nodes: [],
      links: [],
      angles: createEmptyAngles(),
      syncState: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    onSaveCase(newCase);
    resetForm();
    onCloseCreateModal();
    onSelectCase(newCase.id);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl gold-text-foil">ملفات القضايا</h1>
          <p className="text-sm text-[#B8B1A1] mt-1">
            بحث سريع وعزل تام لبيانات كل قضية وموكل دون خلط بين الملفات أو الإصدارات
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreateModal}
          className="gold-btn-metallic inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold min-h-[44px] whitespace-nowrap shrink-0"
        >
          <FolderPlus className="w-4 h-4" />
          <span>تسجيل قضية جديدة</span>
        </button>
      </div>

      {/* Search & Interactive Filters */}
      <div className="gold-surface-subtle rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#D4AF37] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برقم القضية، السنة، المحكمة، اسم الموكل أو الخصم، أو الموضوع..."
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl pr-10 pl-4 py-2.5 text-sm text-[#F7F3E8] placeholder:text-[#787166] min-h-[44px]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | CaseType)}
            aria-label="تصفية حسب نوع القضية"
            className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
          >
            <option value="all">جميع الأنواع</option>
            {Object.entries(CASE_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | CaseStatus)}
            aria-label="تصفية حسب حالة القضية"
            className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
          >
            <option value="all">جميع الحالات</option>
            {Object.entries(CASE_STATUS_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <span className="text-xs text-[#9E9788] mr-auto">
            النتائج: <span className="tabular-nums-ar text-[#F0CB68]">{filtered.length}</span>
          </span>
        </div>
      </div>

      {/* Cases List */}
      {filtered.length === 0 ? (
        <div className="gold-surface-card rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-medium text-[#F7F3E8]">
            {cases.length === 0 ? 'لم تُسجَّل أي قضية حتى الآن' : 'لا توجد نتائج مطابقة للبحث الحالي'}
          </p>
          <p className="text-xs text-[#B8B1A1]">
            {cases.length === 0
              ? 'اضغط «تسجيل قضية جديدة» لإنشاء أول ملف قضائي محلي مشفّر.'
              : 'جرّب مسح كلمات البحث أو تغيير التصنيف.'}
          </p>
        </div>
      ) : (
        <div className="gold-surface-card rounded-2xl divide-y divide-[#D4AF37]/14 overflow-hidden">
          {filtered.map((c) => {
            const client = c.parties[0]?.name || 'غير مسجل';
            return (
              <div
                key={c.id}
                className="p-5 hover:bg-white/[0.02] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <button
                  type="button"
                  onClick={() => onSelectCase(c.id)}
                  className="text-right flex-1 min-w-0 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-display text-xl text-[#F5D982]">
                      قضية <span className="tabular-nums-ar">{c.caseNumber}</span> /{' '}
                      <span className="tabular-nums-ar">{c.caseYear}</span>
                    </span>
                    <span className="text-xs text-[#9E9788]">·</span>
                    <span className="text-xs text-[#C8BFA8]">{CASE_TYPE_LABELS[c.caseType]}</span>
                    {c.isSample && (
                      <span className="text-xs text-amber-300">· ملف تدريبي للعرض</span>
                    )}
                  </div>
                  <p className="text-sm text-[#F7F3E8] truncate">
                    {c.subject || 'دعوى بدون عنوان موضوع مختصر'}
                  </p>
                  <p className="text-xs text-[#9E9788]">
                    {c.courtName}
                    {c.circuit ? ` · ${c.circuit}` : ''} · الموكل: {client} ·{' '}
                    {CASE_STATUS_LABELS[c.status]} · {SYNC_STATE_LABELS[c.syncState]}
                  </p>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {confirmDeleteId === c.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCase(c.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-2 rounded-lg text-xs font-semibold bg-red-600/20 text-red-300 border border-red-500/40 min-h-[40px]"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-2 rounded-lg text-xs text-[#C8BFA8] hover:text-white min-h-[40px]"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        aria-label={`حذف القضية ${c.caseNumber}`}
                        className="p-2.5 rounded-xl text-[#9E9788] hover:text-red-300 hover:bg-red-500/10 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectCase(c.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 transition-colors min-h-[44px] whitespace-nowrap"
                      >
                        <span>فتح الملف</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Case Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="gold-surface-card w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl gold-text-foil">تسجيل ملف قضية جديد</h2>
                <p className="text-xs text-[#B8B1A1]">
                  تُحفظ البيانات محلياً فوراً وتُدرج في صندوق المزامنة عند الاتصال. القيم غير
                  المعروفة تُترك فارغة دون تخمين.
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseCreateModal}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-[#B8B1A1] hover:text-white hover:bg-white/10 min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="gold-hairline" />

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">رقم القضية *</span>
                  <input
                    required
                    value={caseNumber}
                    onChange={(e) => setCaseNumber(e.target.value)}
                    placeholder="مثال: 1542"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">السنة *</span>
                  <input
                    required
                    value={caseYear}
                    onChange={(e) => setCaseYear(e.target.value)}
                    placeholder="2026"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8B1A1]">نوع القضية</span>
                  <select
                    value={caseType}
                    onChange={(e) => setCaseType(e.target.value as CaseType)}
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  >
                    {Object.entries(CASE_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">المحكمة / النيابة المختصة *</span>
                  <input
                    required
                    value={courtName}
                    onChange={(e) => setCourtName(e.target.value)}
                    placeholder="مثال: محكمة جنوب القاهرة الابتدائية"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">الدائرة (إن وُجدت)</span>
                  <input
                    value={circuit}
                    onChange={(e) => setCircuit(e.target.value)}
                    placeholder="مثال: الدائرة 12 مدني كلي"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">اسم الموكل</span>
                  <input
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="الاسم الرباعي"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">صفة الموكل</span>
                  <input
                    value={clientRole}
                    onChange={(e) => setClientRole(e.target.value)}
                    placeholder="مدعي / مدعى عليه / متهم"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">هاتف الموكل (لواتساب)</span>
                  <input
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">الرقم القومي للموكل (حساس — يُحفظ مشفّراً بالنسخ)</span>
                  <input
                    value={clientNationalId}
                    onChange={(e) => setClientNationalId(e.target.value)}
                    maxLength={14}
                    placeholder="14 رقماً (اختياري)"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">اسم الخصم الرئيسي</span>
                  <input
                    value={opponentName}
                    onChange={(e) => setOpponentName(e.target.value)}
                    placeholder="الاسم أو الشركة"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">تاريخ القيد / الواقعة التقريبي</span>
                  <input
                    type="date"
                    value={filingDate}
                    onChange={(e) => setFilingDate(e.target.value)}
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">قيمة النزاع بالجنيه (لتحديد الاختصاص إن وُجدت)</span>
                  <input
                    type="number"
                    min="0"
                    value={claimValue}
                    onChange={(e) => setClaimValue(e.target.value)}
                    placeholder="مثال: 250000"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-xs">
                <span className="text-[#C8BFA8]">موضوع القضية</span>
                <textarea
                  rows={3}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="وصف موجز ومحايد لموضوع النزاع دون خلط الوقائع بالتحليل..."
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8]"
                />
              </label>

              {formError && (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onCloseCreateModal}
                  className="px-5 py-2.5 rounded-xl text-sm text-[#C8BFA8] hover:text-white min-h-[44px]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="gold-btn-metallic px-6 py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
                >
                  حفظ ملف القضية
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
