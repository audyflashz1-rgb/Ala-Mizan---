import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  FileUp,
  History,
  X,
} from 'lucide-react';
import {
  CORE_SECTORS,
  EXPANSION_SECTORS,
  INSTRUMENT_KIND_LABELS,
  LEGISLATION_SECTOR_LABELS,
  type ArticleRevision,
  type LegislationArticle,
  type LegislationInstrumentKind,
  type LegislationRecord,
  type LegislationReviewMeta,
  type LegislationSector,
  type LegislationStatus,
} from '../types/legislation';
import {
  parseJsonLawImport,
  parseOfficialLawText,
} from '../lib/legislationEngine';
import { uid } from '../lib/storage';

interface ImportLawModalProps {
  targetLaw?: LegislationRecord | null;
  onClose: () => void;
  onImport: (law: LegislationRecord) => void;
}

export function LegislationImportModal({
  targetLaw,
  onClose,
  onImport,
}: ImportLawModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<'text' | 'json'>('text');
  const [title, setTitle] = useState(targetLaw?.title || '');
  const [lawNumber, setLawNumber] = useState(targetLaw?.lawNumber || '');
  const [lawYear, setLawYear] = useState(targetLaw?.lawYear || '');
  const [sector, setSector] = useState<LegislationSector>(targetLaw?.sector || 'civil_procedural');
  const [instrumentKind, setInstrumentKind] = useState<LegislationInstrumentKind>(
    targetLaw?.instrumentKind || 'law',
  );
  const [baseStatus, setBaseStatus] = useState<LegislationStatus>(
    targetLaw?.baseStatus || 'needs_review',
  );
  const [gazetteRef, setGazetteRef] = useState(targetLaw?.gazetteRef || '');
  const [publishedDate, setPublishedDate] = useState(targetLaw?.publishedDate || '');
  const [effectiveDate, setEffectiveDate] = useState(targetLaw?.effectiveDate || '');
  const [sourceUrl, setSourceUrl] = useState(targetLaw?.sources[0]?.url || 'https://www.alamiria.com');
  const [sourceLabel, setSourceLabel] = useState(
    targetLaw?.sources[0]?.label || 'المطابع الأميرية — الجريدة الرسمية',
  );
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo<{ articles: LegislationArticle[]; parseError?: string }>(() => {
    const clean = rawText.trim();
    if (!clean) return { articles: [] };
    try {
      if (mode === 'json') {
        const parsed = parseJsonLawImport(clean);
        return { articles: parsed.articles };
      }
      return { articles: parseOfficialLawText(clean) };
    } catch (err) {
      return {
        articles: [],
        parseError: err instanceof Error ? err.message : 'تعذّر تحليل النص.',
      };
    }
  }, [rawText, mode]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      if (file.name.toLowerCase().endsWith('.json')) {
        setMode('json');
        try {
          const parsed = parseJsonLawImport(content);
          setTitle((v) => v || parsed.title);
          setLawNumber((v) => v || parsed.lawNumber);
          setLawYear((v) => v || parsed.lawYear);
          if (parsed.sector) setSector(parsed.sector);
          if (parsed.instrumentKind) setInstrumentKind(parsed.instrumentKind);
          if (parsed.gazetteRef) setGazetteRef(parsed.gazetteRef);
          if (parsed.publishedDate) setPublishedDate(parsed.publishedDate);
          if (parsed.effectiveDate) setEffectiveDate(parsed.effectiveDate);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'خطأ في قراءة ملف JSON.');
        }
      } else {
        setMode('text');
      }
      setRawText(content);
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError('أدخل اسم التشريع أولاً.');
      return;
    }
    if (preview.parseError) {
      setError(preview.parseError);
      return;
    }
    if (preview.articles.length === 0) {
      setError(
        'لم يتم التقاط أي مواد — تأكد من أن كل مادة تبدأ بصيغة مثل «مادة (1)» أو «المادة 2 مكرر»، أو استخدم ملف JSON منظم.',
      );
      return;
    }

    const now = new Date().toISOString();
    const record: LegislationRecord = targetLaw
      ? {
          ...targetLaw,
          title: title.trim(),
          lawNumber: lawNumber.trim() || targetLaw.lawNumber,
          lawYear: lawYear.trim() || targetLaw.lawYear,
          sector,
          instrumentKind,
          gazetteRef: gazetteRef.trim() || targetLaw.gazetteRef,
          publishedDate: publishedDate || targetLaw.publishedDate,
          effectiveDate: effectiveDate || targetLaw.effectiveDate,
          contentStatus: 'imported_pending_review',
          articles: preview.articles,
          sources: sourceUrl.trim()
            ? [
                {
                  label: sourceLabel.trim() || 'مصدر رسمي مرفق بالاستيراد',
                  url: sourceUrl.trim(),
                  rank: 1,
                },
                ...targetLaw.sources.filter((s) => s.url !== sourceUrl.trim()),
              ]
            : targetLaw.sources,
          updatedAt: now,
        }
      : {
          id: uid('custom_law'),
          title: title.trim(),
          lawNumber: lawNumber.trim(),
          lawYear: lawYear.trim(),
          instrumentKind,
          sector,
          gazetteRef: gazetteRef.trim() || undefined,
          publishedDate: publishedDate || undefined,
          effectiveDate: effectiveDate || undefined,
          baseStatus,
          contentStatus: 'imported_pending_review',
          summary: `تشريع مستورد يدوياً (${preview.articles.length} مادة) — قيد المراجعة اليدوية قبل الاعتماد الرسمي.`,
          relations: [],
          sources: sourceUrl.trim()
            ? [
                {
                  label: sourceLabel.trim() || 'مصدر رسمي مدخل يدوياً',
                  url: sourceUrl.trim(),
                  rank: 1,
                },
              ]
            : [],
          articles: preview.articles,
          isCustom: true,
          createdAt: now,
          updatedAt: now,
        };

    onImport(record);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="استيراد نص رسمي لقانون أو تشريع"
      className="no-print fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl gold-surface-card rounded-t-3xl sm:rounded-2xl border border-[#D4AF37]/40 max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl text-[#F7F3E8] flex items-center gap-2">
              <FileUp className="w-5 h-5 text-[#F0CB68]" />
              <span>
                {targetLaw
                  ? `استيراد نص كامل: ${targetLaw.shortTitle || targetLaw.title}`
                  : 'استيراد قانون أو تشريع رسمي'}
              </span>
            </h2>
            <p className="text-xs text-[#B8B1A1]">
              يُحفظ النص المستورد محلياً بوسم «قيد المراجعة — لم يُطابق رسمياً بعد» حتى تعتمده يدوياً.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-11 h-11 rounded-xl border border-[#D4AF37]/25 flex items-center justify-center text-[#C8BFA8] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-[#D4AF37]/15 pb-3">
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[44px] transition-colors ${
              mode === 'text'
                ? 'gold-btn-metallic'
                : 'border border-[#D4AF37]/25 text-[#C8BFA8] hover:text-white'
            }`}
          >
            لصق / رفع نص رسمي (.txt / .md)
          </button>
          <button
            type="button"
            onClick={() => setMode('json')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[44px] transition-colors ${
              mode === 'json'
                ? 'gold-btn-metallic'
                : 'border border-[#D4AF37]/25 text-[#C8BFA8] hover:text-white'
            }`}
          >
            استيراد ملف JSON منظم
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-4 py-2 rounded-xl text-xs font-semibold min-h-[44px] border border-[#D4AF37]/35 text-[#F0CB68] hover:bg-[#D4AF37]/10 flex items-center gap-1.5 mr-auto"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>اختيار ملف من الجهاز</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.md,.json,text/plain,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="sm:col-span-2 space-y-1">
            <span className="text-xs text-[#C8BFA8]">اسم التشريع الكامل</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: قانون الإثبات في المواد المدنية والتجارية"
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">رقم القانون / القرار</span>
            <input
              value={lawNumber}
              onChange={(e) => setLawNumber(e.target.value)}
              placeholder="25"
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">السنة</span>
            <input
              value={lawYear}
              onChange={(e) => setLawYear(e.target.value)}
              placeholder="1968"
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
          {!targetLaw && (
            <>
              <label className="space-y-1">
                <span className="text-xs text-[#C8BFA8]">القطاع التشريعي</span>
                <select
                  value={sector}
                  onChange={(e) => setSector(e.target.value as LegislationSector)}
                  className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
                >
                  {[...CORE_SECTORS, ...EXPANSION_SECTORS].map((s) => (
                    <option key={s} value={s}>
                      {LEGISLATION_SECTOR_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#C8BFA8]">نوع الأداة التشريعية</span>
                <select
                  value={instrumentKind}
                  onChange={(e) => setInstrumentKind(e.target.value as LegislationInstrumentKind)}
                  className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
                >
                  {(Object.keys(INSTRUMENT_KIND_LABELS) as LegislationInstrumentKind[]).map((k) => (
                    <option key={k} value={k}>
                      {INSTRUMENT_KIND_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#C8BFA8]">الحالة المبدئية</span>
                <select
                  value={baseStatus}
                  onChange={(e) => setBaseStatus(e.target.value as LegislationStatus)}
                  className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
                >
                  <option value="needs_review">يحتاج مراجعة</option>
                  <option value="active">سارٍ ومعمول به</option>
                  <option value="active_deferred_repeal">سارٍ مؤقتاً (إلغاء مؤجل)</option>
                  <option value="upcoming">جديد — لم يبدأ العمل به بعد</option>
                  <option value="repealed">تاريخي / ملغى</option>
                </select>
              </label>
            </>
          )}
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">مرجع الجريدة الرسمية / الوقائع</span>
            <input
              value={gazetteRef}
              onChange={(e) => setGazetteRef(e.target.value)}
              placeholder="العدد ... في ..."
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">تاريخ النشر (اختياري)</span>
            <input
              type="date"
              value={publishedDate}
              onChange={(e) => setPublishedDate(e.target.value)}
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">تاريخ بدء السريان (اختياري)</span>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">اسم المصدر الرسمي</span>
            <input
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">رابط المصدر الرسمي</span>
            <input
              type="url"
              dir="ltr"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://www.alamiria.com/..."
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs text-[#C8BFA8]">
            {mode === 'text'
              ? 'الصق النص الرسمي (يتم التقاط «الباب» و«الفصل» و«مادة (1)» تلقائياً)'
              : 'محتوى JSON (title, lawNumber, lawYear, articles: [{ number, originalText, chapter }])'}
          </span>
          <textarea
            rows={8}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={
              mode === 'text'
                ? 'الباب الأول\nمادة (1): ...\nمادة (2): ...'
                : '{\n  "title": "...",\n  "lawNumber": "25",\n  "lawYear": "1968",\n  "articles": [{ "number": "1", "originalText": "..." }]\n}'
            }
            className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 p-3.5 text-sm text-[#F7F3E8] leading-relaxed outline-none focus:border-[#D4AF37]"
          />
        </label>

        {rawText.trim() && (
          <div className="rounded-xl bg-[#0E0E12] border border-[#D4AF37]/20 p-3.5 text-xs space-y-1">
            {preview.parseError ? (
              <p className="text-red-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{preview.parseError}</span>
              </p>
            ) : (
              <p className="text-[#F0CB68] tabular-nums-ar flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  تم التقاط <strong>{preview.articles.length}</strong> مادة بنجاح
                  {preview.articles.length > 0
                    ? ` (أول مادة: ${preview.articles[0].number} — آخر مادة: ${preview.articles[preview.articles.length - 1].number})`
                    : ''}
                </span>
              </p>
            )}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl bg-red-950/60 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#D4AF37]/15">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D4AF37]/30 px-4 py-2.5 text-xs font-semibold text-[#C8BFA8] hover:text-white min-h-[44px]"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="gold-btn-metallic rounded-xl px-5 py-2.5 text-xs font-bold min-h-[44px]"
          >
            حفظ محلياً (قيد المراجعة)
          </button>
        </div>
      </form>
    </div>
  );
}

interface ApproveReviewModalProps {
  law: LegislationRecord;
  defaultReviewerName: string;
  onClose: () => void;
  onApprove: (meta: LegislationReviewMeta) => void;
}

export function ApproveLawReviewModal({
  law,
  defaultReviewerName,
  onClose,
  onApprove,
}: ApproveReviewModalProps) {
  const [reviewerName, setReviewerName] = useState(defaultReviewerName);
  const [officialSource, setOfficialSource] = useState(
    law.gazetteRef || law.sources[0]?.label || '',
  );
  const [publishedDate, setPublishedDate] = useState(law.publishedDate || '');
  const [effectiveDate, setEffectiveDate] = useState(law.effectiveDate || '');
  const [affectedNotes, setAffectedNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewerName.trim() || !officialSource.trim()) {
      setError('يجب تسجيل اسم المراجع والمصدر الرسمي الذي طوبِق عليه النص.');
      return;
    }
    onApprove({
      reviewerName: reviewerName.trim(),
      officialSource: officialSource.trim(),
      publishedDate: publishedDate.trim(),
      effectiveDate: effectiveDate.trim(),
      affectedNotes: affectedNotes.trim() || undefined,
      approvedAt: new Date().toISOString(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="اعتماد النص بعد المراجعة اليدوية"
      className="no-print fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg gold-surface-card rounded-2xl border border-[#D4AF37]/40 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl text-[#F7F3E8] flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#F0CB68]" />
              <span>اعتماد النص بعد المطابقة الرسمية</span>
            </h2>
            <p className="text-xs text-[#B8B1A1] mt-1">{law.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-xl border border-[#D4AF37]/25 flex items-center justify-center text-[#C8BFA8]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-[#C8BFA8]">اسم المراجع (المحامي)</span>
          <input
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-[#C8BFA8]">المصدر الرسمي / عدد الجريدة الرسمية</span>
          <input
            value={officialSource}
            onChange={(e) => setOfficialSource(e.target.value)}
            placeholder="الجريدة الرسمية — العدد ... بتاريخ ..."
            className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">تاريخ النشر</span>
            <input
              type="date"
              value={publishedDate}
              onChange={(e) => setPublishedDate(e.target.value)}
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">تاريخ بدء السريان</span>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-xs text-[#C8BFA8]">ملاحظات عن القوانين/المواد المتأثرة (اختياري)</span>
          <textarea
            rows={2}
            value={affectedNotes}
            onChange={(e) => setAffectedNotes(e.target.value)}
            className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 p-3 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37]"
          />
        </label>

        {error && <p className="text-xs text-red-300">{error}</p>}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#D4AF37]/15">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D4AF37]/30 px-4 py-2.5 text-xs font-semibold text-[#C8BFA8] min-h-[44px]"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="gold-btn-metallic rounded-xl px-5 py-2.5 text-xs font-bold min-h-[44px]"
          >
            اعتماد رسمياً بعد المراجعة
          </button>
        </div>
      </form>
    </div>
  );
}

interface AddRevisionModalProps {
  law: LegislationRecord;
  article: LegislationArticle;
  defaultReviewerName: string;
  onClose: () => void;
  onAddRevision: (revision: ArticleRevision) => void;
}

export function AddArticleRevisionModal({
  law,
  article,
  defaultReviewerName,
  onClose,
  onAddRevision,
}: AddRevisionModalProps) {
  const [amendingLawTitle, setAmendingLawTitle] = useState('');
  const [action, setAction] = useState<ArticleRevision['action']>('amend');
  const [publishedDate, setPublishedDate] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [newText, setNewText] = useState(article.originalText);
  const [transitionalNote, setTransitionalNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amendingLawTitle.trim() || !sourceRef.trim()) {
      setError('أدخل اسم القانون/القرار المعدِّل ومرجع الجريدة الرسمية.');
      return;
    }
    onAddRevision({
      id: uid('rev'),
      amendingLawTitle: amendingLawTitle.trim(),
      action,
      publishedDate: publishedDate || new Date().toISOString().slice(0, 10),
      effectiveDate: effectiveDate || publishedDate || new Date().toISOString().slice(0, 10),
      sourceRef: sourceRef.trim(),
      newText: newText.trim(),
      transitionalNote: transitionalNote.trim() || undefined,
      reviewStatus: 'approved_by_lawyer',
      reviewerName: defaultReviewerName || 'المحامي',
      reviewedAt: new Date().toISOString(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="إضافة تعديل تشريعي على المادة"
      className="no-print fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl gold-surface-card rounded-t-3xl sm:rounded-2xl border border-[#D4AF37]/40 max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl text-[#F7F3E8] flex items-center gap-2">
              <History className="w-5 h-5 text-[#F0CB68]" />
              <span>إضافة تعديل على المادة ({article.number})</span>
            </h2>
            <p className="text-xs text-[#B8B1A1] mt-1">
              {law.shortTitle || law.title} — يُحفظ النص الأصلي دائماً دون حذف في سجل التعديلات.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-xl border border-[#D4AF37]/25 flex items-center justify-center text-[#C8BFA8]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-[#C8BFA8]">التشريع المعدِّل (رقم وسنة)</span>
          <input
            value={amendingLawTitle}
            onChange={(e) => setAmendingLawTitle(e.target.value)}
            placeholder="مثال: القانون رقم ... لسنة ..."
            className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
          />
        </label>

        <div className="grid sm:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">نوع التعديل</span>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as ArticleRevision['action'])}
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            >
              <option value="amend">تعديل</option>
              <option value="replace">استبدال</option>
              <option value="add">إضافة</option>
              <option value="repeal">إلغاء</option>
              <option value="postpone">تأجيل نفاذ</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">تاريخ النشر</span>
            <input
              type="date"
              value={publishedDate}
              onChange={(e) => setPublishedDate(e.target.value)}
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#C8BFA8]">تاريخ النفاذ</span>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-[#C8BFA8]">المرجع الرسمي (الجريدة الرسمية / العدد)</span>
          <input
            value={sourceRef}
            onChange={(e) => setSourceRef(e.target.value)}
            placeholder="الجريدة الرسمية — العدد ... في ..."
            className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs text-[#C8BFA8]">النص بعد التعديل</span>
          <textarea
            rows={5}
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 p-3.5 text-sm text-[#F7F3E8] leading-relaxed outline-none focus:border-[#D4AF37]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs text-[#C8BFA8]">حكم انتقالي أو ملاحظة (اختياري)</span>
          <input
            value={transitionalNote}
            onChange={(e) => setTransitionalNote(e.target.value)}
            className="w-full rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 px-3.5 py-2.5 text-sm text-[#F7F3E8] outline-none focus:border-[#D4AF37] min-h-[44px]"
          />
        </label>

        {error && <p className="text-xs text-red-300">{error}</p>}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#D4AF37]/15">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D4AF37]/30 px-4 py-2.5 text-xs font-semibold text-[#C8BFA8] min-h-[44px]"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="gold-btn-metallic rounded-xl px-5 py-2.5 text-xs font-bold min-h-[44px]"
          >
            إدراج التعديل في السجل
          </button>
        </div>
      </form>
    </div>
  );
}
