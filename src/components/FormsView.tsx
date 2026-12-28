import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckSquare,
  Copy,
  FileCheck2,
  Printer,
  ShieldCheck,
  Square,
} from 'lucide-react';
import type {
  CaseFile,
  ChecklistItem,
  ExperienceTemplate,
  LawyerProfile,
  LegalFormDraft,
} from '../types/almizan';
import {
  FORM_TEMPLATES,
  createChecklistFromTemplate,
} from '../lib/formsLibrary';
import { redactSensitiveData } from '../lib/redaction';
import { uid } from '../lib/storage';

interface FormsViewProps {
  profile: LawyerProfile;
  cases: CaseFile[];
  forms: LegalFormDraft[];
  preselectedCaseId: string | null;
  onSaveForm: (form: LegalFormDraft) => void;
  onSaveTemplate: (tpl: ExperienceTemplate) => void;
  onNotify: (msg: string) => void;
}

export function FormsView({
  profile,
  cases,
  forms,
  preselectedCaseId,
  onSaveForm,
  onSaveTemplate,
  onNotify,
}: FormsViewProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    preselectedCaseId || cases[0]?.id || '',
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(FORM_TEMPLATES[0].id);
  const [categoryFilter, setCategoryFilter] = useState<string>('الكل');
  const [targetOffice, setTargetOffice] = useState<string>(FORM_TEMPLATES[0].defaultOffice);
  const [copiesCount, setCopiesCount] = useState<number>(FORM_TEMPLATES[0].defaultCopies);
  const [extraNote, setExtraNote] = useState<string>('');
  const [bodyText, setBodyText] = useState<string>('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(
    createChecklistFromTemplate(FORM_TEMPLATES[0]),
  );
  const [reviewedByLawyer, setReviewedByLawyer] = useState<boolean>(false);
  const [errandOutcome, setErrandOutcome] = useState<string>('');
  const [showPrintWarning, setShowPrintWarning] = useState(false);

  useEffect(() => {
    if (preselectedCaseId) {
      setSelectedCaseId(preselectedCaseId);
    }
  }, [preselectedCaseId]);

  const activeCase = useMemo<CaseFile>(() => {
    return (
      cases.find((c) => c.id === selectedCaseId) || {
        id: 'manual_case',
        caseNumber: '........',
        caseYear: String(new Date().getFullYear()),
        caseType: 'civil',
        courtName: '........................',
        circuit: '',
        clientRole: 'موكل',
        subject: '................................',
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

  const activeTemplate = useMemo(
    () => FORM_TEMPLATES.find((t) => t.id === selectedTemplateId) || FORM_TEMPLATES[0],
    [selectedTemplateId],
  );

  // Regenerate draft whenever template or case changes
  useEffect(() => {
    setTargetOffice(activeTemplate.defaultOffice);
    setCopiesCount(activeTemplate.defaultCopies);
    setChecklist(createChecklistFromTemplate(activeTemplate));
    setBodyText(
      activeTemplate.buildBody({
        caseFile: activeCase,
        lawyer: profile,
        targetOffice: activeTemplate.defaultOffice,
        extra: extraNote ? { reasons: extraNote, noticeContent: extraNote, scope: extraNote } : {},
      }),
    );
    setReviewedByLawyer(false);
    setShowPrintWarning(false);
  }, [activeTemplate, activeCase.id, profile.fullName, profile.barNumber]);

  const categories = ['الكل', 'محكمة', 'نيابة', 'محضرين', 'إثبات'];
  const visibleTemplates =
    categoryFilter === 'الكل'
      ? FORM_TEMPLATES
      : FORM_TEMPLATES.filter((t) => t.category === categoryFilter);

  const completedChecks = checklist.filter((c) => c.checked).length;

  const persistDraft = (withOutcome?: boolean) => {
    const now = new Date().toISOString();
    const draft: LegalFormDraft = {
      id: uid('form'),
      caseId: activeCase.id,
      templateId: activeTemplate.id,
      title: activeTemplate.title,
      targetOffice,
      copiesCount,
      filledFields: extraNote ? { extraNote } : {},
      bodyText,
      checklist,
      reviewedByLawyer,
      reviewedAt: reviewedByLawyer ? now : undefined,
      errandOutcome: withOutcome ? errandOutcome.trim() : undefined,
      errandCompletedAt: withOutcome && errandOutcome.trim() ? now : undefined,
      syncState: 'local',
      createdAt: now,
      updatedAt: now,
    };
    onSaveForm(draft);
    onNotify(
      withOutcome
        ? 'تم حفظ الطلب وحزمة المشوار الواحد في سجل القضية محلياً.'
        : 'تم حفظ نسخة الطلب الرسمية محلياً.',
    );
  };

  const handlePrint = () => {
    if (!reviewedByLawyer) {
      setShowPrintWarning(true);
      return;
    }
    setShowPrintWarning(false);
    persistDraft(false);
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const handleSaveToLibrary = () => {
    const { redactedText, mappings } = redactSensitiveData(bodyText, activeCase.parties);
    const now = new Date().toISOString();
    onSaveTemplate({
      id: uid('tpl'),
      title: `${activeTemplate.title} — صيغة عامة`,
      category: activeTemplate.category,
      bodyRedacted: redactedText,
      legalBasis: activeTemplate.legalBasis,
      redactionCount: mappings.length,
      syncState: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    onNotify(
      `تم حفظ الصيغة في مكتبة الخبرة بعد حجب ${mappings.length} عنصر حساس تلقائياً.`,
    );
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(bodyText);
      onNotify('تم نسخ نص الطلب إلى الحافظة.');
    } catch {
      onNotify('تعذّر النسخ التلقائي — يمكنك التحديد والنسخ يدوياً.');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="no-print space-y-1">
        <h1 className="font-display text-3xl sm:text-4xl gold-text-foil">
          مولّد الطلبات الرسمية A4 وحزمة المشوار الواحد
        </h1>
        <p className="text-sm text-[#B8B1A1]">
          يعمل بالكامل دون إنترنت · تعبئة تلقائية من ملف القضية · ورقة طباعة A4 رسمية بيضاء نقية ·
          لا يصدر الطلب معتمداً دون إقرار مراجعة المحامي
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="no-print lg:col-span-5 space-y-5">
          {/* Template Picker */}
          <section className="gold-surface-card rounded-2xl p-5 space-y-4">
            <div className="space-y-2">
              <label className="text-xs text-[#C8BFA8] block">اختر ملف القضية للتعبئة التلقائية</label>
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
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] transition-colors ${
                    categoryFilter === cat
                      ? 'bg-[#D4AF37]/20 text-[#F8E39A] border border-[#D4AF37]/45'
                      : 'text-[#B8B1A1] bg-[#0B0B0D] border border-transparent hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-60 overflow-y-auto pl-1">
              {visibleTemplates.map((tpl) => {
                const active = tpl.id === selectedTemplateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    className={`w-full text-right rounded-xl px-3.5 py-2.5 text-xs transition-colors border min-h-[44px] ${
                      active
                        ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#F8E39A] font-semibold'
                        : 'bg-[#0E0E12] border-[#D4AF37]/12 text-[#C8BFA8] hover:border-[#D4AF37]/30'
                    }`}
                  >
                    <span className="block">{tpl.title}</span>
                    <span className="text-[11px] font-normal text-[#918A7C]">{tpl.category}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <label className="space-y-1 text-xs">
                <span className="text-[#C8BFA8] block">الجهة / المكتب المقصود</span>
                <input
                  value={targetOffice}
                  onChange={(e) => setTargetOffice(e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C8BFA8] block">عدد النسخ المطلوبة</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={copiesCount}
                  onChange={(e) => setCopiesCount(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[42px]"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-[#C8BFA8] block">إضافة سبب أو نطاق محدد (يُدرج عند التحديث)</span>
              <div className="flex gap-2">
                <input
                  value={extraNote}
                  onChange={(e) => setExtraNote(e.target.value)}
                  placeholder="مثال: صفحات محضر الضبط من 1 إلى 18..."
                  className="flex-1 bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setBodyText(
                      activeTemplate.buildBody({
                        caseFile: activeCase,
                        lawyer: profile,
                        targetOffice,
                        extra: {
                          reasons: extraNote,
                          noticeContent: extraNote,
                          scope: extraNote,
                          targetDoc: extraNote,
                          factsToProve: extraNote,
                          warningBody: extraNote,
                        },
                      }),
                    )
                  }
                  className="px-3 py-2 rounded-xl text-xs text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[42px] whitespace-nowrap"
                >
                  تحديث النص
                </button>
              </div>
            </label>
          </section>

          {/* Single Errand Kit Checklist */}
          <section className="gold-surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl text-[#F5D982] flex items-center gap-2">
                <Briefcase className="w-4 h-4" />
                <span>حزمة المشوار الواحد</span>
              </h2>
              <span className="text-xs text-[#B8B1A1] tabular-nums-ar">
                {completedChecks}/{checklist.length}
              </span>
            </div>
            <p className="text-xs text-[#9E9788]">
              الجهة: <span className="text-[#E6DEC9]">{targetOffice}</span> · النسخ المطلوبة:{' '}
              <span className="tabular-nums-ar text-[#F0CB68]">{copiesCount}</span>
            </p>
            <div className="space-y-2">
              {checklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setChecklist((prev) =>
                      prev.map((x) => (x.id === item.id ? { ...x, checked: !x.checked } : x)),
                    )
                  }
                  className="w-full flex items-start gap-2.5 text-right rounded-xl px-3 py-2.5 bg-[#0E0E12] border border-[#D4AF37]/12 hover:border-[#D4AF37]/30 transition-colors min-h-[44px]"
                >
                  {item.checked ? (
                    <CheckSquare className="w-4 h-4 text-[#F0CB68] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-[#787166] shrink-0 mt-0.5" />
                  )}
                  <span
                    className={`text-xs leading-relaxed ${
                      item.checked ? 'text-[#9E9788] line-through' : 'text-[#F7F3E8]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              ))}
            </div>

            <div className="space-y-2 pt-1">
              <input
                value={errandOutcome}
                onChange={(e) => setErrandOutcome(e.target.value)}
                placeholder="نتيجة تنفيذ المشوار (مثال: سُلّم وقُيّد برقم صادر 412)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
              />
              <button
                type="button"
                onClick={() => persistDraft(true)}
                className="w-full py-2.5 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[44px]"
              >
                حفظ الطلب وحالة المشوار في السجل
              </button>
            </div>
          </section>
        </div>

        {/* Live Editable A4 White Paper Preview */}
        <div className="lg:col-span-7 space-y-4">
          <div className="no-print gold-surface-subtle rounded-2xl p-4 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={reviewedByLawyer}
                onChange={(e) => {
                  setReviewedByLawyer(e.target.checked);
                  if (e.target.checked) setShowPrintWarning(false);
                }}
                className="mt-1 accent-[#D4AF37] w-4 h-4 shrink-0"
              />
              <span className="text-xs text-[#F7F3E8] leading-relaxed">
                أقرّ بصفتي المحامي المسؤول بأنني راجعت كافة البيانات والأسانيد التشريعية في هذا
                الطلب وأعتمد إصداره للطباعة والإيداع.
              </span>
            </label>
            {showPrintWarning && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
                قواعد «آل ميزان» تمنع إصدار أي طلب نهائي باعتباره معتمداً قبل تأكيد مراجعة المحامي.
              </p>
            )}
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
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs text-[#F7F3E8] bg-white/[0.06] hover:bg-white/[0.1] border border-[#D4AF37]/25 min-h-[44px]"
              >
                <Copy className="w-3.5 h-3.5 text-[#F0CB68]" />
                <span>نسخ النص</span>
              </button>
              <button
                type="button"
                onClick={handleSaveToLibrary}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs text-[#F0CB68] border border-[#D4AF37]/30 hover:bg-[#D4AF37]/10 min-h-[44px]"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>حفظ منزوع البيانات في المكتبة</span>
              </button>
            </div>
          </div>

          {/* Printable Official A4 Sheet */}
          <div className="print-only-sheet bg-white text-[#111111] rounded-2xl shadow-2xl border border-[#D4AF37]/35 p-8 sm:p-12 space-y-6 font-display">
            <div className="text-center space-y-1 border-b-2 border-[#111111] pb-4">
              <p className="text-base font-bold">بسم الله الرحمن الرحيم</p>
              <p className="text-xl font-bold mt-2">{activeTemplate.title}</p>
              <p className="text-xs font-sans text-neutral-700">
                الجهة المختصة: {targetOffice || activeCase.courtName || '........................'}
              </p>
            </div>

            <div className="no-print text-xs font-sans text-neutral-600 bg-neutral-100 border border-neutral-200 rounded-lg px-3 py-2">
              الأساس التنظيمي المرجعي: {activeTemplate.legalBasis}
            </div>

            <textarea
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              rows={17}
              aria-label="نص الطلب الرسمي القابل للتعديل قبل الطباعة"
              className="no-print w-full bg-neutral-50 border border-neutral-300 rounded-lg p-4 text-[15px] leading-[1.95] text-[#111111] font-display resize-y focus:outline-[#B88B1E]"
            />

            {/* Crisp rendered print version */}
            <div className="hidden print:block whitespace-pre-wrap text-[14pt] leading-[2] text-black font-display">
              {bodyText}
            </div>

            <div className="pt-8 grid grid-cols-2 gap-8 text-center text-sm border-t border-neutral-300">
              <div className="space-y-8">
                <p className="font-bold">تأشيرة وختم الجهة القضائية / القلم</p>
                <p className="text-neutral-500 text-xs">........................................</p>
              </div>
              <div className="space-y-2">
                <p className="font-bold">مقدمه / وكيل الطالب</p>
                <p className="text-sm">{profile.fullName || '........................'}</p>
                <p className="text-xs font-sans text-neutral-700">
                  {profile.barGrade || 'المحامي'}
                  {profile.barNumber ? ` — قيد رقم ${profile.barNumber}` : ''}
                </p>
                <p className="text-neutral-500 text-xs pt-5">التوقيع: ........................</p>
              </div>
            </div>
          </div>

          {/* Saved Drafts History */}
          {forms.length > 0 && (
            <section className="no-print gold-surface-subtle rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#F5D982] flex items-center gap-2">
                <FileCheck2 className="w-4 h-4" />
                <span>آخر الطلبات المحفوظة ({forms.length})</span>
              </h3>
              <div className="divide-y divide-[#D4AF37]/12">
                {forms.slice(0, 5).map((f) => (
                  <div key={f.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="text-[#F7F3E8] font-medium">{f.title}</p>
                      <p className="text-[#918A7C]">
                        {f.targetOffice} · {f.errandOutcome || 'قيد المتابعة'}
                      </p>
                    </div>
                    <span className="text-[#9E9788] tabular-nums-ar">
                      {f.createdAt.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
