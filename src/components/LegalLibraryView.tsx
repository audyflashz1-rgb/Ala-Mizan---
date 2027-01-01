import { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { exportDataUrlFile, isNativeApp, printOrShareElement } from '../lib/platformBridge';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  FileUp,
  HelpCircle,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  CaseFile,
  ExperienceTemplate,
  LawyerProfile,
  LegalFormDraft,
  VaultDocumentRecord,
} from '../types/almizan';
import { stripLawyerHonorific, uid } from '../lib/storage';
import {
  ALL_CATALOG_ITEMS,
  INDEXED_CATALOG_TEMPLATES,
  LEGAL_LIBRARY_TEMPLATES,
  LIBRARY_CATEGORY_LABELS,
  LIBRARY_CATEGORY_ORDER,
  PARAGRAPH_ROLE_LABELS,
  VERIFICATION_TIER_COLOR,
  VERIFICATION_TIER_DESC,
  VERIFICATION_TIER_LABELS,
  type LegalLibraryTemplate,
  type LibraryCategory,
  type LibraryDocKind,
  type LibraryParagraph,
  type LibraryTemplateContext,
  type ProcedureStage,
  type VerificationTier,
  createImportedTemplate,
  getLibraryItemById,
  interpolateLegalText,
  normalizeVerificationTier,
} from '../lib/legalLibraryData';
import { PROBLEM_FINDER_GOALS } from '../lib/legalProblemFinder';
import {
  CITATION_KIND_LABELS,
  DEFAULT_PREFILING_INPUT,
  LEGAL_OUTCOME_META,
  type LegalOutcome,
  type PreFilingCheckInput,
  buildPreFilingInputFromCase,
} from '../lib/prefilingEngine';
import { PreFilingGateCard } from './PreFilingGateCard';
import { ARTWORK_MAP, type VisualArtworkSpec } from '../lib/visualAssets';
import { IllustratedOptionCard } from './IllustratedOptionCard';
import {
  Briefcase,
  Building2,
  Gavel,
  Landmark,
  ScrollText,
} from 'lucide-react';

interface PrimaryCategoryTile {
  id: LibraryCategory;
  title: string;
  subtitle: string;
  visual: VisualArtworkSpec;
  fallbackIcon: React.ReactNode;
}

const PRIMARY_CATEGORY_TILES: PrimaryCategoryTile[] = [
  {
    id: 'criminal',
    title: 'الجنائي',
    subtitle: 'صحف رفع الدعاوى الجنائية ومذكرات الدفاع والطعون والبلاغات',
    visual: ARTWORK_MAP.criminal,
    fallbackIcon: <Gavel className="w-5 h-5 text-[#F0CB68]" />,
  },
  {
    id: 'civil',
    title: 'الدعاوي المدنية',
    subtitle: 'صحة التوقيع، صحة ونفاذ، الإخلاء، المطالبات المالية والحيازة',
    visual: ARTWORK_MAP.civil,
    fallbackIcon: <ScrollText className="w-5 h-5 text-[#F0CB68]" />,
  },
  {
    id: 'family',
    title: 'الأحوال الشخصية',
    subtitle: 'النفقات، الخلع، التطليق للضرر، الرؤية، المنقولات وإعلام الوراثة',
    visual: ARTWORK_MAP.family,
    fallbackIcon: <Users className="w-5 h-5 text-[#F0CB68]" />,
  },
  {
    id: 'economic_companies',
    title: 'الشركات',
    subtitle: 'المنازعات التجارية والاقتصادية والتوريد والمقاولات والجمعيات',
    visual: ARTWORK_MAP.companies,
    fallbackIcon: <Building2 className="w-5 h-5 text-[#F0CB68]" />,
  },
];

const SECONDARY_CATEGORY_ORDER: LibraryCategory[] = [
  'procedural_requests',
  'labor',
  'enforcement',
  'admin',
];

const SECONDARY_CATEGORY_META: Record<
  'procedural_requests' | 'labor' | 'enforcement' | 'admin',
  { title: string; subtitle: string; icon: React.ReactNode; visual: VisualArtworkSpec }
> = {
  procedural_requests: {
    title: 'الطلبات القضائية والإجرائية',
    subtitle: 'تجديد من الشطب، إدخال خصم، تعديل طلبات، خبير، تصحيح خطأ',
    icon: <FileText className="w-4 h-4 text-[#F0CB68]" />,
    visual: ARTWORK_MAP.procedural,
  },
  labor: {
    title: 'العمالي (قانون 14/2025)',
    subtitle: 'مطالبات العمال، إثبات علاقة العمل، الفصل التأديبي والدفاع',
    icon: <Briefcase className="w-4 h-4 text-[#F0CB68]" />,
    visual: ARTWORK_MAP.labor,
  },
  enforcement: {
    title: 'التنفيذ ومنازعات التنفيذ',
    subtitle: 'تنفيذ الأحكام، الإشكالات، استرداد المحجوزات ورفع الحجز',
    icon: <Scale className="w-4 h-4 text-[#F0CB68]" />,
    visual: ARTWORK_MAP.enforcement,
  },
  admin: {
    title: 'الإداري (مجلس الدولة)',
    subtitle: 'طعون إلغاء القرارات الإدارية، وقف التنفيذ والتظلمات',
    icon: <Landmark className="w-4 h-4 text-[#F0CB68]" />,
    visual: ARTWORK_MAP.admin,
  },
};

function renderBlankLegalText(
  text: string,
  ctx: LibraryTemplateContext,
  dynamicFields: LegalLibraryTemplate['dynamicFields'],
): string {
  const fieldByKey = new Map(dynamicFields.map((f) => [f.key, f]));
  const dots: Record<string, string> = {
    courtName: ctx.courtName || '........................',
    circuit: ctx.circuit || '..............',
    caseNumber: ctx.caseNumber || '........',
    caseYear: ctx.caseYear || '20..',
    clientName: ctx.clientName || '................................',
    clientCapacity: ctx.clientCapacity || '................',
    clientAddress: ctx.clientAddress || '........................................',
    opponentName: ctx.opponentName || '................................',
    opponentCapacity: ctx.opponentCapacity || '................',
    opponentAddress: ctx.opponentAddress || '........................................',
    lawyerName: ctx.lawyerName || '........................',
    lawyerGrade: ctx.lawyerGrade || '',
    lawyerPhone: ctx.lawyerPhone || '................',
    lawyerAddress: ctx.lawyerAddress || '................................',
    todayDate: '.... / .... / 20..',
    openingPhrase: ctx.openingPhrase !== undefined ? ctx.openingPhrase : 'بناءً على طلب',
  };

  const rendered = text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const customVal = ctx.values[key];
    if (customVal && customVal.trim()) return customVal.trim();
    if (key in dots) return dots[key];
    const def = fieldByKey.get(key);
    if (def?.type === 'textarea') {
      return '\n...........................................................................\n...........................................................................\n';
    }
    if (def?.type === 'date') return '.... / .... / 20..';
    if (def?.type === 'number') return '................';
    return '............................';
  });

  return rendered.replace(/[ \t]{2,}/g, ' ').replace(/،\s*،/g, '،');
}

interface PartyEntry {
  id: string;
  name: string;
  capacity: string;
  address: string;
}

interface LibraryDraftPayload {
  kind: 'almizan_library_draft_v1';
  templateId: string;
  title: string;
  values: Record<string, string>;
  paragraphs: LibraryParagraph[];
  caseId: string;
  courtName: string;
  circuit: string;
  caseNumber: string;
  caseYear: string;
  /** الحقول القديمة متوافقة للخلف */
  clientName: string;
  clientCapacity: string;
  clientAddress: string;
  opponentName: string;
  opponentCapacity: string;
  opponentAddress: string;
  /** قوائم الأطراف المتعددة الجديدة */
  clients?: PartyEntry[];
  opponents?: PartyEntry[];
  /** خيارات التحكم في الإخراج */
  showLetterhead?: boolean;
  showSignature?: boolean;
  openingPhrase?: string;
  /** نسخة أصلية محفوظة للنص المستورد */
  importedOriginalText?: string;
  /** عناوين الفقرات الأساسية التي حذفها المستخدم */
  deletedCoreHeadings?: string[];
}

const DRAFT_PREFIX = 'lib_';

const DOC_KIND_OPTIONS: LibraryDocKind[] = [
  'صحيفة دعوى',
  'طلب قضائي',
  'طلب إجرائي',
  'مذكرة دفاع',
  'طعن / تقرير طعن',
  'بلاغ / شكوى',
  'تظلم',
  'إنذار رسمي',
  'صيغة مستوردة',
];

const STAGE_OPTIONS: ProcedureStage[] = [
  'قبل الدعوى',
  'أول درجة',
  'استئناف',
  'نقض',
  'تنفيذ',
];

const VERIFICATION_FILTER_ORDER: VerificationTier[] = [
  'legislative_verified',
  'judicial_verified',
  'needs_review',
  'unverified',
];

function parseDraft(form: LegalFormDraft): LibraryDraftPayload | null {
  try {
    const parsed = JSON.parse(form.bodyText || '{}');
    if (parsed && parsed.kind === 'almizan_library_draft_v1' && Array.isArray(parsed.paragraphs)) {
      return parsed as LibraryDraftPayload;
    }
    return null;
  } catch {
    return null;
  }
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

function verificationIcon(tier: VerificationTier) {
  if (tier === 'legislative_verified') {
    return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
  }
  if (tier === 'judicial_verified') {
    return <Scale className="w-3.5 h-3.5 shrink-0" />;
  }
  if (tier === 'needs_review') {
    return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
  }
  return <HelpCircle className="w-3.5 h-3.5 shrink-0" />;
}

function roleLabelFor(role?: LibraryParagraph['role']): string {
  return PARAGRAPH_ROLE_LABELS[role || 'custom'];
}

function roleColorFor(role?: LibraryParagraph['role']): string {
  switch (role) {
    case 'auto':
      return 'text-sky-300';
    case 'core_warn':
      return 'text-amber-300';
    case 'optional':
      return 'text-[#B8B1A1]';
    default:
      return 'text-[#C8BFA8]';
  }
}

function partyCapacityLabel(role: string, isClientSide: boolean): string {
  if (role === 'accused') return 'متهم';
  if (role === 'defendant') return 'مدعى عليه';
  if (role === 'complainant') return 'شاكي / مجني عليه';
  if (role === 'claimant') return 'مدعٍ / طالب';
  return isClientSide ? 'مدعٍ / طالب' : 'المعلن إليه / الخصم';
}

function fillFromCase(caseFile: CaseFile | null) {
  const clientRoles = ['claimant', 'accused', 'complainant'];
  const rawClients = caseFile?.parties?.filter((p) => clientRoles.includes(p.role)) || [];
  const rawOpponents = caseFile?.parties?.filter((p) => !clientRoles.includes(p.role)) || [];

  const clients: PartyEntry[] =
    rawClients.length > 0
      ? rawClients.map((p) => ({
          id: uid('cl'),
          name: p.name || '',
          capacity: partyCapacityLabel(p.role, true),
          address: p.address || '',
        }))
      : caseFile?.parties?.[0]
        ? [
            {
              id: uid('cl'),
              name: caseFile.parties[0].name || '',
              capacity: partyCapacityLabel(caseFile.parties[0].role, true),
              address: caseFile.parties[0].address || '',
            },
          ]
        : [{ id: uid('cl'), name: '', capacity: 'مدعٍ / طالب', address: '' }];

  const opponents: PartyEntry[] =
    rawOpponents.length > 0
      ? rawOpponents.map((p) => ({
          id: uid('op'),
          name: p.name || '',
          capacity: partyCapacityLabel(p.role, false),
          address: p.address || '',
        }))
      : [{ id: uid('op'), name: '', capacity: 'مدعى عليه', address: '' }];

  return {
    courtName: caseFile?.courtName || '',
    circuit: caseFile?.circuit || '',
    caseNumber: caseFile?.caseNumber || '',
    caseYear: caseFile?.caseYear || '',
    clients,
    opponents,
  };
}

function splitImportedTextIntoParagraphs(raw: string): LibraryParagraph[] {
  const cleaned = raw.replace(/\r\n/g, '\n').trim();
  if (!cleaned) {
    return [{ id: uid('lp'), heading: 'النص المستورد', body: '', role: 'custom' }];
  }
  const blocks = cleaned
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length <= 1) {
    return [{ id: uid('lp'), heading: 'النص المستورد', body: cleaned, role: 'custom' }];
  }
  return blocks.map((block, i) => ({
    id: uid('lp'),
    heading: i === 0 ? 'الديباجة / الترويسة' : `فقرة ${i + 1}`,
    body: block,
    role: 'custom' as const,
  }));
}

