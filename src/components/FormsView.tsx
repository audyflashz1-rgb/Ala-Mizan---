import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  FileCheck2,
  FolderOpen,
  Printer,
  Save,
} from 'lucide-react';
import type {
  CaseFile,
  ExperienceTemplate,
  LawyerProfile,
  LegalFormDraft,
  ProsecutionFormData,
} from '../types/almizan';
import { OFFICIAL_PROSECUTION_TEMPLATE } from '../lib/formsLibrary';
import { uid } from '../lib/storage';
import { ARTWORK_MAP } from '../lib/visualAssets';
import { SculptedSectionHeader } from './IllustratedOptionCard';
import {
  OfficialProsecutionForm,
  buildProsecutionFormFromSources,
} from './OfficialProsecutionForm';
import {
  formatOfficeContextLabel,
  normalizeLoadedProsecutionForm,
  serializeProsecutionSummary,
} from '../lib/prosecutionFormLogic';
import { isNativeApp, printOrShareElement } from '../lib/platformBridge';

interface FormsViewProps {
  profile: LawyerProfile;
  cases: CaseFile[];
  forms: LegalFormDraft[];
  preselectedCaseId: string | null;
  onSaveForm: (form: LegalFormDraft) => void;
  onSaveTemplate: (tpl: ExperienceTemplate) => void;
  onOpenPortfolio: () => void;
  onNotify: (msg: string, tone?: 'normal' | 'error') => void;
}

