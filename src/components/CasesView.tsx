import { useMemo, useState } from 'react';
import { ArrowLeft, FolderPlus, Search, Trash2, X } from 'lucide-react';
import type {
  CaseFile,
  CaseFinancialItem,
  CaseRulingAndAppeal,
  CaseStatus,
  CaseType,
  LawyerProfile,
} from '../types/almizan';
import {
  CASE_STATUS_LABELS,
  CASE_TYPE_LABELS,
  SYNC_STATE_LABELS,
} from '../types/almizan';
import {
  QUICK_CREATE_CASE_TYPES,
  createEmptyRulingState,
  getDefaultClientRoles,
  getProfileCustomOffenseTypes,
  isCriminalCaseType,
  mapPartyRoleFromLabel,
  sanitizeDraftOnCaseTypeChange,
  showsClaimValueField,
} from '../lib/caseRules';
import { createEmptyAngles, uid } from '../lib/storage';
import { OffenseTypePicker } from './OffenseTypePicker';
import {
  CaseFinancialItemsSection,
  CaseRulingAndAppealSection,
} from './CaseDetailsSections';
import { ARTWORK_MAP } from '../lib/visualAssets';
import { SculptedSectionHeader } from './IllustratedOptionCard';
import { GoldMotifArtwork } from './GoldMotifArtwork';

interface CasesViewProps {
  profile: LawyerProfile;
  cases: CaseFile[];
  showCreateModal: boolean;
  onCloseCreateModal: () => void;
  onOpenCreateModal: () => void;
  onSaveCase: (caseFile: CaseFile) => void;
  onDeleteCase: (caseId: string) => void;
  onSelectCase: (caseId: string) => void;
  onAddCustomOffenseType: (caseType: CaseType, newType: string) => void;
}