function sanitizeFileName(name: string): string {
  return (name || 'مستند_آل_ميزان')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60);
}

interface LegalLibraryViewProps {
  profile: LawyerProfile;
  cases: CaseFile[];
  forms: LegalFormDraft[];
  experienceTemplates: ExperienceTemplate[];
  vaultDocuments: VaultDocumentRecord[];
  preselectedTemplateId?: string | null;
  onClearPreselect?: () => void;
  onSaveForm: (form: LegalFormDraft) => void;
  onOpenSavedTemplates?: () => void;
  onBack?: () => void;
  onNotify: (msg: string, tone?: 'normal' | 'error') => void;
}

export function LegalLibraryView({
  profile,
  cases,
  forms,
  experienceTemplates,
  vaultDocuments,
  preselectedTemplateId,
  onClearPreselect,
  onSaveForm,
  onOpenSavedTemplates,
  onBack,
  onNotify,
}: LegalLibraryViewProps) {
  // Catalog Mode: Visual Category Grid -> Category Claim List -> Instant White A4 Preview
  const [catalogTab, setCatalogTab] = useState<'browse' | 'finder' | 'import' | 'search_all'>('browse');
  const [activeCategoryView, setActiveCategoryView] = useState<LibraryCategory | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | LibraryCategory>('all');
  const [docKindFilter, setDocKindFilter] = useState<'all' | LibraryDocKind>('all');
  const [stageFilter, setStageFilter] = useState<'all' | ProcedureStage>('all');
  const [verifyFilter, setVerifyFilter] = useState<'all' | VerificationTier>('all');
  const [contentFilter, setContentFilter] = useState<'all' | 'complete' | 'indexed_pending'>('all');

  // Pre-Open Info Card Modal (optional quick legal card glance)
  const [pendingPreviewItem, setPendingPreviewItem] = useState<LegalLibraryTemplate | null>(null);

  // Problem Finder state
  const [selectedGoalId, setSelectedGoalId] = useState<string>(PROBLEM_FINDER_GOALS[0]?.id || '');

  // Import state
  const [importTitle, setImportTitle] = useState('');
  const [importRawText, setImportRawText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Editor & Ready-to-Print Preview state
  const [activeTemplate, setActiveTemplate] = useState<LegalLibraryTemplate | null>(null);
  const [editorTab, setEditorTab] = useState<'edit' | 'card' | 'checker' | 'review'>('edit');
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');
  const [blankSheetMode, setBlankSheetMode] = useState<boolean>(true);

  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [docTitle, setDocTitle] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [paragraphs, setParagraphs] = useState<LibraryParagraph[]>([]);
  const [deletedCoreHeadings, setDeletedCoreHeadings] = useState<string[]>([]);
  const [pendingDeleteParagraph, setPendingDeleteParagraph] = useState<LibraryParagraph | null>(null);
  const [importedOriginalText, setImportedOriginalText] = useState<string>('');

  const [courtName, setCourtName] = useState('');
  const [circuit, setCircuit] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [caseYear, setCaseYear] = useState('');
  const [clients, setClients] = useState<PartyEntry[]>([
    { id: 'cl_init', name: '', capacity: 'مدعٍ / طالب', address: '' },
  ]);
  const [opponents, setOpponents] = useState<PartyEntry[]>([
    { id: 'op_init', name: '', capacity: 'مدعى عليه', address: '' },
  ]);

  // Output Customization Controls
  const [showLetterhead, setShowLetterhead] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [openingPhrase, setOpeningPhrase] = useState('بناءً على طلب');

  const [isExportingPng, setIsExportingPng] = useState(false);
  const [lastAutosavedAt, setLastAutosavedAt] = useState<string | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const printSheetRef = useRef<HTMLDivElement>(null);
  const dirtyRef = useRef(false);

  const lawyerName = stripLawyerHonorific(profile.fullName);

  const savedLibraryDrafts = useMemo(
    () =>
      forms
        .filter((f) => f.templateId.startsWith(DRAFT_PREFIX))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [forms],
  );

  const openTemplateFresh = (
    tpl: LegalLibraryTemplate,
    caseId = '',
    startInEdit = false,
  ) => {
    const linkedCase = caseId ? cases.find((c) => c.id === caseId) || null : null;
    const filled = fillFromCase(linkedCase);
    setPendingPreviewItem(null);
    setActiveTemplate(tpl);
    setCurrentDraftId(null);
    setSelectedCaseId(caseId);
    setDocTitle(tpl.title);
    setValues({});
    setParagraphs(tpl.defaultParagraphs.map((p) => ({ ...p, id: uid('lp') })));
    setDeletedCoreHeadings([]);
    setImportedOriginalText('');
    setCourtName(filled.courtName);
    setCircuit(filled.circuit);
    setCaseNumber(filled.caseNumber);
    setCaseYear(filled.caseYear);
    setClients(
      linkedCase
        ? filled.clients
        : [{ id: uid('cl'), name: '', capacity: '', address: '' }],
    );
    setOpponents(
      linkedCase
        ? filled.opponents
        : [{ id: uid('op'), name: '', capacity: '', address: '' }],
    );
    setShowLetterhead(true);
    setShowSignature(true);
    setOpeningPhrase('بناءً على طلب');
    setEditorTab('edit');
    setMode(startInEdit ? 'edit' : 'preview');
    setBlankSheetMode(!linkedCase && !startInEdit);
    setLastAutosavedAt(null);
    dirtyRef.current = false;
  };

  const openImportedDraft = () => {
    const raw = importRawText.trim();
    if (!raw) {
      onNotify('أدخل النص السابق أو اختر ملفاً نصياً أولاً.', 'error');
      return;
    }
    const tpl = createImportedTemplate(importTitle);
    const initialParas = splitImportedTextIntoParagraphs(raw);
    setPendingPreviewItem(null);
    setActiveTemplate(tpl);
    setCurrentDraftId(null);
    setSelectedCaseId('');
    setDocTitle(tpl.title);
    setValues({});
    setParagraphs(initialParas);
    setDeletedCoreHeadings([]);
    setImportedOriginalText(raw);
    setCourtName('');
    setCircuit('');
    setCaseNumber('');
    setCaseYear('');
    setClients([{ id: uid('cl'), name: '', capacity: 'مدعٍ / طالب', address: '' }]);
    setOpponents([{ id: uid('op'), name: '', capacity: 'مدعى عليه', address: '' }]);
    setShowLetterhead(true);
    setShowSignature(true);
    setOpeningPhrase('بناءً على طلب');
    setEditorTab('edit');
    setMode('edit');
    setBlankSheetMode(false);
    setLastAutosavedAt(null);
    dirtyRef.current = true;
    onNotify('تم استيراد النص مع حفظ نسخة أصلية غير معدَّلة للرجوع إليها.');
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      onNotify('الملفات المدعومة للاستيراد هي النصوص (.txt أو .md).', 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (!text.trim()) {
        onNotify('الملف فارغ.', 'error');
        return;
      }
      setImportRawText(text);
      if (!importTitle.trim()) {
        setImportTitle(file.name.replace(/\.(txt|md)$/i, ''));
      }
      onNotify(`تمت قراءة الملف «${file.name}».`);
    };
    reader.onerror = () => {
      onNotify('تعذّر قراءة الملف النصي.', 'error');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  useEffect(() => {
    if (!preselectedTemplateId) return;
    const found = getLibraryItemById(preselectedTemplateId);
    if (found) {
      openTemplateFresh(found);
    }
    onClearPreselect?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedTemplateId]);

  const openSavedDraft = (draftForm: LegalFormDraft) => {
    const payload = parseDraft(draftForm);
    const tplId = payload?.templateId || draftForm.templateId.replace(DRAFT_PREFIX, '');
    const tpl =
      tplId === 'custom_imported'
        ? createImportedTemplate(payload?.title || draftForm.title)
        : getLibraryItemById(tplId);
    if (!tpl || !payload) {
      onNotify('تعذّر قراءة بيانات المسودة المحفوظة.', 'error');
      return;
    }
    setActiveTemplate(tpl);
    setCurrentDraftId(draftForm.id);
    setSelectedCaseId(payload.caseId || draftForm.caseId || '');
    setDocTitle(payload.title || draftForm.title || tpl.title);
    setValues(payload.values || {});
    setParagraphs(payload.paragraphs || tpl.defaultParagraphs.map((p) => ({ ...p, id: uid('lp') })));
    setDeletedCoreHeadings(payload.deletedCoreHeadings || []);
    setImportedOriginalText(payload.importedOriginalText || '');
    setCourtName(payload.courtName || '');
    setCircuit(payload.circuit || '');
    setCaseNumber(payload.caseNumber || '');
    setCaseYear(payload.caseYear || '');
    setClients(
      payload.clients && payload.clients.length > 0
        ? payload.clients
        : [
            {
              id: uid('cl'),
              name: payload.clientName || '',
              capacity: payload.clientCapacity || 'مدعٍ / طالب',
              address: payload.clientAddress || '',
            },
          ],
    );
    setOpponents(
      payload.opponents && payload.opponents.length > 0
        ? payload.opponents
        : [
            {
              id: uid('op'),
              name: payload.opponentName || '',
              capacity: payload.opponentCapacity || 'مدعى عليه',
              address: payload.opponentAddress || '',
            },
          ],
    );
    setShowLetterhead(payload.showLetterhead ?? true);
    setShowSignature(payload.showSignature ?? true);
    setOpeningPhrase(payload.openingPhrase !== undefined ? payload.openingPhrase : 'بناءً على طلب');
    setEditorTab('edit');
    setMode('edit');
    setBlankSheetMode(false);
    setLastAutosavedAt(draftForm.updatedAt);
    dirtyRef.current = false;
  };

  const handleLinkCaseChange = (nextCaseId: string) => {
    setSelectedCaseId(nextCaseId);
    const c = cases.find((x) => x.id === nextCaseId) || null;
    if (c) {
      const filled = fillFromCase(c);
      setCourtName(filled.courtName);
      setCircuit(filled.circuit);
      setCaseNumber(filled.caseNumber);
      setCaseYear(filled.caseYear);
      setClients(filled.clients);
      setOpponents(filled.opponents);
      dirtyRef.current = true;
      onNotify(`تم ملء بيانات القضية ${c.caseNumber}/${c.caseYear} وجميع أطرافها.`);
    }
  };

  const joinedClientName = useMemo(
    () =>
      clients
        .map((c) => c.name.trim())
        .filter(Boolean)
        .join('، '),
    [clients],
  );
  const joinedClientCapacity = useMemo(
    () =>
      clients
        .map((c) => c.capacity.trim())
        .filter(Boolean)
        .filter((v, i, arr) => arr.indexOf(v) === i)
        .join(' / '),
    [clients],
  );
  const joinedClientAddress = useMemo(
    () =>
      clients
        .map((c) => c.address.trim())
        .filter(Boolean)
        .join(' — '),
    [clients],
  );
  const joinedOpponentName = useMemo(
    () =>
      opponents
        .map((o) => o.name.trim())
        .filter(Boolean)
        .join('، '),
    [opponents],
  );
  const joinedOpponentCapacity = useMemo(
    () =>
      opponents
        .map((o) => o.capacity.trim())
        .filter(Boolean)
        .filter((v, i, arr) => arr.indexOf(v) === i)
        .join(' / '),
    [opponents],
  );
  const joinedOpponentAddress = useMemo(
    () =>
      opponents
        .map((o) => o.address.trim())
        .filter(Boolean)
        .join(' — '),
    [opponents],
  );

  const persistDraft = (showToast: boolean) => {
    if (!activeTemplate) return;
    const now = new Date().toISOString();
    const id = currentDraftId || uid('libdraft');
    const payload: LibraryDraftPayload = {
      kind: 'almizan_library_draft_v1',
      templateId: activeTemplate.id,
      title: docTitle.trim() || activeTemplate.title,
      values,
      paragraphs,
      caseId: selectedCaseId,
      courtName,
      circuit,
      caseNumber,
      caseYear,
      clientName: joinedClientName,
      clientCapacity: joinedClientCapacity,
      clientAddress: joinedClientAddress,
      opponentName: joinedOpponentName,
      opponentCapacity: joinedOpponentCapacity,
      opponentAddress: joinedOpponentAddress,
      clients,
      opponents,
      showLetterhead,
      showSignature,
      openingPhrase,
      importedOriginalText: importedOriginalText || undefined,
      deletedCoreHeadings,
    };

    onSaveForm({
      id,
      caseId: selectedCaseId,
      templateId: `${DRAFT_PREFIX}${activeTemplate.id}`,
      title: payload.title,
      targetOffice: courtName || LIBRARY_CATEGORY_LABELS[activeTemplate.category],
      copiesCount: 1,
      filledFields: {
        ...values,
        __docKind: activeTemplate.docKind,
        __clientName: joinedClientName,
        __opponentName: joinedOpponentName,
      },
      bodyText: JSON.stringify(payload),
      checklist: [],
      reviewedByLawyer: false,
      errandOutcome: '',
      syncState: 'pending',
      createdAt: currentDraftId
        ? forms.find((f) => f.id === currentDraftId)?.createdAt || now
        : now,
      updatedAt: now,
    });
    setCurrentDraftId(id);
    setLastAutosavedAt(now);
    dirtyRef.current = false;
    if (showToast) onNotify('تم حفظ المسودة محلياً بنجاح.');
  };

  useEffect(() => {
    if (!activeTemplate || !dirtyRef.current) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      persistDraft(false);
    }, 1400);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    docTitle,
    values,
    paragraphs,
    courtName,
    circuit,
    caseNumber,
    caseYear,
    clients,
    opponents,
    selectedCaseId,
    showLetterhead,
    showSignature,
    openingPhrase,
    deletedCoreHeadings,
  ]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_CATALOG_ITEMS.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (docKindFilter !== 'all' && t.docKind !== docKindFilter) return false;
      if (stageFilter !== 'all' && t.stage !== stageFilter) return false;
      const tier = normalizeVerificationTier(t.verification);
      if (verifyFilter !== 'all' && tier !== verifyFilter) return false;
      if (contentFilter !== 'all' && (t.contentStatus || 'complete') !== contentFilter) return false;
      if (!q) return true;
      const hay = `${t.title} ${t.summary} ${t.docKind} ${t.authority || ''} ${LIBRARY_CATEGORY_LABELS[t.category]} ${t.sources.map((s) => s.ref).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [search, categoryFilter, docKindFilter, stageFilter, verifyFilter, contentFilter]);

  const fieldLabelsMap = useMemo(() => {
    const m: Record<string, string> = {};
    if (activeTemplate) {
      for (const f of activeTemplate.dynamicFields) {
        m[f.key] = f.label;
      }
    }
    return m;
  }, [activeTemplate]);

  const templateContext: LibraryTemplateContext = {
    courtName,
    circuit,
    caseNumber,
    caseYear,
    clientName: joinedClientName,
    clientCapacity: joinedClientCapacity,
    clientAddress: joinedClientAddress,
    opponentName: joinedOpponentName,
    opponentCapacity: joinedOpponentCapacity,
    opponentAddress: joinedOpponentAddress,
    lawyerName,
    lawyerGrade: profile.barGrade || '',
    lawyerPhone: profile.phone || '',
    lawyerAddress: profile.officeAddress || '',
    todayDate: new Date().toISOString().slice(0, 10),
    openingPhrase,
    values,
  };

  const renderedParagraphs = useMemo(
    () =>
      paragraphs.map((p) => ({
        ...p,
        rendered:
          blankSheetMode && activeTemplate
            ? renderBlankLegalText(
                p.body,
                { ...templateContext, lawyerName: '' },
                activeTemplate.dynamicFields,
              )
            : interpolateLegalText(p.body, templateContext, fieldLabelsMap),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      paragraphs,
      blankSheetMode,
      activeTemplate,
      courtName,
      circuit,
      caseNumber,
      caseYear,
      joinedClientName,
      joinedClientCapacity,
      joinedClientAddress,
      joinedOpponentName,
      joinedOpponentCapacity,
      joinedOpponentAddress,
      lawyerName,
      profile,
      openingPhrase,
      values,
      fieldLabelsMap,
    ],
  );

  const checkerInput: PreFilingCheckInput = useMemo(() => {
    if (!activeTemplate) return DEFAULT_PREFILING_INPUT;
    const c = selectedCaseId ? cases.find((x) => x.id === selectedCaseId) || null : null;
    if (c) {
      const vaultCount = vaultDocuments.filter((d) => d.caseId === c.id).length;
      const fromCase = buildPreFilingInputFromCase(c, vaultCount);
      return { ...fromCase, disputeType: activeTemplate.disputeType };
    }
    return { ...DEFAULT_PREFILING_INPUT, disputeType: activeTemplate.disputeType };
  }, [activeTemplate, selectedCaseId, cases, vaultDocuments]);

  // Final Review Diagnostics
  const reviewReport = useMemo(() => {
    if (!activeTemplate) {
      return {
        missingRequired: [] as string[],
        unresolvedTokens: [] as string[],
        needsReviewSources: 0,
        unverifiedSources: 0,
        hasClient: false,
        hasOpponent: false,
      };
    }
    const missingRequired = activeTemplate.dynamicFields
      .filter((f) => f.required && !(values[f.key] || '').trim())
      .map((f) => f.label);

    const tokenMatches = new Set<string>();
    for (const p of renderedParagraphs) {
      const found = p.rendered.match(/\[[^\]]+\]/g);
      if (found) {
        for (const m of found) {
          tokenMatches.add(m);
        }
      }
    }

    let needsReviewSources = 0;
    let unverifiedSources = 0;
    for (const s of activeTemplate.sources) {
      const tier = normalizeVerificationTier(s.verification);
      if (tier === 'needs_review') needsReviewSources++;
      if (tier === 'unverified') unverifiedSources++;
    }

    return {
      missingRequired,
      unresolvedTokens: Array.from(tokenMatches),
      needsReviewSources,
      unverifiedSources,
      hasClient: Boolean(joinedClientName),
      hasOpponent: Boolean(joinedOpponentName),
    };
  }, [activeTemplate, values, renderedParagraphs, joinedClientName, joinedOpponentName]);

  const moveParagraph = (idx: number, dir: -1 | 1) => {
    const next = [...paragraphs];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setParagraphs(next);
    dirtyRef.current = true;
  };

  const updateParagraph = (id: string, patch: Partial<LibraryParagraph>) => {
    setParagraphs((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    dirtyRef.current = true;
  };

  const addParagraph = () => {
    setParagraphs((prev) => [
      ...prev,
      { id: uid('lp'), heading: 'فقرة جديدة', body: '', role: 'custom' },
    ]);
    dirtyRef.current = true;
  };

  const requestRemoveParagraph = (p: LibraryParagraph) => {
    if (p.role === 'core_warn') {
      setPendingDeleteParagraph(p);
      return;
    }
    setParagraphs((prev) => prev.filter((item) => item.id !== p.id));
    dirtyRef.current = true;
  };

  const confirmRemoveCoreParagraph = () => {
    if (!pendingDeleteParagraph) return;
    setParagraphs((prev) => prev.filter((item) => item.id !== pendingDeleteParagraph.id));
    setDeletedCoreHeadings((prev) =>
      prev.includes(pendingDeleteParagraph.heading)
        ? prev
        : [...prev, pendingDeleteParagraph.heading],
    );
    setPendingDeleteParagraph(null);
    dirtyRef.current = true;
    onNotify('تم حذف الفقرة الأساسية وسُجّل التنبيه في تبويب المراجعة الختامية.');
  };

  const insertSnippet = (tpl: ExperienceTemplate) => {
    setParagraphs((prev) => [
      ...prev,
      { id: uid('lp'), heading: tpl.title, body: tpl.bodyRedacted, role: 'custom' },
    ]);
    dirtyRef.current = true;
    onNotify(`أُدرجت فقرة «${tpl.title}» من مكتبتك الخاصة.`);
  };

  const restoreOriginalText = () => {
    if (!activeTemplate) return;
    if (importedOriginalText) {
      setParagraphs(splitImportedTextIntoParagraphs(importedOriginalText));
      setDeletedCoreHeadings([]);
      dirtyRef.current = true;
      onNotify('تمت استعادة النص الأصلي المستورد كما أُدخل تماماً.');
      return;
    }
    setParagraphs(activeTemplate.defaultParagraphs.map((p) => ({ ...p, id: uid('lp') })));
    setDeletedCoreHeadings([]);
    dirtyRef.current = true;
    onNotify('تمت إعادة فقرات النموذج الأصلية.');
  };

  const handlePrint = async () => {
    const prevMode = mode;
    if (prevMode !== 'preview') {
      setMode('preview');
      await new Promise((r) => setTimeout(r, 180));
    }
    try {
      const outcome = await printOrShareElement({
        node: printSheetRef.current,
        filename: `${sanitizeFileName(docTitle || activeTemplate?.title || 'ala-mizan-claim')}.png`,
        title: docTitle || activeTemplate?.title || 'نموذج دعوى A4',
      });
      if (outcome === 'shared') {
        onNotify('تم تجهيز الورقة A4 — اختر الطباعة أو الحفظ أو المشاركة من قائمة الهاتف.');
      }
    } catch {
      onNotify('تعذّر تجهيز الورقة — يمكنك المحاولة مجدداً من وضع معاينة A4.', 'error');
    }
  };

  const handleExportWhitePng = async () => {
    if (!activeTemplate || isExportingPng) return;
    setIsExportingPng(true);
    const prevMode = mode;
    try {
      if (prevMode !== 'preview') {
        setMode('preview');
        await new Promise((r) => setTimeout(r, 180));
      }
      if ('fonts' in document && document.fonts?.ready) {
        await document.fonts.ready;
      }
      const node = printSheetRef.current;
      if (!node) {
        throw new Error('sheet_not_mounted');
      }
      const dataUrl = await toPng(node, {
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        cacheBust: true,
        skipAutoScale: true,
        filter: (el) => !(el instanceof HTMLElement && el.dataset.exportHidden === 'true'),
      });
      const outcome = await exportDataUrlFile({
        filename: `${sanitizeFileName(docTitle || activeTemplate.title)}.png`,
        dataUrl,
        title: docTitle || activeTemplate.title,
      });
      onNotify(
        outcome === 'shared'
          ? 'تم تجهيز صورة PNG البيضاء — اختر الحفظ أو المشاركة من قائمة الهاتف.'
          : 'تم تصدير صورة PNG بيضاء نظيفة بنجاح.',
      );
    } catch {
      onNotify('تعذّر تصدير صورة PNG — جرّب من معاينة A4 أو استخدم طباعة PDF.', 'error');
    } finally {
      setIsExportingPng(false);
    }
  };

  const updateParty = (
    list: 'clients' | 'opponents',
    id: string,
    patch: Partial<PartyEntry>,
  ) => {
    const setter = list === 'clients' ? setClients : setOpponents;
    setter((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    dirtyRef.current = true;
  };

  const addParty = (list: 'clients' | 'opponents') => {
    const setter = list === 'clients' ? setClients : setOpponents;
    setter((prev) => [
      ...prev,
      {
        id: uid(list === 'clients' ? 'cl' : 'op'),
        name: '',
        capacity: list === 'clients' ? 'مدعٍ / طالب' : 'مدعى عليه',
        address: '',
      },
    ]);
    dirtyRef.current = true;
  };

  const removeParty = (list: 'clients' | 'opponents', id: string) => {
    const setter = list === 'clients' ? setClients : setOpponents;
    setter((prev) => (prev.length <= 1 ? prev : prev.filter((p) => p.id !== id)));
    dirtyRef.current = true;
  };

  const activeGoal =
    PROBLEM_FINDER_GOALS.find((g) => g.id === selectedGoalId) || PROBLEM_FINDER_GOALS[0];

  // ─────────────────── Pre-Open Info Card Modal ───────────────────
  const renderPreOpenModal = () => {
    if (!pendingPreviewItem) return null;
    const tier = normalizeVerificationTier(pendingPreviewItem.verification);
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="بطاقة معلومات النموذج قبل الفتح"
        className="no-print fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={() => setPendingPreviewItem(null)}
      >
        <div
          className="w-full max-w-2xl max-h-[88vh] overflow-y-auto gold-surface-card rounded-2xl border border-[#D4AF37]/45 p-5 sm:p-6 space-y-4 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] text-[#C8BFA8]">
                {LIBRARY_CATEGORY_LABELS[pendingPreviewItem.category]} · {pendingPreviewItem.docKind}
                {pendingPreviewItem.stage ? ` · ${pendingPreviewItem.stage}` : ''}
              </p>
              <h2 className="font-display text-2xl gold-text-foil leading-snug">
                {pendingPreviewItem.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setPendingPreviewItem(null)}
              aria-label="إغلاق البطاقة"
              className="w-10 h-10 rounded-xl border border-[#D4AF37]/25 flex items-center justify-center text-[#C8BFA8] hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-[#E5DFD2] leading-relaxed">{pendingPreviewItem.summary}</p>

          <div className="grid sm:grid-cols-2 gap-3 text-xs border-y border-[#D4AF37]/15 py-3">
            <div>
              <span className="text-[#9E9788] block">الجهة المختصة</span>
              <span className="text-[#F7F3E8] font-semibold">
                {pendingPreviewItem.authority || 'تُراجع حسب الاختصاص'}
              </span>
            </div>
            <div>
              <span className="text-[#9E9788] block">حالة المحتوى وآخر مراجعة</span>
              <span className="text-[#F7F3E8] font-semibold">
                {pendingPreviewItem.contentStatus === 'indexed_pending'
                  ? 'صيغة مفهرسة — محرر حر'
                  : 'نموذج عميق مراجَع'}
                {pendingPreviewItem.lastReviewedAt ? ` · ${pendingPreviewItem.lastReviewedAt}` : ''}
              </span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-[#9E9788] block">درجة التحقق القانوني</span>
              <span
                className={`inline-flex items-center gap-1.5 font-bold mt-0.5 ${VERIFICATION_TIER_COLOR[tier]}`}
              >
                {verificationIcon(tier)}
                {VERIFICATION_TIER_LABELS[tier]}
              </span>
              <p className="text-[11px] text-[#C8BFA8] mt-0.5">{VERIFICATION_TIER_DESC[tier]}</p>
            </div>
          </div>

          {pendingPreviewItem.reviewNote && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-100 flex items-start gap-2 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>{pendingPreviewItem.reviewNote}</span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <h3 className="font-bold text-[#F5D982]">شروط التقديم</h3>
              <ul className="list-disc pr-4 space-y-1 text-[#D8D1C2] leading-relaxed">
                {pendingPreviewItem.prerequisites.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-bold text-[#F5D982]">المستندات اللازمة</h3>
              <ul className="list-disc pr-4 space-y-1 text-[#D8D1C2] leading-relaxed">
                {pendingPreviewItem.requiredDocs.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {pendingPreviewItem.supportingDocs && pendingPreviewItem.supportingDocs.length > 0 && (
            <div className="space-y-1 text-xs">
              <h3 className="font-bold text-[#F5D982]">مستندات مؤيدة إضافية</h3>
              <ul className="list-disc pr-4 space-y-1 text-[#D8D1C2]">
                {pendingPreviewItem.supportingDocs.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {pendingPreviewItem.specialConditions && pendingPreviewItem.specialConditions.length > 0 && (
            <div className="space-y-1 text-xs">
              <h3 className="font-bold text-[#F5D982]">تنبيهات خاصة</h3>
              <ul className="list-disc pr-4 space-y-1 text-[#D8D1C2]">
                {pendingPreviewItem.specialConditions.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-1.5 text-xs">
            <h3 className="font-bold text-[#F5D982]">المصادر وحالة التحقق</h3>
            <div className="space-y-1.5">
              {pendingPreviewItem.sources.map((src, i) => {
                const sTier = normalizeVerificationTier(src.verification);
                return (
                  <div
                    key={i}
                    className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/15 px-3 py-2 flex flex-col gap-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F7F3E8]">{src.label}</span>
                      <span className={`inline-flex items-center gap-1 shrink-0 ${VERIFICATION_TIER_COLOR[sTier]}`}>
                        {verificationIcon(sTier)}
                        {VERIFICATION_TIER_LABELS[sTier]}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#BEB7A8]">
                      {CITATION_KIND_LABELS[src.citationKind]} · {src.ref}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#D4AF37]/15">
            <button
              type="button"
              onClick={() => setPendingPreviewItem(null)}
              className="rounded-xl border border-[#D4AF37]/30 px-4 py-2.5 text-xs font-semibold text-[#C8BFA8] hover:text-white min-h-[44px]"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => openTemplateFresh(pendingPreviewItem, '', true)}
              className="gold-btn-metallic rounded-xl px-5 py-2.5 text-xs font-bold min-h-[44px]"
            >
              فتح في المحرر
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ─────────────────── Delete Core Paragraph Warning Modal ───────────────────
  const renderDeleteCoreModal = () => {
    if (!pendingDeleteParagraph) return null;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تأكيد حذف فقرة أساسية"
        className="no-print fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={() => setPendingDeleteParagraph(null)}
      >
        <div
          className="w-full max-w-md gold-surface-card rounded-2xl border border-amber-500/50 p-5 space-y-4 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-display text-xl text-amber-200">
                حذف فقرة أساسية: {pendingDeleteParagraph.heading}
              </h3>
              <p className="text-xs text-[#E5DFD2] leading-relaxed">
                {pendingDeleteParagraph.warnText ||
                  'هذه فقرة أساسية في البناء القانوني للصحيفة أو المذكرة. يمكنك حذفها إن كانت لا تناسب الواقعة، وسيظهر لك تنبيه عنها في المراجعة الختامية قبل التصدير.'}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingDeleteParagraph(null)}
              className="rounded-xl border border-[#D4AF37]/30 px-4 py-2 text-xs text-[#C8BFA8] min-h-[44px]"
            >
              إبقاء الفقرة
            </button>
            <button
              type="button"
              onClick={confirmRemoveCoreParagraph}
              className="rounded-xl bg-red-600 hover:bg-red-500 px-4 py-2 text-xs font-bold text-white min-h-[44px]"
            >
              نعم، احذفها
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ─────────────────── Workspace View (Selected Template) ───────────────────
  if (activeTemplate) {
    const activeTier = normalizeVerificationTier(activeTemplate.verification);
    return (
      <div className="space-y-6 pb-10">
        {renderDeleteCoreModal()}

        {/* Top Editor Chrome */}
        <div className="no-print space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                if (dirtyRef.current) persistDraft(false);
                setActiveTemplate(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F0CB68] hover:text-[#F8E39A] min-h-[44px]"
            >
              <ArrowRight className="w-4 h-4" />
              <span>
                {activeCategoryView
                  ? `العودة لقائمة ${LIBRARY_CATEGORY_LABELS[activeCategoryView]}`
                  : 'العودة لنماذج الدعاوى'}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {lastAutosavedAt && (
                <span className="text-[11px] text-[#B8B1A1] tabular-nums-ar">
                  حُفظت تلقائياً{' '}
                  {new Date(lastAutosavedAt).toLocaleTimeString('ar-EG', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
              {mode === 'preview' && (
                <div className="inline-flex items-center rounded-xl bg-[#111116] border border-[#D4AF37]/25 p-1">
                  <button
                    type="button"
                    onClick={() => setBlankSheetMode(true)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors min-h-[34px] whitespace-nowrap ${
                      blankSheetMode
                        ? 'bg-[#D4AF37]/25 text-[#F8E39A]'
                        : 'text-[#B8B1A1] hover:text-white'
                    }`}
                  >
                    فاضية جاهزة
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlankSheetMode(false)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors min-h-[34px] whitespace-nowrap ${
                      !blankSheetMode
                        ? 'bg-[#D4AF37]/25 text-[#F8E39A]'
                        : 'text-[#B8B1A1] hover:text-white'
                    }`}
                  >
                    مملوءة ببياناتي
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  if (mode === 'preview') {
                    setBlankSheetMode(false);
                    setMode('edit');
                    setEditorTab('edit');
                  } else {
                    setMode('preview');
                  }
                }}
                className={
                  mode === 'preview'
                    ? 'gold-btn-metallic inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold min-h-[44px] whitespace-nowrap'
                    : 'inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 px-3.5 py-2 text-xs font-semibold text-[#F7F3E8] hover:bg-white/5 min-h-[44px] whitespace-nowrap'
                }
              >
                {mode === 'edit' ? <Eye className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                <span>{mode === 'edit' ? 'معاينة A4' : 'تعديل وملء البيانات'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingPreviewItem(activeTemplate)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/25 px-3 py-2 text-xs font-semibold text-[#D8D1C2] hover:bg-white/5 min-h-[44px] whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>بطاقة القانون</span>
              </button>
              {mode === 'edit' && (
                <button
                  type="button"
                  onClick={() => persistDraft(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 px-3.5 py-2 text-xs font-semibold text-[#F5D982] hover:bg-[#D4AF37]/10 min-h-[44px] whitespace-nowrap"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExportWhitePng}
                disabled={isExportingPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#191710] px-3.5 py-2 text-xs font-semibold text-[#F8E39A] hover:bg-[#262216] disabled:opacity-60 min-h-[44px] whitespace-nowrap"
              >
                {isExportingPng ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>تنزيل PNG</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className={
                  mode === 'preview'
                    ? 'inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/50 bg-[#181611] px-4 py-2 text-xs font-bold text-[#F5D982] hover:bg-[#242016] min-h-[44px] whitespace-nowrap'
                    : 'gold-btn-metallic inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold min-h-[44px] whitespace-nowrap'
                }
              >
                <Printer className="w-4 h-4" />
                <span>{blankSheetMode && mode === 'preview' ? 'طباعة / PDF فاضي' : 'طباعة / PDF'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl gold-text-foil leading-snug">
              {activeTemplate.title}
            </h1>
            <p className="text-xs text-[#C8BFA8]">
              {LIBRARY_CATEGORY_LABELS[activeTemplate.category]} · {activeTemplate.docKind}
              {activeTemplate.stage ? ` · ${activeTemplate.stage}` : ''} ·{' '}
              <span className={`inline-flex items-center gap-1 ${VERIFICATION_TIER_COLOR[activeTier]}`}>
                {VERIFICATION_TIER_LABELS[activeTier]}
              </span>
            </p>
            {activeTemplate.reviewNote && (
              <div className="mt-2 rounded-xl border border-amber-500/35 bg-amber-950/35 px-4 py-2.5 text-xs text-amber-100 flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>{activeTemplate.reviewNote}</span>
              </div>
            )}
          </div>

          {mode === 'edit' && (
            <div className="flex flex-wrap gap-2 border-b border-[#D4AF37]/20 pb-3">
              {[
                { id: 'edit' as const, label: 'البيانات والفقرات', icon: <Edit3 className="w-4 h-4" /> },
                { id: 'card' as const, label: 'البطاقة القانونية والمصادر', icon: <BookOpen className="w-4 h-4" /> },
                { id: 'checker' as const, label: 'الفاحص الإجرائي', icon: <ShieldCheck className="w-4 h-4" /> },
                {
                  id: 'review' as const,
                  label: `المراجعة الختامية${reviewReport.missingRequired.length + deletedCoreHeadings.length > 0 ? ` (${reviewReport.missingRequired.length + deletedCoreHeadings.length})` : ''}`,
                  icon: <ClipboardCheck className="w-4 h-4" />,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setEditorTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold min-h-[44px] transition-colors ${
                    editorTab === t.id
                      ? 'bg-[#D4AF37]/20 text-[#F8E39A] border border-[#D4AF37]/50'
                      : 'text-[#B8B1A1] border border-transparent hover:text-[#F7F3E8] hover:bg-white/[0.04]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* EDIT MODE */}
        {mode === 'edit' && editorTab === 'edit' && (
          <div className="no-print grid lg:grid-cols-12 gap-5 items-start">
            {/* Case Link, Parties & Output Controls */}
            <section className="lg:col-span-5 gold-surface-card rounded-2xl p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl text-[#F5D982]">البيانات الذكية والإخراج</h2>
                <p className="text-[11px] text-[#BEB7A8]">
                  اربط بقضية لملء كل الموكلين والخصوم تلقائياً، وتحكم في الترويسة والتوقيع وعبارة الافتتاح.
                </p>
              </div>
              <div className="gold-hairline" />

              <div className="space-y-1.5">
                <label className="text-xs text-[#C8BFA8] block">ربط بقضية (اختياري)</label>
                <select
                  value={selectedCaseId}
                  onChange={(e) => handleLinkCaseChange(e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                >
                  <option value="">بدون ربط بقضية</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.caseNumber}/{c.caseYear} — {c.courtName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#C8BFA8] block">عنوان المستند</label>
                <input
                  value={docTitle}
                  onChange={(e) => {
                    setDocTitle(e.target.value);
                    dirtyRef.current = true;
                  }}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </div>

              {/* Output Customization Controls */}
              <div className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/20 p-3.5 space-y-3">
                <p className="text-[11px] font-bold text-[#F0CB68]">التحكم في الترويسة والتوقيع والعبارات الثابتة</p>
                <label className="flex items-center gap-2.5 text-xs text-[#F7F3E8] cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={showLetterhead}
                    onChange={(e) => {
                      setShowLetterhead(e.target.checked);
                      dirtyRef.current = true;
                    }}
                    className="w-4 h-4 accent-[#D4AF37]"
                  />
                  <span>إظهار ترويسة المكتب واسم المحامي في أعلى الورقة</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-[#F7F3E8] cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={showSignature}
                    onChange={(e) => {
                      setShowSignature(e.target.checked);
                      dirtyRef.current = true;
                    }}
                    className="w-4 h-4 accent-[#D4AF37]"
                  />
                  <span>إظهار خانة التوقيع في ذيل الورقة</span>
                </label>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] text-[#C8BFA8]">عبارة الافتتاح الديباجية</label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setOpeningPhrase('');
                          dirtyRef.current = true;
                        }}
                        className="text-[11px] text-amber-300 hover:underline"
                      >
                        إفراغ / حذف
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpeningPhrase('بناءً على طلب');
                          dirtyRef.current = true;
                        }}
                        className="text-[11px] text-[#F0CB68] hover:underline"
                      >
                        الافتراضي
                      </button>
                    </div>
                  </div>
                  <input
                    value={openingPhrase}
                    onChange={(e) => {
                      setOpeningPhrase(e.target.value);
                      dirtyRef.current = true;
                    }}
                    placeholder="اتركه فارغاً لحذف العبارة أو اكتب صياغتك"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                  />
                </div>
              </div>

              {/* Court & Case Number */}
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={courtName}
                  onChange={(e) => {
                    setCourtName(e.target.value);
                    dirtyRef.current = true;
                  }}
                  placeholder="المحكمة / الجهة"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[44px]"
                />
                <input
                  value={circuit}
                  onChange={(e) => {
                    setCircuit(e.target.value);
                    dirtyRef.current = true;
                  }}
                  placeholder="الدائرة"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[44px]"
                />
                <input
                  value={caseNumber}
                  onChange={(e) => {
                    setCaseNumber(e.target.value);
                    dirtyRef.current = true;
                  }}
                  placeholder="رقم القضية"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
                <input
                  value={caseYear}
                  onChange={(e) => {
                    setCaseYear(e.target.value);
                    dirtyRef.current = true;
                  }}
                  placeholder="السنة"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </div>

              {/* Multi-party Clients */}
              <div className="space-y-2.5 pt-2 border-t border-[#D4AF37]/15">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-[#F0CB68] inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>الموكلون / مقدمو الطلب ({clients.length})</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => addParty('clients')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F5D982] hover:text-white min-h-[36px] px-2"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة موكل</span>
                  </button>
                </div>
                {clients.map((cl, i) => (
                  <div key={cl.id} className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/15 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#BEB7A8]">موكل #{i + 1}</span>
                      {clients.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeParty('clients', cl.id)}
                          aria-label="حذف الموكل"
                          className="text-red-300 hover:text-red-200 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={cl.name}
                        onChange={(e) => updateParty('clients', cl.id, { name: e.target.value })}
                        placeholder="اسم الموكل"
                        className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                      />
                      <input
                        value={cl.capacity}
                        onChange={(e) => updateParty('clients', cl.id, { capacity: e.target.value })}
                        placeholder="الصفة"
                        className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                      />
                      <input
                        value={cl.address}
                        onChange={(e) => updateParty('clients', cl.id, { address: e.target.value })}
                        placeholder="العنوان"
                        className="col-span-2 bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Multi-party Opponents */}
              <div className="space-y-2.5 pt-2 border-t border-[#D4AF37]/15">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-[#F0CB68] inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>الخصوم / المعلن إليهم ({opponents.length})</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => addParty('opponents')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F5D982] hover:text-white min-h-[36px] px-2"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة خصم</span>
                  </button>
                </div>
                {opponents.map((op, i) => (
                  <div key={op.id} className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/15 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#BEB7A8]">خصم #{i + 1}</span>
                      {opponents.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeParty('opponents', op.id)}
                          aria-label="حذف الخصم"
                          className="text-red-300 hover:text-red-200 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={op.name}
                        onChange={(e) => updateParty('opponents', op.id, { name: e.target.value })}
                        placeholder="اسم الخصم"
                        className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                      />
                      <input
                        value={op.capacity}
                        onChange={(e) => updateParty('opponents', op.id, { capacity: e.target.value })}
                        placeholder="الصفة"
                        className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                      />
                      <input
                        value={op.address}
                        onChange={(e) => updateParty('opponents', op.id, { address: e.target.value })}
                        placeholder="العنوان"
                        className="col-span-2 bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Dynamic Fields */}
              <div className="space-y-2.5 pt-2 border-t border-[#D4AF37]/15">
                <p className="text-[11px] font-semibold text-[#F0CB68]">بيانات هذا النموذج فقط</p>
                {activeTemplate.dynamicFields.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <label className="text-xs text-[#C8BFA8] block">
                      {f.label}
                      {f.required ? ' *' : ''}
                    </label>
                    {f.type === 'textarea' ? (
                      <textarea
                        rows={3}
                        value={values[f.key] || ''}
                        onChange={(e) => {
                          setValues((prev) => ({ ...prev, [f.key]: e.target.value }));
                          dirtyRef.current = true;
                        }}
                        placeholder={f.placeholder || ''}
                        className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8]"
                      />
                    ) : (
                      <input
                        type={f.type === 'date' ? 'date' : 'text'}
                        value={values[f.key] || ''}
                        onChange={(e) => {
                          setValues((prev) => ({ ...prev, [f.key]: e.target.value }));
                          dirtyRef.current = true;
                        }}
                        placeholder={f.placeholder || ''}
                        className={`w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[44px] ${
                          f.type === 'date' || f.type === 'number' ? 'tabular-nums-ar' : ''
                        }`}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Editable Paragraphs */}
            <section className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl text-[#F7F3E8]">الفقرات القابلة للتحرير الكامل</h2>
                  <p className="text-[11px] text-[#BEB7A8]">
                    عدّل أو أعد ترتيب الفقرات بحرية؛ أي حقل فارغ يبقى بين قوسين واضحين دون تخمين.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={restoreOriginalText}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#D4AF37]/25 px-3 py-2 text-xs text-[#C8BFA8] hover:text-[#F7F3E8] min-h-[44px]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{importedOriginalText ? 'استعادة النص الأصلي المستورد' : 'إعادة الأصل'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={addParagraph}
                    className="gold-btn-metallic inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold min-h-[44px]"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    <span>إضافة فقرة</span>
                  </button>
                </div>
              </div>

              {experienceTemplates.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#111116] border border-[#D4AF37]/15 px-3.5 py-2.5">
                  <span className="text-[11px] text-[#F0CB68] shrink-0">إدراج من مكتبتك الخاصة:</span>
                  {experienceTemplates.slice(0, 5).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => insertSnippet(tpl)}
                      className="rounded-lg bg-[#0B0B0D] border border-[#D4AF37]/25 px-2.5 py-1.5 text-[11px] text-[#F7F3E8] hover:border-[#D4AF37]/60 min-h-[38px]"
                    >
                      + {tpl.title}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                {paragraphs.map((p, idx) => (
                  <div key={p.id} className="gold-surface-card rounded-2xl p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={p.heading}
                        onChange={(e) => updateParagraph(p.id, { heading: e.target.value })}
                        placeholder="عنوان الفقرة"
                        className="flex-1 min-w-[160px] bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs font-bold text-[#F5D982] min-h-[42px]"
                      />
                      <span className={`text-[11px] shrink-0 ${roleColorFor(p.role)}`}>
                        {roleLabelFor(p.role)}
                      </span>
                      <button
                        type="button"
                        onClick={() => moveParagraph(idx, -1)}
                        disabled={idx === 0}
                        aria-label="تحريك لأعلى"
                        className="w-10 h-10 rounded-lg border border-[#D4AF37]/20 flex items-center justify-center text-[#C8BFA8] hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveParagraph(idx, 1)}
                        disabled={idx === paragraphs.length - 1}
                        aria-label="تحريك لأسفل"
                        className="w-10 h-10 rounded-lg border border-[#D4AF37]/20 flex items-center justify-center text-[#C8BFA8] hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => requestRemoveParagraph(p)}
                        disabled={paragraphs.length <= 1}
                        aria-label="حذف الفقرة"
                        className="w-10 h-10 rounded-lg border border-red-500/25 flex items-center justify-center text-red-300 hover:bg-red-950/40 disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={p.body}
                      onChange={(e) => updateParagraph(p.id, { body: e.target.value })}
                      className="w-full bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] leading-relaxed"
                    />
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* LEGAL CARD TAB */}
        {mode === 'edit' && editorTab === 'card' && (
          <div className="no-print grid md:grid-cols-2 gap-5">
            <section className="gold-surface-card rounded-2xl p-5 space-y-3 md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl text-[#F5D982]">بطاقة التحقق والاختصاص</h2>
                <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${VERIFICATION_TIER_COLOR[activeTier]}`}>
                  {verificationIcon(activeTier)}
                  {VERIFICATION_TIER_LABELS[activeTier]}
                </span>
              </div>
              <div className="gold-hairline" />
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[#9E9788] block">الجهة المختصة</span>
                  <span className="text-[#F7F3E8] font-semibold">
                    {activeTemplate.authority || 'تُحدد حسب الاختصاص'}
                  </span>
                </div>
                <div>
                  <span className="text-[#9E9788] block">المرحلة الإجرائية</span>
                  <span className="text-[#F7F3E8] font-semibold">
                    {activeTemplate.stage || 'أول درجة'}
                  </span>
                </div>
                <div>
                  <span className="text-[#9E9788] block">آخر مراجعة</span>
                  <span className="text-[#F7F3E8] font-semibold">
                    {activeTemplate.lastReviewedAt || 'غير محدد'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-[#C8BFA8]">{VERIFICATION_TIER_DESC[activeTier]}</p>
            </section>

            <section className="gold-surface-card rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-xl text-[#F5D982]">شروط ومتطلبات الاستخدام</h2>
              <div className="gold-hairline" />
              <ul className="space-y-2 text-sm text-[#F7F3E8] leading-relaxed list-disc pr-5">
                {activeTemplate.prerequisites.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>

            <section className="gold-surface-card rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-xl text-[#F5D982]">المستندات اللازمة</h2>
              <div className="gold-hairline" />
              <ul className="space-y-2 text-sm text-[#F7F3E8] leading-relaxed list-disc pr-5">
                {activeTemplate.requiredDocs.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
              {activeTemplate.supportingDocs && activeTemplate.supportingDocs.length > 0 && (
                <div className="pt-2 border-t border-[#D4AF37]/12 space-y-1.5">
                  <p className="text-xs font-bold text-[#F0CB68]">مستندات مؤيدة إضافية</p>
                  <ul className="space-y-1 text-xs text-[#D8D1C2] list-disc pr-5">
                    {activeTemplate.supportingDocs.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="gold-surface-card rounded-2xl p-5 space-y-3 md:col-span-2">
              <h2 className="font-display text-xl text-[#F5D982]">الأخطاء القاتلة وآثارها القانونية الأربعة</h2>
              <div className="gold-hairline" />
              <div className="grid md:grid-cols-2 gap-3">
                {activeTemplate.fatalErrors.map((err, i) => {
                  const meta = LEGAL_OUTCOME_META[err.outcome];
                  const eTier = normalizeVerificationTier(err.verification);
                  return (
                    <div key={i} className={`rounded-xl border p-4 space-y-2 ${meta.toneClass}`}>
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="inline-flex items-center gap-1.5">
                          {outcomeIcon(err.outcome)}
                          {meta.label}
                        </span>
                        <span className={VERIFICATION_TIER_COLOR[eTier]}>
                          {VERIFICATION_TIER_LABELS[eTier]}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed">{err.text}</p>
                      <p className="text-[11px] opacity-85">
                        {CITATION_KIND_LABELS[err.citationKind]}: {err.source}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="gold-surface-card rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-xl text-[#F5D982]">الدفوع والطلبات المرتبطة</h2>
              <div className="gold-hairline" />
              <ul className="space-y-2 text-sm text-[#F7F3E8] leading-relaxed list-disc pr-5">
                {activeTemplate.relatedDefenses.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </section>

            <section className="gold-surface-card rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-xl text-[#F5D982]">المصادر التشريعية والقضائية</h2>
              <div className="gold-hairline" />
              <div className="space-y-3">
                {activeTemplate.sources.map((src, i) => {
                  const sTier = normalizeVerificationTier(src.verification);
                  return (
                    <div
                      key={i}
                      className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/15 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F7F3E8]">{src.label}</span>
                        <span
                          className={`shrink-0 inline-flex items-center gap-1 font-medium ${VERIFICATION_TIER_COLOR[sTier]}`}
                        >
                          {verificationIcon(sTier)}
                          {VERIFICATION_TIER_LABELS[sTier]}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#C8BFA8] leading-relaxed">
                        {CITATION_KIND_LABELS[src.citationKind]} · {src.ref}
                        {src.date ? ` · (${src.date})` : ''}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* EMBEDDED PROCEDURAL CHECKER TAB */}
        {mode === 'edit' && editorTab === 'checker' && (
          <div className="no-print">
            <PreFilingGateCard
              initialInput={checkerInput}
              contextLabel={`فحص إرشادي مرتبط بـ: ${activeTemplate.title}`}
            />
          </div>
        )}

        {/* FINAL PRE-EXPORT REVIEW TAB */}
        {mode === 'edit' && editorTab === 'review' && (
          <div className="no-print space-y-4">
            <section className="gold-surface-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl text-[#F5D982]">المراجعة الختامية قبل التصدير</h2>
                <p className="text-xs text-[#C8BFA8]">
                  فحص غير حاجب يساعدك على رصد أي حقول ناقصة أو فقرات أساسية محذوفة أو مصادر غير متحققة قبل الطباعة أو التصدير.
                </p>
              </div>
              <div className="gold-hairline" />

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/20 p-4 space-y-1">
                  <p className="text-[#BEB7A8]">أطراف المحرر</p>
                  <p className="font-bold text-[#F7F3E8]">
                    {reviewReport.hasClient ? `✓ الموكلون (${clients.filter((c) => c.name.trim()).length})` : '⚠ لم يُكتب اسم الموكل'}
                  </p>
                  <p className="font-bold text-[#F7F3E8]">
                    {reviewReport.hasOpponent ? `✓ الخصوم (${opponents.filter((o) => o.name.trim()).length})` : '⚠ لم يُكتب اسم الخصم'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/20 p-4 space-y-1">
                  <p className="text-[#BEB7A8]">خيارات الإخراج</p>
                  <p className="text-[#F7F3E8]">
                    الترويسة واسم المحامي: <strong>{showLetterhead ? 'ظاهرة' : 'مخفية'}</strong>
                  </p>
                  <p className="text-[#F7F3E8]">
                    خانة التوقيع: <strong>{showSignature ? 'ظاهرة' : 'مخفية'}</strong>
                  </p>
                  <p className="text-[#F7F3E8]">
                    عبارة الافتتاح: <strong>{openingPhrase.trim() ? openingPhrase : 'محذوفة'}</strong>
                  </p>
                </div>

                <div className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/20 p-4 space-y-1">
                  <p className="text-[#BEB7A8]">مصادر تحتاج انتباهك</p>
                  <p className="text-amber-300 font-semibold">
                    يحتاج مراجعة: {reviewReport.needsReviewSources}
                  </p>
                  <p className="text-neutral-300 font-semibold">
                    غير متحقق: {reviewReport.unverifiedSources}
                  </p>
                </div>
              </div>

              {reviewReport.missingRequired.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>حقول مطلوبة لم تُملأ بعد ({reviewReport.missingRequired.length}):</span>
                  </p>
                  <p className="text-amber-100 leading-relaxed">
                    {reviewReport.missingRequired.join(' · ')}
                  </p>
                </div>
              )}

              {deletedCoreHeadings.length > 0 && (
                <div className="rounded-xl border border-red-500/35 bg-red-950/30 p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-red-200 flex items-center gap-1.5">
                    <AlertOctagon className="w-4 h-4 shrink-0" />
                    <span>فقرات أساسية تم حذفها ({deletedCoreHeadings.length}):</span>
                  </p>
                  <p className="text-red-100 leading-relaxed">
                    {deletedCoreHeadings.join(' · ')}
                  </p>
                </div>
              )}

              {reviewReport.unresolvedTokens.length > 0 && (
                <div className="rounded-xl border border-[#D4AF37]/30 bg-[#141310] p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-[#F5D982]">
                    عناصر بين أقواس ما زالت فارغة داخل النص ({reviewReport.unresolvedTokens.length}):
                  </p>
                  <p className="text-[#D8D1C2] leading-relaxed">
                    {reviewReport.unresolvedTokens.slice(0, 12).join(' · ')}
                    {reviewReport.unresolvedTokens.length > 12 ? ' ...' : ''}
                  </p>
                </div>
              )}

              {reviewReport.missingRequired.length === 0 &&
                deletedCoreHeadings.length === 0 &&
                reviewReport.unresolvedTokens.length === 0 && (
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-4 text-xs text-emerald-100 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>لا توجد حقول فارغة أو فقرات أساسية محذوفة — المستند جاهز للمعاينة والتصدير.</span>
                  </div>
                )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#D4AF37]/15">
                <button
                  type="button"
                  onClick={() => setMode('preview')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 px-4 py-2.5 text-xs font-semibold text-[#F7F3E8] hover:bg-white/5 min-h-[44px]"
                >
                  <Eye className="w-4 h-4" />
                  <span>معاينة A4</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportWhitePng}
                  disabled={isExportingPng}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#191710] px-4 py-2.5 text-xs font-semibold text-[#F8E39A] hover:bg-[#262216] min-h-[44px]"
                >
                  {isExportingPng ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>تصدير صورة PNG بيضاء</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="gold-btn-metallic inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold min-h-[44px]"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة / PDF</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* PURE WHITE A4 PRINT & PNG SHEET (Ready-to-Print Blank or Filled) */}
        <div
          ref={printSheetRef}
          className={
            mode === 'preview'
              ? 'print-only-sheet bg-white text-[#111] mx-auto w-full max-w-[210mm] min-h-[297mm] p-[14mm] sm:p-[18mm] shadow-2xl rounded-lg border border-neutral-300 space-y-6 flex flex-col justify-between'
              : 'hidden print:flex print:flex-col print:justify-between print-only-sheet bg-white text-[#111] p-[14mm] space-y-6'
          }
        >
          <div className="space-y-6">
            {/* Top Sheet Header: Right = Court/Case Meta, Top-Left = Office / Lawyer / Signature Box */}
            <header className="border-b-2 border-[#111] pb-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                {/* Right side in RTL: Court & Case details */}
                <div className="space-y-1.5 text-xs text-neutral-900 min-w-[180px]">
                  <p className="font-semibold">
                    محكمة:{' '}
                    <span className="font-normal">
                      {!blankSheetMode && courtName ? courtName : '..............................'}
                    </span>
                  </p>
                  <p className="font-semibold">
                    الدائرة:{' '}
                    <span className="font-normal">
                      {!blankSheetMode && circuit ? circuit : '............................'}
                    </span>
                  </p>
                  <p className="font-semibold tabular-nums-ar">
                    رقم القضية:{' '}
                    <span className="font-normal">
                      {!blankSheetMode && caseNumber
                        ? `${caseNumber} لسنة ${caseYear || '20..'}`
                        : '.......... لسنة 20..'}
                    </span>
                  </p>
                </div>

                {/* Top-Left corner in RTL: Lawyer Name, Office & Signature Space */}
                {showLetterhead && (
                  <div className="text-center border border-dashed border-neutral-400 rounded-md px-4 py-2.5 min-w-[190px] sm:min-w-[220px] space-y-1 text-xs text-[#111]">
                    <p className="font-bold">
                      {!blankSheetMode && lawyerName
                        ? `مكتب الأستاذ / ${lawyerName}`
                        : 'مكتب الأستاذ / .....................'}
                    </p>
                    <p className="text-[11px] text-neutral-700">
                      {!blankSheetMode && profile.barGrade ? profile.barGrade : 'المحامي — قيد ..............'}
                    </p>
                    <p className="text-[11px] text-neutral-600 pt-1 border-t border-neutral-200 mt-1">
                      التوقيع: .......................
                    </p>
                    {!blankSheetMode && (profile.officeAddress || profile.phone) && (
                      <p className="text-[10px] text-neutral-600">
                        {[profile.officeAddress, profile.phone].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="text-center pt-1">
                <h2 className="text-xl sm:text-2xl font-bold text-[#111]">
                  {docTitle || activeTemplate.title}
                </h2>
                {blankSheetMode && (
                  <p
                    data-export-hidden="true"
                    className="print:hidden text-[11px] text-neutral-500 mt-1"
                  >
                    نموذج جاهز للطباعة والكتابة اليدوية — اضغط «تعديل وملء البيانات» لملء الخانات إلكترونياً
                  </p>
                )}
              </div>
            </header>

            {/* Body Paragraphs */}
            <div className="space-y-5 text-[14.5px] leading-[2] text-[#111] whitespace-pre-line">
              {renderedParagraphs.map((p) => (
                <section key={p.id} className="space-y-1.5">
                  {p.heading && (
                    <h3 className="text-sm font-bold underline underline-offset-4">{p.heading}</h3>
                  )}
                  <p className="text-justify">{p.rendered}</p>
                </section>
              ))}
            </div>
          </div>

          <footer className="pt-8 mt-8 border-t border-neutral-300 flex items-end justify-between text-xs text-neutral-800">
            <div>
              <p className="tabular-nums-ar">
                حُرِّرت بتاريخ:{' '}
                {!blankSheetMode ? new Date().toISOString().slice(0, 10) : '.... / .... / 20..'}
              </p>
            </div>
            {showSignature && (
              <div className="text-center min-w-[180px] space-y-6">
                <p className="font-bold">
                  {!blankSheetMode && joinedClientCapacity
                    ? `وكيل ${joinedClientCapacity}`
                    : 'وكيل الطالب / المدعي'}
                </p>
                <p className="border-t border-neutral-500 pt-1">
                  {!blankSheetMode && showLetterhead && lawyerName
                    ? `الأستاذ / ${lawyerName}`
                    : 'الاسم والتوقيع'}
                </p>
              </div>
            )}
          </footer>
        </div>
      </div>
    );
  }

  // ─────────────────── Standalone Claims Library View ───────────────────
  return (
    <div className="space-y-6 pb-8">
      {renderPreOpenModal()}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          {activeCategoryView && catalogTab === 'browse' ? (
            <button
              type="button"
              onClick={() => {
                setActiveCategoryView(null);
                setCategoryFilter('all');
                setSearch('');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#F0CB68] hover:text-[#F8E39A] min-h-[40px]"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى أقسام الدعاوى</span>
            </button>
          ) : (
            onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs text-[#F0CB68] hover:text-[#F8E39A] min-h-[40px]"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للرئيسية</span>
              </button>
            )
          )}
          <h1 className="font-display text-3xl sm:text-4xl gold-text-foil">
            {activeCategoryView && catalogTab === 'browse'
              ? LIBRARY_CATEGORY_LABELS[activeCategoryView]
              : 'نماذج الدعاوى'}
          </h1>
          <p className="text-xs sm:text-sm text-[#C8BFA8] leading-relaxed tabular-nums-ar">
            {activeCategoryView && catalogTab === 'browse'
              ? 'اختر الدعوى لفتحها فوراً كنموذج PDF جاهز، مع خيار الطباعة فاضياً أو التعديل وملء البيانات.'
              : `${ALL_CATALOG_ITEMS.length} نموذجاً وصيغة في 8 أقسام · اختر القسم ثم الدعوى لتفتح لك جاهزة للطباعة أو التعديل`}
          </p>
        </div>
      </div>

      {/* Clean Entry Mode Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#D4AF37]/20 pb-3">
        {[
          { id: 'browse' as const, label: 'الأقسام الرئيسية', icon: <BookOpen className="w-4 h-4" /> },
          { id: 'search_all' as const, label: 'البحث في الكل', icon: <Search className="w-4 h-4" /> },
          { id: 'finder' as const, label: 'مرشد اختيار الدعوى', icon: <Compass className="w-4 h-4" /> },
          { id: 'import' as const, label: 'استيراد نص سابق', icon: <FileUp className="w-4 h-4" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setCatalogTab(tab.id);
              if (tab.id === 'browse') {
                setActiveCategoryView(null);
                setCategoryFilter('all');
                setSearch('');
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold min-h-[44px] transition-colors whitespace-nowrap ${
              catalogTab === tab.id
                ? 'bg-[#D4AF37]/20 text-[#F8E39A] border border-[#D4AF37]/50'
                : 'text-[#B8B1A1] border border-transparent hover:text-[#F7F3E8] hover:bg-white/[0.04]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
        {onOpenSavedTemplates && (
          <button
            type="button"
            onClick={onOpenSavedTemplates}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold min-h-[44px] transition-colors whitespace-nowrap text-[#F0CB68] border border-[#D4AF37]/30 hover:bg-[#D4AF37]/12"
          >
            <Save className="w-4 h-4" />
            <span>
              صيغ مكتبي المحفوظة{experienceTemplates.length > 0 ? ` (${experienceTemplates.length})` : ''}
            </span>
          </button>
        )}
      </div>
      {isNativeApp() && mode === 'preview' && (
        <p className="no-print text-[11px] text-[#C8BFA8] px-1">
          داخل تطبيق الهاتف: زر الطباعة/PNG يفتح قائمة المشاركة الأصلية للطباعة أو الحفظ مباشرةً.
        </p>
      )}

      {/* TAB 1: PROBLEM FINDER */}
      {catalogTab === 'finder' && (
        <div className="space-y-5">
          <section className="gold-surface-card rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-xl text-[#F5D982]">اختر المشكلة التي تريد التعامل معها</h2>
            <p className="text-xs text-[#C8BFA8]">
              مرشد حتمي يساعدك على التفريق بين الدعاوى المتشابهة (صحة توقيع / صحة ونفاذ، طرد للغصب / إخلاء، أمر أداء / مطالبة مالية، خلع / تطليق للضرر، وطعون الجنائي).
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
              {PROBLEM_FINDER_GOALS.map((goal) => (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => setSelectedGoalId(goal.id)}
                  className={`rounded-xl border p-3.5 text-right space-y-1 transition-colors min-h-[76px] ${
                    activeGoal.id === goal.id
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]/60'
                      : 'bg-[#0E0E12] border-[#D4AF37]/15 hover:border-[#D4AF37]/40'
                  }`}
                >
                  <p className="text-sm font-bold text-[#F7F3E8]">{goal.title}</p>
                  <p className="text-[11px] text-[#BEB7A8] leading-snug">{goal.subtitle}</p>
                </button>
              ))}
            </div>
          </section>

          {activeGoal && (
            <div className="space-y-4">
              {activeGoal.situations.map((sit) => (
                <section key={sit.id} className="gold-surface-subtle rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm sm:text-base font-bold text-[#F8E39A]">{sit.question}</h3>
                  <div className="grid md:grid-cols-2 gap-3">
                    {sit.recommendations.map((rec) => {
                      const target = getLibraryItemById(rec.templateId);
                      if (!target) return null;
                      const tier = normalizeVerificationTier(target.verification);
                      return (
                        <button
                          key={rec.templateId}
                          type="button"
                          onClick={() => setPendingPreviewItem(target)}
                          className="gold-surface-card hover:border-[#D4AF37]/55 rounded-xl p-4 text-right space-y-2 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-[#F7F3E8]">{rec.label}</p>
                            <span className={`text-[11px] shrink-0 ${VERIFICATION_TIER_COLOR[tier]}`}>
                              {VERIFICATION_TIER_LABELS[tier]}
                            </span>
                          </div>
                          <p className="text-xs text-[#D8D1C2] leading-relaxed">{rec.why}</p>
                          <p className="text-[11px] text-amber-200 leading-relaxed flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-300" />
                            <span>{rec.watchOut}</span>
                          </p>
                          <p className="text-[11px] font-semibold text-[#F0CB68] pt-1">
                            عرض بطاقة المعلومات قبل الفتح ←
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: IMPORT PREVIOUS TEXT */}
      {catalogTab === 'import' && (
        <section className="gold-surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl text-[#F5D982]">استيراد نص سابق أو ملف نصي</h2>
            <p className="text-xs text-[#C8BFA8] leading-relaxed">
              الصق مسودة سابقة أو ارفع ملفاً نصياً (.txt أو .md) لتحريره وتنسيقه وتصديره كـ PDF A4 أو صورة PNG بيضاء، مع حفظ نسخة أصلية غير معدَّلة يمكنك استعادتها بضغطة واحدة.
            </p>
          </div>
          <div className="gold-hairline" />

          <div className="grid sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-8 space-y-1.5">
              <label className="text-xs text-[#C8BFA8] block">عنوان المستند المستورد</label>
              <input
                value={importTitle}
                onChange={(e) => setImportTitle(e.target.value)}
                placeholder="مثال: مذكرة دفاع — ملف قديم للتحديث"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
            </div>
            <div className="sm:col-span-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,text/plain"
                onChange={handleImportFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/40 px-4 py-2.5 text-xs font-semibold text-[#F5D982] hover:bg-[#D4AF37]/10 min-h-[44px]"
              >
                <FileUp className="w-4 h-4" />
                <span>رفع ملف .txt / .md</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[#C8BFA8] block">النص السابق (اترك سطراً فارغاً بين الفقرات للتقسيم التلقائي)</label>
            <textarea
              rows={9}
              value={importRawText}
              onChange={(e) => setImportRawText(e.target.value)}
              placeholder="الصق هنا نص الصحيفة أو المذكرة أو الإنذار السابق..."
              className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3.5 py-3 text-sm text-[#F7F3E8] leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-[#BEB7A8]">
              التصنيف الافتراضي: <strong className="text-[#F7F3E8]">غير متحقق</strong> — راجع الأسماء وأرقام القضايا والمواد القانونية يدوياً قبل الإيداع.
            </p>
            <button
              type="button"
              onClick={openImportedDraft}
              className="gold-btn-metallic rounded-xl px-5 py-2.5 text-xs font-bold min-h-[44px]"
            >
              استيراد وفتح في المحرر
            </button>
          </div>
        </section>
      )}

      {/* TAB 3A: VISUAL CATEGORY TILES (Landing) */}
      {catalogTab === 'browse' && !activeCategoryView && (
        <div className="space-y-7">
          {/* 4 Main Illustrated Category Squares in exact user-requested order */}
          <section aria-label="الأقسام الرئيسية لنماذج الدعاوى" className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {PRIMARY_CATEGORY_TILES.map((tile, idx) => {
              const count = ALL_CATALOG_ITEMS.filter((t) => t.category === tile.id).length;
              const deepCount = LEGAL_LIBRARY_TEMPLATES.filter((t) => t.category === tile.id).length;
              return (
                <IllustratedOptionCard
                  key={tile.id}
                  visual={tile.visual}
                  variant="hero"
                  eyebrow={`0${idx + 1} · ${count} صيغة · ${deepCount} جاهزة كاملة`}
                  title={tile.title}
                  subtitle={tile.subtitle}
                  footer={
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5D982]">
                      <span>فتح قائمة {tile.title}</span>
                      <span aria-hidden="true">←</span>
                    </span>
                  }
                  onClick={() => {
                    setActiveCategoryView(tile.id);
                    setCategoryFilter(tile.id);
                    setSearch('');
                    setDocKindFilter('all');
                    setStageFilter('all');
                    setVerifyFilter('all');
                    setContentFilter('all');
                  }}
                />
              );
            })}
          </section>

          {/* Secondary 4 Sections with bespoke matte brushed-gold sculptures */}
          <section aria-label="أقسام تكميلية" className="space-y-3">
            <h2 className="font-display text-xl text-[#F5D982]">أقسام إضافية</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {SECONDARY_CATEGORY_ORDER.map((catId) => {
                const meta = SECONDARY_CATEGORY_META[catId as keyof typeof SECONDARY_CATEGORY_META];
                const count = ALL_CATALOG_ITEMS.filter((t) => t.category === catId).length;
                return (
                  <IllustratedOptionCard
                    key={catId}
                    visual={meta.visual}
                    icon={meta.icon}
                    title={meta.title}
                    subtitle={meta.subtitle}
                    footer={
                      <span className="inline-flex items-center gap-1.5">
                        <span>{count} صيغة · فتح القائمة</span>
                        <span aria-hidden="true">←</span>
                      </span>
                    }
                    onClick={() => {
                      setActiveCategoryView(catId);
                      setCategoryFilter(catId);
                      setSearch('');
                      setDocKindFilter('all');
                      setStageFilter('all');
                      setVerifyFilter('all');
                      setContentFilter('all');
                    }}
                  />
                );
              })}
            </div>
          </section>

          {/* Saved Drafts Strip */}
          {savedLibraryDrafts.length > 0 && (
            <section className="gold-surface-subtle rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg text-[#F5D982]">مسوداتك المحفوظة</h2>
                <span className="text-[11px] text-[#BEB7A8]">
                  <span className="tabular-nums-ar">{savedLibraryDrafts.length}</span> مسودة
                </span>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {savedLibraryDrafts.slice(0, 6).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => openSavedDraft(d)}
                    className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/20 hover:border-[#D4AF37]/50 p-3 text-right space-y-1 transition-colors min-h-[60px]"
                  >
                    <p className="text-xs font-semibold text-[#F7F3E8] truncate">{d.title}</p>
                    <p className="text-[11px] text-[#BEB7A8]">
                      آخر تعديل: <span className="num-ltr">{d.updatedAt.slice(0, 10)}</span> · متابعة التعديل ←
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3B: INSIDE A SELECTED CATEGORY OR GLOBAL SEARCH */}
      {((catalogTab === 'browse' && activeCategoryView) || catalogTab === 'search_all') && (
        <div className="space-y-5">
          {/* Search & Compact Filters */}
          <section className="gold-surface-card rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="grid md:grid-cols-12 gap-2.5">
              <div className={catalogTab === 'search_all' ? 'md:col-span-6 relative' : 'md:col-span-8 relative'}>
                <Search className="w-4 h-4 text-[#9E9788] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    activeCategoryView && catalogTab === 'browse'
                      ? `ابحث داخل ${LIBRARY_CATEGORY_LABELS[activeCategoryView]}... (مثال: صحة توقيع)`
                      : 'ابحث باسم الدعوى أو المذكرة أو الجهة أو رقم القانون...'
                  }
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl pr-10 pl-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </div>
              {catalogTab === 'search_all' && (
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'all' | LibraryCategory)}
                  aria-label="تصفية حسب القسم"
                  className="md:col-span-3 bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-xs text-[#F7F3E8] min-h-[44px]"
                >
                  <option value="all">كل الأقسام الثمانية</option>
                  {LIBRARY_CATEGORY_ORDER.map((k) => (
                    <option key={k} value={k}>
                      {LIBRARY_CATEGORY_LABELS[k]}
                    </option>
                  ))}
                </select>
              )}
              <select
                value={verifyFilter}
                onChange={(e) => setVerifyFilter(e.target.value as 'all' | VerificationTier)}
                aria-label="تصفية حسب درجة التحقق"
                className={
                  catalogTab === 'search_all'
                    ? 'md:col-span-3 bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-xs text-[#F7F3E8] min-h-[44px]'
                    : 'md:col-span-4 bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-xs text-[#F7F3E8] min-h-[44px]'
                }
              >
                <option value="all">كل درجات التحقق</option>
                {VERIFICATION_FILTER_ORDER.map((tier) => (
                  <option key={tier} value={tier}>
                    {VERIFICATION_TIER_LABELS[tier]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5">
              <select
                value={docKindFilter}
                onChange={(e) => setDocKindFilter(e.target.value as 'all' | LibraryDocKind)}
                aria-label="تصفية حسب نوع المحرر"
                className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[44px]"
              >
                <option value="all">كل أنواع المحررات</option>
                {DOC_KIND_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'all' | ProcedureStage)}
                aria-label="تصفية حسب المرحلة الإجرائية"
                className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[44px]"
              >
                <option value="all">كل المراحل الإجرائية</option>
                {STAGE_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={contentFilter}
                onChange={(e) =>
                  setContentFilter(e.target.value as 'all' | 'complete' | 'indexed_pending')
                }
                aria-label="تصفية حسب اكتمال الصيغة"
                className="bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[44px]"
              >
                <option value="all">كامل ومفهرس</option>
                <option value="complete">نموذج كامل مراجَع ({LEGAL_LIBRARY_TEMPLATES.length})</option>
                <option value="indexed_pending">
                  فهرس بانتظار المراجعة ({INDEXED_CATALOG_TEMPLATES.length})
                </option>
              </select>
            </div>
          </section>

          {/* Results Count */}
          <div className="flex items-center justify-between gap-2 text-xs text-[#C8BFA8]">
            <span className="tabular-nums-ar">عدد الدعاوى المعروضة: {filteredTemplates.length}</span>
            {(docKindFilter !== 'all' ||
              stageFilter !== 'all' ||
              verifyFilter !== 'all' ||
              contentFilter !== 'all' ||
              search.trim() ||
              (catalogTab === 'search_all' && categoryFilter !== 'all')) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  if (catalogTab === 'search_all') setCategoryFilter('all');
                  setDocKindFilter('all');
                  setStageFilter('all');
                  setVerifyFilter('all');
                  setContentFilter('all');
                }}
                className="text-[#F0CB68] hover:underline"
              >
                مسح الفلاتر
              </button>
            )}
          </div>

          {/* Clean Direct-Open Claims List */}
          {filteredTemplates.length === 0 ? (
            <div className="gold-surface-card rounded-2xl p-10 text-center space-y-2">
              <FileText className="w-8 h-8 text-[#D4AF37]/55 mx-auto" />
              <p className="text-sm text-[#F7F3E8]">لا توجد دعاوى مطابقة للبحث الحالي.</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTemplates.map((tpl) => {
                const tier = normalizeVerificationTier(tpl.verification);
                const isPending = tpl.contentStatus === 'indexed_pending';
                return (
                  <div
                    key={tpl.id}
                    className="gold-surface-card hover:border-[#D4AF37]/55 rounded-2xl p-5 text-right flex flex-col justify-between gap-4 transition-all min-h-[164px]"
                  >
                    <button
                      type="button"
                      onClick={() => openTemplateFresh(tpl)}
                      className="text-right space-y-2 flex-1 focus-visible:outline-none"
                    >
                      <p className="text-[11px] text-[#C8BFA8]">
                        {tpl.docKind}
                        {tpl.stage ? ` · ${tpl.stage}` : ''}
                        {catalogTab === 'search_all' ? ` · ${LIBRARY_CATEGORY_LABELS[tpl.category]}` : ''}
                      </p>
                      <h3 className="text-base font-bold text-[#F7F3E8] leading-snug">
                        {tpl.title}
                      </h3>
                      <p className="text-xs text-[#BEB7A8] leading-relaxed line-clamp-2">
                        {tpl.summary}
                      </p>
                    </button>
                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#D4AF37]/12 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${VERIFICATION_TIER_COLOR[tier]}`}
                      >
                        {verificationIcon(tier)}
                        {VERIFICATION_TIER_LABELS[tier]}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPendingPreviewItem(tpl)}
                          className="text-[#C8BFA8] hover:text-white min-h-[34px]"
                        >
                          تفاصيل
                        </button>
                        <button
                          type="button"
                          onClick={() => openTemplateFresh(tpl)}
                          className={`font-bold min-h-[34px] ${isPending ? 'text-[#E5DFD2]' : 'text-[#F0CB68]'}`}
                        >
                          فتح النموذج ←
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
