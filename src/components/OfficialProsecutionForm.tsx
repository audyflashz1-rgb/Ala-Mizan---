import type { ReactNode } from 'react';
import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  User,
  UserCheck,
} from 'lucide-react';
import type { CaseFile, LawyerProfile, ProsecutionFormData } from '../types/almizan';
import { OFFICIAL_PROSECUTION_FORM_IMAGE } from '../lib/formsLibrary';
import {
  applyApplicantCapacity,
  applyHasTotalNumber,
  applyRequestOtherToggle,
  formatOfficeContextLabel,
  getSelectedDocumentsList,
  validateProsecutionForm,
} from '../lib/prosecutionFormLogic';

export function buildProsecutionFormFromSources(
  caseFile: CaseFile,
  lawyer: LawyerProfile,
): ProsecutionFormData {
  const client =
    caseFile.parties.find((p) =>
      ['complainant', 'accused', 'claimant', 'defendant', 'victim'].includes(p.role),
    ) || caseFile.parties[0];

  const isRealCase = caseFile.id !== 'manual_case';
  const mappedOwnerRole: ProsecutionFormData['ownerRole'] =
    client?.role === 'complainant' || client?.role === 'claimant' || client?.role === 'victim'
      ? 'شاكي'
      : client?.role === 'accused' || client?.role === 'defendant'
        ? 'مشكو في حقة'
        : '';

  const gradeText = (lawyer.barGrade || '').trim();
  const mappedDegree: ProsecutionFormData['lawyerDegree'] = gradeText.includes('نقض')
    ? 'نقض'
    : gradeText.includes('استئناف')
      ? 'استئناف'
      : gradeText.includes('ابتدائي')
        ? 'ابتدائي'
        : gradeText.includes('جدول عام')
          ? 'جدول عام'
          : '';

  const hasLawyerName = Boolean((lawyer.fullName || '').trim());

  return {
    applicantFullName: hasLawyerName ? (lawyer.fullName || '').trim() : '',
    applicantCapacity: '', // Explicit first question for the user to confirm: بشخصه أو محامٍ

    ownerFullName: isRealCase ? client?.name || '' : '',
    ownerRole: isRealCase ? mappedOwnerRole : '',
    idType: isRealCase && client?.nationalId ? 'بطاقة رقم قومي' : '',
    idNumber: isRealCase ? client?.nationalId || '' : '',
    nationality: '',
    address: isRealCase ? client?.address || '' : '',
    occupation: '',
    otherData: '',
    ownerPhone: isRealCase ? client?.phone || '' : '',

    lawyerFullName: (lawyer.fullName || '').trim(),
    lawyerCardNumber: (lawyer.barNumber || '').trim(),
    lawyerDegree: mappedDegree,
    poaNumberAndYear: (lawyer.poaNumberAndYear || '').trim(),
    lawyerNationalId: (lawyer.nationalId || '').trim(),
    lawyerPhone: (lawyer.phone || '').trim(),
    poaTypeAndOffice: (lawyer.poaTypeAndOffice || '').trim(),

    caseNumber: isRealCase ? caseFile.caseNumber || '' : '',
    caseYear: isRealCase ? caseFile.caseYear || '' : '',
    registerType: '',
    stationKind: '',
    stationName: '',
    hasTotalNumber: '',
    totalNumber: '',
    totalYear: '',
    totalKind: '',
    totalCourtName: '',
    copiesCount: '',
    pagesCount: '',
    researchYears: '',
    requestCertFromTable: false,
    requestPoliceReportCopy: false,
    requestJudgmentCopy: false,
    requestSessionMinutesCopy: false,
    requestOther: false,
    requestOtherText: '',

    // Printed literal values copied verbatim from the attached 2023 official paper image
    feePerPage: '',
    feeBuildingExtra: '٠٫٥٠ قرش',
    feeServicesFund: '',
    feeResourceDev: '٢ جنية',
    feeExtractPerPage: '',
    feeResearchYears: '',
    feeMartyrTax: '٥ جنية',
    feeTotal: '',

    writtenDay: '',
    writtenMonth: '',
    writtenYear: '٢٠٢٣',
    applicantSignature: '',
    clerkName: '',
  };
}

function PaperCheck({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex items-center gap-1 text-right hover:bg-neutral-100 rounded px-0.5 py-0.5 transition-colors cursor-pointer"
      aria-pressed={checked}
    >
      <span
        className="inline-flex items-center justify-center w-3.5 h-3.5 border border-black shrink-0 text-[10px] leading-none font-bold"
        aria-hidden="true"
      >
        {checked ? '✓' : ''}
      </span>
      <span className="text-[11px] sm:text-[12px] leading-tight text-black font-bold whitespace-nowrap">
        {label}
      </span>
    </button>
  );
}

function CellInput({
  value,
  onChange,
  ariaLabel,
  className = '',
  placeholder = '',
  center = false,
}: {
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
  className?: string;
  placeholder?: string;
  center?: boolean;
}) {
  return (
    <>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        placeholder={placeholder}
        className={`no-print w-full bg-amber-50/40 hover:bg-amber-50 focus:bg-amber-50 border-0 focus:outline-1 focus:outline-black px-1.5 py-0.5 text-[12px] text-black font-sans ${
          center ? 'text-center' : 'text-right'
        } ${className}`}
      />
      <span
        className={`hidden print:inline-block w-full px-1 py-0.5 text-[11px] text-black font-sans ${
          center ? 'text-center' : 'text-right'
        } ${className}`}
      >
        {value || '\u00A0'}
      </span>
    </>
  );
}

function SmartChoiceButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold border transition-all min-h-[46px] text-center ${
        active
          ? 'bg-[#D4AF37]/22 border-[#D4AF37] text-[#FFF1B8] shadow-[0_0_0_1px_rgba(212,175,55,0.35)]'
          : 'bg-[#0B0B0D]/90 border-[#D4AF37]/22 text-[#C8BFA8] hover:text-[#F7F3E8] hover:border-[#D4AF37]/45'
      }`}
    >
      {active && <Check className="w-4 h-4 text-[#F8E39A] shrink-0" />}
      <span>{children}</span>
    </button>
  );
}

function StepHeader({
  number,
  title,
  subtitle,
}: {
  number: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-7 h-7 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[#F8E39A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
        {number}
      </span>
      <div className="space-y-0.5 min-w-0">
        <h3 className="font-display text-xl text-[#F7F3E8] leading-snug">{title}</h3>
        {subtitle && <p className="text-xs text-[#9E9788] leading-relaxed">{subtitle}</p>}
      </div>
    </div>
  );
}

function DocCheckboxCard({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 text-right border transition-colors min-h-[46px] ${
        checked
          ? 'bg-[#D4AF37]/18 border-[#D4AF37] text-[#FFF1B8] font-semibold'
          : 'bg-[#0B0B0D]/90 border-[#D4AF37]/20 text-[#C8BFA8] hover:text-[#F7F3E8] hover:border-[#D4AF37]/40'
      }`}
    >
      <span
        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
          checked
            ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0B0B0D]'
            : 'border-[#D4AF37]/45 bg-transparent'
        }`}
        aria-hidden="true"
      >
        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
      </span>
      <span className="text-sm">{label}</span>
    </button>
  );
}

interface OfficialProsecutionFormProps {
  data: ProsecutionFormData;
  onChange: (next: ProsecutionFormData) => void;
  onResetFromCase: () => void;
  caseLabel?: string;
}

export function OfficialProsecutionForm({
  data,
  onChange,
  onResetFromCase,
  caseLabel,
}: OfficialProsecutionFormProps) {
  const [viewMode, setViewMode] = useState<'smart' | 'preview'>('smart');
  const [showOriginalImage, setShowOriginalImage] = useState(false);
  const [showOptionalLawyerWhenSelf, setShowOptionalLawyerWhenSelf] = useState(false);

  const set = <K extends keyof ProsecutionFormData>(key: K, value: ProsecutionFormData[K]) => {
    onChange({ ...data, [key]: value });
  };

  const setOwnerName = (val: string) => {
    onChange({
      ...data,
      ownerFullName: val,
      applicantFullName:
        data.applicantCapacity === 'بشخصه' ? val : data.applicantFullName,
    });
  };

  const setLawyerName = (val: string) => {
    onChange({
      ...data,
      lawyerFullName: val,
      applicantFullName:
        data.applicantCapacity === 'محامي' ? val : data.applicantFullName,
    });
  };

  const validation = validateProsecutionForm(data);
  const selectedDocs = getSelectedDocumentsList(data);
  const officeLabel = formatOfficeContextLabel(data);

  const OwnerDataFields = (
    <div className="rounded-xl border border-[#D4AF37]/22 bg-[#0F0F14]/85 p-4 space-y-3">
      <p className="text-xs font-semibold text-[#F5D982]">
        {data.applicantCapacity === 'محامي'
          ? 'بيانات صاحب الطلب (الموكل)'
          : 'بيانات صاحب الطلب'}
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">الاسم الرباعي لصاحب الطلب</span>
          <input
            type="text"
            value={data.ownerFullName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder="الاسم الرباعي كاملاً"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
          />
        </label>
        <div className="space-y-1 text-xs">
          <span className="text-[#C8BFA8] block">الصفة</span>
          <div className="grid grid-cols-2 gap-2">
            <SmartChoiceButton
              active={data.ownerRole === 'شاكي'}
              onClick={() => set('ownerRole', data.ownerRole === 'شاكي' ? '' : 'شاكي')}
            >
              شاكي
            </SmartChoiceButton>
            <SmartChoiceButton
              active={data.ownerRole === 'مشكو في حقة'}
              onClick={() =>
                set('ownerRole', data.ownerRole === 'مشكو في حقة' ? '' : 'مشكو في حقة')
              }
            >
              مشكو في حقه
            </SmartChoiceButton>
          </div>
        </div>
      </div>

      <div className="space-y-1.5 text-xs">
        <span className="text-[#C8BFA8] block">نوع تحقيق الشخصية</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['بطاقة رقم قومي', 'جواز سفر', 'شهادة ميلاد', 'رخصة قيادة'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => set('idType', data.idType === t ? '' : t)}
              aria-pressed={data.idType === t}
              className={`rounded-xl px-2.5 py-2 text-xs border min-h-[40px] transition-colors ${
                data.idType === t
                  ? 'bg-[#D4AF37]/22 border-[#D4AF37] text-[#FFF1B8] font-semibold'
                  : 'bg-[#0B0B0D] border-[#D4AF37]/20 text-[#C8BFA8] hover:border-[#D4AF37]/40'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">رقم إثبات الشخصية</span>
          <input
            type="text"
            value={data.idNumber}
            onChange={(e) => set('idNumber', e.target.value)}
            placeholder="الرقم القومي أو رقم الجواز"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">رقم الهاتف</span>
          <input
            type="tel"
            value={data.ownerPhone}
            onChange={(e) => set('ownerPhone', e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">الجنسية</span>
          <input
            type="text"
            value={data.nationality}
            onChange={(e) => set('nationality', e.target.value)}
            placeholder="مثال: مصري"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">الوظيفة أو المهنة</span>
          <input
            type="text"
            value={data.occupation}
            onChange={(e) => set('occupation', e.target.value)}
            placeholder="اختياري"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
          />
        </label>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">العنوان</span>
          <input
            type="text"
            value={data.address}
            onChange={(e) => set('address', e.target.value)}
            placeholder="العنوان الكامل"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">بيانات أخرى</span>
          <input
            type="text"
            value={data.otherData}
            onChange={(e) => set('otherData', e.target.value)}
            placeholder="اختياري"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
          />
        </label>
      </div>
    </div>
  );

  const LawyerDataFields = (
    <div className="rounded-xl border border-[#D4AF37]/30 bg-[#14120C]/90 p-4 space-y-3">
      <p className="text-xs font-semibold text-[#F5D982]">بيانات المحامي والتوكيل</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">الاسم الرباعي للمحامي</span>
          <input
            type="text"
            value={data.lawyerFullName}
            onChange={(e) => setLawyerName(e.target.value)}
            placeholder="اسم المحامي رباعياً"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">رقم الكارنيه</span>
          <input
            type="text"
            value={data.lawyerCardNumber}
            onChange={(e) => set('lawyerCardNumber', e.target.value)}
            placeholder="رقم القيد بالنقابة"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
          />
        </label>
      </div>

      <div className="space-y-1.5 text-xs">
        <span className="text-[#C8BFA8] block">الدرجة</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['جدول عام', 'ابتدائي', 'استئناف', 'نقض'] as const).map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => set('lawyerDegree', data.lawyerDegree === deg ? '' : deg)}
              aria-pressed={data.lawyerDegree === deg}
              className={`rounded-xl px-2.5 py-2 text-xs border min-h-[40px] transition-colors ${
                data.lawyerDegree === deg
                  ? 'bg-[#D4AF37]/22 border-[#D4AF37] text-[#FFF1B8] font-semibold'
                  : 'bg-[#0B0B0D] border-[#D4AF37]/20 text-[#C8BFA8] hover:border-[#D4AF37]/40'
              }`}
            >
              {deg}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">رقم التوكيل وسنة إصداره</span>
          <input
            type="text"
            value={data.poaNumberAndYear}
            onChange={(e) => set('poaNumberAndYear', e.target.value)}
            placeholder="مثال: 2410 لسنة 2025"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">نوع التوكيل ومكتب إصداره</span>
          <input
            type="text"
            value={data.poaTypeAndOffice}
            onChange={(e) => set('poaTypeAndOffice', e.target.value)}
            placeholder="عام رسمي قضايا — مكتب توثيق..."
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">الرقم القومي للمحامي</span>
          <input
            type="text"
            maxLength={14}
            value={data.lawyerNationalId}
            onChange={(e) => set('lawyerNationalId', e.target.value)}
            placeholder="14 رقماً"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[#C8BFA8]">رقم الهاتف للمحامي</span>
          <input
            type="tel"
            value={data.lawyerPhone}
            onChange={(e) => set('lawyerPhone', e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Bar: Source Attribution + Interactive/Print Mode Switch (Hidden on Print) */}
      <div className="no-print gold-surface-subtle rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-emerald-300">
              النموذج الرسمي الموحّد التفاعلي — مصدر البنود: الصورة الرسمية المرفقة
            </p>
            <p className="text-xs text-[#C8BFA8] leading-relaxed">
              تُظهر وتُخفي الشاشة الحقول تلقائياً حسب اختياراتك (بشخصه/محامٍ، وجود رقم كلي من عدمه،
              المستندات المطلوبة)، وتُطبع النتيجة مباشرة على النموذج الرسمي A4.
            </p>
            {caseLabel && (
              <p className="text-[11px] text-[#F0CB68]">البيانات المُدرجة من: {caseLabel}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResetFromCase}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[38px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة التعبئة</span>
            </button>
            <button
              type="button"
              onClick={() => setShowOriginalImage((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs text-[#F7F3E8] bg-white/[0.06] hover:bg-white/[0.1] border border-[#D4AF37]/25 min-h-[38px]"
            >
              {showOriginalImage ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-[#F0CB68]" />
                  <span>إخفاء المرجع</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-[#F0CB68]" />
                  <span>الصورة المرجعية</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mode Toggle: Smart Guided Form vs Exact A4 Official Sheet */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setViewMode('smart')}
            aria-pressed={viewMode === 'smart'}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold border transition-colors min-h-[44px] ${
              viewMode === 'smart'
                ? 'bg-[#D4AF37]/24 border-[#D4AF37] text-[#FFF1B8]'
                : 'bg-[#0B0B0D]/80 border-[#D4AF37]/20 text-[#B8B1A1] hover:text-[#F7F3E8]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span>تعبئة النموذج الذكي</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('preview')}
            aria-pressed={viewMode === 'preview'}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold border transition-colors min-h-[44px] ${
              viewMode === 'preview'
                ? 'bg-[#D4AF37]/24 border-[#D4AF37] text-[#FFF1B8]'
                : 'bg-[#0B0B0D]/80 border-[#D4AF37]/20 text-[#B8B1A1] hover:text-[#F7F3E8]'
            }`}
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>معاينة النموذج الرسمي A4</span>
          </button>
        </div>

        {showOriginalImage && (
          <div className="pt-2 border-t border-[#D4AF37]/20 space-y-2">
            <p className="text-[11px] text-[#B8B1A1]">
              الصورة المرجعية الأصلية كما أرفقها المستخدم:
            </p>
            <img
              src={OFFICIAL_PROSECUTION_FORM_IMAGE}
              alt="الصورة الرسمية المرجعية لنموذج تقديم طلبات مواطنين"
              className="w-full max-w-lg mx-auto rounded-lg border border-[#D4AF37]/35 bg-white"
            />
          </div>
        )}
      </div>

      {/* ================================================================== */}
      {/* INTERACTIVE SMART GUIDED FORM (Mobile-First RTL, Zero Clipping)    */}
      {/* ================================================================== */}
      {viewMode === 'smart' && (
        <div dir="rtl" className="no-print space-y-5">
          {/* FIRST: Applicant Capacity (مقدم الطلب: بشخصه / محامٍ) */}
          <section className="gold-surface-card rounded-2xl p-5 space-y-4">
            <StepHeader
              number="1"
              title="مقدم الطلب"
              subtitle="اختر صفة مقدم الطلب لتظهر لك الخانات المناسبة تلقائياً مع الاحتفاظ بكافة بيانات النموذج الأصلي."
            />

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onChange(applyApplicantCapacity(data, 'بشخصه'))}
                aria-pressed={data.applicantCapacity === 'بشخصه'}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl px-4 py-4 border transition-all min-h-[78px] ${
                  data.applicantCapacity === 'بشخصه'
                    ? 'bg-[#D4AF37]/22 border-[#D4AF37] text-[#FFF1B8] shadow-[0_0_0_1px_rgba(212,175,55,0.4)]'
                    : 'bg-[#0B0B0D]/90 border-[#D4AF37]/22 text-[#C8BFA8] hover:border-[#D4AF37]/45'
                }`}
              >
                <User className="w-5 h-5" />
                <span className="text-sm font-bold">بشخصه</span>
                <span className="text-[11px] opacity-80">صاحب الطلب مباشرة</span>
              </button>

              <button
                type="button"
                onClick={() => onChange(applyApplicantCapacity(data, 'محامي'))}
                aria-pressed={data.applicantCapacity === 'محامي'}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl px-4 py-4 border transition-all min-h-[78px] ${
                  data.applicantCapacity === 'محامي'
                    ? 'bg-[#D4AF37]/22 border-[#D4AF37] text-[#FFF1B8] shadow-[0_0_0_1px_rgba(212,175,55,0.4)]'
                    : 'bg-[#0B0B0D]/90 border-[#D4AF37]/22 text-[#C8BFA8] hover:border-[#D4AF37]/45'
                }`}
              >
                <UserCheck className="w-5 h-5" />
                <span className="text-sm font-bold">محامٍ</span>
                <span className="text-[11px] opacity-80">بموجب توكيل رسمي</span>
              </button>
            </div>

            {/* Dynamic Applicant Data Section based on selection */}
            {data.applicantCapacity === 'بشخصه' && (
              <div className="space-y-3 pt-1">
                {OwnerDataFields}
                <div className="rounded-xl border border-[#D4AF37]/15 bg-[#0B0B0D]/55 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowOptionalLawyerWhenSelf((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#B8B1A1] hover:text-[#F7F3E8] min-h-[42px]"
                  >
                    <span>بيانات المحامي والتوكيل (اختياري — محفوظة إن وُجدت)</span>
                    {showOptionalLawyerWhenSelf ? (
                      <ChevronUp className="w-4 h-4 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" />
                    )}
                  </button>
                  {showOptionalLawyerWhenSelf && (
                    <div className="p-3 pt-0">{LawyerDataFields}</div>
                  )}
                </div>
              </div>
            )}

            {data.applicantCapacity === 'محامي' && (
              <div className="space-y-4 pt-1">
                {LawyerDataFields}
                {OwnerDataFields}
              </div>
            )}

            {!data.applicantCapacity && (
              <p className="text-xs text-[#9E9788] bg-[#0B0B0D]/70 border border-dashed border-[#D4AF37]/25 rounded-xl px-4 py-3">
                اختر أولاً «بشخصه» أو «محامٍ» لتظهر لك حقول مقدم الطلب المناسبة.
              </p>
            )}
          </section>

          {/* SECOND: Request Data in EXACT required sequence */}
          <section className="gold-surface-card rounded-2xl p-5 space-y-5">
            <StepHeader
              number="2"
              title="بيانات الطلب"
              subtitle="أكمل البنود بالترتيب التالي — تتكيّف الحقول تلقائياً مع اختياراتك."
            />

            {/* 2.1 بيانات القضية */}
            <div className="space-y-2.5 pb-4 border-b border-[#D4AF37]/14">
              <p className="text-xs font-semibold text-[#F5D982]">
                1 — بيانات القضية
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8BFA8]">رقم القضية</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={data.caseNumber}
                    onChange={(e) => set('caseNumber', e.target.value)}
                    placeholder="مثال: 1542"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8BFA8]">السنة</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={data.caseYear}
                    onChange={(e) => set('caseYear', e.target.value)}
                    placeholder="مثال: 2026"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
              </div>
            </div>

            {/* 2.2 نوع الجدول (Single choice: إداري / جنح) */}
            <div className="space-y-2.5 pb-4 border-b border-[#D4AF37]/14">
              <p className="text-xs font-semibold text-[#F5D982]">
                2 — نوع الجدول <span className="text-[#9E9788] font-normal">(اختيار واحد فقط)</span>
              </p>
              <div className="grid grid-cols-2 gap-3">
                <SmartChoiceButton
                  active={data.registerType === 'اداري'}
                  onClick={() => set('registerType', 'اداري')}
                >
                  إداري
                </SmartChoiceButton>
                <SmartChoiceButton
                  active={data.registerType === 'جنح'}
                  onClick={() => set('registerType', 'جنح')}
                >
                  جنح
                </SmartChoiceButton>
              </div>
            </div>

            {/* 2.3 جهة القيد (Single choice: قسم / مركز + name) */}
            <div className="space-y-2.5 pb-4 border-b border-[#D4AF37]/14">
              <p className="text-xs font-semibold text-[#F5D982]">
                3 — جهة القيد <span className="text-[#9E9788] font-normal">(اختيار واحد فقط)</span>
              </p>
              <div className="grid grid-cols-2 gap-3">
                <SmartChoiceButton
                  active={data.stationKind === 'قسم'}
                  onClick={() => set('stationKind', 'قسم')}
                >
                  قسم
                </SmartChoiceButton>
                <SmartChoiceButton
                  active={data.stationKind === 'مركز'}
                  onClick={() => set('stationKind', 'مركز')}
                >
                  مركز
                </SmartChoiceButton>
              </div>
              <label className="block space-y-1 text-xs pt-1">
                <span className="text-[#C8BFA8]">
                  {data.stationKind === 'قسم'
                    ? 'اسم القسم'
                    : data.stationKind === 'مركز'
                      ? 'اسم المركز'
                      : 'اسم القسم أو المركز'}
                </span>
                <input
                  type="text"
                  value={data.stationName}
                  onChange={(e) => set('stationName', e.target.value)}
                  placeholder={
                    data.registerType === 'اداري'
                      ? 'مثال: الدقي (سيُسجَّل إداري قسم/مركز الدقي)'
                      : 'مثال: مدينة نصر أول'
                  }
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </label>
              {officeLabel && (
                <p className="text-[11px] text-[#F0CB68]">
                  القيد المعتمد بالطلب: <strong className="font-bold">{officeLabel}</strong>
                </p>
              )}
            </div>

            {/* 2.4 الرقم الكلي (هل يوجد رقم كلي؟ نعم / لا) */}
            <div className="space-y-3 pb-4 border-b border-[#D4AF37]/14">
              <p className="text-xs font-semibold text-[#F5D982]">
                4 — هل يوجد رقم كلي؟
              </p>
              <div className="grid grid-cols-2 gap-3">
                <SmartChoiceButton
                  active={data.hasTotalNumber === 'yes'}
                  onClick={() => onChange(applyHasTotalNumber(data, 'yes'))}
                >
                  نعم
                </SmartChoiceButton>
                <SmartChoiceButton
                  active={data.hasTotalNumber === 'no'}
                  onClick={() => onChange(applyHasTotalNumber(data, 'no'))}
                >
                  لا
                </SmartChoiceButton>
              </div>

              {data.hasTotalNumber === 'yes' && (
                <div className="rounded-xl border border-[#D4AF37]/30 bg-[#14120C]/85 p-4 space-y-3">
                  <div className="space-y-1.5 text-xs">
                    <span className="text-[#C8BFA8] block">نوع الرقم الكلي</span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <SmartChoiceButton
                        active={data.totalKind === 'جنح مستأنف'}
                        onClick={() => set('totalKind', 'جنح مستأنف')}
                      >
                        جنح مستأنف
                      </SmartChoiceButton>
                      <SmartChoiceButton
                        active={data.totalKind === 'جنايات كلي'}
                        onClick={() => set('totalKind', 'جنايات كلي')}
                      >
                        جنايات كلي
                      </SmartChoiceButton>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="text-[#C8BFA8]">الرقم الكلي</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={data.totalNumber}
                        onChange={(e) => set('totalNumber', e.target.value)}
                        placeholder="مثال: 824"
                        className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-[#C8BFA8]">السنة</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={data.totalYear}
                        onChange={(e) => set('totalYear', e.target.value)}
                        placeholder="مثال: 2026"
                        className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[#C8BFA8]">جهة / نيابة الرقم الكلي (اختياري)</span>
                    <input
                      type="text"
                      value={data.totalCourtName}
                      onChange={(e) => set('totalCourtName', e.target.value)}
                      placeholder="مثال: شرق القاهرة الكلية"
                      className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                    />
                  </label>
                </div>
              )}

              {data.hasTotalNumber === 'no' && (
                <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2.5">
                  لا يوجد رقم كلي — تم تجاوز بيانات الرقم الكلي ولن يُطلب منك إدخالها.
                </p>
              )}
            </div>

            {/* 2.5 عدد النسخ */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#F5D982]">
                5 — عدد النسخ
              </p>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={data.copiesCount}
                onChange={(e) => set('copiesCount', e.target.value)}
                aria-label="عدد النسخ المطلوبة"
                placeholder="مثال: 1 أو 2"
                className="w-full sm:max-w-[200px] bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
              />
            </div>
          </section>

          {/* THIRD: Requested Documents (Multi-select checkboxes + conditional "أخرى") */}
          <section className="gold-surface-card rounded-2xl p-5 space-y-4">
            <StepHeader
              number="3"
              title="المستندات المطلوبة"
              subtitle="يمكنك اختيار أكثر من مستند في نفس الطلب."
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <DocCheckboxCard
                checked={data.requestCertFromTable}
                label="شهادة من الجدول"
                onToggle={() => set('requestCertFromTable', !data.requestCertFromTable)}
              />
              <DocCheckboxCard
                checked={data.requestPoliceReportCopy}
                label="صورة من محضر"
                onToggle={() =>
                  set('requestPoliceReportCopy', !data.requestPoliceReportCopy)
                }
              />
              <DocCheckboxCard
                checked={data.requestJudgmentCopy}
                label="صورة من حكم"
                onToggle={() => set('requestJudgmentCopy', !data.requestJudgmentCopy)}
              />
              <DocCheckboxCard
                checked={data.requestSessionMinutesCopy}
                label="صورة من محضر جلسة"
                onToggle={() =>
                  set('requestSessionMinutesCopy', !data.requestSessionMinutesCopy)
                }
              />
              <div className="sm:col-span-2">
                <DocCheckboxCard
                  checked={data.requestOther}
                  label="أخرى"
                  onToggle={() => onChange(applyRequestOtherToggle(data, !data.requestOther))}
                />
              </div>
            </div>

            {data.requestOther && (
              <label className="block space-y-1.5 text-xs rounded-xl border border-[#D4AF37]/35 bg-[#14120C]/85 p-3.5">
                <span className="text-[#F5D982] font-semibold">
                  اكتب اسم المستند المطلوب (أخرى)
                </span>
                <input
                  type="text"
                  value={data.requestOtherText}
                  onChange={(e) => set('requestOtherText', e.target.value)}
                  placeholder="مثال: صورة طبق الأصل من تقرير الطب الشرعي..."
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/30 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </label>
            )}

            {selectedDocs.length > 0 && (
              <p className="text-xs text-[#F0CB68]">
                المستندات المحددة ({selectedDocs.length}): {selectedDocs.join(' · ')}
              </p>
            )}
          </section>

          {/* Smart Live Readiness Summary */}
          <section className="gold-surface-subtle rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                className={`text-xs font-semibold flex items-center gap-2 ${
                  validation.isComplete ? 'text-emerald-300' : 'text-amber-200'
                }`}
              >
                {validation.isComplete ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>البيانات المطلوبة مكتملة وجاهزة للمراجعة والطباعة A4</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>بنود متبقية حسب اختياراتك ({validation.missingItems.length})</span>
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className="gold-btn-metallic inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold min-h-[40px]"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>معاينة النموذج الرسمي A4</span>
              </button>
            </div>
            {!validation.isComplete && (
              <ul className="list-disc pr-5 text-xs text-[#C8BFA8] space-y-0.5">
                {validation.missingItems.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* ================================================================== */}
      {/* EXACT OFFICIAL PRINTABLE A4 SHEET (Always printed on @media print) */}
      {/* ================================================================== */}
      <div
        dir="rtl"
        className={`print-only-sheet bg-white text-black rounded-2xl shadow-2xl border border-neutral-300 p-4 sm:p-7 overflow-x-auto font-sans ${
          viewMode === 'smart' ? 'hidden print:block' : 'block'
        }`}
      >
        <div className="min-w-[540px] print:min-w-0 max-w-[760px] mx-auto space-y-2 text-black">
          {/* Header */}
          <div className="text-center pb-0.5">
            <h2 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-black">
              نموذج تقديم طلبات مواطنين
            </h2>
          </div>

          {/* Applicant Line */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[13px] font-bold pb-1">
            <span>اسم مقدم الطلب رباعيا :-</span>
            <span className="inline-block min-w-[200px] border-b border-dotted border-black">
              <CellInput
                value={data.applicantFullName}
                onChange={(v) => set('applicantFullName', v)}
                ariaLabel="اسم مقدم الطلب رباعيا"
                center
              />
            </span>
            <span>(</span>
            <button
              type="button"
              onClick={() =>
                onChange(
                  applyApplicantCapacity(
                    data,
                    data.applicantCapacity === 'محامي' ? '' : 'محامي',
                  ),
                )
              }
              className={`px-1 rounded transition-colors ${
                data.applicantCapacity === 'محامي'
                  ? 'underline decoration-2 font-extrabold'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              محامي
            </button>
            <span>–</span>
            <button
              type="button"
              onClick={() =>
                onChange(
                  applyApplicantCapacity(
                    data,
                    data.applicantCapacity === 'بشخصه' ? '' : 'بشخصه',
                  ),
                )
              }
              className={`px-1 rounded transition-colors ${
                data.applicantCapacity === 'بشخصه'
                  ? 'underline decoration-2 font-extrabold'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              بشخصه
            </button>
            <span>)</span>
          </div>

          {/* Section 1: بيانات صاحب الطلب */}
          <div className="space-y-1">
            <p className="text-center text-[13px] font-bold">بيانات صاحب الطلب: -</p>
            <table className="w-full border-collapse border border-black text-[12px] table-fixed">
              <colgroup>
                <col className="w-[18%]" />
                <col className="w-[34%]" />
                <col className="w-[14%]" />
                <col className="w-[34%]" />
              </colgroup>
              <tbody>
                <tr>
                  <TdLabel>الاسم الرباعي</TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.ownerFullName}
                      onChange={setOwnerName}
                      ariaLabel="الاسم الرباعي لصاحب الطلب"
                    />
                  </td>
                  <TdLabel>الصفة</TdLabel>
                  <td className="border border-black px-2 py-1">
                    <div className="flex flex-wrap items-center justify-around gap-2">
                      <PaperCheck
                        checked={data.ownerRole === 'شاكي'}
                        label="شاكي"
                        onToggle={() =>
                          set('ownerRole', data.ownerRole === 'شاكي' ? '' : 'شاكي')
                        }
                      />
                      <PaperCheck
                        checked={data.ownerRole === 'مشكو في حقة'}
                        label="مشكو في حقة"
                        onToggle={() =>
                          set('ownerRole', data.ownerRole === 'مشكو في حقة' ? '' : 'مشكو في حقة')
                        }
                      />
                    </div>
                  </td>
                </tr>
                <tr>
                  <TdLabel>تحقيق الشخصية</TdLabel>
                  <td className="border border-black px-2 py-1">
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                      <PaperCheck
                        checked={data.idType === 'بطاقة رقم قومي'}
                        label="بطاقة رقم قومي"
                        onToggle={() =>
                          set('idType', data.idType === 'بطاقة رقم قومي' ? '' : 'بطاقة رقم قومي')
                        }
                      />
                      <PaperCheck
                        checked={data.idType === 'جواز سفر'}
                        label="جواز سفر"
                        onToggle={() =>
                          set('idType', data.idType === 'جواز سفر' ? '' : 'جواز سفر')
                        }
                      />
                      <PaperCheck
                        checked={data.idType === 'شهادة ميلاد'}
                        label="شهادة ميلاد"
                        onToggle={() =>
                          set('idType', data.idType === 'شهادة ميلاد' ? '' : 'شهادة ميلاد')
                        }
                      />
                      <PaperCheck
                        checked={data.idType === 'رخصة قيادة'}
                        label="رخصة قيادة"
                        onToggle={() =>
                          set('idType', data.idType === 'رخصة قيادة' ? '' : 'رخصة قيادة')
                        }
                      />
                    </div>
                  </td>
                  <TdLabel>
                    رقم اثبات
                    <br />
                    الشخصية
                  </TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.idNumber}
                      onChange={(v) => set('idNumber', v)}
                      ariaLabel="رقم اثبات الشخصية"
                    />
                  </td>
                </tr>
                <tr>
                  <TdLabel>الجنسية</TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.nationality}
                      onChange={(v) => set('nationality', v)}
                      ariaLabel="الجنسية"
                    />
                  </td>
                  <TdLabel>العنوان</TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.address}
                      onChange={(v) => set('address', v)}
                      ariaLabel="العنوان"
                    />
                  </td>
                </tr>
                <tr>
                  <TdLabel>الوظيفة او المهنة</TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.occupation}
                      onChange={(v) => set('occupation', v)}
                      ariaLabel="الوظيفة او المهنة"
                    />
                  </td>
                  <TdLabel>بيانات اخري</TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.otherData}
                      onChange={(v) => set('otherData', v)}
                      ariaLabel="بيانات اخري"
                    />
                  </td>
                </tr>
                <tr>
                  <TdLabel>رقم الهاتف</TdLabel>
                  <td colSpan={3} className="border border-black p-1">
                    <CellInput
                      value={data.ownerPhone}
                      onChange={(v) => set('ownerPhone', v)}
                      ariaLabel="رقم الهاتف لصاحب الطلب"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Section 2: بيانات المحامي ان وجدت */}
          <div className="space-y-1 pt-1">
            <p className="text-center text-[13px] font-bold">بيانات المحامي ان وجدت: -</p>
            <table className="w-full border-collapse border border-black text-[12px] table-fixed">
              <colgroup>
                <col className="w-[18%]" />
                <col className="w-[34%]" />
                <col className="w-[14%]" />
                <col className="w-[34%]" />
              </colgroup>
              <tbody>
                <tr>
                  <TdLabel>الاسم الرباعي</TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.lawyerFullName}
                      onChange={setLawyerName}
                      ariaLabel="الاسم الرباعي للمحامي"
                    />
                  </td>
                  <td
                    rowSpan={2}
                    className="border border-black font-bold text-center px-1 py-1 align-middle"
                  >
                    الدرجة
                  </td>
                  <td rowSpan={2} className="border border-black px-3 py-1.5 align-middle">
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
                      <PaperCheck
                        checked={data.lawyerDegree === 'جدول عام'}
                        label="جدول عام"
                        onToggle={() =>
                          set('lawyerDegree', data.lawyerDegree === 'جدول عام' ? '' : 'جدول عام')
                        }
                      />
                      <PaperCheck
                        checked={data.lawyerDegree === 'ابتدائي'}
                        label="ابتدائي"
                        onToggle={() =>
                          set('lawyerDegree', data.lawyerDegree === 'ابتدائي' ? '' : 'ابتدائي')
                        }
                      />
                      <PaperCheck
                        checked={data.lawyerDegree === 'استئناف'}
                        label="استئناف"
                        onToggle={() =>
                          set('lawyerDegree', data.lawyerDegree === 'استئناف' ? '' : 'استئناف')
                        }
                      />
                      <PaperCheck
                        checked={data.lawyerDegree === 'نقض'}
                        label="نقض"
                        onToggle={() =>
                          set('lawyerDegree', data.lawyerDegree === 'نقض' ? '' : 'نقض')
                        }
                      />
                    </div>
                  </td>
                </tr>
                <tr>
                  <TdLabel>رقم الكارنية</TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.lawyerCardNumber}
                      onChange={(v) => set('lawyerCardNumber', v)}
                      ariaLabel="رقم الكارنية"
                    />
                  </td>
                </tr>
                <tr>
                  <TdLabel>
                    رقم التوكيل
                    <br />
                    وسنة اصدارة
                  </TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.poaNumberAndYear}
                      onChange={(v) => set('poaNumberAndYear', v)}
                      ariaLabel="رقم التوكيل وسنة اصدارة"
                    />
                  </td>
                  <TdLabel>
                    الرقم
                    <br />
                    القومي
                  </TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.lawyerNationalId}
                      onChange={(v) => set('lawyerNationalId', v)}
                      ariaLabel="الرقم القومي للمحامي"
                    />
                  </td>
                </tr>
                <tr>
                  <TdLabel>رقم الهاتف</TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.lawyerPhone}
                      onChange={(v) => set('lawyerPhone', v)}
                      ariaLabel="رقم الهاتف للمحامي"
                    />
                  </td>
                  <TdLabel>
                    <span className="text-[11px] leading-tight block">
                      نوع التوكيل
                      <br />
                      ومكتب إصدارة
                    </span>
                  </TdLabel>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.poaTypeAndOffice}
                      onChange={(v) => set('poaTypeAndOffice', v)}
                      ariaLabel="نوع التوكيل ومكتب إصدارة"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Section 3: بيانات الطلب */}
          <div className="space-y-1 pt-1">
            <p className="text-center text-[13px] font-bold">بيانات الطلب: -</p>
            <table className="w-full border-collapse border border-black text-[12px] table-fixed">
              <colgroup>
                <col className="w-[15%]" />
                <col className="w-[31%]" />
                <col className="w-[10%]" />
                <col className="w-[44%]" />
              </colgroup>
              <tbody>
                <tr>
                  <TdLabel>رقم القضية</TdLabel>
                  <td className="border border-black px-1.5 py-1">
                    <div className="flex items-center gap-1">
                      <div className="flex-1 border-b border-dotted border-black">
                        <CellInput
                          value={data.caseNumber}
                          onChange={(v) => set('caseNumber', v)}
                          ariaLabel="رقم القضية"
                          center
                        />
                      </div>
                      <span className="font-bold text-[11px] shrink-0">لسنة</span>
                      <div className="w-16 border-b border-dotted border-black">
                        <CellInput
                          value={data.caseYear}
                          onChange={(v) => set('caseYear', v)}
                          ariaLabel="سنة القضية"
                          center
                        />
                      </div>
                    </div>
                  </td>
                  <TdLabel>الجدول</TdLabel>
                  <td className="border border-black px-1.5 py-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PaperCheck
                        checked={data.registerType === 'اداري'}
                        label="اداري"
                        onToggle={() =>
                          set('registerType', data.registerType === 'اداري' ? '' : 'اداري')
                        }
                      />
                      <PaperCheck
                        checked={data.registerType === 'جنح'}
                        label="جنح"
                        onToggle={() =>
                          set('registerType', data.registerType === 'جنح' ? '' : 'جنح')
                        }
                      />
                      <span className="font-bold">(</span>
                      <PaperCheck
                        checked={data.stationKind === 'قسم'}
                        label="قسم"
                        onToggle={() =>
                          set('stationKind', data.stationKind === 'قسم' ? '' : 'قسم')
                        }
                      />
                      <PaperCheck
                        checked={data.stationKind === 'مركز'}
                        label="مركز"
                        onToggle={() =>
                          set('stationKind', data.stationKind === 'مركز' ? '' : 'مركز')
                        }
                      />
                      <span className="font-bold">)</span>
                      <span className="flex-1 min-w-[60px] border-b border-dotted border-black">
                        <CellInput
                          value={data.stationName}
                          onChange={(v) => set('stationName', v)}
                          ariaLabel="اسم القسم أو المركز"
                        />
                      </span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <TdLabel>الرقم الكلي</TdLabel>
                  {data.hasTotalNumber === 'no' ? (
                    <td colSpan={3} className="border border-black px-2 py-1.5 text-center font-bold text-[12px]">
                      لا يوجد رقم كلي
                    </td>
                  ) : (
                    <>
                      <td className="border border-black px-1.5 py-1">
                        <div className="flex items-center gap-1">
                          <div className="flex-1 border-b border-dotted border-black">
                            <CellInput
                              value={data.totalNumber}
                              onChange={(v) => set('totalNumber', v)}
                              ariaLabel="الرقم الكلي"
                              center
                            />
                          </div>
                          <span className="font-bold text-[11px] shrink-0">لسنة</span>
                          <div className="w-16 border-b border-dotted border-black">
                            <CellInput
                              value={data.totalYear}
                              onChange={(v) => set('totalYear', v)}
                              ariaLabel="سنة الرقم الكلي"
                              center
                            />
                          </div>
                        </div>
                      </td>
                      <td colSpan={2} className="border border-black px-2 py-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold">(</span>
                          <PaperCheck
                            checked={data.totalKind === 'جنح مستأنف'}
                            label="جنح مستأنف"
                            onToggle={() =>
                              set('totalKind', data.totalKind === 'جنح مستأنف' ? '' : 'جنح مستأنف')
                            }
                          />
                          <PaperCheck
                            checked={data.totalKind === 'جنايات كلي'}
                            label="جنايات كلي"
                            onToggle={() =>
                              set('totalKind', data.totalKind === 'جنايات كلي' ? '' : 'جنايات كلي')
                            }
                          />
                          <span className="font-bold">)</span>
                          <span className="flex-1 min-w-[80px] border-b border-dotted border-black">
                            <CellInput
                              value={data.totalCourtName}
                              onChange={(v) => set('totalCourtName', v)}
                              ariaLabel="جهة الرقم الكلي"
                            />
                          </span>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
                <tr>
                  <td colSpan={4} className="border border-black p-0">
                    <div className="grid grid-cols-6 divide-x divide-x-reverse divide-black">
                      <div className="font-bold text-center py-1 px-1 flex items-center justify-center">
                        عدد النسخ
                      </div>
                      <div className="p-1">
                        <CellInput
                          value={data.copiesCount}
                          onChange={(v) => set('copiesCount', v)}
                          ariaLabel="عدد النسخ"
                          center
                        />
                      </div>
                      <div className="font-bold text-center py-1 px-1 flex items-center justify-center">
                        عدد الورق
                      </div>
                      <div className="p-1">
                        <CellInput
                          value={data.pagesCount}
                          onChange={(v) => set('pagesCount', v)}
                          ariaLabel="عدد الورق"
                          center
                        />
                      </div>
                      <div className="font-bold text-center py-1 px-1 flex items-center justify-center whitespace-nowrap">
                        عدد سنوات البحث
                      </div>
                      <div className="p-1">
                        <CellInput
                          value={data.researchYears}
                          onChange={(v) => set('researchYears', v)}
                          ariaLabel="عدد سنوات البحث"
                          center
                        />
                      </div>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td colSpan={4} className="border border-black px-2 py-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <PaperCheck
                        checked={data.requestCertFromTable}
                        label="شهادة من الجدول"
                        onToggle={() => set('requestCertFromTable', !data.requestCertFromTable)}
                      />
                      <PaperCheck
                        checked={data.requestPoliceReportCopy}
                        label="صورة من محضر"
                        onToggle={() =>
                          set('requestPoliceReportCopy', !data.requestPoliceReportCopy)
                        }
                      />
                      <PaperCheck
                        checked={data.requestJudgmentCopy}
                        label="صورة من حكم"
                        onToggle={() => set('requestJudgmentCopy', !data.requestJudgmentCopy)}
                      />
                      <PaperCheck
                        checked={data.requestSessionMinutesCopy}
                        label="صورة من محضر جلسة"
                        onToggle={() =>
                          set('requestSessionMinutesCopy', !data.requestSessionMinutesCopy)
                        }
                      />
                      <div className="inline-flex items-center gap-1 flex-1 min-w-[110px]">
                        <PaperCheck
                          checked={data.requestOther}
                          label="أخرى"
                          onToggle={() =>
                            onChange(applyRequestOtherToggle(data, !data.requestOther))
                          }
                        />
                        {data.requestOther && (
                          <span className="flex-1 border-b border-dotted border-black">
                            <CellInput
                              value={data.requestOtherText}
                              onChange={(v) => set('requestOtherText', v)}
                              ariaLabel="بيان الطلب الآخر"
                            />
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Section 4: الرسوم المستحقة (Exact 7-column layout 1 -> 7 RTL) */}
          <div className="space-y-1 pt-2">
            <p className="text-center text-[14px] font-bold">الرسوم المستحقة</p>
            <table className="w-full border-collapse border border-black text-center text-[11px] table-fixed">
              <thead>
                <tr className="font-bold">
                  <th className="border border-black py-1 w-[13%]">١</th>
                  <th className="border border-black py-1 w-[14%]">٢</th>
                  <th className="border border-black py-1 w-[16%]">٣</th>
                  <th className="border border-black py-1 w-[14%]">٤</th>
                  <th className="border border-black py-1 w-[16%]">٥</th>
                  <th className="border border-black py-1 w-[15%]">٦</th>
                  <th className="border border-black py-1 w-[12%]">٧</th>
                </tr>
                <tr className="font-bold align-middle">
                  <th className="border border-black px-1 py-1.5 leading-snug">
                    مقرر عن كل
                    <br />
                    ورقة
                  </th>
                  <th className="border border-black px-1 py-1.5 leading-snug">
                    إضافي ابنية
                    <br />
                    دور محاكم
                  </th>
                  <th className="border border-black px-1 py-1.5 leading-snug">
                    صندوق الخدمات
                    <br />
                    <span className="text-[9.5px] font-normal">(نصف مسلسل١)</span>
                  </th>
                  <th className="border border-black px-1 py-1.5 leading-snug">
                    رسم تنمية
                    <br />
                    موارد
                  </th>
                  <th className="border border-black px-1 py-1.5 leading-snug text-[10px]">
                    رسم ٥ جنية عن
                    <br />
                    كل ورقة من أوراق
                    <br />
                    المستخرج
                  </th>
                  <th className="border border-black px-1 py-1.5 leading-snug text-[10px]">
                    رسم ٥ جنية عن
                    <br />
                    كل سنة من
                    <br />
                    سنوات البحث
                  </th>
                  <th className="border border-black px-1 py-1.5 leading-snug">
                    ضريبة
                    <br />
                    شهيد
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="font-bold">
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.feePerPage}
                      onChange={(v) => set('feePerPage', v)}
                      ariaLabel="مقرر عن كل ورقة"
                      center
                    />
                  </td>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.feeBuildingExtra}
                      onChange={(v) => set('feeBuildingExtra', v)}
                      ariaLabel="إضافي ابنية دور محاكم"
                      center
                    />
                  </td>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.feeServicesFund}
                      onChange={(v) => set('feeServicesFund', v)}
                      ariaLabel="صندوق الخدمات"
                      center
                    />
                  </td>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.feeResourceDev}
                      onChange={(v) => set('feeResourceDev', v)}
                      ariaLabel="رسم تنمية موارد"
                      center
                    />
                  </td>
                  <td className="border border-black p-1">
                    <div className="flex items-center justify-center gap-0.5">
                      <CellInput
                        value={data.feeExtractPerPage}
                        onChange={(v) => set('feeExtractPerPage', v)}
                        ariaLabel="رسم ٥ جنية عن كل ورقة من أوراق المستخرج"
                        center
                      />
                      <span className="shrink-0">جنية</span>
                    </div>
                  </td>
                  <td className="border border-black p-1">
                    <div className="flex items-center justify-center gap-0.5">
                      <CellInput
                        value={data.feeResearchYears}
                        onChange={(v) => set('feeResearchYears', v)}
                        ariaLabel="رسم ٥ جنية عن كل سنة من سنوات البحث"
                        center
                      />
                      <span className="shrink-0">جنية</span>
                    </div>
                  </td>
                  <td className="border border-black p-1">
                    <CellInput
                      value={data.feeMartyrTax}
                      onChange={(v) => set('feeMartyrTax', v)}
                      ariaLabel="ضريبة شهيد"
                      center
                    />
                  </td>
                </tr>
                <tr className="font-bold">
                  <td colSpan={4} className="border border-black py-1.5 text-[13px]">
                    الاجمالي
                  </td>
                  <td colSpan={3} className="border border-black p-1">
                    <CellInput
                      value={data.feeTotal}
                      onChange={(v) => set('feeTotal', v)}
                      ariaLabel="الاجمالي"
                      center
                    />
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Verbatim Notes from the Paper Image */}
            <div className="text-[11px] leading-relaxed pt-1 space-y-0.5 text-black">
              <p>
                <span className="font-bold">ملحوظة :</span> - المقرر بالنسبة للصور ٥٠ قرش عن كل ورقة
                بحد اقصى ١٠٠ جنية
              </p>
              <p className="pr-10">
                - المقرر بالنسبة للشهادات عن كل ورقة (الجنايات ٣٠ قرش – الجنح والمخالفات المستأنفة
                ٢٠ قرش – المخالفات ١٠ قروش)
              </p>
            </div>
          </div>

          {/* Verbatim Footer */}
          <div className="pt-3 grid grid-cols-2 gap-6 text-[13px] font-bold">
            <div className="flex items-center gap-1 justify-start">
              <span>تحريرا في</span>
              <span className="inline-block w-9 border-b border-dotted border-black">
                <CellInput
                  value={data.writtenDay}
                  onChange={(v) => set('writtenDay', v)}
                  ariaLabel="يوم التحرير"
                  center
                />
              </span>
              <span>/</span>
              <span className="inline-block w-9 border-b border-dotted border-black">
                <CellInput
                  value={data.writtenMonth}
                  onChange={(v) => set('writtenMonth', v)}
                  ariaLabel="شهر التحرير"
                  center
                />
              </span>
              <span>/</span>
              <span className="inline-block w-14 border-b border-dotted border-black">
                <CellInput
                  value={data.writtenYear}
                  onChange={(v) => set('writtenYear', v)}
                  ariaLabel="سنة التحرير"
                  center
                />
              </span>
            </div>

            <div className="text-center space-y-4">
              <p>توقيع مقدم الطلب</p>
              <div className="border-b border-dotted border-black w-56 mx-auto">
                <CellInput
                  value={data.applicantSignature}
                  onChange={(v) => set('applicantSignature', v)}
                  ariaLabel="توقيع مقدم الطلب"
                  center
                />
              </div>
            </div>
          </div>

          <div className="pt-4 text-center text-[13px] font-bold space-y-4 pb-2">
            <p>الموظف المختص</p>
            <div className="border-b border-dotted border-black w-56 mx-auto">
              <CellInput
                value={data.clerkName}
                onChange={(v) => set('clerkName', v)}
                ariaLabel="الموظف المختص"
                center
              />
            </div>
          </div>
        </div>
      </div>

      {/* Honest source reminder below sheet (not printed) */}
      <p className="no-print text-[11px] text-[#B8B1A1] leading-relaxed">
        تنبيه دقة ومصادر: القيم المطبوعة داخل جدول الرسوم (٠٫٥٠ قرش، ٢ جنية، ٥ جنية، والملحوظة) منقولة
        حرفياً من الصورة الورقية المرفقة بتاريخ ٢٠٢٣، ولا يتوفر بالبرنامج مصدر خارجي محدث يؤكد استمرار نفس
        القيم في ٢٠٢٦؛ يُرجى تركها للمراجعة مع الموظف المختص أو تعديلها يدوياً حسب الإيصال الفعلي.
      </p>
    </div>
  );
}

function TdLabel({ children }: { children: ReactNode }) {
  return (
    <td className="border border-black font-bold text-center px-1 py-1.5 leading-snug align-middle">
      {children}
    </td>
  );
}