export function CasesView({
  profile,
  cases,
  showCreateModal,
  onCloseCreateModal,
  onOpenCreateModal,
  onSaveCase,
  onDeleteCase,
  onSelectCase,
  onAddCustomOffenseType,
}: CasesViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CaseType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CaseStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create form state
  const [caseNumber, setCaseNumber] = useState('');
  const [caseYear, setCaseYear] = useState(String(new Date().getFullYear()));
  const [caseType, setCaseType] = useState<CaseType>('civil');
  const [criminalOffenseType, setCriminalOffenseType] = useState('');
  const [courtName, setCourtName] = useState('');
  const [circuit, setCircuit] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientNationalId, setClientNationalId] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientRole, setClientRole] = useState('مدعي');
  const [opponentName, setOpponentName] = useState('');
  const [claimValue, setClaimValue] = useState('');
  const [financialItems, setFinancialItems] = useState<CaseFinancialItem[]>([]);
  const [rulingAndAppeal, setRulingAndAppeal] = useState<CaseRulingAndAppeal>(
    createEmptyRulingState(),
  );
  const [filingDate, setFilingDate] = useState(new Date().toISOString().slice(0, 10));
  const [subject, setSubject] = useState('');
  const [formError, setFormError] = useState('');

  const hasLegacyCriminal = useMemo(
    () => cases.some((c) => c.caseType === 'criminal'),
    [cases],
  );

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
          (c.criminalOffenseType || '').toLowerCase().includes(q) ||
          partiesText.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [cases, search, typeFilter, statusFilter]);

  const handleCaseTypeChange = (nextType: CaseType) => {
    const sanitized = sanitizeDraftOnCaseTypeChange(
      {
        caseType,
        criminalOffenseType,
        claimValue,
        clientRole,
        financialItems,
        rulingAndAppeal,
      },
      nextType,
    );
    setCaseType(sanitized.caseType);
    setCriminalOffenseType(sanitized.criminalOffenseType);
    setClaimValue(sanitized.claimValue);
    setClientRole(sanitized.clientRole);
    setFinancialItems(sanitized.financialItems);
    setRulingAndAppeal(sanitized.rulingAndAppeal);
  };

  const resetForm = () => {
    setCaseNumber('');
    setCaseYear(String(new Date().getFullYear()));
    setCaseType('civil');
    setCriminalOffenseType('');
    setCourtName('');
    setCircuit('');
    setClientName('');
    setClientNationalId('');
    setClientPhone('');
    setClientRole('مدعي');
    setOpponentName('');
    setClaimValue('');
    setFinancialItems([]);
    setRulingAndAppeal(createEmptyRulingState());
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
    const isCriminal = isCriminalCaseType(caseType);
    const parties: CaseFile['parties'] = [];
    if (clientName.trim()) {
      parties.push({
        id: uid('party'),
        name: clientName.trim(),
        nationalId: clientNationalId.trim(),
        role: mapPartyRoleFromLabel(caseType, clientRole, false),
        phone: clientPhone.trim(),
        address: '',
      });
    }
    if (opponentName.trim()) {
      parties.push({
        id: uid('party'),
        name: opponentName.trim(),
        nationalId: '',
        role: mapPartyRoleFromLabel(caseType, clientRole, true),
        phone: '',
        address: '',
      });
    }

    const validClaimValue =
      showsClaimValueField(caseType) && claimValue.trim() && Number(claimValue) > 0
        ? Number(claimValue)
        : undefined;

    const newCase: CaseFile = {
      id: uid('case'),
      caseNumber: caseNumber.trim(),
      caseYear: caseYear.trim() || String(new Date().getFullYear()),
      caseType,
      criminalOffenseType: isCriminal && criminalOffenseType.trim() ? criminalOffenseType.trim() : undefined,
      courtName: courtName.trim(),
      circuit: circuit.trim(),
      clientRole: clientRole.trim() || (isCriminal ? 'متهم / مشكو في حقه' : 'موكل'),
      subject: subject.trim(),
      stage:
        rulingAndAppeal.rulingStatus === 'issued'
          ? rulingAndAppeal.appealStatus === 'yes'
            ? 'في مرحلة الاستئناف'
            : 'صدر فيها حكم'
          : 'ملف قيد الدراسة والتحضير',
      claimValueEgp: validClaimValue,
      financialItems: financialItems.length > 0 ? financialItems : undefined,
      rulingAndAppeal,
      filingDate,
      status:
        rulingAndAppeal.rulingStatus === 'issued' && rulingAndAppeal.appealStatus === 'yes'
          ? 'appeal'
          : 'active',
      parties,
      timeline: [
        {
          id: uid('ev'),
          date: filingDate || now.slice(0, 10),
          title: 'إنشاء ملف القضية في آل ميزان',
          description: `تم فتح الملف رقم ${caseNumber.trim()} لسنة ${caseYear.trim()} (${CASE_TYPE_LABELS[caseType]}${isCriminal && criminalOffenseType.trim() ? ` — ${criminalOffenseType.trim()}` : ''}) أمام ${courtName.trim()}.`,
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

  const isCriminalForm = isCriminalCaseType(caseType);
  const roleSuggestions = getDefaultClientRoles(caseType);

  return (
    <div className="space-y-6 pb-8">
      <SculptedSectionHeader
        visual={ARTWORK_MAP.enforcement}
        eyebrow="سجل القضايا المعزول لكل موكل"
        title="ملفات القضايا"
        subtitle="بحث سريع وعزل تام لبيانات كل قضية وموكل دون خلط بين الجنح والجنايات والمدني."
        action={
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="gold-btn-metallic inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold min-h-[44px] whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-4 h-4" />
            <span>تسجيل قضية جديدة</span>
          </button>
        }
      />

      {/* Search & Interactive Filters */}
      <div className="gold-surface-subtle rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#D4AF37] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برقم القضية، السنة، المحكمة، نوع الجنحة أو الجناية، اسم الموكل أو الخصم..."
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
            {QUICK_CREATE_CASE_TYPES.map((k) => (
              <option key={k} value={k}>
                {CASE_TYPE_LABELS[k]}
              </option>
            ))}
            {hasLegacyCriminal && (
              <option value="criminal">{CASE_TYPE_LABELS.criminal}</option>
            )}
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
        <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0C0C0F] p-10 text-center space-y-3">
          <GoldMotifArtwork motif="new_case_folio" className="absolute inset-0 w-full h-full opacity-30" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-l from-[#0C0C0F]/92 via-[#0C0C0F]/75 to-[#0C0C0F]/35" />
          <div className="relative z-10 space-y-2">
            <p className="text-base font-semibold text-[#F7F3E8]">
              {cases.length === 0 ? 'لم تُسجَّل أي قضية حتى الآن' : 'لا توجد نتائج مطابقة للبحث الحالي'}
            </p>
            <p className="text-xs text-[#C8BFA8]">
              {cases.length === 0
                ? 'اضغط «تسجيل قضية جديدة» لإنشاء أول ملف قضائي محلي مشفّر.'
                : 'جرّب مسح كلمات البحث أو تغيير التصنيف.'}
            </p>
          </div>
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
                    {c.criminalOffenseType && (
                      <>
                        <span className="text-xs text-[#9E9788]">—</span>
                        <span className="text-xs text-[#F0CB68]">{c.criminalOffenseType}</span>
                      </>
                    )}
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

      {/* Create Case Modal — 3-zone bottom sheet with pinned Save footer */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="gold-surface-card w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#D4AF37]/35 mx-auto mt-2.5 shrink-0" />
            <div className="px-5 sm:px-6 pt-4 pb-3.5 flex items-center justify-between gap-4 border-b border-[#D4AF37]/20 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-xl sm:text-2xl gold-text-foil">تسجيل ملف قضية جديد</h2>
                <p className="text-xs text-[#B8B1A1] line-clamp-2">
                  تتغيّر الحقول ومسار الحكم والطعن تلقائياً حسب نوع القضية.
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseCreateModal}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-[#B8B1A1] hover:text-white hover:bg-white/10 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form id="almizan-create-case-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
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
                  <span className="text-[#F5D982] font-medium">نوع القضية *</span>
                  <select
                    value={caseType}
                    onChange={(e) => handleCaseTypeChange(e.target.value as CaseType)}
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/40 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  >
                    {QUICK_CREATE_CASE_TYPES.map((k) => (
                      <option key={k} value={k}>
                        {CASE_TYPE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Conditional Criminal Offense Type Picker (ONLY for جنحة / جناية / مخالفة) */}
              {isCriminalForm && (
                <div className="rounded-xl border border-[#D4AF37]/28 bg-[#121218]/90 p-3.5">
                  <OffenseTypePicker
                    caseType={caseType}
                    value={criminalOffenseType}
                    customTypes={getProfileCustomOffenseTypes(profile, caseType)}
                    onChange={setCriminalOffenseType}
                    onAddCustomType={onAddCustomOffenseType}
                  />
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">
                    {isCriminalForm ? 'المحكمة / النيابة / القسم *' : 'المحكمة المختصة *'}
                  </span>
                  <input
                    required
                    value={courtName}
                    onChange={(e) => setCourtName(e.target.value)}
                    placeholder={
                      isCriminalForm
                        ? 'مثال: جنح مدينة نصر / جنايات القاهرة'
                        : 'مثال: محكمة جنوب القاهرة الابتدائية'
                    }
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">الدائرة (إن وُجدت)</span>
                  <input
                    value={circuit}
                    onChange={(e) => setCircuit(e.target.value)}
                    placeholder={
                      isCriminalForm
                        ? 'مثال: الدائرة الثالثة جنايات'
                        : 'مثال: الدائرة 12 مدني كلي'
                    }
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
                    list="almizan-role-suggestions"
                    placeholder={roleSuggestions.join(' / ')}
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  />
                  <datalist id="almizan-role-suggestions">
                    {roleSuggestions.map((r) => (
                      <option key={r} value={r} />
                    ))}
                  </datalist>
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
                  <span className="text-[#C8BFA8]">
                    الرقم القومي للموكل (حساس — يُحفظ مشفّراً بالنسخ)
                  </span>
                  <input
                    value={clientNationalId}
                    onChange={(e) => setClientNationalId(e.target.value)}
                    maxLength={14}
                    placeholder="14 رقماً (اختياري)"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">
                    {isCriminalForm ? 'الطرف الآخر (المجني عليه / المتهم)' : 'اسم الخصم الرئيسي'}
                  </span>
                  <input
                    value={opponentName}
                    onChange={(e) => setOpponentName(e.target.value)}
                    placeholder="الاسم أو الشركة"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  />
                </label>
              </div>

              <div className={`grid gap-3 ${showsClaimValueField(caseType) ? 'sm:grid-cols-2' : 'sm:grid-cols-1'}`}>
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#C8BFA8]">
                    {isCriminalForm ? 'تاريخ الواقعة / القيد التقريبي' : 'تاريخ القيد التقريبي'}
                  </span>
                  <input
                    type="date"
                    value={filingDate}
                    onChange={(e) => setFilingDate(e.target.value)}
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>

                {/* ONLY render "قيمة النزاع بالجنيه" for non-criminal cases! */}
                {showsClaimValueField(caseType) && (
                  <label className="space-y-1.5 text-xs">
                    <span className="text-[#C8BFA8]">
                      قيمة النزاع بالجنيه (لتحديد الاختصاص إن وُجدت)
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={claimValue}
                      onChange={(e) => setClaimValue(e.target.value)}
                      placeholder="مثال: 250000"
                      className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                    />
                  </label>
                )}
              </div>

              {/* Separate Optional Financial Items Section (bail, fine, temp civil comp, expenses) */}
              <CaseFinancialItemsSection
                caseType={caseType}
                items={financialItems}
                onChange={setFinancialItems}
              />

              {/* Conditional Ruling, Opposition / Retrial, and Appeal Section */}
              <CaseRulingAndAppealSection
                caseType={caseType}
                value={rulingAndAppeal}
                onChange={setRulingAndAppeal}
              />

              <label className="block space-y-1.5 text-xs">
                <span className="text-[#C8BFA8]">موضوع القضية (اختياري)</span>
                <textarea
                  rows={2}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={
                    isCriminalForm
                      ? 'وصف موجز ومحايد للواقعة أو الشكوى (اختياري — يمكن استكماله لاحقاً)...'
                      : 'وصف موجز ومحايد لموضوع النزاع...'
                  }
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8]"
                />
              </label>

              {formError && (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                  {formError}
                </p>
              )}

            </form>

            <div className="shrink-0 px-5 sm:px-6 pt-3 pb-sheet-safe bg-[#0E0E12]/95 border-t border-[#D4AF37]/25 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onCloseCreateModal}
                className="px-5 py-2.5 rounded-xl text-sm text-[#C8BFA8] hover:text-white min-h-[44px]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                form="almizan-create-case-form"
                className="gold-btn-metallic flex-1 sm:flex-none px-6 py-2.5 rounded-xl text-sm font-bold min-h-[46px]"
              >
                حفظ ملف القضية
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
