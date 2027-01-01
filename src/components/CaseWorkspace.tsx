import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  FileArchive,
  FileText,
  GitBranch,
  Layers,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AnglePerspective,
  CaseFile,
  CaseLink,
  CaseNode,
  CaseNodeKind,
  CaseStatus,
  CaseType,
  CourtSession,
  EpistemicKind,
  LawyerProfile,
  LegalFormDraft,
  Party,
  PartyRole,
  VaultDocumentRecord,
  VerificationStatus,
} from '../types/almizan';
import {
  CASE_STATUS_LABELS,
  CASE_TYPE_LABELS,
  LINK_RELATION_LABELS,
  NODE_KIND_LABELS,
  PARTY_ROLE_LABELS,
  SYNC_STATE_LABELS,
  UNVERIFIED_NOTICE,
} from '../types/almizan';
import {
  createEmptyRulingState,
  getProfileCustomOffenseTypes,
  isCriminalCaseType,
  showsClaimValueField,
} from '../lib/caseRules';
import { uid } from '../lib/storage';
import { ConfirmDeleteDialog } from './SafetyDialogs';
import { OffenseTypePicker } from './OffenseTypePicker';
import {
  CaseFinancialItemsSection,
  CaseRulingAndAppealSection,
} from './CaseDetailsSections';

import { buildPreFilingInputFromCase } from '../lib/prefilingEngine';
import { DocumentVaultView } from './DocumentVaultView';
import type { PortfolioDocRow } from './DocumentPortfolioView';
import { PreFilingGateCard } from './PreFilingGateCard';

type WorkspaceTab =
  | 'overview'
  | 'parties'
  | 'vault'
  | 'checker'
  | 'angles'
  | 'map'
  | 'sessions'
  | 'forms';

interface CaseWorkspaceProps {
  profile: LawyerProfile;
  caseFile: CaseFile;
  sessions: CourtSession[];
  forms: LegalFormDraft[];
  documents: VaultDocumentRecord[];
  onBack: () => void;
  onUpdateCase: (updated: CaseFile) => void;
  onAddSessionForCase: (session: CourtSession) => void;
  onOpenFormsForCase: (caseId: string) => void;
  onSaveDocument: (doc: VaultDocumentRecord) => void;
  onDeleteDocument: (docId: string) => void;
  onBuildPortfolio: (rows: PortfolioDocRow[], caseId?: string) => void;
  onAddCustomOffenseType: (caseType: CaseType, newType: string) => void;
  onNotify: (msg: string, tone?: 'normal' | 'error') => void;
}

const ANGLE_META: Record<
  AnglePerspective,
  { title: string; subtitle: string; hint: string }
> = {
  claimant: {
    title: 'زاوية الشاكي / المدعي',
    subtitle: 'منظور الطرف الذي يطلب الحماية القانونية',
    hint: 'اختبر مدى كفاية الأدلة لإثبات كل ادعاء، وأوجه النقص والتناقض التي قد تُضعف الموقف.',
  },
  defense: {
    title: 'زاوية الدفاع',
    subtitle: 'منظور المحامي الذي يتولى الدفاع عن الموكل',
    hint: 'استخرج الدفوع الشكلية والموضوعية واختبر كل دفع أمام الأدلة التي قد تواجهه دون مجاملة.',
  },
  court: {
    title: 'زاوية المحكمة / النيابة العامة',
    subtitle: 'فحص القضية بعقلية جهة الفصل أو التحقيق',
    hint: 'ما الذي ثبت بدليل؟ وما الذي لا يزال محل إثبات؟ لا يفترض «آل ميزان» صحة أي رواية لمجرد ورودها.',
  },
};

