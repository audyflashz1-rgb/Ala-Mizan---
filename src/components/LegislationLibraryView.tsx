import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  FileUp,
  History,
  List,
  MessageSquare,
  Printer,
  Scale,
  Search,
  Share2,
  Star,
  X,
} from 'lucide-react';
import { isNativeApp, sharePlainText } from '../lib/platformBridge';
import {
  ARTICLE_STATUS_LABELS,
  CONTENT_STATUS_LABELS,
  CORE_SECTORS,
  EXPANSION_SECTORS,
  INSTRUMENT_KIND_LABELS,
  LEGISLATION_SECTOR_LABELS,
  LEGISLATION_STATUS_LABELS,
  LEGISLATION_STATUS_SHORT,
  SOURCE_RANK_LABELS,
  type ArticleRevision,
  type LegislationArticle,
  type LegislationInstrumentKind,
  type LegislationRecord,
  type LegislationReviewMeta,
  type LegislationSector,
  type LegislationStatus,
  type LegislationUserState,
} from '../types/legislation';
import {
  FOUNDATIONAL_LEGISLATION_CATALOG,
  SEED_LEGISLATION_UPDATE_LOG,
  TRANSITIONAL_COMPARISON_TRACKS,
} from '../lib/legislationCatalog';
import {
  extractDirectArticleNumber,
  formatArticleCitation,
  mergeCatalogWithUserState,
  normalizeArabicSearch,
  resolveEffectiveArticleText,
  resolveEffectiveStatus,
  searchLegislationIndex,
} from '../lib/legislationEngine';
import { uid } from '../lib/storage';
import {
  AddArticleRevisionModal,
  ApproveLawReviewModal,
  LegislationImportModal,
} from './LegislationImportModal';
import { ARTWORK_MAP, LEGISLATION_SECTOR_VISUALS, type VisualArtworkSpec } from '../lib/visualAssets';
import { IllustratedOptionCard, SculptedSectionHeader } from './IllustratedOptionCard';
import { GoldMotifArtwork } from './GoldMotifArtwork';

const TRACK_VISUALS: Record<string, VisualArtworkSpec> = {
  criminal_procedure: ARTWORK_MAP.criminal,
  labor: ARTWORK_MAP.labor,
  rent: {
    motif: 'rent_real_estate',
    alt: 'منحوتة ذهبية مطفية تمثل قوانين الإيجارات القديمة والعقارات',
  },
};

interface LegislationLibraryViewProps {
  lawyerName: string;
  legislationState: LegislationUserState;
  preselectedLawId?: string | null;
  onClearPreselect?: () => void;
  onUpdateState: (updater: (prev: LegislationUserState) => LegislationUserState) => void;
  onBack: () => void;
  onNotify: (msg: string, tone?: 'normal' | 'error') => void;
}

type ReaderMode = 'original' | 'effective' | 'history';

function statusMeta(status: LegislationStatus): {
  icon: React.ReactNode;
  textColor: string;
  borderColor: string;
} {
  if (status === 'active') {
    return {
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
      textColor: 'text-emerald-300',
      borderColor: 'border-emerald-500/35',
    };
  }
  if (status === 'active_deferred_repeal') {
    return {
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
      textColor: 'text-amber-300',
      borderColor: 'border-amber-500/40',
    };
  }
  if (status === 'upcoming') {
    return {
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
      textColor: 'text-[#F5D982]',
      borderColor: 'border-[#D4AF37]/45',
    };
  }
  if (status === 'repealed') {
    return {
      icon: <Archive className="w-3.5 h-3.5 shrink-0" />,
      textColor: 'text-neutral-300',
      borderColor: 'border-neutral-500/40',
    };
  }
  return {
    icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
    textColor: 'text-orange-300',
    borderColor: 'border-orange-500/40',
  };
}