export function FormsView({
  profile,
  cases,
  forms,
  preselectedCaseId,
  onSaveForm,
  onOpenPortfolio,
  onNotify,
}: FormsViewProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    preselectedCaseId || cases[0]?.id || '',
  );

  // Prevents the auto-fill effect from overwriting a saved draft being opened
  const skipNextAutoFillRef = useRef(false);

  useEffect(() => {
    if (preselectedCaseId) {
      setSelectedCaseId(preselectedCaseId);
    }
  }, [preselectedCaseId]);

  const activeCase = useMemo<CaseFile>(() => {
    return (
      cases.find((c) => c.id === selectedCaseId) || {
        id: 'manual_case',
        caseNumber: '',
        caseYear: '',
        caseType: 'civil',
        courtName: '',
        circuit: '',
        clientRole: '',
        subject: '',
        stage: '',
        status: 'active',
        parties: [],
        timeline: [],
        nodes: [],
        links: [],
        angles: {} as CaseFile['angles'],
        syncState: 'local',
        createdAt: '',
        updatedAt: '',
      }
    );
  }, [cases, selectedCaseId]);

  const [prosecutionData, setProsecutionData] = useState<ProsecutionFormData>(() =>
    buildProsecutionFormFromSources(activeCase, profile),
  );

  // Re-populate only available fields from the selected case & lawyer profile
  useEffect(() => {
    if (skipNextAutoFillRef.current) {
      skipNextAutoFillRef.current = false;
      return;
    }
    setProsecutionData(buildProsecutionFormFromSources(activeCase, profile));
  }, [
    activeCase.id,
    profile.fullName,
    profile.barNumber,
    profile.barGrade,
    profile.phone,
    profile.nationalId,
    profile.poaNumberAndYear,
    profile.poaTypeAndOffice,
  ]);

  const derivedOffice =
    formatOfficeContextLabel(prosecutionData) || OFFICIAL_PROSECUTION_TEMPLATE.defaultOffice;

  const prosecutionForms = useMemo(
    () => forms.filter((f) => f.templateId !== 'document_portfolio_a4'),
    [forms],
  );

  const persistDraft = () => {
    const now = new Date().toISOString();
    const draft: LegalFormDraft = {
      id: uid('form'),
      caseId: activeCase.id,
      templateId: OFFICIAL_PROSECUTION_TEMPLATE.id,
      title: OFFICIAL_PROSECUTION_TEMPLATE.title,
      targetOffice: derivedOffice,
      copiesCount: Math.max(
        1,
        Number(prosecutionData.copiesCount) || OFFICIAL_PROSECUTION_TEMPLATE.defaultCopies,
      ),
      filledFields: {
        prosecutionFormJson: JSON.stringify(prosecutionData),
      },
      bodyText: serializeProsecutionSummary(prosecutionData),
      checklist: [],
      reviewedByLawyer: false,
      syncState: 'local',
      createdAt: now,
      updatedAt: now,
    };
    onSaveForm(draft);
    onNotify('تم حفظ نسخة الطلب الرسمية في السجل محلياً.');
  };

  const printableRef = useRef<HTMLDivElement>(null);

  const handlePrint = async () => {
    persistDraft();
    setTimeout(async () => {
      try {
        const res = await printOrShareElement({
          node: printableRef.current,
          filename: 'ala-mizan-prosecution-request.png',
          title: 'الطلب الموحّد للنيابة العامة A4',
        });
        if (res === 'shared') {
          onNotify('تم تجهيز الورقة A4 — اختر الطباعة أو الحفظ أو المشاركة من قائمة الهاتف.');
        }
      } catch {
        onNotify('تعذّر تجهيز الورقة — يمكنك نسخ الملخص أو المحاولة مجدداً.', 'error');
      }
    }, 100);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(serializeProsecutionSummary(prosecutionData));
      onNotify('تم نسخ البيانات إلى الحافظة.');
    } catch {
      onNotify('تعذّر النسخ التلقائي — يمكنك التحديد والنسخ يدوياً.');
    }
  };

  const handleOpenSavedDraft = (draft: LegalFormDraft) => {
    const rawJson = draft.filledFields?.prosecutionFormJson;
    if (!rawJson) return;
    try {
      const parsed = JSON.parse(rawJson) as Partial<ProsecutionFormData>;
      const targetCase =
        (draft.caseId && draft.caseId !== 'manual_case'
          ? cases.find((c) => c.id === draft.caseId)
          : undefined) || activeCase;

      if (draft.caseId && draft.caseId !== 'manual_case' && draft.caseId !== selectedCaseId) {
        skipNextAutoFillRef.current = true;
        setSelectedCaseId(draft.caseId);
      }

      const hydrated = normalizeLoadedProsecutionForm(
        parsed,
        buildProsecutionFormFromSources(targetCase, profile),
      );
      setProsecutionData(hydrated);
      onNotify('تم فتح المسودة المحفوظة داخل النموذج الذكي.');
    } catch {
      onNotify('تعذّر قراءة بيانات هذه المسودة.');
    }
  };

  const selectedCaseLabel =
    activeCase.id !== 'manual_case'
      ? `قضية رقم ${activeCase.caseNumber || '—'} لسنة ${activeCase.caseYear || '—'} — ${activeCase.courtName || 'بدون محكمة'}`
      : undefined;

  return (
    <div className="space-y-5 pb-8 max-w-4xl mx-auto">
      <SculptedSectionHeader
        className="no-print"
        visual={ARTWORK_MAP.procedural}
        eyebrow="مصدر رسمي مرفق ✓"
        title="الطلب الموحّد A4"
        subtitle={OFFICIAL_PROSECUTION_TEMPLATE.title}
        action={
          <button
            type="button"
            onClick={onOpenPortfolio}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#F5D982] bg-[#0C0C0F]/85 hover:bg-[#D4AF37]/18 border border-[#D4AF37]/40 transition-colors min-h-[44px] whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-4 h-4" />
            <span>حافظة المستندات A4</span>
          </button>
        }
      />

      {/* Direct Case Selector */}
      <section className="no-print gold-surface-card rounded-2xl p-4 sm:p-5 space-y-2.5">
        <label className="text-xs text-[#C8BFA8] block">
          اختر ملف القضية للتعبئة التلقائية (ما يتوفر فقط)
        </label>
        <select
          value={selectedCaseId}
          onChange={(e) => setSelectedCaseId(e.target.value)}
          className="w-full bg-[#0B0B0D] border border-[#D4AF37]/30 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
        >
          <option value="">قالب فارغ (بدون ربط بقضية محددة)</option>
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              قضية {c.caseNumber}/{c.caseYear} — {c.courtName}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-[#9E9788] leading-relaxed">
          نموذج واحد ثابت للنيابة؛ اختر نوع المستند المطلوب داخل النموذج نفسه. أي حقل غير متوفر
          يُترك فارغاً دون تخمين.
        </p>
      </section>

      {/* Instant Print, Save & Copy Bar (No Pledge / No Blocker) */}
      <div className="no-print gold-surface-subtle rounded-2xl p-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handlePrint}
          className="gold-btn-metallic inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold min-h-[44px]"
        >
          <Printer className="w-4 h-4" />
          <span>{isNativeApp() ? 'تصدير / طباعة / مشاركة A4' : 'طباعة / حفظ PDF مقاس A4'}</span>
        </button>
        <button
          type="button"
          onClick={persistDraft}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[44px]"
        >
          <Save className="w-3.5 h-3.5" />
          <span>حفظ الطلب في السجل</span>
        </button>
        <button
          type="button"
          onClick={handleCopyText}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs text-[#F7F3E8] bg-white/[0.06] hover:bg-white/[0.1] border border-[#D4AF37]/25 min-h-[44px]"
        >
          <Copy className="w-3.5 h-3.5 text-[#F0CB68]" />
          <span>نسخ الملخص</span>
        </button>
      </div>

      {/* Live Unified Official Form & A4 White Paper Preview */}
      <div ref={printableRef}>
        <OfficialProsecutionForm
          data={prosecutionData}
          onChange={setProsecutionData}
          onResetFromCase={() => {
            setProsecutionData(buildProsecutionFormFromSources(activeCase, profile));
            onNotify('تمت إعادة تعبئة الحقول المتوفرة فقط من ملف القضية وبيانات المحامي.');
          }}
          caseLabel={selectedCaseLabel}
        />
      </div>

      {/* Saved Drafts History */}
      {prosecutionForms.length > 0 && (
        <section className="no-print gold-surface-subtle rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#F5D982] flex items-center gap-2">
            <FileCheck2 className="w-4 h-4" />
            <span>آخر الطلبات المحفوظة ({prosecutionForms.length})</span>
          </h3>
          <div className="divide-y divide-[#D4AF37]/12">
            {prosecutionForms.slice(0, 8).map((f) => {
              const canLoad = Boolean(f.filledFields?.prosecutionFormJson);
              return (
                <div
                  key={f.id}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="text-[#F7F3E8] font-medium truncate">{f.title}</p>
                    <p className="text-[#918A7C] truncate">
                      {f.targetOffice}
                      {f.errandOutcome ? ` · ${f.errandOutcome}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {canLoad && (
                      <button
                        type="button"
                        onClick={() => handleOpenSavedDraft(f)}
                        className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/35 text-[#F0CB68] hover:bg-[#D4AF37]/10 min-h-[36px]"
                      >
                        فتح
                      </button>
                    )}
                    <span className="text-[#9E9788] tabular-nums-ar">
                      {f.createdAt.slice(0, 10)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