export function CaseWorkspace({
  profile,
  caseFile,
  sessions,
  forms,
  documents,
  onBack,
  onUpdateCase,
  onAddSessionForCase,
  onOpenFormsForCase,
  onSaveDocument,
  onDeleteDocument,
  onBuildPortfolio,
  onAddCustomOffenseType,
  onNotify,
}: CaseWorkspaceProps) {
  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [activeAngle, setActiveAngle] = useState<AnglePerspective>('claimant');

  // Party form
  const [pName, setPName] = useState('');
  const [pRole, setPRole] = useState<PartyRole>('defendant');
  const [pNationalId, setPNationalId] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pAddress, setPAddress] = useState('');

  // Node form (Case Map)
  const [nKind, setNKind] = useState<CaseNodeKind>('fact');
  const [nTitle, setNTitle] = useState('');
  const [nContent, setNContent] = useState('');
  const [nSource, setNSource] = useState('');
  const [nEpistemic, setNEpistemic] = useState<EpistemicKind>('extracted');
  const [nVerify, setNVerify] = useState<VerificationStatus>('requires_review');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    caseFile.nodes[0]?.id || null,
  );

  // Link form
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkRelation, setLinkRelation] = useState<CaseLink['relation']>('supports');
  const [linkNote, setLinkNote] = useState('');

  // Timeline event
  const [evTitle, setEvTitle] = useState('');
  const [evDesc, setEvDesc] = useState('');

  // Quick Session
  const [sDate, setSDate] = useState(new Date().toISOString().slice(0, 10));
  const [sTime, setSTime] = useState('09:30');
  const [sHall, setSHall] = useState('');
  const [sRoll, setSRoll] = useState('');
  const [sAction, setSAction] = useState('');
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'party' | 'node' | 'link';
    id: string;
    label: string;
    warning: string;
  } | null>(null);

  const touch = (next: CaseFile) => {
    onUpdateCase({
      ...next,
      syncState: 'pending',
      revision: (next.revision || 0) + 1,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddParty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const party: Party = {
      id: uid('party'),
      name: pName.trim(),
      role: pRole,
      nationalId: pNationalId.trim(),
      phone: pPhone.trim(),
      address: pAddress.trim(),
    };
    touch({ ...caseFile, parties: [...caseFile.parties, party] });
    setPName('');
    setPNationalId('');
    setPPhone('');
    setPAddress('');
    onNotify('تمت إضافة الطرف إلى ملف القضية محلياً.');
  };

  const handleAddNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nTitle.trim()) return;
    const node: CaseNode = {
      id: uid('node'),
      kind: nKind,
      title: nTitle.trim(),
      content: nContent.trim(),
      sourceRef: nSource.trim(),
      epistemicKind: nEpistemic,
      verification: nSource.trim() ? nVerify : 'unverified',
      createdAt: new Date().toISOString(),
    };
    touch({ ...caseFile, nodes: [...caseFile.nodes, node] });
    setSelectedNodeId(node.id);
    setNTitle('');
    setNContent('');
    setNSource('');
    onNotify('تمت إضافة العنصر إلى خريطة القضية.');
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNodeId || !linkTargetId || selectedNodeId === linkTargetId) return;
    const link: CaseLink = {
      id: uid('link'),
      fromNodeId: selectedNodeId,
      toNodeId: linkTargetId,
      relation: linkRelation,
      note: linkNote.trim(),
    };
    touch({ ...caseFile, links: [...caseFile.links, link] });
    setLinkTargetId('');
    setLinkNote('');
    onNotify('تم ربط العنصرين داخل خريطة القضية.');
  };

  const handleAngleChange = (field: keyof CaseFile['angles']['claimant'], value: string) => {
    const current = caseFile.angles[activeAngle];
    touch({
      ...caseFile,
      angles: {
        ...caseFile.angles,
        [activeAngle]: {
          ...current,
          [field]: value,
          updatedAt: new Date().toISOString(),
        },
      },
    });
  };

  const handleAddTimeline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    touch({
      ...caseFile,
      timeline: [
        {
          id: uid('ev'),
          date: new Date().toISOString().slice(0, 10),
          title: evTitle.trim(),
          description: evDesc.trim(),
          kind: 'note',
        },
        ...caseFile.timeline,
      ],
    });
    setEvTitle('');
    setEvDesc('');
    onNotify('تم توثيق التطور في السجل الزمني.');
  };

  const handleQuickSession = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    onAddSessionForCase({
      id: uid('sess'),
      caseId: caseFile.id,
      date: sDate,
      time: sTime,
      court: caseFile.courtName,
      hall: sHall.trim(),
      rollNumber: sRoll.trim(),
      decision: '',
      nextDate: '',
      requiredAction: sAction.trim(),
      syncState: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    setSHall('');
    setSRoll('');
    setSAction('');
    onNotify('تمت إضافة الجلسة لدفتر الرول.');
  };

  const selectedNode = caseFile.nodes.find((n) => n.id === selectedNodeId) || null;
  const connectedLinks = selectedNode
    ? caseFile.links.filter(
        (l) => l.fromNodeId === selectedNode.id || l.toNodeId === selectedNode.id,
      )
    : [];

  const caseDocsCount = documents.filter((d) => d.caseId === caseFile.id).length;

  const tabs: { id: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'البيانات والسجل', icon: <FileText className="w-4 h-4" /> },
    { id: 'parties', label: 'الأطراف', icon: <Users className="w-4 h-4" /> },
    { id: 'vault', label: `الخزينة (${caseDocsCount})`, icon: <FileArchive className="w-4 h-4" /> },
    { id: 'checker', label: 'الفاحص الإجرائي', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'angles', label: 'الزوايا الثلاث', icon: <Layers className="w-4 h-4" /> },
    { id: 'map', label: 'خريطة القضية', icon: <GitBranch className="w-4 h-4" /> },
    { id: 'sessions', label: 'الجلسات', icon: <CalendarPlus className="w-4 h-4" /> },
    { id: 'forms', label: 'الطلبات الصادرة', icon: <FileText className="w-4 h-4" /> },
  ];

  const caseSessions = sessions
    .filter((s) => s.caseId === caseFile.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const caseForms = forms.filter((f) => f.caseId === caseFile.id);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F0CB68] hover:text-[#F8E39A] min-h-[40px]"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى قائمة القضايا</span>
        </button>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl sm:text-4xl gold-text-foil">
              قضية رقم <span className="tabular-nums-ar">{caseFile.caseNumber}</span> لسنة{' '}
              <span className="tabular-nums-ar">{caseFile.caseYear}</span>
            </h1>
            <p className="text-sm text-[#C8BFA8]">
              {CASE_TYPE_LABELS[caseFile.caseType]}
              {caseFile.criminalOffenseType ? ` — ${caseFile.criminalOffenseType}` : ''} ·{' '}
              {caseFile.courtName}
              {caseFile.circuit ? ` · ${caseFile.circuit}` : ''} ·{' '}
              {SYNC_STATE_LABELS[caseFile.syncState]}
              {caseFile.isSample ? ' · ملف تدريبي للعرض' : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={caseFile.status}
              onChange={(e) => touch({ ...caseFile, status: e.target.value as CaseStatus })}
              aria-label="حالة القضية"
              className="bg-[#16161C] border border-[#D4AF37]/30 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[44px]"
            >
              {Object.entries(CASE_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onOpenFormsForCase(caseFile.id)}
              className="gold-btn-metallic px-4 py-2.5 rounded-xl text-xs font-bold min-h-[44px] whitespace-nowrap"
            >
              إنشاء طلب رسمي A4
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 min-h-[44px] transition-colors ${
              tab === t.id
                ? 'bg-[#D4AF37]/18 text-[#F8E39A] border border-[#D4AF37]/45'
                : 'text-[#B8B1A1] hover:text-[#F7F3E8] bg-[#141418] border border-transparent'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {caseFile.caseType === 'criminal' && (
            <div className="rounded-2xl border border-amber-500/45 bg-amber-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-100">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  هذا ملف قديم محفوظ تحت التصنيف العام «جنائي». يُرجى تحديد نوعه الدقيق (جنحة /
                  جناية / مخالفة) لتفعيل الحقول ومسار الطعن القانوني الصحيح.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {(['misdemeanor', 'felony', 'violation'] as CaseType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      touch({
                        ...caseFile,
                        caseType: t,
                        claimValueEgp: undefined,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 font-semibold whitespace-nowrap"
                  >
                    {CASE_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-5">
              <h2 className="font-display text-2xl text-[#F7F3E8]">ملخص الملف</h2>
              <div className="gold-hairline" />
              <dl className="grid sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-[#9E9788]">نوع القضية</dt>
                  <dd className="text-[#F5D982] font-medium mt-0.5">
                    {CASE_TYPE_LABELS[caseFile.caseType]}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#9E9788]">صفة الموكل</dt>
                  <dd className="text-[#F7F3E8] mt-0.5">{caseFile.clientRole || 'غير محددة'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#9E9788]">المرحلة الحالية</dt>
                  <dd className="text-[#F7F3E8] mt-0.5">{caseFile.stage || 'قيد الدراسة'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#9E9788]">تاريخ القيد</dt>
                  <dd className="text-[#F7F3E8] tabular-nums-ar mt-0.5">
                    {caseFile.filingDate || 'غير مسجل'}
                  </dd>
                </div>
                {showsClaimValueField(caseFile.caseType) && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#9E9788]">قيمة النزاع بالجنيه</dt>
                    <dd className="mt-1">
                      <input
                        type="number"
                        min="0"
                        value={caseFile.claimValueEgp ?? ''}
                        onChange={(e) =>
                          touch({
                            ...caseFile,
                            claimValueEgp:
                              e.target.value.trim() && Number(e.target.value) >= 0
                                ? Number(e.target.value)
                                : undefined,
                          })
                        }
                        placeholder="غير محددة / غير مقدرة"
                        className="w-full sm:max-w-xs bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-sm text-[#F7F3E8] tabular-nums-ar"
                      />
                    </dd>
                  </div>
                )}
              </dl>

              {isCriminalCaseType(caseFile.caseType) && caseFile.caseType !== 'criminal' && (
                <div className="rounded-xl border border-[#D4AF37]/22 bg-[#121218]/90 p-3.5">
                  <OffenseTypePicker
                    caseType={caseFile.caseType}
                    value={caseFile.criminalOffenseType || ''}
                    customTypes={getProfileCustomOffenseTypes(profile, caseFile.caseType)}
                    onChange={(nextOffense) =>
                      touch({ ...caseFile, criminalOffenseType: nextOffense || undefined })
                    }
                    onAddCustomType={onAddCustomOffenseType}
                  />
                </div>
              )}

              <CaseFinancialItemsSection
                caseType={caseFile.caseType}
                items={caseFile.financialItems || []}
                onChange={(nextItems) =>
                  touch({
                    ...caseFile,
                    financialItems: nextItems.length > 0 ? nextItems : undefined,
                  })
                }
              />

              <CaseRulingAndAppealSection
                caseType={caseFile.caseType}
                value={caseFile.rulingAndAppeal || createEmptyRulingState()}
                onChange={(nextRuling) =>
                  touch({
                    ...caseFile,
                    rulingAndAppeal: nextRuling,
                  })
                }
              />

              <div className="pt-2 space-y-1.5">
                <label className="text-xs text-[#9E9788] block">موضوع القضية</label>
                <textarea
                  rows={3}
                  value={caseFile.subject}
                  onChange={(e) => touch({ ...caseFile, subject: e.target.value })}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3.5 py-2.5 text-sm text-[#F7F3E8]"
                />
              </div>
            </section>

          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F7F3E8]">السجل الزمني للتطورات</h2>
            <div className="gold-hairline" />
            <form onSubmit={handleAddTimeline} className="space-y-2.5">
              <input
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="عنوان الإجراء أو التطور..."
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
              />
              <div className="flex gap-2">
                <input
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  placeholder="تفاصيل موجزة (اختياري)"
                  className="flex-1 bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                />
                <button
                  type="submit"
                  className="gold-btn-metallic px-4 py-2 rounded-xl text-xs font-bold min-h-[42px] shrink-0"
                >
                  إضافة
                </button>
              </div>
            </form>
            <div className="divide-y divide-[#D4AF37]/12 max-h-80 overflow-y-auto">
              {caseFile.timeline.map((ev) => (
                <div key={ev.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F5D982]">{ev.title}</span>
                    <span className="text-[#918A7C] tabular-nums-ar">{ev.date}</span>
                  </div>
                  {ev.description && (
                    <p className="text-xs text-[#B8B1A1] leading-relaxed">{ev.description}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
          </div>
        </div>
      )}

      {tab === 'parties' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F7F3E8]">أطراف القضية والشهود</h2>
            <p className="text-xs text-[#B8B1A1]">
              تُحفظ الأرقام القومية والهواتف محلياً وتُحجب تلقائياً عند نقل أي صيغة إلى مكتبة الخبرة
              العامة.
            </p>
            <div className="gold-hairline" />
            {caseFile.parties.length === 0 ? (
              <p className="text-sm text-[#9E9788] py-6 text-center">لم يُضف أي طرف بعد.</p>
            ) : (
              <div className="divide-y divide-[#D4AF37]/12">
                {caseFile.parties.map((p) => (
                  <div key={p.id} className="py-4 flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#F7F3E8]">
                        {p.name}{' '}
                        <span className="text-xs font-normal text-[#F0CB68]">
                          · {PARTY_ROLE_LABELS[p.role]}
                        </span>
                      </p>
                      <p className="text-xs text-[#9E9788]">
                        {p.phone ? `هاتف: ${p.phone}` : 'بدون هاتف'}
                        {p.nationalId ? ` · رقم قومي: ${p.nationalId}` : ' · رقم قومي غير مسجل'}
                      </p>
                      {p.address && <p className="text-xs text-[#B8B1A1]">{p.address}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          kind: 'party',
                          id: p.id,
                          label: `الطرف: ${p.name} (${PARTY_ROLE_LABELS[p.role]})`,
                          warning: 'سيتم حذف بيانات هذا الطرف (بما في ذلك الهاتف والرقم القومي) من ملف القضية.',
                        })
                      }
                      aria-label={`حذف ${p.name}`}
                      className="p-2 rounded-lg text-[#9E9788] hover:text-red-300 min-h-[40px] min-w-[40px] flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-xl text-[#F5D982]">إضافة طرف جديد</h3>
            <form onSubmit={handleAddParty} className="space-y-3">
              <input
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="الاسم الكامل *"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <select
                value={pRole}
                onChange={(e) => setPRole(e.target.value as PartyRole)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              >
                {Object.entries(PARTY_ROLE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                value={pNationalId}
                onChange={(e) => setPNationalId(e.target.value)}
                maxLength={14}
                placeholder="الرقم القومي (14 رقماً — اختياري)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
              />
              <input
                value={pPhone}
                onChange={(e) => setPPhone(e.target.value)}
                placeholder="رقم الهاتف"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
              />
              <input
                value={pAddress}
                onChange={(e) => setPAddress(e.target.value)}
                placeholder="العنوان"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <button
                type="submit"
                className="gold-btn-metallic w-full py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
              >
                إضافة الطرف
              </button>
            </form>
          </section>
        </div>
      )}

      {tab === 'angles' && (
        <section className="gold-surface-card rounded-2xl p-6 space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-2xl gold-text-foil">
              فلسفة «آل ميزان»: ثلاث زوايا تحليلية مستقلة
            </h2>
            <p className="text-xs text-[#B8B1A1] leading-relaxed">
              لا تندمج الروايات الثلاث في رأي واحد، ولا يُعدّ أي ادعاء حقيقة ثابتة دون دليل موثق.
              دوّن لكل زاوية نقاط القوة والضعف والمخاطر وما يحتاج إلى تحقق.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/20">
            {(['claimant', 'defense', 'court'] as AnglePerspective[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setActiveAngle(p)}
                className={`py-2.5 px-2 rounded-lg text-xs font-semibold transition-colors min-h-[44px] ${
                  activeAngle === p
                    ? 'gold-btn-metallic'
                    : 'text-[#B8B1A1] hover:text-[#F7F3E8]'
                }`}
              >
                {p === 'claimant'
                  ? 'الشاكي / المدعي'
                  : p === 'defense'
                    ? 'الدفاع'
                    : 'المحكمة / النيابة'}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[#F5D982]">
              {ANGLE_META[activeAngle].title}
            </h3>
            <p className="text-xs text-[#9E9788]">
              {ANGLE_META[activeAngle].subtitle} — {ANGLE_META[activeAngle].hint}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {[
              { key: 'provenFacts', label: 'الوقائع الثابتة بدليل مرفق (اذكر المصدر)' },
              { key: 'disputedFacts', label: 'الوقائع محل النزاع أو لم تثبت بعد' },
              { key: 'strengths', label: 'نقاط القوة المؤيدة لهذه الزاوية' },
              { key: 'weaknessesAndRisks', label: 'نقاط الضعف والثغرات والمخاطر (إلزامي عدم إخفائها)' },
              { key: 'keyArgumentsOrRequests', label: 'الدفوع / الطلبات / المسائل المطلوب حسمها' },
              { key: 'missingOrToVerify', label: 'مستندات ناقصة أو نقاط تحتاج تحقيقاً ومراجعة' },
            ].map((field) => (
              <label key={field.key} className="space-y-1.5 text-xs">
                <span className="text-[#C8BFA8] block">{field.label}</span>
                <textarea
                  rows={4}
                  value={
                    caseFile.angles[activeAngle][
                      field.key as keyof CaseFile['angles']['claimant']
                    ] as string
                  }
                  onChange={(e) =>
                    handleAngleChange(
                      field.key as keyof CaseFile['angles']['claimant'],
                      e.target.value,
                    )
                  }
                  placeholder="اكتب ملاحظاتك المفصولة عن الزوايا الأخرى..."
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/22 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] leading-relaxed"
                />
              </label>
            ))}
          </div>
        </section>
      )}

      {tab === 'map' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Nodes List & Relationship Explorer */}
          <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl gold-text-foil">خريطة القضية التفاعلية</h2>
              <p className="text-xs text-[#B8B1A1]">
                تنقّل من الواقعة إلى الدليل، ومن الدليل إلى الدفع والطلب مع بقاء مصدر المعلومة ظاهراً
                وفصل «المستخرج» عن «التحليل».
              </p>
            </div>
            <div className="gold-hairline" />

            {caseFile.nodes.length === 0 ? (
              <p className="text-sm text-[#9E9788] py-8 text-center">
                أضف أول عنصر (واقعة · دليل · شاهد · مستند · نص قانوني · دفع · طلب) لبناء شبكة
                القضية.
              </p>
            ) : (
              <div className="space-y-2.5">
                {caseFile.nodes.map((node) => {
                  const linkCount = caseFile.links.filter(
                    (l) => l.fromNodeId === node.id || l.toNodeId === node.id,
                  ).length;
                  const active = selectedNodeId === node.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`w-full text-right rounded-xl p-4 border transition-colors space-y-1.5 ${
                        active
                          ? 'bg-[#D4AF37]/12 border-[#D4AF37]/55'
                          : 'bg-[#0E0E12] border-[#D4AF37]/15 hover:border-[#D4AF37]/35'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#F0CB68] font-medium">
                          {NODE_KIND_LABELS[node.kind]} ·{' '}
                          {node.epistemicKind === 'extracted'
                            ? 'معلومة مستخرجة'
                            : node.epistemicKind === 'analysis'
                              ? 'تحليل / رأي قانوني'
                              : 'غير متحقَّق'}
                        </span>
                        <span className="text-[#9E9788]">
                          روابط: <span className="tabular-nums-ar">{linkCount}</span>
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#F7F3E8]">{node.title}</p>
                      <p className="text-xs text-[#9E9788]">
                        المصدر:{' '}
                        {node.sourceRef ? (
                          <span className="text-[#C8BFA8]">{node.sourceRef}</span>
                        ) : (
                          <span className="text-amber-300">{UNVERIFIED_NOTICE}</span>
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Selected Node Connections */}
            {selectedNode && (
              <div className="pt-4 border-t border-[#D4AF37]/18 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs text-[#F0CB68]">
                      فحص العنصر المحدد · {NODE_KIND_LABELS[selectedNode.kind]}
                    </p>
                    <h3 className="text-base font-bold text-[#F7F3E8]">{selectedNode.title}</h3>
                    {selectedNode.content && (
                      <p className="text-xs text-[#C8BFA8] leading-relaxed">
                        {selectedNode.content}
                      </p>
                    )}
                    {!selectedNode.sourceRef && (
                      <p className="text-xs text-amber-300 flex items-center gap-1.5 pt-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{UNVERIFIED_NOTICE}</span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingDelete({
                        kind: 'node',
                        id: selectedNode.id,
                        label: `${NODE_KIND_LABELS[selectedNode.kind]}: ${selectedNode.title}`,
                        warning: 'سيتم حذف هذا العنصر مع كافة الروابط المتصلة به داخل خريطة القضية.',
                      })
                    }
                    aria-label="حذف العنصر"
                    className="p-2 rounded-lg text-[#9E9788] hover:text-red-300 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Linked Elements */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#C8BFA8]">العلاقات المرتبطة:</p>
                  {connectedLinks.length === 0 ? (
                    <p className="text-xs text-[#8E8779]">لا توجد روابط مضافة لهذا العنصر بعد.</p>
                  ) : (
                    connectedLinks.map((l) => {
                      const otherId =
                        l.fromNodeId === selectedNode.id ? l.toNodeId : l.fromNodeId;
                      const other = caseFile.nodes.find((n) => n.id === otherId);
                      if (!other) return null;
                      return (
                        <div
                          key={l.id}
                          className="flex items-center justify-between gap-3 bg-[#0B0B0D] border border-[#D4AF37]/18 rounded-xl px-3.5 py-2.5 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedNodeId(other.id)}
                            className="text-right flex-1 min-w-0"
                          >
                            <span
                              className={
                                l.relation === 'contradicts'
                                  ? 'text-red-300 font-semibold'
                                  : 'text-[#F0CB68] font-semibold'
                              }
                            >
                              {LINK_RELATION_LABELS[l.relation]}
                            </span>{' '}
                            <span className="text-[#F7F3E8]">{other.title}</span>
                            {l.note && <span className="text-[#9E9788]"> — {l.note}</span>}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                kind: 'link',
                                id: l.id,
                                label: `رابط: ${LINK_RELATION_LABELS[l.relation]} ← ${other.title}`,
                                warning: 'سيتم فك هذا الرابط فقط مع بقاء العنصرين داخل الخريطة.',
                              })
                            }
                            aria-label="فك الرابط"
                            className="text-[#8E8779] hover:text-red-300 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add Link Form */}
                {caseFile.nodes.length > 1 && (
                  <form onSubmit={handleAddLink} className="grid sm:grid-cols-3 gap-2 pt-1">
                    <select
                      value={linkRelation}
                      onChange={(e) => setLinkRelation(e.target.value as CaseLink['relation'])}
                      className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-2.5 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                    >
                      {Object.entries(LINK_RELATION_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={linkTargetId}
                      onChange={(e) => setLinkTargetId(e.target.value)}
                      className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-2.5 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                    >
                      <option value="">اختر عنصراً للربط...</option>
                      {caseFile.nodes
                        .filter((n) => n.id !== selectedNode.id)
                        .map((n) => (
                          <option key={n.id} value={n.id}>
                            {NODE_KIND_LABELS[n.kind]}: {n.title}
                          </option>
                        ))}
                    </select>
                    <button
                      type="submit"
                      className="gold-btn-metallic px-3 py-2 rounded-xl text-xs font-bold min-h-[42px]"
                    >
                      ربط العنصرين
                    </button>
                    <input
                      value={linkNote}
                      onChange={(e) => setLinkNote(e.target.value)}
                      placeholder="سبب الربط أو وجه التناقض (اختياري)"
                      className="sm:col-span-3 bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
                    />
                  </form>
                )}
              </div>
            )}
          </section>

          {/* Add Node Panel */}
          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-xl text-[#F5D982] flex items-center gap-2">
              <Plus className="w-4 h-4" />
              <span>إضافة عنصر للخريطة</span>
            </h3>
            <form onSubmit={handleAddNode} className="space-y-3">
              <select
                value={nKind}
                onChange={(e) => setNKind(e.target.value as CaseNodeKind)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              >
                {Object.entries(NODE_KIND_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                required
                value={nTitle}
                onChange={(e) => setNTitle(e.target.value)}
                placeholder="عنوان مختصر للعنصر *"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <textarea
                rows={3}
                value={nContent}
                onChange={(e) => setNContent(e.target.value)}
                placeholder="التفصيل أو الاقتباس النصي..."
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8]"
              />
              <input
                value={nSource}
                onChange={(e) => setNSource(e.target.value)}
                placeholder="المصدر الدقيق (مثال: محضر الشرطة ص 2 سطر 11)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={nEpistemic}
                  onChange={(e) => setNEpistemic(e.target.value as EpistemicKind)}
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-2.5 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                >
                  <option value="extracted">معلومة مستخرجة</option>
                  <option value="analysis">تحليل / استنتاج</option>
                  <option value="unverified">غير متحقَّق</option>
                </select>
                <select
                  value={nVerify}
                  onChange={(e) => setNVerify(e.target.value as VerificationStatus)}
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-2.5 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                >
                  <option value="requires_review">بانتظار المراجعة</option>
                  <option value="confirmed">موثق بمستند</option>
                  <option value="unverified">غير موثق</option>
                </select>
              </div>
              <button
                type="submit"
                className="gold-btn-metallic w-full py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
              >
                إضافة إلى الشبكة
              </button>
            </form>
          </section>
        </div>
      )}

      {tab === 'sessions' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F7F3E8]">جلسات هذه القضية</h2>
            <div className="gold-hairline" />
            {caseSessions.length === 0 ? (
              <p className="text-sm text-[#9E9788] py-6 text-center">لا توجد جلسات مسجلة لهذا الملف.</p>
            ) : (
              <div className="divide-y divide-[#D4AF37]/12">
                {caseSessions.map((s) => (
                  <div key={s.id} className="py-4 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#F0CB68] tabular-nums-ar">
                        {s.date}
                        {s.time ? ` · ${s.time}` : ''}
                      </span>
                      <span className="text-[#9E9788]">
                        {s.hall || 'بدون قاعة'} {s.rollNumber ? `· دور ${s.rollNumber}` : ''}
                      </span>
                    </div>
                    <p className="text-sm text-[#F7F3E8]">
                      {s.decision || 'لم يُسجل قرار بعد'}
                    </p>
                    {s.requiredAction && (
                      <p className="text-xs text-[#B8B1A1]">المطلوب: {s.requiredAction}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-xl text-[#F5D982]">تسجيل جلسة جديدة</h3>
            <form onSubmit={handleQuickSession} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={sDate}
                  onChange={(e) => setSDate(e.target.value)}
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
                <input
                  type="time"
                  value={sTime}
                  onChange={(e) => setSTime(e.target.value)}
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={sHall}
                  onChange={(e) => setSHall(e.target.value)}
                  placeholder="القاعة"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
                <input
                  value={sRoll}
                  onChange={(e) => setSRoll(e.target.value)}
                  placeholder="رقم الدور"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </div>
              <textarea
                rows={3}
                value={sAction}
                onChange={(e) => setSAction(e.target.value)}
                placeholder="الإجراء أو المستندات المطلوبة للجلسة..."
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8]"
              />
              <button
                type="submit"
                className="gold-btn-metallic w-full py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
              >
                حفظ الجلسة
              </button>
            </form>
          </section>
        </div>
      )}

      {tab === 'vault' && (
        <DocumentVaultView
          cases={[caseFile]}
          documents={documents}
          scopedCaseId={caseFile.id}
          onSaveDocument={onSaveDocument}
          onDeleteDocument={onDeleteDocument}
          onBuildPortfolio={onBuildPortfolio}
          onNotify={onNotify}
        />
      )}

      {tab === 'checker' && (
        <PreFilingGateCard
          initialInput={buildPreFilingInputFromCase(caseFile, caseDocsCount)}
          contextLabel={`فحص إرشادي لملف قضية ${caseFile.caseNumber}/${caseFile.caseYear} — ${caseFile.courtName || 'بدون محكمة'}`}
        />
      )}

      {tab === 'forms' && (
        <section className="gold-surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl text-[#F7F3E8]">الطلبات الرسمية الصادرة</h2>
            <button
              type="button"
              onClick={() => onOpenFormsForCase(caseFile.id)}
              className="gold-btn-metallic px-4 py-2 rounded-xl text-xs font-bold min-h-[42px]"
            >
              إصدار طلب جديد
            </button>
          </div>
          <div className="gold-hairline" />
          {caseForms.length === 0 ? (
            <p className="text-sm text-[#9E9788] py-8 text-center">
              لم يُصدر أي طلب رسمي لهذه القضية بعد.
            </p>
          ) : (
            <div className="divide-y divide-[#D4AF37]/12">
              {caseForms.map((f) => (
                <div key={f.id} className="py-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F5D982]">{f.title}</span>
                    <span className="text-xs text-[#9E9788] tabular-nums-ar">
                      {f.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-xs text-[#B8B1A1]">
                    الجهة: {f.targetOffice}
                    {f.errandOutcome ? ` · ${f.errandOutcome}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {pendingDelete && (
        <ConfirmDeleteDialog
          title="تأكيد الحذف"
          targetLabel={pendingDelete.label}
          warning={pendingDelete.warning}
          onConfirm={() => {
            if (pendingDelete.kind === 'party') {
              touch({
                ...caseFile,
                parties: caseFile.parties.filter((x) => x.id !== pendingDelete.id),
              });
            } else if (pendingDelete.kind === 'node') {
              touch({
                ...caseFile,
                nodes: caseFile.nodes.filter((n) => n.id !== pendingDelete.id),
                links: caseFile.links.filter(
                  (l) => l.fromNodeId !== pendingDelete.id && l.toNodeId !== pendingDelete.id,
                ),
              });
              if (selectedNodeId === pendingDelete.id) setSelectedNodeId(null);
            } else {
              touch({
                ...caseFile,
                links: caseFile.links.filter((x) => x.id !== pendingDelete.id),
              });
            }
            setPendingDelete(null);
          }}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
