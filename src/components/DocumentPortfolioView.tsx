import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Edit3,
  Eye,
  FileCheck2,
  Plus,
  Printer,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import type { CaseFile, LawyerProfile, LegalFormDraft } from '../types/almizan';
import { stripLawyerHonorific, uid } from '../lib/storage';
import { SculptedSectionHeader } from './IllustratedOptionCard';
import { isNativeApp, printOrShareElement } from '../lib/platformBridge';

export type PortfolioTheme = 'classic' | 'gold' | 'modern';

export interface PortfolioDocRow {
  id: string;
  date: string;
  description: string;
  copyType: 'أصل' | 'صورة ضوئية' | 'صورة رسمية' | 'صورة طبق الأصل';
  purpose: string;
}

export interface PortfolioParty {
  id: string;
  name: string;
  capacity: string;
}

export interface DocumentPortfolioData {
  officeName: string;
  lawyerName: string;
  barGrade: string;
  barNumber: string;
  officeAddress: string;
  officePhone: string;
  courtName: string;
  circuit: string;
  caseNumber: string;
  caseYear: string;
  sessionDate: string;
  portfolioTitle: string;
  clients: PortfolioParty[];
  opponents: PortfolioParty[];
  rows: PortfolioDocRow[];
  closingPhrase: string;
  theme: PortfolioTheme;
}

const PORTFOLIO_TEMPLATE_ID = 'document_portfolio_a4';

const THEME_LABELS: Record<PortfolioTheme, { label: string; desc: string }> = {
  classic: { label: 'كلاسيكي رسمي', desc: 'إطار أسود مزدوج' },
  gold: { label: 'ذهبي وقور', desc: 'هوية آل ميزان' },
  modern: { label: 'عصري هادئ', desc: 'تخطيط نظيف رفيع' },
};

function makeEmptyRow(): PortfolioDocRow {
  return {
    id: uid('prow'),
    date: '',
    description: '',
    copyType: 'صورة ضوئية',
    purpose: '',
  };
}

function buildInitialPortfolio(caseFile: CaseFile | null, profile: LawyerProfile): DocumentPortfolioData {
  const clientRoles = ['claimant', 'accused', 'complainant', 'defendant'];
  const mappedClients: PortfolioParty[] = caseFile?.parties?.length
    ? caseFile.parties
        .filter((p) => clientRoles.includes(p.role))
        .map((p) => ({
          id: uid('pcl'),
          name: p.name,
          capacity: p.role === 'defendant' ? 'مدعى عليه' : p.role === 'accused' ? 'متهم' : 'مدعٍ / طالب',
        }))
    : [];

  const mappedOpponents: PortfolioParty[] = caseFile?.parties?.length
    ? caseFile.parties
        .filter((p) => !clientRoles.includes(p.role))
        .map((p) => ({
          id: uid('pop'),
          name: p.name,
          capacity: 'ضد / خصم',
        }))
    : [];

  const lawyerName = stripLawyerHonorific(profile.fullName);

  return {
    officeName: lawyerName ? `مكتب الأستاذ ${lawyerName}` : 'مكتب المحامي',
    lawyerName,
    barGrade: profile.barGrade || 'المحامي',
    barNumber: profile.barNumber || '',
    officeAddress: profile.officeAddress || '',
    officePhone: profile.phone || '',
    courtName: caseFile?.courtName || '',
    circuit: caseFile?.circuit || '',
    caseNumber: caseFile?.caseNumber || '',
    caseYear: caseFile?.caseYear || '',
    sessionDate: '',
    portfolioTitle: 'حافظة مستندات',
    clients: mappedClients.length > 0 ? mappedClients : [{ id: uid('pcl'), name: '', capacity: 'مقدم الحافظة' }],
    opponents: mappedOpponents.length > 0 ? mappedOpponents : [{ id: uid('pop'), name: '', capacity: 'ضد' }],
    rows: [makeEmptyRow(), makeEmptyRow(), makeEmptyRow()],
    closingPhrase: 'مع حفظ الحق في تقديم ما يستجد من مستندات أو دفوع',
    theme: 'gold',
  };
}