export function LegislationLibraryView({
  lawyerName,
  legislationState,
  preselectedLawId,
  onClearPreselect,
  onUpdateState,
  onBack,
  onNotify,
}: LegislationLibraryViewProps) {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const allLaws = useMemo(
    () => mergeCatalogWithUserState(FOUNDATIONAL_LEGISLATION_CATALOG, legislationState),
    [legislationState],
  );

  // Catalog navigation state
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LegislationStatus | 'all'>('all');
  const [sectorFilter, setSectorFilter] = useState<LegislationSector | 'all'>('all');
  const [instrumentFilter, setInstrumentFilter] = useState<LegislationInstrumentKind | 'all'>('all');
  const [showExpansionSectors, setShowExpansionSectors] = useState(false);

  // Reader state
  const [activeLawId, setActiveLawId] = useState<string | null>(null);
  const [readerMode, setReaderMode] = useState<ReaderMode>('effective');
  const [inLawQuery, setInLawQuery] = useState('');
  const [articleJumpInput, setArticleJumpInput] = useState('');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [highlightedArticleId, setHighlightedArticleId] = useState<string | null>(null);
  const [fontScale, setFontScale] = useState<number>(17);
  const [showMobileToc, setShowMobileToc] = useState(false);
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [printTargetArticle, setPrintTargetArticle] = useState<LegislationArticle | null>(null);

  // Modals
  const [importModalLaw, setImportModalLaw] = useState<LegislationRecord | null | 'new'>(null);
  const [approveModalLaw, setApproveModalLaw] = useState<LegislationRecord | null>(null);
  const [revisionModalTarget, setRevisionModalTarget] = useState<{
    law: LegislationRecord;
    article: LegislationArticle;
  } | null>(null);

  const articleRefs = useRef<Record<string, HTMLElement | null>>({});

  const activeLaw = useMemo(
    () => (activeLawId ? allLaws.find((l) => l.id === activeLawId) || null : null),
    [activeLawId, allLaws],
  );

  const openLaw = (lawId: string, jumpToArticleId?: string) => {
    const target = allLaws.find((l) => l.id === lawId);
    if (!target) return;
    setActiveLawId(lawId);
    setInLawQuery('');
    setArticleJumpInput('');
    setActiveMatchIndex(0);
    setShowMobileToc(false);
    setPrintTargetArticle(null);
    setExpandedNoteId(null);

    const artObj = jumpToArticleId
      ? target.articles.find((a) => a.id === jumpToArticleId)
      : undefined;

    onUpdateState((prev) => {
      const nextRecent = [
        {
          lawId: target.id,
          lawTitle: target.shortTitle || target.title,
          articleId: artObj?.id,
          articleNumber: artObj?.number,
          readAt: new Date().toISOString(),
        },
        ...prev.recentlyRead.filter((r) => r.lawId !== target.id),
      ].slice(0, 20);
      return { ...prev, recentlyRead: nextRecent, updatedAt: new Date().toISOString() };
    });

    if (jumpToArticleId) {
      setHighlightedArticleId(jumpToArticleId);
      setTimeout(() => {
        articleRefs.current[jumpToArticleId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    } else {
      setHighlightedArticleId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (!preselectedLawId) return;
    openLaw(preselectedLawId);
    onClearPreselect?.();
  }, [preselectedLawId]);

  const searchResults = useMemo(
    () =>
      searchLegislationIndex(
        allLaws,
        query,
        {
          status: statusFilter,
          sector: sectorFilter,
          instrument: instrumentFilter,
        },
        todayIso,
      ),
    [allLaws, query, statusFilter, sectorFilter, instrumentFilter, todayIso],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<LegislationStatus | 'all', number> = {
      all: allLaws.length,
      active: 0,
      active_deferred_repeal: 0,
      upcoming: 0,
      repealed: 0,
      needs_review: 0,
    };
    for (const law of allLaws) {
      counts[resolveEffectiveStatus(law, todayIso)]++;
    }
    return counts;
  }, [allLaws, todayIso]);

  const favoriteLaws = useMemo(
    () => allLaws.filter((l) => legislationState.favoriteLawIds.includes(l.id)),
    [allLaws, legislationState.favoriteLawIds],
  );

  const frequentLaws = useMemo(
    () => allLaws.filter((l) => l.isFrequentlyUsed).slice(0, 8),
    [allLaws],
  );

  const combinedUpdateLog = useMemo(() => {
    const merged = [...legislationState.updateLog, ...SEED_LEGISLATION_UPDATE_LOG];
    const seen = new Set<string>();
    return merged
      .filter((e) => {
        if (seen.has(e.id)) return false;
        seen.add(e.id);
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);
  }, [legislationState.updateLog]);

  // Reader in-law search matches
  const inLawMatches = useMemo(() => {
    if (!activeLaw || !inLawQuery.trim()) return [];
    const qNorm = normalizeArabicSearch(inLawQuery);
    const numTarget = extractDirectArticleNumber(inLawQuery);
    return activeLaw.articles
      .filter((art) => {
        if (numTarget) {
          const n = normalizeArabicSearch(art.number);
          if (n === numTarget || n.startsWith(`${numTarget} `)) return true;
        }
        const hay = normalizeArabicSearch(
          `${art.number} ${art.title || ''} ${art.originalText} ${art.revisions.map((r) => r.newText).join(' ')}`,
        );
        return hay.includes(qNorm);
      })
      .map((a) => a.id);
  }, [activeLaw, inLawQuery]);

  const scrollToArticle = (artId: string) => {
    setHighlightedArticleId(artId);
    setShowMobileToc(false);
    setTimeout(() => {
      articleRefs.current[artId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleJumpByNumber = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLaw || !articleJumpInput.trim()) return;
    const raw = normalizeArabicSearch(articleJumpInput).replace(/^ال?ماده\s*/u, '').trim();
    const hit = activeLaw.articles.find((a) => {
      const n = normalizeArabicSearch(a.number).trim();
      return n === raw || n.includes(raw);
    });
    if (hit) {
      scrollToArticle(hit.id);
      onNotify(`تم الانتقال إلى مادة (${hit.number}).`);
    } else {
      onNotify(`لم يُعثر على المادة «${articleJumpInput.trim()}» داخل النصوص المحمّلة حالياً.`, 'error');
    }
  };

  const handleNextInLawMatch = (dir: 1 | -1) => {
    if (inLawMatches.length === 0) return;
    const nextIdx = (activeMatchIndex + dir + inLawMatches.length) % inLawMatches.length;
    setActiveMatchIndex(nextIdx);
    scrollToArticle(inLawMatches[nextIdx]);
  };

  const toggleFavorite = (lawId: string) => {
    onUpdateState((prev) => {
      const exists = prev.favoriteLawIds.includes(lawId);
      return {
        ...prev,
        favoriteLawIds: exists
          ? prev.favoriteLawIds.filter((id) => id !== lawId)
          : [lawId, ...prev.favoriteLawIds],
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const toggleBookmarkArticle = (law: LegislationRecord, art: LegislationArticle) => {
    const key = `${law.id}::${art.id}`;
    const exists = legislationState.bookmarkedArticles.some((b) => b.key === key);
    onUpdateState((prev) => ({
      ...prev,
      bookmarkedArticles: exists
        ? prev.bookmarkedArticles.filter((b) => b.key !== key)
        : [
            {
              key,
              lawId: law.id,
              lawTitle: law.shortTitle || law.title,
              articleId: art.id,
              articleNumber: art.number,
              excerpt: art.originalText.slice(0, 120),
              savedAt: new Date().toISOString(),
            },
            ...prev.bookmarkedArticles,
          ],
      updatedAt: new Date().toISOString(),
    }));
    onNotify(exists ? 'أُزيلت المادة من المحفوظات.' : 'تم حفظ المادة في المفضلة للرجوع السريع.');
  };

  const handleSaveArticleNote = (law: LegislationRecord, art: LegislationArticle) => {
    const key = `${law.id}::${art.id}`;
    const clean = noteDraft.trim();
    onUpdateState((prev) => {
      const nextNotes = { ...prev.articleNotes };
      if (!clean) {
        delete nextNotes[key];
      } else {
        nextNotes[key] = {
          key,
          lawId: law.id,
          articleId: art.id,
          text: clean,
          updatedAt: new Date().toISOString(),
        };
      }
      return { ...prev, articleNotes: nextNotes, updatedAt: new Date().toISOString() };
    });
    setExpandedNoteId(null);
    onNotify(clean ? 'تم حفظ ملاحظتك الشخصية محلياً.' : 'تم حذف الملاحظة.');
  };

  const handleCopyArticle = async (law: LegislationRecord, art: LegislationArticle, body: string) => {
    const citation = formatArticleCitation(law, art.number);
    const full = `${citation}\n${body}\n— المصدر: ${art.sourceRef || law.gazetteRef || law.sources[0]?.label || 'مكتبة التشريعات — آل ميزان'}`;
    try {
      await navigator.clipboard.writeText(full);
      onNotify('تم نسخ نص المادة مع عزوها القانوني الكامل.');
    } catch {
      onNotify('تعذّر النسخ التلقائي — حدد النص يدوياً.', 'error');
    }
  };

  const handleShareArticle = async (law: LegislationRecord, art: LegislationArticle, body: string) => {
    const citation = formatArticleCitation(law, art.number);
    const full = `${citation}\n${body}`;
    try {
      const outcome = await sharePlainText({ title: citation, text: full });
      if (outcome === 'copied') {
        onNotify('تم نسخ نص المادة مع عزوها القانوني الكامل.');
      }
    } catch {
      onNotify('تعذّر مشاركة أو نسخ نص المادة.', 'error');
    }
  };

  const handlePrint = async (singleArticle?: LegislationArticle | null) => {
    setPrintTargetArticle(singleArticle || null);
    if (isNativeApp() && activeLaw) {
      const arts = singleArticle ? [singleArticle] : activeLaw.articles;
      const lines = [
        activeLaw.title,
        activeLaw.gazetteRef ? `المرجع: ${activeLaw.gazetteRef}` : '',
        '',
        ...arts.map((a) => `مادة ${a.number}${a.title ? ` (${a.title})` : ''}:\n${a.originalText}\n`),
      ].filter(Boolean);
      try {
        const outcome = await sharePlainText({
          title: activeLaw.shortTitle || activeLaw.title,
          text: lines.join('\n'),
        });
        onNotify(
          outcome === 'shared'
            ? 'تم فتح قائمة المشاركة لنص التشريع.'
            : 'تم نسخ نص التشريع جاهزاً للطباعة أو الإرسال.',
        );
      } catch {
        onNotify('تعذّر مشاركة النص على هذا الجهاز.', 'error');
      }
      return;
    }
    setTimeout(() => window.print(), 120);
  };

  const handleImportLaw = (record: LegislationRecord) => {
    onUpdateState((prev) => {
      const others = prev.customLaws.filter((l) => l.id !== record.id);
      const logEntry = {
        id: uid('upd'),
        date: new Date().toISOString().slice(0, 10),
        lawId: record.id,
        title: `استيراد نص: ${record.shortTitle || record.title}`,
        description: `أُضيف ${record.articles.length} مادة بحالة «قيد المراجعة — لم يُطابق رسمياً بعد».`,
        kind: 'import' as const,
      };
      return {
        ...prev,
        customLaws: [record, ...others],
        updateLog: [logEntry, ...prev.updateLog].slice(0, 120),
        updatedAt: new Date().toISOString(),
      };
    });
    setImportModalLaw(null);
    setActiveLawId(record.id);
    onNotify(`تم حفظ «${record.shortTitle || record.title}» محلياً (${record.articles.length} مادة — قيد المراجعة).`);
  };

  const handleApproveLaw = (law: LegislationRecord, meta: LegislationReviewMeta) => {
    onUpdateState((prev) => {
      const logEntry = {
        id: uid('upd'),
        date: meta.approvedAt.slice(0, 10),
        lawId: law.id,
        title: `اعتماد بعد المراجعة: ${law.shortTitle || law.title}`,
        description: `طابق المراجع ${meta.reviewerName} النص على المصدر الرسمي: ${meta.officialSource}.`,
        kind: 'approval' as const,
      };
      return {
        ...prev,
        approvedOverrides: {
          ...prev.approvedOverrides,
          [law.id]: {
            contentStatus: 'imported_approved',
            reviewMeta: meta,
          },
        },
        updateLog: [logEntry, ...prev.updateLog].slice(0, 120),
        updatedAt: new Date().toISOString(),
      };
    });
    setApproveModalLaw(null);
    onNotify('تم اعتماد النص بعد المراجعة اليدوية وتوثيق بيانات المراجع والمصدر.');
  };

  const handleAddRevision = (
    law: LegislationRecord,
    article: LegislationArticle,
    revision: ArticleRevision,
  ) => {
    onUpdateState((prev) => {
      const lawMap = { ...(prev.customRevisions[law.id] || {}) };
      const existingRevs = lawMap[article.id] || [];
      lawMap[article.id] = [...existingRevs, revision];
      const logEntry = {
        id: uid('upd'),
        date: revision.effectiveDate || new Date().toISOString().slice(0, 10),
        lawId: law.id,
        title: `تعديل تشريعي: مادة (${article.number}) من ${law.shortTitle || law.title}`,
        description: `${revision.amendingLawTitle} — ${revision.sourceRef}.`,
        kind: 'revision' as const,
      };
      return {
        ...prev,
        customRevisions: { ...prev.customRevisions, [law.id]: lawMap },
        updateLog: [logEntry, ...prev.updateLog].slice(0, 120),
        updatedAt: new Date().toISOString(),
      };
    });
    setRevisionModalTarget(null);
    onNotify(`تم تسجيل التعديل على المادة (${article.number}) مع الاحتفاظ بالنص الأصلي كاملاً.`);
  };

  // ─────────────────── Reader View ───────────────────
  if (activeLaw) {
    const effStatus = resolveEffectiveStatus(activeLaw, todayIso);
    const stMeta = statusMeta(effStatus);
    const isFav = legislationState.favoriteLawIds.includes(activeLaw.id);
    const chapters = Array.from(
      new Set(activeLaw.articles.map((a) => a.chapter).filter(Boolean) as string[]),
    );
    const allRevisionsTimeline = activeLaw.articles.flatMap((a) =>
      a.revisions.map((r) => ({ article: a, revision: r })),
    );
    const articlesForPrint = printTargetArticle ? [printTargetArticle] : activeLaw.articles;

    return (
      <div className="space-y-5 pb-12">
        {/* Top Reader Navigation */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveLawId(null)}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#F0CB68] hover:text-[#F8E39A] min-h-[44px]"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى مكتبة التشريعات</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleFavorite(activeLaw.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[44px] border flex items-center gap-1.5 transition-colors ${
                isFav
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F5D982]'
                  : 'border-[#D4AF37]/25 text-[#C8BFA8] hover:text-white'
              }`}
            >
              <Star className={`w-4 h-4 ${isFav ? 'fill-[#F5D982]' : ''}`} />
              <span>{isFav ? 'في المفضلة' : 'مفضلة'}</span>
            </button>
            <button
              type="button"
              onClick={() => setImportModalLaw(activeLaw)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[44px] border border-[#D4AF37]/30 text-[#F0CB68] hover:bg-[#D4AF37]/10 flex items-center gap-1.5"
            >
              <FileUp className="w-4 h-4" />
              <span>{activeLaw.articles.length > 0 ? 'تحديث / استبدال النص' : 'استيراد النص الرسمي'}</span>
            </button>
            <button
              type="button"
              onClick={() => handlePrint(null)}
              className="gold-btn-metallic px-4 py-2 rounded-xl text-xs font-bold min-h-[44px] flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة A4</span>
            </button>
          </div>
        </div>

        {/* Calm Official Metadata Card */}
        <section className="no-print gold-surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className={`inline-flex items-center gap-1.5 font-bold ${stMeta.textColor}`}>
                {stMeta.icon}
                <span>{LEGISLATION_STATUS_LABELS[effStatus]}</span>
              </span>
              <span className="text-[#6F6A5E]">·</span>
              <span className="text-[#C8BFA8]">
                {INSTRUMENT_KIND_LABELS[activeLaw.instrumentKind]}
                {activeLaw.lawNumber ? ` رقم ${activeLaw.lawNumber}` : ''}
                {activeLaw.lawYear ? ` لسنة ${activeLaw.lawYear}` : ''}
              </span>
              <span className="text-[#6F6A5E]">·</span>
              <span className="text-[#B8B1A1]">
                {LEGISLATION_SECTOR_LABELS[activeLaw.sector]}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl text-[#F7F3E8] leading-snug">
              {activeLaw.title}
            </h1>
            <p className="text-sm text-[#D8CFAF] leading-relaxed max-w-[75ch]">
              {activeLaw.summary}
            </p>
          </div>

          {effStatus === 'upcoming' && (
            <div className="rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/10 p-3.5 text-xs text-[#F5D982] flex items-start gap-2.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>تنبيه تشريعي مهم:</strong> هذا القانون لم يبدأ العمل به بعد.{' '}
                {activeLaw.effectiveDate ? (
                  <>
                    تاريخ بدء السريان المحدد رسمياً:{' '}
                    <span className="tabular-nums-ar font-bold">{activeLaw.effectiveDate}</span>.
                  </>
                ) : null}{' '}
                {activeLaw.effectiveNote || ''}
              </span>
            </div>
          )}

          {effStatus === 'active_deferred_repeal' && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/35 p-3.5 text-xs text-amber-200 flex items-start gap-2.5 leading-relaxed">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>قانون سارٍ مؤقتاً — إلغاء مؤجل:</strong>{' '}
                {activeLaw.effectiveNote ||
                  'يستمر العمل بهذا القانون خلال الفترة الانتقالية ولا يُعامل كقانون ملغى الآن.'}
              </span>
            </div>
          )}

          {activeLaw.contentStatus === 'imported_pending_review' && (
            <div className="rounded-xl border border-orange-500/45 bg-orange-950/35 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-orange-200 flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>قيد المراجعة — لم يُطابق رسمياً بعد.</strong> راجع المواد على الجريدة الرسمية ثم اضغط اعتماد لتوثيق المراجعة.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setApproveModalLaw(activeLaw)}
                className="gold-btn-metallic px-4 py-2 rounded-xl text-xs font-bold min-h-[44px]"
              >
                اعتماد بعد المراجعة
              </button>
            </div>
          )}

          <div className="gold-hairline" />

          {/* Clean Typographic Metadata Grid */}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <dt className="text-[#918A7C]">النشر والجريدة الرسمية</dt>
              <dd className="text-[#F7F3E8] mt-1 tabular-nums-ar leading-relaxed">
                {activeLaw.gazetteRef || activeLaw.publishedDate || 'غير مسجل — يُراجع المصدر الرسمي'}
              </dd>
            </div>
            <div>
              <dt className="text-[#918A7C]">تاريخ بدء العمل</dt>
              <dd className="text-[#F7F3E8] mt-1 tabular-nums-ar leading-relaxed">
                {activeLaw.effectiveDate || activeLaw.effectiveNote || 'غير محدد في البطاقة'}
              </dd>
            </div>
            <div>
              <dt className="text-[#918A7C]">اكتمال النص</dt>
              <dd className="text-[#F0CB68] mt-1 leading-relaxed">
                {CONTENT_STATUS_LABELS[activeLaw.contentStatus]}
              </dd>
            </div>
            <div>
              <dt className="text-[#918A7C]">آخر مراجعة تشريعية</dt>
              <dd className="text-[#F7F3E8] mt-1 tabular-nums-ar leading-relaxed">
                {activeLaw.lastReviewedAt || 'غير مراجع بعد'}
                {activeLaw.reviewMeta?.reviewerName ? ` · ${activeLaw.reviewMeta.reviewerName}` : ''}
              </dd>
            </div>
          </dl>

          {/* Legislative Relations */}
          {activeLaw.relations.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-[#F0CB68]">العلاقات التشريعية المرتبطة</p>
              <div className="grid sm:grid-cols-2 gap-2">
                {activeLaw.relations.map((rel, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-[#0E0E12]/80 border border-[#D4AF37]/18 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#E5DFD2] leading-relaxed">{rel.label}</span>
                    {rel.targetLawId && (
                      <button
                        type="button"
                        onClick={() => openLaw(rel.targetLawId!)}
                        className="text-[#F0CB68] hover:text-[#F8E39A] font-semibold whitespace-nowrap shrink-0 min-h-[36px] inline-flex items-center gap-1"
                      >
                        <span>فتح</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Official Sources Ranked by Hierarchy */}
          {activeLaw.sources.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-xs font-semibold text-[#F0CB68]">مصادر التحقق الرسمية (مرتبة حسب هرمية الحجية)</p>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-x-5 gap-y-2">
                {[...activeLaw.sources]
                  .sort((a, b) => a.rank - b.rank)
                  .map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#D8CFAF] hover:text-[#F5D982] underline decoration-[#D4AF37]/30 underline-offset-4 min-h-[36px]"
                    >
                      <span>{src.label}</span>
                      <span className="text-[#918A7C]">({SOURCE_RANK_LABELS[src.rank].split(':')[0]})</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
              </div>
            </div>
          )}
        </section>

        {/* Three-Mode Switch & Compact Reading Toolbar */}
        <section className="no-print space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="وضع عرض النص"
              className="inline-flex rounded-xl border border-[#D4AF37]/25 bg-[#0E0E12] p-1 gap-1"
            >
              {(
                [
                  { id: 'effective', label: 'النص المعمول به' },
                  { id: 'original', label: 'النص الأصلي' },
                  { id: 'history', label: `سجل التعديلات (${allRevisionsTimeline.length})` },
                ] as { id: ReaderMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={readerMode === tab.id}
                  onClick={() => setReaderMode(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[40px] transition-colors whitespace-nowrap ${
                    readerMode === tab.id
                      ? 'gold-btn-metallic'
                      : 'text-[#C8BFA8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(14, s - 1))}
                aria-label="تصغير الخط"
                className="w-11 h-11 rounded-xl border border-[#D4AF37]/25 bg-[#0E0E12] text-sm font-bold text-[#F7F3E8] hover:border-[#D4AF37]/50"
              >
                أ-
              </button>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(24, s + 1))}
                aria-label="تكبير الخط"
                className="w-11 h-11 rounded-xl border border-[#D4AF37]/25 bg-[#0E0E12] text-sm font-bold text-[#F7F3E8] hover:border-[#D4AF37]/50"
              >
                أ+
              </button>
              {activeLaw.articles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMobileToc(true)}
                  className="lg:hidden px-3.5 py-2 rounded-xl border border-[#D4AF37]/25 bg-[#0E0E12] text-xs font-semibold text-[#F0CB68] min-h-[44px] flex items-center gap-1.5"
                >
                  <List className="w-4 h-4" />
                  <span>الفهرس</span>
                </button>
              )}
            </div>
          </div>

          {activeLaw.articles.length > 0 && readerMode !== 'history' && (
            <div className="grid sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-8 flex items-center gap-2 rounded-xl border border-[#D4AF37]/25 bg-[#0E0E12] px-3">
                <Search className="w-4 h-4 text-[#F0CB68] shrink-0" />
                <input
                  value={inLawQuery}
                  onChange={(e) => {
                    setInLawQuery(e.target.value);
                    setActiveMatchIndex(0);
                  }}
                  placeholder="ابحث بكلمة أو عبارة داخل هذا القانون..."
                  className="flex-1 bg-transparent text-xs sm:text-sm text-[#F7F3E8] placeholder:text-[#8E8779] outline-none min-h-[44px]"
                />
                {inLawMatches.length > 0 && (
                  <div className="flex items-center gap-1 text-[11px] text-[#F0CB68] tabular-nums-ar shrink-0">
                    <span>
                      {activeMatchIndex + 1}/{inLawMatches.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleNextInLawMatch(-1)}
                      aria-label="النتيجة السابقة"
                      className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNextInLawMatch(1)}
                      aria-label="النتيجة التالية"
                      className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <form onSubmit={handleJumpByNumber} className="sm:col-span-4 flex items-center gap-2">
                <input
                  value={articleJumpInput}
                  onChange={(e) => setArticleJumpInput(e.target.value)}
                  placeholder="انتقال لرقم مادة..."
                  className="flex-1 min-w-0 rounded-xl border border-[#D4AF37]/25 bg-[#0E0E12] px-3 text-xs sm:text-sm text-[#F7F3E8] placeholder:text-[#8E8779] tabular-nums-ar outline-none focus:border-[#D4AF37] min-h-[44px]"
                />
                <button
                  type="submit"
                  className="px-3.5 rounded-xl border border-[#D4AF37]/35 text-xs font-semibold text-[#F0CB68] hover:bg-[#D4AF37]/10 min-h-[44px] whitespace-nowrap"
                >
                  انتقل
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Main Reader Canvas */}
        <div className="no-print grid lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Chapters & Articles TOC Sidebar */}
          {activeLaw.articles.length > 0 && (
            <aside className="hidden lg:block lg:col-span-3 sticky top-24 gold-surface-subtle rounded-2xl p-4 space-y-3 max-h-[75vh] overflow-y-auto">
              <p className="text-xs font-bold text-[#F0CB68] flex items-center gap-1.5">
                <List className="w-4 h-4" />
                <span>فهرس المواد ({activeLaw.articles.length})</span>
              </p>
              <div className="gold-hairline" />
              {chapters.length > 0 && (
                <div className="space-y-1 pb-2 border-b border-[#D4AF37]/15">
                  {chapters.map((ch) => {
                    const firstArt = activeLaw.articles.find((a) => a.chapter === ch);
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => firstArt && scrollToArticle(firstArt.id)}
                        className="w-full text-right text-xs text-[#E5DFD2] hover:text-[#F5D982] py-1.5 leading-snug"
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="space-y-1">
                {activeLaw.articles.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => scrollToArticle(art.id)}
                    className={`w-full text-right text-xs px-2.5 py-2 rounded-lg transition-colors tabular-nums-ar ${
                      highlightedArticleId === art.id
                        ? 'bg-[#D4AF37]/18 text-[#F5D982] font-bold'
                        : 'text-[#C8BFA8] hover:text-white hover:bg-white/[0.03]'
                    }`}
                  >
                    مادة ({art.number}){art.title ? ` — ${art.title}` : ''}
                  </button>
                ))}
              </div>
            </aside>
          )}

          {/* Articles Stream or History Timeline */}
          <div className={activeLaw.articles.length > 0 ? 'lg:col-span-9 space-y-4' : 'lg:col-span-12 space-y-4'}>
            {activeLaw.articles.length === 0 ? (
              <div className="gold-surface-card rounded-2xl p-6 sm:p-10 text-center space-y-4">
                <BookOpen className="w-9 h-9 text-[#D4AF37]/60 mx-auto" />
                <div className="space-y-1.5 max-w-lg mx-auto">
                  <h2 className="font-display text-xl text-[#F7F3E8]">
                    فهرس رسمي — النص الكامل غير محمّل بعد
                  </h2>
                  <p className="text-sm text-[#B8B1A1] leading-relaxed">
                    حرصاً على الدقة القانونية وعدم اختلاق أي مادة من الذاكرة، لا يحتوي هذا القانون على نص مدمج غير مطابق. يمكنك فتح المصدر الرسمي أعلاه أو استيراد النص الكامل (JSON / نص رسمي) ليُحفظ محلياً أوفلاين وتبحث في كل مواده.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setImportModalLaw(activeLaw)}
                    className="gold-btn-metallic px-5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] flex items-center gap-2"
                  >
                    <FileUp className="w-4 h-4" />
                    <span>استيراد النص الكامل لهذا القانون</span>
                  </button>
                  {activeLaw.sources[0] && (
                    <a
                      href={activeLaw.sources[0].url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-xl border border-[#D4AF37]/35 text-xs font-semibold text-[#F0CB68] hover:bg-[#D4AF37]/10 min-h-[44px] inline-flex items-center gap-1.5"
                    >
                      <span>فتح المصدر الرسمي</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ) : readerMode === 'history' ? (
              <div className="gold-surface-card rounded-2xl p-5 sm:p-6 space-y-4">
                <h2 className="font-display text-xl text-[#F7F3E8] flex items-center gap-2">
                  <History className="w-5 h-5 text-[#F0CB68]" />
                  <span>الخط الزمني للتعديلات على مستوى المواد</span>
                </h2>
                {allRevisionsTimeline.length === 0 ? (
                  <p className="text-sm text-[#B8B1A1] py-6 leading-relaxed">
                    لا توجد تعديلات مضافة على مستوى المواد داخل هذا النص حتى الآن. يمكنك إضافة أي تعديل رسمي من زر «إضافة تعديل» أسفل أي مادة مع الاحتفاظ بنصها الأصلي.
                  </p>
                ) : (
                  <div className="space-y-4 divide-y divide-[#D4AF37]/15">
                    {allRevisionsTimeline.map(({ article, revision }) => (
                      <div key={revision.id} className="pt-4 first:pt-0 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#F0CB68] tabular-nums-ar">
                            مادة ({article.number}) · {revision.amendingLawTitle}
                          </span>
                          <span className="text-[#9E9788] tabular-nums-ar">
                            النشر: {revision.publishedDate} · النفاذ: {revision.effectiveDate}
                          </span>
                        </div>
                        <p className="text-xs text-[#C8BFA8]">المرجع: {revision.sourceRef}</p>
                        {revision.transitionalNote && (
                          <p className="text-xs text-amber-200">حكم انتقالي: {revision.transitionalNote}</p>
                        )}
                        <p className="text-sm text-[#F7F3E8] leading-[1.9] max-w-[72ch] whitespace-pre-wrap">
                          {revision.newText}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              activeLaw.articles.map((art) => {
                const eff = resolveEffectiveArticleText(art, todayIso);
                const displayedText = readerMode === 'original' ? art.originalText : eff.text;
                const displayedStatus = readerMode === 'original' ? art.status : eff.effectiveStatus;
                const isMatch = inLawMatches.includes(art.id);
                const isHighlighted = highlightedArticleId === art.id;
                const noteKey = `${activeLaw.id}::${art.id}`;
                const savedNote = legislationState.articleNotes[noteKey];
                const isBookmarked = legislationState.bookmarkedArticles.some((b) => b.key === noteKey);
                const isNoteOpen = expandedNoteId === art.id;

                return (
                  <article
                    key={art.id}
                    ref={(el) => {
                      articleRefs.current[art.id] = el;
                    }}
                    className={`gold-surface-card rounded-2xl p-5 sm:p-6 space-y-4 transition-all ${
                      isHighlighted
                        ? 'ring-2 ring-[#F0CB68]/80'
                        : isMatch
                          ? 'border-[#D4AF37]/55'
                          : ''
                    }`}
                  >
                    {(art.chapter || art.section) && (
                      <p className="text-[11px] text-[#9E9788]">
                        {[art.chapter, art.section].filter(Boolean).join(' · ')}
                      </p>
                    )}

                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D4AF37]/15 pb-2.5">
                      <h3 className="text-base sm:text-lg font-bold text-[#F5D982] tabular-nums-ar">
                        مادة ({art.number}){art.title ? ` — ${art.title}` : ''}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#B8B1A1]">
                        <span>{ARTICLE_STATUS_LABELS[displayedStatus]}</span>
                        {art.sourceVerified && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-300">مطابَقة للجريدة الرسمية</span>
                          </>
                        )}
                      </div>
                    </div>

                    <p
                      style={{ fontSize: `${fontScale}px` }}
                      className="text-[#F7F3E8] leading-[1.95] max-w-[70ch] whitespace-pre-wrap"
                    >
                      {displayedText}
                    </p>

                    {readerMode === 'effective' && eff.activeRevision && (
                      <p className="text-xs text-[#F0CB68]">
                        النص الساري بموجب: {eff.activeRevision.amendingLawTitle} (نفاذ:{' '}
                        <span className="tabular-nums-ar">{eff.activeRevision.effectiveDate}</span>)
                      </p>
                    )}

                    {/* Visually separated personal lawyer note */}
                    {savedNote && !isNoteOpen && (
                      <div className="rounded-xl border border-dashed border-[#D4AF37]/35 bg-[#12110E] p-3.5 space-y-1">
                        <p className="text-[11px] font-bold text-[#F0CB68]">
                          ملاحظتي الخاصة (منفصلة عن النص التشريعي)
                        </p>
                        <p className="text-xs sm:text-sm text-[#E5DFD2] leading-relaxed whitespace-pre-wrap">
                          {savedNote.text}
                        </p>
                      </div>
                    )}

                    {isNoteOpen && (
                      <div className="rounded-xl border border-dashed border-[#D4AF37]/45 bg-[#12110E] p-3.5 space-y-2.5">
                        <p className="text-xs font-bold text-[#F0CB68]">
                          تدوين ملاحظة شخصية — محفوظة محلياً ومفصولة عن النص الرسمي
                        </p>
                        <textarea
                          rows={3}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="اكتب ملاحظتك العملية أو ربطها بقضية أو دفع..."
                          className="w-full rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/25 p-3 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37]"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedNoteId(null)}
                            className="px-3.5 py-2 rounded-lg text-xs text-[#C8BFA8] min-h-[40px]"
                          >
                            إلغاء
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveArticleNote(activeLaw, art)}
                            className="gold-btn-metallic px-4 py-2 rounded-lg text-xs font-bold min-h-[40px]"
                          >
                            حفظ الملاحظة
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Compact per-article action bar */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#D4AF37]/10 text-xs">
                      <button
                        type="button"
                        onClick={() => handleCopyArticle(activeLaw, art, displayedText)}
                        className="px-3 py-2 rounded-lg text-[#C8BFA8] hover:text-[#F5D982] hover:bg-white/[0.04] inline-flex items-center gap-1.5 min-h-[44px]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ مع العزو</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShareArticle(activeLaw, art, displayedText)}
                        className="px-3 py-2 rounded-lg text-[#C8BFA8] hover:text-[#F5D982] hover:bg-white/[0.04] inline-flex items-center gap-1.5 min-h-[44px]"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>مشاركة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleBookmarkArticle(activeLaw, art)}
                        className={`px-3 py-2 rounded-lg hover:bg-white/[0.04] inline-flex items-center gap-1.5 min-h-[44px] ${
                          isBookmarked ? 'text-[#F5D982] font-semibold' : 'text-[#C8BFA8] hover:text-[#F5D982]'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#F5D982]' : ''}`} />
                        <span>{isBookmarked ? 'محفوظة' : 'حفظ المادة'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNoteDraft(savedNote?.text || '');
                          setExpandedNoteId(isNoteOpen ? null : art.id);
                        }}
                        className="px-3 py-2 rounded-lg text-[#C8BFA8] hover:text-[#F5D982] hover:bg-white/[0.04] inline-flex items-center gap-1.5 min-h-[44px]"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{savedNote ? 'تعديل الملاحظة' : 'ملاحظة'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevisionModalTarget({ law: activeLaw, article: art })}
                        className="px-3 py-2 rounded-lg text-[#C8BFA8] hover:text-[#F5D982] hover:bg-white/[0.04] inline-flex items-center gap-1.5 min-h-[44px]"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>إضافة تعديل</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrint(art)}
                        className="px-3 py-2 rounded-lg text-[#C8BFA8] hover:text-[#F5D982] hover:bg-white/[0.04] inline-flex items-center gap-1.5 min-h-[44px]"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>طباعة المادة</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>

        {/* Mobile Bottom Drawer TOC */}
        {showMobileToc && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="فهرس مواد القانون"
            className="no-print lg:hidden fixed inset-0 z-50 bg-black/75 flex items-end"
            onClick={() => setShowMobileToc(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[70vh] overflow-y-auto gold-surface-card rounded-t-3xl border-t border-[#D4AF37]/40 p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#F0CB68]">فهرس المواد ({activeLaw.articles.length})</p>
                <button
                  type="button"
                  onClick={() => setShowMobileToc(false)}
                  className="w-10 h-10 rounded-xl border border-[#D4AF37]/25 flex items-center justify-center text-[#C8BFA8]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1">
                {activeLaw.articles.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => scrollToArticle(art.id)}
                    className="w-full text-right text-sm px-3 py-3 rounded-xl hover:bg-white/[0.05] text-[#F7F3E8] min-h-[44px] tabular-nums-ar"
                  >
                    مادة ({art.number}){art.title ? ` — ${art.title}` : ''}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Clean White A4 Print Sheet */}
        <div className="hidden print:block print-only-sheet bg-white text-[#111] p-[12mm] space-y-6">
          <header className="border-b-2 border-[#111] pb-4 space-y-1.5 text-center">
            <h1 className="text-xl font-bold">{activeLaw.title}</h1>
            <p className="text-xs">
              الحالة التشريعية: {LEGISLATION_STATUS_LABELS[effStatus]}
              {activeLaw.gazetteRef ? ` · ${activeLaw.gazetteRef}` : ''}
            </p>
            <p className="text-[11px] text-neutral-600">
              المصدر الرسمي: {activeLaw.sources[0]?.label || 'مكتبة التشريعات — آل ميزان'} · تاريخ الطباعة: {todayIso}
            </p>
          </header>
          <div className="space-y-5">
            {articlesForPrint.map((art) => {
              const body =
                readerMode === 'original'
                  ? art.originalText
                  : resolveEffectiveArticleText(art, todayIso).text;
              return (
                <section key={art.id} className="space-y-1.5 border-b border-neutral-300 pb-4">
                  <h2 className="text-sm font-bold">
                    مادة ({art.number}){art.title ? ` — ${art.title}` : ''}
                  </h2>
                  <p className="text-sm leading-[1.9] whitespace-pre-wrap">{body}</p>
                </section>
              );
            })}
          </div>
        </div>

        {/* Modals inside Reader */}
        {importModalLaw && (
          <LegislationImportModal
            targetLaw={importModalLaw === 'new' ? null : importModalLaw}
            onClose={() => setImportModalLaw(null)}
            onImport={handleImportLaw}
          />
        )}
        {approveModalLaw && (
          <ApproveLawReviewModal
            law={approveModalLaw}
            defaultReviewerName={lawyerName}
            onClose={() => setApproveModalLaw(null)}
            onApprove={(meta) => handleApproveLaw(approveModalLaw, meta)}
          />
        )}
        {revisionModalTarget && (
          <AddArticleRevisionModal
            law={revisionModalTarget.law}
            article={revisionModalTarget.article}
            defaultReviewerName={lawyerName}
            onClose={() => setRevisionModalTarget(null)}
            onAddRevision={(rev) =>
              handleAddRevision(revisionModalTarget.law, revisionModalTarget.article, rev)
            }
          />
        )}
      </div>
    );
  }

  // ─────────────────── Main Library Landing View ───────────────────
  return (
    <div className="space-y-6 pb-12">
      {/* Sculpted Page Header */}
      <SculptedSectionHeader
        visual={ARTWORK_MAP.admin}
        eyebrow={`فهرس منظّم · ${allLaws.length} تشريعاً مصرياً أوفلاين`}
        title="مكتبة التشريعات والقوانين المصرية"
        subtitle="فصل صريح بين الساري والمؤجل والتاريخي مع استيراد ومراجعة النصوص الرسمية أوفلاين."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/30 bg-[#0C0C0F]/80 text-xs font-semibold text-[#F0CB68] hover:text-[#F8E39A] min-h-[44px] inline-flex items-center gap-1.5"
            >
              <ArrowRight className="w-4 h-4" />
              <span>الرئيسية</span>
            </button>
            <button
              type="button"
              onClick={() => setImportModalLaw('new')}
              className="gold-btn-metallic px-4 py-2.5 rounded-xl text-xs font-bold min-h-[44px] inline-flex items-center justify-center gap-2 shrink-0"
            >
              <FileUp className="w-4 h-4" />
              <span>استيراد قانون / نص رسمي</span>
            </button>
          </div>
        }
      />

      {/* Unified Search Bar */}
      <section className="gold-surface-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-3 rounded-xl bg-[#0E0E12] border border-[#D4AF37]/30 px-4">
          <Search className="w-5 h-5 text-[#F0CB68] shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم القانون، رقم/سنة القانون (مثال 160/2026)، رقم مادة، أو كلمة داخل النصوص..."
            className="flex-1 bg-transparent text-sm text-[#F7F3E8] placeholder:text-[#8E8779] outline-none min-h-[48px]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="مسح البحث"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9E9788] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: `الكل (${statusCounts.all})` },
              { id: 'active', label: `سارٍ (${statusCounts.active})` },
              { id: 'active_deferred_repeal', label: `إلغاء مؤجل (${statusCounts.active_deferred_repeal})` },
              { id: 'upcoming', label: `مؤجل لم يبدأ (${statusCounts.upcoming})` },
              { id: 'repealed', label: `تاريخي / ملغى (${statusCounts.repealed})` },
              { id: 'needs_review', label: `يحتاج مراجعة (${statusCounts.needs_review})` },
            ] as { id: LegislationStatus | 'all'; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors border tabular-nums-ar ${
                statusFilter === tab.id
                  ? 'gold-btn-metallic border-transparent'
                  : 'border-[#D4AF37]/20 text-[#C8BFA8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Mandatory Transitional Comparisons Panel */}
      {!query && statusFilter === 'all' && sectorFilter === 'all' && (
        <section aria-label="الانتقالات التشريعية الحرجة" className="space-y-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-xl sm:text-2xl text-[#F7F3E8]">
              لوحة الانتقالات التشريعية والمقارنة الزمنية
            </h2>
            <p className="text-xs text-[#9E9788]">
              توضح القوانين السارية والمؤجلة والتاريخية حتى لا يُستند إلى نص قبل نفاذه أو بعد إلغائه.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            {TRANSITIONAL_COMPARISON_TRACKS.map((track) => {
              const trackVis = TRACK_VISUALS[track.id] || ARTWORK_MAP.admin;
              return (
                <div
                  key={track.id}
                  className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0C0C0F] flex flex-col"
                >
                  <div className="relative overflow-hidden px-5 pt-5 pb-4 border-b border-[#D4AF37]/15">
                    {trackVis.image ? (
                      <img
                        src={trackVis.image}
                        alt={trackVis.alt}
                        referrerPolicy="no-referrer"
                        className="absolute inset-y-0 left-0 h-full w-[68%] object-cover object-left opacity-70"
                      />
                    ) : (
                      <GoldMotifArtwork
                        motif={trackVis.motif}
                        className="absolute inset-0 w-full h-full opacity-85"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-l from-[#0C0C0F] via-[#0C0C0F]/92 via-[48%] to-[#0C0C0F]/18"
                    />
                    <div className="relative z-10 max-w-[74%] space-y-1">
                      <h3 className="font-display text-lg text-[#F5D982]">{track.title}</h3>
                      <p className="text-xs text-[#D4CCB9] leading-relaxed">{track.summary}</p>
                    </div>
                  </div>
                  <div className="p-4 space-y-2 flex-1">
                    {track.cards.map((card) => {
                      const law = allLaws.find((l) => l.id === card.lawId);
                      if (!law) return null;
                      const st = resolveEffectiveStatus(law, todayIso);
                      const sm = statusMeta(st);
                      return (
                        <button
                          key={card.lawId}
                          type="button"
                          onClick={() => openLaw(card.lawId)}
                          className={`w-full rounded-xl bg-[#111116]/95 hover:bg-[#191921] border ${sm.borderColor} p-3 text-right space-y-1 transition-colors min-h-[44px]`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className={`inline-flex items-center gap-1 font-bold ${sm.textColor}`}>
                              {sm.icon}
                              <span>{card.roleLabel}</span>
                            </span>
                            <span className="text-[#BEB7A8] num-ltr">
                              {law.lawNumber}/{law.lawYear}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#F7F3E8] tabular-nums-ar">
                            {card.dateHighlight}
                          </p>
                          <p className="text-[11px] text-[#C8BFA8] leading-snug">{card.note}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Sectors Filter Grid */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl text-[#F7F3E8]">
            القطاعات التشريعية ({CORE_SECTORS.length} تأسيسية + {EXPANSION_SECTORS.length} للتوسع)
          </h2>
          <div className="flex items-center gap-2">
            <select
              aria-label="نوع الأداة التشريعية"
              value={instrumentFilter}
              onChange={(e) => setInstrumentFilter(e.target.value as LegislationInstrumentKind | 'all')}
              className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3 py-2 text-xs text-[#F7F3E8] outline-none min-h-[40px]"
            >
              <option value="all">كل الأدوات التشريعية</option>
              {(Object.keys(INSTRUMENT_KIND_LABELS) as LegislationInstrumentKind[]).map((k) => (
                <option key={k} value={k}>
                  {INSTRUMENT_KIND_LABELS[k]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowExpansionSectors((v) => !v)}
              className="text-xs font-semibold text-[#F0CB68] hover:text-[#F8E39A] min-h-[40px] px-2"
            >
              {showExpansionSectors ? 'إخفاء قطاعات التوسع' : 'قطاعات التوسع'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <IllustratedOptionCard
            visual={{ motif: 'jurisdiction_scale', alt: 'كل القطاعات التشريعية' }}
            variant="compact"
            active={sectorFilter === 'all'}
            title="كل القطاعات"
            footer={<span className="tabular-nums-ar">{allLaws.length} تشريعاً</span>}
            onClick={() => setSectorFilter('all')}
          />
          {CORE_SECTORS.map((sec) => {
            const count = allLaws.filter((l) => l.sector === sec).length;
            return (
              <IllustratedOptionCard
                key={sec}
                visual={LEGISLATION_SECTOR_VISUALS[sec]}
                variant="compact"
                active={sectorFilter === sec}
                title={LEGISLATION_SECTOR_LABELS[sec]}
                footer={<span className="tabular-nums-ar">{count} تشريعاً</span>}
                onClick={() => setSectorFilter(sectorFilter === sec ? 'all' : sec)}
              />
            );
          })}
          {showExpansionSectors &&
            EXPANSION_SECTORS.map((sec) => {
              const count = allLaws.filter((l) => l.sector === sec).length;
              return (
                <IllustratedOptionCard
                  key={sec}
                  visual={LEGISLATION_SECTOR_VISUALS[sec]}
                  variant="compact"
                  active={sectorFilter === sec}
                  title={LEGISLATION_SECTOR_LABELS[sec]}
                  footer={
                    <span className="tabular-nums-ar">
                      {count > 0 ? `${count} تشريعاً` : 'قطاع جاهز للتوسع'}
                    </span>
                  }
                  onClick={() => setSectorFilter(sectorFilter === sec ? 'all' : sec)}
                />
              );
            })}
        </div>
      </section>

      {/* Main Results Catalog */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl text-[#F7F3E8] tabular-nums-ar">
            {query || statusFilter !== 'all' || sectorFilter !== 'all' || instrumentFilter !== 'all'
              ? `نتائج البحث (${searchResults.length})`
              : 'دليل التشريعات المصرية'}
          </h2>
          {(query || statusFilter !== 'all' || sectorFilter !== 'all' || instrumentFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStatusFilter('all');
                setSectorFilter('all');
                setInstrumentFilter('all');
              }}
              className="text-xs text-[#F0CB68] hover:underline min-h-[36px]"
            >
              مسح التصفيات
            </button>
          )}
        </div>

        {searchResults.length === 0 ? (
          <div className="gold-surface-subtle rounded-2xl p-8 text-center space-y-3">
            <FileText className="w-8 h-8 text-[#D4AF37]/45 mx-auto" />
            <p className="text-sm text-[#C8BFA8]">
              لا توجد تشريعات مطابقة حالياً ضمن الفهرس أو النصوص المستوردة.
            </p>
            <button
              type="button"
              onClick={() => setImportModalLaw('new')}
              className="px-4 py-2 rounded-xl border border-[#D4AF37]/35 text-xs font-semibold text-[#F0CB68] min-h-[44px]"
            >
              إضافة / استيراد هذا التشريع الآن
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-3.5">
            {searchResults.map(({ law, effectiveStatus, matchedArticles }) => {
              const sm = statusMeta(effectiveStatus);
              const isFav = legislationState.favoriteLawIds.includes(law.id);
              return (
                <article
                  key={law.id}
                  className="gold-surface-card hover:border-[#D4AF37]/45 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => openLaw(law.id, matchedArticles[0]?.id)}
                    className="text-right space-y-2 w-full"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1.5 font-bold ${sm.textColor}`}>
                        {sm.icon}
                        <span>{LEGISLATION_STATUS_SHORT[effectiveStatus]}</span>
                      </span>
                      <span className="text-[#9E9788] tabular-nums-ar">
                        {law.lawNumber && law.lawYear
                          ? `${law.lawNumber} لسنة ${law.lawYear}`
                          : INSTRUMENT_KIND_LABELS[law.instrumentKind]}
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-[#F7F3E8] leading-snug">
                      {law.title}
                    </h3>
                    <p className="text-xs text-[#B8B1A1] leading-relaxed line-clamp-2">
                      {law.summary}
                    </p>

                    {matchedArticles.length > 0 && (
                      <p className="text-[11px] text-[#F0CB68] tabular-nums-ar">
                        تطابق داخل {matchedArticles.length} مادة (مثل مادة {matchedArticles[0].number})
                      </p>
                    )}
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#D4AF37]/12 text-[11px] text-[#9E9788]">
                    <span className="truncate">{CONTENT_STATUS_LABELS[law.contentStatus]}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(law.id)}
                        aria-label="إضافة للمفضلة"
                        className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/5 text-[#C8BFA8]"
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-[#F5D982] text-[#F5D982]' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openLaw(law.id, matchedArticles[0]?.id)}
                        className="px-3 py-1.5 rounded-lg text-[#F0CB68] hover:bg-[#D4AF37]/10 font-semibold min-h-[36px] inline-flex items-center gap-1"
                      >
                        <span>قراءة</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Compact Utility Rows: Favorites / Recently Read / Latest Updates / Most Used */}
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Favorites & Bookmarked Articles */}
        <section className="gold-surface-subtle rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-lg text-[#F7F3E8] flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-[#F0CB68]" />
            <span>المفضلة والمواد المحفوظة</span>
          </h3>
          <div className="gold-hairline" />
          {favoriteLaws.length === 0 && legislationState.bookmarkedArticles.length === 0 ? (
            <p className="text-xs text-[#9E9788] py-2">
              اضغط على النجمة بجانب أي قانون أو «حفظ المادة» داخل القارئ لتظهر هنا للرجوع السريع.
            </p>
          ) : (
            <div className="space-y-2">
              {favoriteLaws.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => openLaw(l.id)}
                  className="w-full text-right text-xs text-[#F7F3E8] hover:text-[#F5D982] py-1.5 flex items-center justify-between gap-2 min-h-[38px]"
                >
                  <span className="truncate">{l.shortTitle || l.title}</span>
                  <span className="text-[#9E9788] tabular-nums-ar shrink-0">
                    {l.lawNumber}/{l.lawYear}
                  </span>
                </button>
              ))}
              {legislationState.bookmarkedArticles.slice(0, 6).map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => openLaw(b.lawId, b.articleId)}
                  className="w-full text-right text-xs text-[#D8CFAF] hover:text-[#F5D982] py-1.5 border-t border-[#D4AF37]/10 min-h-[38px]"
                >
                  <span className="font-semibold text-[#F0CB68] tabular-nums-ar">
                    مادة ({b.articleNumber})
                  </span>{' '}
                  — {b.lawTitle}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Recently Read & Most Used */}
        <section className="gold-surface-subtle rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-lg text-[#F7F3E8] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#F0CB68]" />
            <span>
              {legislationState.recentlyRead.length > 0 ? 'آخر ما تمت قراءته' : 'الأكثر استخداماً'}
            </span>
          </h3>
          <div className="gold-hairline" />
          <div className="space-y-2">
            {legislationState.recentlyRead.length > 0
              ? legislationState.recentlyRead.slice(0, 6).map((r) => (
                  <button
                    key={r.lawId}
                    type="button"
                    onClick={() => openLaw(r.lawId, r.articleId)}
                    className="w-full text-right text-xs text-[#F7F3E8] hover:text-[#F5D982] py-1.5 flex items-center justify-between gap-2 min-h-[38px]"
                  >
                    <span className="truncate">{r.lawTitle}</span>
                    <span className="text-[#9E9788] tabular-nums-ar shrink-0">
                      {r.readAt.slice(0, 10)}
                    </span>
                  </button>
                ))
              : frequentLaws.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => openLaw(l.id)}
                    className="w-full text-right text-xs text-[#F7F3E8] hover:text-[#F5D982] py-1.5 flex items-center justify-between gap-2 min-h-[38px]"
                  >
                    <span className="truncate">{l.shortTitle || l.title}</span>
                    <span className="text-[#9E9788] tabular-nums-ar shrink-0">
                      {l.lawNumber}/{l.lawYear}
                    </span>
                  </button>
                ))}
          </div>
        </section>
      </div>

      {/* Latest Legislative Updates Log */}
      <section className="gold-surface-subtle rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-lg text-[#F7F3E8] flex items-center gap-2">
          <History className="w-4 h-4 text-[#F0CB68]" />
          <span>أحدث التشريعات والتعديلات الموثقة</span>
        </h3>
        <div className="gold-hairline" />
        <div className="divide-y divide-[#D4AF37]/12">
          {combinedUpdateLog.map((item) => (
            <div
              key={item.id}
              className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#F7F3E8]">{item.title}</p>
                <p className="text-xs text-[#B8B1A1] leading-relaxed">{item.description}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] text-[#9E9788] num-ltr">{item.date}</span>
                {item.lawId && (
                  <button
                    type="button"
                    onClick={() => openLaw(item.lawId!)}
                    className="text-xs text-[#F0CB68] hover:underline font-semibold min-h-[36px]"
                  >
                    عرض
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {importModalLaw && (
        <LegislationImportModal
          targetLaw={importModalLaw === 'new' ? null : importModalLaw}
          onClose={() => setImportModalLaw(null)}
          onImport={handleImportLaw}
        />
      )}
    </div>
  );
}