function serializePortfolioSummary(data: DocumentPortfolioData): string {
  const lines = [
    data.portfolioTitle,
    `محكمة: ${data.courtName || '—'}${data.circuit ? ` — دائرة: ${data.circuit}` : ''}`,
    `قضية رقم: ${data.caseNumber || '—'} لسنة: ${data.caseYear || '—'}`,
    `مقدمة من: ${data.clients.map((c) => c.name).filter(Boolean).join('، ') || '—'}`,
    `ضد: ${data.opponents.map((o) => o.name).filter(Boolean).join('، ') || '—'}`,
    `عدد المستندات: ${data.rows.length}`,
  ];
  return lines.join('\n');
}

interface DocumentPortfolioViewProps {
  profile: LawyerProfile;
  cases: CaseFile[];
  forms: LegalFormDraft[];
  preloadedRows?: PortfolioDocRow[] | null;
  preloadedCaseId?: string | null;
  onClearPreload?: () => void;
  onSaveForm: (form: LegalFormDraft) => void;
  onBack: () => void;
  onNotify: (msg: string, tone?: 'normal' | 'error') => void;
}

export function DocumentPortfolioView({
  profile,
  cases,
  forms,
  preloadedRows,
  preloadedCaseId,
  onClearPreload,
  onSaveForm,
  onBack,
  onNotify,
}: DocumentPortfolioViewProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [mode, setMode] = useState<'fields' | 'preview'>('fields');
  const [data, setData] = useState<DocumentPortfolioData>(() =>
    buildInitialPortfolio(null, profile),
  );

  // Saved portfolios stored safely in the existing forms collection
  const savedPortfolios = useMemo(
    () => forms.filter((f) => f.templateId === PORTFOLIO_TEMPLATE_ID),
    [forms],
  );

  useEffect(() => {
    if (preloadedRows && preloadedRows.length > 0) {
      const target = preloadedCaseId
        ? cases.find((c) => c.id === preloadedCaseId) || null
        : null;
      const base = buildInitialPortfolio(target, profile);
      setSelectedCaseId(target?.id || '');
      setData({ ...base, rows: preloadedRows });
      setMode('fields');
      onClearPreload?.();
      onNotify(`تم إدراج ${preloadedRows.length} مستنداً من الخزينة داخل حافظة المستندات A4.`);
    }
  }, [preloadedRows, preloadedCaseId]);

  useEffect(() => {
    if (!selectedCaseId) return;
    const target = cases.find((c) => c.id === selectedCaseId) || null;
    if (target) {
      setData((prev) => {
        const base = buildInitialPortfolio(target, profile);
        return {
          ...base,
          rows: prev.rows.some((r) => r.description.trim()) ? prev.rows : base.rows,
        };
      });
    }
  }, [selectedCaseId]);

  const updateField = <K extends keyof DocumentPortfolioData>(
    key: K,
    val: DocumentPortfolioData[K],
  ) => {
    setData((prev) => ({ ...prev, [key]: val }));
  };

  const addParty = (kind: 'clients' | 'opponents') => {
    setData((prev) => ({
      ...prev,
      [kind]: [
        ...prev[kind],
        {
          id: uid(kind === 'clients' ? 'pcl' : 'pop'),
          name: '',
          capacity: kind === 'clients' ? 'طالب / موكل' : 'ضد / خصم',
        },
      ],
    }));
  };

  const updateParty = (
    kind: 'clients' | 'opponents',
    id: string,
    patch: Partial<PortfolioParty>,
  ) => {
    setData((prev) => ({
      ...prev,
      [kind]: prev[kind].map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const removeParty = (kind: 'clients' | 'opponents', id: string) => {
    setData((prev) => ({
      ...prev,
      [kind]: prev[kind].length > 1 ? prev[kind].filter((p) => p.id !== id) : prev[kind],
    }));
  };

  const updateRow = (id: string, patch: Partial<PortfolioDocRow>) => {
    setData((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const addRow = () => {
    setData((prev) => ({ ...prev, rows: [...prev.rows, makeEmptyRow()] }));
  };

  const removeRow = (id: string) => {
    setData((prev) => ({
      ...prev,
      rows: prev.rows.length > 1 ? prev.rows.filter((r) => r.id !== id) : prev.rows,
    }));
  };

  const moveRow = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    setData((prev) => {
      if (nextIdx < 0 || nextIdx >= prev.rows.length) return prev;
      const copy = [...prev.rows];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return { ...prev, rows: copy };
    });
  };

  const persistPortfolio = () => {
    const now = new Date().toISOString();
    const draft: LegalFormDraft = {
      id: uid('form'),
      caseId: selectedCaseId || 'manual_case',
      templateId: PORTFOLIO_TEMPLATE_ID,
      title: `${data.portfolioTitle || 'حافظة مستندات'}${
        data.caseNumber ? ` — قضية ${data.caseNumber}/${data.caseYear || ''}` : ''
      }`,
      targetOffice: data.courtName || 'المحكمة المختصة',
      copiesCount: 1,
      filledFields: {
        portfolioJson: JSON.stringify(data),
      },
      bodyText: serializePortfolioSummary(data),
      checklist: [],
      reviewedByLawyer: false,
      syncState: 'local',
      createdAt: now,
      updatedAt: now,
    };
    onSaveForm(draft);
    onNotify('تم حفظ حافظة المستندات في السجل محلياً.');
  };

  const sheetRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    persistPortfolio();
    const shouldSwitchToPreview = isNativeApp() && mode !== 'preview';
    if (shouldSwitchToPreview) {
      setMode('preview');
    }
    setTimeout(async () => {
      try {
        const res = await printOrShareElement({
          node: sheetRef.current,
          filename: 'ala-mizan-document-portfolio.png',
          title: 'حافظة المستندات A4',
        });
        if (res === 'shared') {
          onNotify('تم تجهيز حافظة المستندات — اختر الطباعة أو الحفظ من قائمة الهاتف.');
        }
      } catch {
        onNotify('تعذّر تجهيز الحافظة للطباعة على هذا الجهاز.', 'error');
      }
    }, shouldSwitchToPreview ? 260 : 120);
  };

  const handleOpenSaved = (draft: LegalFormDraft) => {
    const raw = draft.filledFields?.portfolioJson;
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Partial<DocumentPortfolioData>;
      setData({
        ...buildInitialPortfolio(null, profile),
        ...parsed,
        clients: parsed.clients?.length ? parsed.clients : [{ id: uid('pcl'), name: '', capacity: 'مقدم الحافظة' }],
        opponents: parsed.opponents?.length ? parsed.opponents : [{ id: uid('pop'), name: '', capacity: 'ضد' }],
        rows: parsed.rows?.length ? parsed.rows : [makeEmptyRow()],
      });
      onNotify('تم فتح حافظة المستندات المحفوظة.');
    } catch {
      onNotify('تعذّر قراءة بيانات هذه الحافظة.');
    }
  };

  const frameClass =
    data.theme === 'gold'
      ? 'border-[3px] border-double border-[#9B7A23]'
      : data.theme === 'classic'
        ? 'border-[3px] border-double border-[#111111]'
        : 'border border-neutral-300';

  const accentTextClass =
    data.theme === 'gold' ? 'text-[#7C5F12]' : 'text-[#111111]';

  const headerBorderClass =
    data.theme === 'gold'
      ? 'border-b-2 border-[#B68F2C]'
      : data.theme === 'classic'
        ? 'border-b-2 border-[#111111]'
        : 'border-b border-neutral-300';

  const filledRowsCount = data.rows.filter((r) => r.description.trim() || r.date.trim()).length;

  return (
    <div className="space-y-5 pb-8 max-w-4xl mx-auto">
      {/* Header */}
      <SculptedSectionHeader
        className="no-print"
        visual={{ motif: 'portfolio_binder', alt: 'منحوتة ذهبية مطفية لحافظة مستندات قضائية' }}
        eyebrow="فهرس وهوية مكتبك A4"
        title="حافظة المستندات الاحترافية A4"
        subtitle="يدعم تعدد الأطراف والخصوم، وتخصيص هوية المكتب، والكتابة بالحقول أو مباشرةً على الورقة."
        action={
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D4AF37]/35 bg-[#0C0C0F]/85 text-xs font-semibold text-[#F0CB68] hover:text-[#F8E39A] min-h-[44px]"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للرئيسية</span>
          </button>
        }
      />

      {/* Mode Switch + Actions */}
      <div className="no-print gold-surface-subtle rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('fields')}
            className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold min-h-[44px] transition-colors ${
              mode === 'fields'
                ? 'gold-btn-metallic'
                : 'bg-[#0B0B0D] text-[#C8BFA8] border border-[#D4AF37]/20 hover:text-white'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            <span>تعبئة بالحقول</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold min-h-[44px] transition-colors ${
              mode === 'preview'
                ? 'gold-btn-metallic'
                : 'bg-[#0B0B0D] text-[#C8BFA8] border border-[#D4AF37]/20 hover:text-white'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>معاينة وتعديل على الورقة A4</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="gold-btn-metallic inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold min-h-[44px]"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة / حفظ PDF مقاس A4</span>
          </button>
          <button
            type="button"
            onClick={persistPortfolio}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[44px]"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ الحافظة</span>
          </button>
        </div>
      </div>

      {/* Structured Input Mode */}
      {mode === 'fields' && (
        <div className="no-print space-y-5">
          {/* Case Auto-Fill + Identity Frame Picker */}
          <section className="gold-surface-card rounded-2xl p-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs">
                <span className="text-[#C8BFA8] block">استيراد بيانات من قضية محفوظة (اختياري)</span>
                <select
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/30 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                >
                  <option value="">حافظة جديدة بدون ربط</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      قضية {c.caseNumber}/{c.caseYear} — {c.courtName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 text-xs">
                <span className="text-[#C8BFA8] block">عنوان الحافظة</span>
                <input
                  value={data.portfolioTitle}
                  onChange={(e) => updateField('portfolioTitle', e.target.value)}
                  placeholder="حافظة مستندات"
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-xs text-[#C8BFA8]">شكل هوية الورقة المطبوعة</p>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(THEME_LABELS) as PortfolioTheme[]).map((t) => {
                  const active = data.theme === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => updateField('theme', t)}
                      className={`rounded-xl px-2.5 py-2.5 text-center border transition-colors min-h-[52px] ${
                        active
                          ? 'bg-[#D4AF37]/18 border-[#D4AF37] text-[#F8E39A]'
                          : 'bg-[#0B0B0D] border-[#D4AF37]/15 text-[#B8B1A1] hover:border-[#D4AF37]/35'
                      }`}
                    >
                      <span className="block text-xs font-bold">{THEME_LABELS[t].label}</span>
                      <span className="block text-[10px] opacity-80">{THEME_LABELS[t].desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Office & Court Details */}
          <section className="gold-surface-card rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-xl text-[#F5D982]">هوية المكتب وبيانات الدعوى</h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#C8BFA8] block">اسم المكتب</span>
                <input
                  value={data.officeName}
                  onChange={(e) => updateField('officeName', e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#C8BFA8] block">اسم المحامي ودرجة القيد</span>
                <input
                  value={data.lawyerName}
                  onChange={(e) => updateField('lawyerName', e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#C8BFA8] block">رقم القيد بالنقابة</span>
                <input
                  value={data.barNumber}
                  onChange={(e) => updateField('barNumber', e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#C8BFA8] block">هاتف المكتب</span>
                <input
                  value={data.officePhone}
                  onChange={(e) => updateField('officePhone', e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-[#C8BFA8] block">عنوان المكتب</span>
                <input
                  value={data.officeAddress}
                  onChange={(e) => updateField('officeAddress', e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </label>
            </div>

            <div className="gold-hairline" />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1 col-span-2">
                <span className="text-[#C8BFA8] block">المحكمة</span>
                <input
                  value={data.courtName}
                  onChange={(e) => updateField('courtName', e.target.value)}
                  placeholder="مثال: محكمة شمال الجيزة الابتدائية"
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#C8BFA8] block">رقم القضية</span>
                <input
                  value={data.caseNumber}
                  onChange={(e) => updateField('caseNumber', e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#C8BFA8] block">لسنة</span>
                <input
                  value={data.caseYear}
                  onChange={(e) => updateField('caseYear', e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </label>
              <label className="space-y-1 col-span-1 sm:col-span-2">
                <span className="text-[#C8BFA8] block">الدائرة</span>
                <input
                  value={data.circuit}
                  onChange={(e) => updateField('circuit', e.target.value)}
                  placeholder="مثال: مدني كلي (12)"
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </label>
              <label className="space-y-1 col-span-1 sm:col-span-2">
                <span className="text-[#C8BFA8] block">تاريخ الجلسة</span>
                <input
                  type="date"
                  value={data.sessionDate}
                  onChange={(e) => updateField('sessionDate', e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </label>
            </div>
          </section>

          {/* Multiple Parties & Opponents */}
          <section className="gold-surface-card rounded-2xl p-5 space-y-5">
            <h2 className="font-display text-xl text-[#F5D982] flex items-center gap-2">
              <Users className="w-5 h-5" />
              <span>الأطراف والخصوم (يدعم تعدد الأسماء)</span>
            </h2>

            {/* Clients */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F7F3E8]">
                  مقدمة من (الموكلون / الأطراف)
                </span>
                <button
                  type="button"
                  onClick={() => addParty('clients')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[36px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة طرف</span>
                </button>
              </div>
              {data.clients.map((p, idx) => (
                <div key={p.id} className="grid grid-cols-[1fr_115px_auto] sm:grid-cols-[1fr_150px_auto] gap-2">
                  <input
                    value={p.name}
                    onChange={(e) => updateParty('clients', p.id, { name: e.target.value })}
                    placeholder={`الطرف ${idx + 1}`}
                    className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                  />
                  <input
                    value={p.capacity}
                    onChange={(e) => updateParty('clients', p.id, { capacity: e.target.value })}
                    placeholder="الصفة"
                    className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-2.5 py-2 text-xs text-[#C8BFA8] min-h-[42px]"
                  />
                  <button
                    type="button"
                    onClick={() => removeParty('clients', p.id)}
                    aria-label="حذف طرف"
                    className="p-2.5 rounded-xl text-[#9E9788] hover:text-red-300 border border-[#D4AF37]/15 min-h-[42px] min-w-[42px] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="gold-hairline" />

            {/* Opponents */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F7F3E8]">
                  ضد (الخصوم)
                </span>
                <button
                  type="button"
                  onClick={() => addParty('opponents')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[36px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة خصم</span>
                </button>
              </div>
              {data.opponents.map((p, idx) => (
                <div key={p.id} className="grid grid-cols-[1fr_115px_auto] sm:grid-cols-[1fr_150px_auto] gap-2">
                  <input
                    value={p.name}
                    onChange={(e) => updateParty('opponents', p.id, { name: e.target.value })}
                    placeholder={`الخصم ${idx + 1}`}
                    className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                  />
                  <input
                    value={p.capacity}
                    onChange={(e) => updateParty('opponents', p.id, { capacity: e.target.value })}
                    placeholder="الصفة"
                    className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-2.5 py-2 text-xs text-[#C8BFA8] min-h-[42px]"
                  />
                  <button
                    type="button"
                    onClick={() => removeParty('opponents', p.id)}
                    aria-label="حذف خصم"
                    className="p-2.5 rounded-xl text-[#9E9788] hover:text-red-300 border border-[#D4AF37]/15 min-h-[42px] min-w-[42px] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Document Index Table Editor */}
          <section className="gold-surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl text-[#F5D982]">فهرس المستندات</h2>
                <p className="text-xs text-[#9E9788]">
                  إجمالي الصفوف: {data.rows.length} · المعبّأة: {filledRowsCount}
                </p>
              </div>
              <button
                type="button"
                onClick={addRow}
                className="gold-btn-metallic inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold min-h-[42px]"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة مستند</span>
              </button>
            </div>

            <div className="space-y-3">
              {data.rows.map((row, idx) => (
                <div
                  key={row.id}
                  className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/18 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F5D982] tabular-nums-ar">
                      مستند رقم {idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveRow(idx, -1)}
                        disabled={idx === 0}
                        aria-label="تحريك لأعلى"
                        className="p-1.5 rounded-lg text-[#C8BFA8] hover:text-white disabled:opacity-30 min-h-[34px] min-w-[34px] flex items-center justify-center"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveRow(idx, 1)}
                        disabled={idx === data.rows.length - 1}
                        aria-label="تحريك لأسفل"
                        className="p-1.5 rounded-lg text-[#C8BFA8] hover:text-white disabled:opacity-30 min-h-[34px] min-w-[34px] flex items-center justify-center"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        aria-label="حذف المستند"
                        className="p-1.5 rounded-lg text-[#9E9788] hover:text-red-300 min-h-[34px] min-w-[34px] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={row.date}
                      onChange={(e) => updateRow(row.id, { date: e.target.value })}
                      placeholder="تاريخ المستند (مثال: 15/02/2025)"
                      className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
                    />
                    <select
                      value={row.copyType}
                      onChange={(e) =>
                        updateRow(row.id, {
                          copyType: e.target.value as PortfolioDocRow['copyType'],
                        })
                      }
                      className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-2.5 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
                    >
                      <option value="أصل">أصل</option>
                      <option value="صورة ضوئية">صورة ضوئية</option>
                      <option value="صورة رسمية">صورة رسمية</option>
                      <option value="صورة طبق الأصل">صورة طبق الأصل</option>
                    </select>
                  </div>

                  <input
                    value={row.description}
                    onChange={(e) => updateRow(row.id, { description: e.target.value })}
                    placeholder="وصف المستند (مثال: عقد بيع ابتدائي محرر بين الطرفين)"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                  />

                  <input
                    value={row.purpose}
                    onChange={(e) => updateRow(row.id, { purpose: e.target.value })}
                    placeholder="وجه الاستدلال / الغرض من تقديمه (اختياري)"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/15 rounded-xl px-3 py-2 text-xs text-[#C8BFA8] min-h-[40px]"
                  />
                </div>
              ))}
            </div>

            <label className="block space-y-1.5 text-xs pt-1">
              <span className="text-[#C8BFA8] block">عبارة الختام</span>
              <input
                value={data.closingPhrase}
                onChange={(e) => updateField('closingPhrase', e.target.value)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
            </label>
          </section>
        </div>
      )}

      {/* Printable White A4 Portfolio Cover Sheet (Always rendered on print; editable on preview) */}
      <div
        className={`${
          mode === 'preview' ? 'block' : 'hidden print:block'
        } print-only-sheet bg-white text-[#111111] rounded-2xl shadow-2xl p-6 sm:p-10 print:p-6 print:rounded-none print:shadow-none`}
        ref={sheetRef}
      >
        <div className={`${frameClass} p-6 sm:p-8 print:p-6 space-y-6`}>
          {/* Office Letterhead */}
          <div className={`${headerBorderClass} pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2`}>
            <div className="space-y-0.5 text-center sm:text-right">
              <input
                value={data.officeName}
                onChange={(e) => updateField('officeName', e.target.value)}
                aria-label="اسم المكتب"
                className={`no-print w-full bg-transparent text-lg font-bold font-display focus:outline-none ${accentTextClass}`}
              />
              <p className={`hidden print:block text-lg font-bold font-display ${accentTextClass}`}>
                {data.officeName}
              </p>
              <p className="text-xs text-neutral-700">
                {data.barGrade}
                {data.barNumber ? ` — قيد نقابة المحامين رقم ${data.barNumber}` : ''}
              </p>
            </div>
            <div className="text-[11px] text-neutral-600 text-center sm:text-left leading-relaxed">
              {data.officeAddress && <p>{data.officeAddress}</p>}
              {data.officePhone && <p className="tabular-nums-ar">{data.officePhone}</p>}
            </div>
          </div>

          {/* Center Title */}
          <div className="text-center space-y-2 py-1">
            <p className="text-xs font-semibold text-neutral-600">بسم الله الرحمن الرحيم</p>
            <input
              value={data.portfolioTitle}
              onChange={(e) => updateField('portfolioTitle', e.target.value)}
              aria-label="عنوان الحافظة"
              className={`no-print w-full text-center bg-transparent text-3xl font-bold font-display focus:outline-none ${accentTextClass}`}
            />
            <h2 className={`hidden print:block text-3xl font-bold font-display ${accentTextClass}`}>
              {data.portfolioTitle}
            </h2>
            <p className="text-sm font-semibold text-neutral-800">
              {data.courtName || 'محكمة ................................'}
              {data.circuit ? ` — دائرة ${data.circuit}` : ''}
            </p>
            <p className="text-xs text-neutral-700 tabular-nums-ar">
              في الدعوى رقم ({data.caseNumber || '........'}) لسنة ({data.caseYear || '........'})
              {data.sessionDate ? ` — جلسة ${data.sessionDate}` : ''}
            </p>
          </div>

          {/* Parties Block */}
          <div className="grid sm:grid-cols-2 gap-4 border border-neutral-300 rounded-lg p-4 text-xs leading-relaxed">
            <div className="space-y-1">
              <p className={`font-bold ${accentTextClass}`}>مقدمة من:</p>
              {data.clients.map((c, idx) => (
                <p key={c.id}>
                  {idx + 1}- {c.name || '................................'}{' '}
                  <span className="text-neutral-600">({c.capacity})</span>
                </p>
              ))}
            </div>
            <div className="space-y-1 sm:border-r sm:border-neutral-200 sm:pr-4">
              <p className={`font-bold ${accentTextClass}`}>ضد:</p>
              {data.opponents.map((o, idx) => (
                <p key={o.id}>
                  {idx + 1}- {o.name || '................................'}{' '}
                  <span className="text-neutral-600">({o.capacity})</span>
                </p>
              ))}
            </div>
          </div>

          {/* Index Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#222222] text-xs">
              <thead>
                <tr className={data.theme === 'gold' ? 'bg-[#F8F1DA]' : 'bg-neutral-100'}>
                  <th className="border border-[#222222] px-2 py-2.5 w-10 text-center">م</th>
                  <th className="border border-[#222222] px-2 py-2.5 w-28 text-center">التاريخ</th>
                  <th className="border border-[#222222] px-3 py-2.5 text-right">بيان المستند ووصفه</th>
                  <th className="border border-[#222222] px-2 py-2.5 w-24 text-center">النوع</th>
                  <th className="border border-[#222222] px-3 py-2.5 w-44 text-right">وجه الاستدلال</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, idx) => (
                  <tr key={row.id} className="align-top">
                    <td className="border border-[#222222] px-2 py-2.5 text-center font-bold tabular-nums-ar">
                      {idx + 1}
                    </td>
                    <td className="border border-[#222222] px-2 py-2 text-center tabular-nums-ar">
                      <input
                        value={row.date}
                        onChange={(e) => updateRow(row.id, { date: e.target.value })}
                        placeholder="..../..../...."
                        className="no-print w-full bg-transparent text-center focus:outline-none"
                      />
                      <span className="hidden print:inline">{row.date || ''}</span>
                    </td>
                    <td className="border border-[#222222] px-2 py-2">
                      <textarea
                        value={row.description}
                        onChange={(e) => updateRow(row.id, { description: e.target.value })}
                        rows={2}
                        placeholder="اكتب وصف المستند هنا..."
                        className="no-print w-full bg-transparent resize-none focus:outline-none leading-relaxed"
                      />
                      <span className="hidden print:inline whitespace-pre-wrap leading-relaxed">
                        {row.description || ''}
                      </span>
                    </td>
                    <td className="border border-[#222222] px-2 py-2 text-center">
                      {row.copyType}
                    </td>
                    <td className="border border-[#222222] px-2 py-2">
                      <input
                        value={row.purpose}
                        onChange={(e) => updateRow(row.id, { purpose: e.target.value })}
                        placeholder="الغرض..."
                        className="no-print w-full bg-transparent focus:outline-none"
                      />
                      <span className="hidden print:inline">{row.purpose || ''}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Closing & Signatures */}
          <div className="space-y-6 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <span className="tabular-nums-ar">إجمالي عدد المستندات بالحافظة: ({data.rows.length})</span>
              <span>{data.closingPhrase}</span>
            </div>

            <div className="grid grid-cols-2 gap-8 text-center text-xs pt-4 border-t border-neutral-300">
              <div className="space-y-8">
                <p className="font-bold">توقيع قلم الكتاب / القيد</p>
                <p className="text-neutral-500">................................</p>
              </div>
              <div className="space-y-1.5">
                <p className="font-bold">مقدمه / وكيل الطالب</p>
                <p className="font-semibold">{data.lawyerName}</p>
                <p className="text-neutral-600">{data.barGrade}</p>
                <p className="text-neutral-500 pt-4">التوقيع: ........................</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Portfolios History */}
      {savedPortfolios.length > 0 && (
        <section className="no-print gold-surface-subtle rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#F5D982] flex items-center gap-2">
            <FileCheck2 className="w-4 h-4" />
            <span>حوافظ المستندات المحفوظة ({savedPortfolios.length})</span>
          </h3>
          <div className="divide-y divide-[#D4AF37]/12">
            {savedPortfolios.slice(0, 8).map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="text-[#F7F3E8] font-medium truncate">{f.title}</p>
                  <p className="text-[#918A7C] truncate">{f.targetOffice}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenSaved(f)}
                    className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/35 text-[#F0CB68] hover:bg-[#D4AF37]/10 min-h-[36px]"
                  >
                    فتح
                  </button>
                  <span className="text-[#9E9788] tabular-nums-ar">{f.createdAt.slice(0, 10)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
