import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  Download,
  Eye,
  FilePlus2,
  FolderOpen,
  History,
  RotateCcw,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CaseFile,
  VaultDocumentCategory,
  VaultDocumentCopyType,
  VaultDocumentRecord,
  VaultDocumentVersion,
} from '../types/almizan';
import { DOCUMENT_CATEGORY_LABELS } from '../types/almizan';
import { ARTWORK_MAP } from '../lib/visualAssets';
import { SculptedSectionHeader } from './IllustratedOptionCard';
import {
  deleteDocumentBlobsForDocument,
  formatBytes,
  getTotalDocumentBlobsBytes,
  loadDocumentBlob,
  saveDocumentBlob,
  uid,
} from '../lib/storage';
import { sha256Hex } from '../lib/crypto';
import { exportBlobFile } from '../lib/platformBridge';
import type { PortfolioDocRow } from './DocumentPortfolioView';
import { ConfirmDeleteDialog } from './SafetyDialogs';

const COPY_TYPES: VaultDocumentCopyType[] = [
  'أصل',
  'صورة ضوئية',
  'صورة رسمية',
  'صورة طبق الأصل',
];

const MAX_RECOMMENDED_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per version warning

interface DocumentVaultViewProps {
  cases: CaseFile[];
  documents: VaultDocumentRecord[];
  scopedCaseId?: string;
  onSaveDocument: (doc: VaultDocumentRecord) => void;
  onDeleteDocument: (docId: string) => void;
  onBuildPortfolio: (rows: PortfolioDocRow[], caseId?: string) => void;
  onBack?: () => void;
  onNotify: (msg: string, tone?: 'normal' | 'error') => void;
}

export function DocumentVaultView({
  cases,
  documents,
  scopedCaseId,
  onSaveDocument,
  onDeleteDocument,
  onBuildPortfolio,
  onBack,
  onNotify,
}: DocumentVaultViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VaultDocumentCategory>('all');
  const [caseFilter, setCaseFilter] = useState<string>(scopedCaseId || 'all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Storage summary for binary attachments
  const [blobStats, setBlobStats] = useState<{ count: number; totalBytes: number }>({
    count: 0,
    totalBytes: 0,
  });

  // Add new document form modal/panel
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VaultDocumentCategory>('contract');
  const [documentDate, setDocumentDate] = useState(new Date().toISOString().slice(0, 10));
  const [copyType, setCopyType] = useState<VaultDocumentCopyType>('صورة ضوئية');
  const [linkedCaseId, setLinkedCaseId] = useState(scopedCaseId || '');
  const [clientName, setClientName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [versionNote, setVersionNote] = useState('النسخة الأولى');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const addFileInputRef = useRef<HTMLInputElement>(null);

  // Version history / add new version modal
  const [historyDocId, setHistoryDocId] = useState<string | null>(null);
  const [newVersionFile, setNewVersionFile] = useState<File | null>(null);
  const [newVersionNote, setNewVersionNote] = useState('');
  const [isUploadingVersion, setIsUploadingVersion] = useState(false);
  const versionFileInputRef = useRef<HTMLInputElement>(null);

  // Live preview modal for image/pdf blob
  const [previewState, setPreviewState] = useState<{
    title: string;
    fileName: string;
    mimeType: string;
    url: string;
  } | null>(null);

  // Delete confirmation
  const [pendingDelete, setPendingDelete] = useState<VaultDocumentRecord | null>(null);

  useEffect(() => {
    if (scopedCaseId) {
      setCaseFilter(scopedCaseId);
      setLinkedCaseId(scopedCaseId);
    }
  }, [scopedCaseId]);

  const refreshBlobStats = () => {
    getTotalDocumentBlobsBytes().then(setBlobStats);
  };

  useEffect(() => {
    refreshBlobStats();
  }, [documents.length]);

  useEffect(() => {
    return () => {
      if (previewState?.url) URL.revokeObjectURL(previewState.url);
    };
  }, [previewState]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents
      .filter((doc) => {
        if (scopedCaseId && doc.caseId !== scopedCaseId) return false;
        if (!scopedCaseId && caseFilter !== 'all') {
          if (caseFilter === 'unlinked' && doc.caseId) return false;
          if (caseFilter !== 'unlinked' && doc.caseId !== caseFilter) return false;
        }
        if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
        if (!q) return true;
        const parent = cases.find((c) => c.id === doc.caseId);
        const hay = [
          doc.title,
          doc.clientName,
          doc.purpose,
          doc.tags.join(' '),
          DOCUMENT_CATEGORY_LABELS[doc.category],
          parent ? `${parent.caseNumber}/${parent.caseYear} ${parent.courtName}` : '',
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [documents, search, categoryFilter, caseFilter, scopedCaseId, cases]);

  const historyDoc = historyDocId
    ? documents.find((d) => d.id === historyDocId) || null
    : null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const resetAddForm = () => {
    setTitle('');
    setCategory('contract');
    setDocumentDate(new Date().toISOString().slice(0, 10));
    setCopyType('صورة ضوئية');
    setLinkedCaseId(scopedCaseId || '');
    setClientName('');
    setPurpose('');
    setTagsText('');
    setVersionNote('النسخة الأولى');
    setSelectedFile(null);
    setShowAddForm(false);
  };

  const handleCreateDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (selectedFile && selectedFile.size > MAX_RECOMMENDED_FILE_BYTES) {
      onNotify(
        `حجم الملف كبير جداً (${formatBytes(selectedFile.size)}). يُفضّل ألا يتجاوز 20 ميجابايت لكل إصدار للحفاظ على سرعة الهاتف.`,
        'error',
      );
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const docId = uid('doc');
      const versionId = uid('ver');
      let sha256: string | undefined;
      let hasBinaryBlob = false;

      if (selectedFile) {
        const buffer = await selectedFile.arrayBuffer();
        sha256 = await sha256Hex(new Uint8Array(buffer));
        const saveRes = await saveDocumentBlob(versionId, docId, selectedFile);
        if (!saveRes.ok) {
          onNotify(saveRes.error || 'تعذّر حفظ ملف المستند محلياً.', 'error');
          setIsSaving(false);
          return;
        }
        hasBinaryBlob = true;
      }

      const v1: VaultDocumentVersion = {
        id: versionId,
        documentId: docId,
        versionNumber: 1,
        fileName: selectedFile?.name || 'سجل مرجعي بدون مرفق',
        mimeType: selectedFile?.type || 'text/plain',
        sizeBytes: selectedFile?.size || 0,
        sha256,
        note: versionNote.trim() || 'النسخة الأولى',
        hasBinaryBlob,
        createdAt: now,
      };

      const record: VaultDocumentRecord = {
        id: docId,
        title: title.trim(),
        category,
        documentDate,
        copyType,
        caseId: linkedCaseId,
        clientName: clientName.trim(),
        purpose: purpose.trim(),
        tags: tagsText
          .split(/[،,]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 12),
        currentVersionId: versionId,
        currentVersionNumber: 1,
        versions: [v1],
        syncState: 'local',
        revision: 1,
        createdAt: now,
        updatedAt: now,
      };

      onSaveDocument(record);
      refreshBlobStats();
      resetAddForm();
      onNotify(
        hasBinaryBlob
          ? 'تم حفظ المستند ومرفقه بأمان داخل الخزينة (الإصدار v1).'
          : 'تم حفظ سجل المستند المرجعي داخل الخزينة (الإصدار v1).',
      );
    } catch {
      onNotify('حدث خطأ أثناء معالجة الملف — أعد المحاولة.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUploadNewVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyDoc) return;
    if (!newVersionFile && !newVersionNote.trim()) {
      onNotify('أرفق ملفاً جديداً أو اكتب وصفاً للتعديل في هذا الإصدار.', 'error');
      return;
    }
    if (newVersionFile && newVersionFile.size > MAX_RECOMMENDED_FILE_BYTES) {
      onNotify('حجم الملف يتجاوز الحد الموصى به (20 ميجابايت).', 'error');
      return;
    }

    setIsUploadingVersion(true);
    try {
      const now = new Date().toISOString();
      const nextNum =
        Math.max(0, ...historyDoc.versions.map((v) => v.versionNumber)) + 1;
      const versionId = uid('ver');
      let sha256: string | undefined;
      let hasBinaryBlob = false;

      if (newVersionFile) {
        const buffer = await newVersionFile.arrayBuffer();
        sha256 = await sha256Hex(new Uint8Array(buffer));
        const saveRes = await saveDocumentBlob(versionId, historyDoc.id, newVersionFile);
        if (!saveRes.ok) {
          onNotify(saveRes.error || 'تعذّر حفظ الإصدار الجديد.', 'error');
          setIsUploadingVersion(false);
          return;
        }
        hasBinaryBlob = true;
      }

      const nextVersion: VaultDocumentVersion = {
        id: versionId,
        documentId: historyDoc.id,
        versionNumber: nextNum,
        fileName: newVersionFile?.name || `مراجعة نصية v${nextNum}`,
        mimeType: newVersionFile?.type || 'text/plain',
        sizeBytes: newVersionFile?.size || 0,
        sha256,
        note: newVersionNote.trim() || `تحديث إلى الإصدار v${nextNum}`,
        hasBinaryBlob,
        createdAt: now,
      };

      onSaveDocument({
        ...historyDoc,
        currentVersionId: versionId,
        currentVersionNumber: nextNum,
        versions: [nextVersion, ...historyDoc.versions],
        revision: (historyDoc.revision || 0) + 1,
        updatedAt: now,
      });

      setNewVersionFile(null);
      setNewVersionNote('');
      refreshBlobStats();
      onNotify(`تم حفظ الإصدار v${nextNum} مع الاحتفاظ بكل الإصدارات السابقة.`);
    } catch {
      onNotify('تعذّر حفظ الإصدار الجديد — أعد المحاولة.', 'error');
    } finally {
      setIsUploadingVersion(false);
    }
  };

  const handleRestoreVersion = (doc: VaultDocumentRecord, ver: VaultDocumentVersion) => {
    const now = new Date().toISOString();
    onSaveDocument({
      ...doc,
      currentVersionId: ver.id,
      currentVersionNumber: ver.versionNumber,
      revision: (doc.revision || 0) + 1,
      updatedAt: now,
    });
    onNotify(`تم اعتماد الإصدار v${ver.versionNumber} كإصدار حالي نشط دون حذف أي إصدار آخر.`);
  };

  const handleOpenPreview = async (doc: VaultDocumentRecord, ver: VaultDocumentVersion) => {
    if (!ver.hasBinaryBlob) {
      onNotify('هذا الإصدار سجل مرجعي لا يحتوي على ملف مرفق.');
      return;
    }
    const stored = await loadDocumentBlob(ver.id);
    if (!stored) {
      onNotify('تعذّر العثور على الملف المحلي لهذا الإصدار على هذا الجهاز.', 'error');
      return;
    }
    if (previewState?.url) URL.revokeObjectURL(previewState.url);
    const url = URL.createObjectURL(stored.blob);
    setPreviewState({
      title: `${doc.title} (v${ver.versionNumber})`,
      fileName: ver.fileName,
      mimeType: stored.mimeType || ver.mimeType,
      url,
    });
  };

  const handleDownloadVersion = async (ver: VaultDocumentVersion) => {
    const stored = await loadDocumentBlob(ver.id);
    if (!stored) {
      onNotify('الملف غير موجود محلياً على هذا الجهاز.', 'error');
      return;
    }
    try {
      const outcome = await exportBlobFile({
        filename: ver.fileName || `document-v${ver.versionNumber}`,
        blob: stored.blob,
        title: ver.fileName || `مستند - إصدار ${ver.versionNumber}`,
      });
      onNotify(
        outcome === 'shared'
          ? 'تم تجهيز المستند — اختر الحفظ أو المشاركة من قائمة الهاتف.'
          : 'تم بدء تنزيل المستند.',
      );
    } catch {
      onNotify('تعذّر تصدير المستند على هذا الجهاز.', 'error');
    }
  };

  const handleAssemblePortfolio = () => {
    const picked = documents.filter((d) => selectedIds.includes(d.id));
    if (picked.length === 0) return;
    const rows: PortfolioDocRow[] = picked.map((d) => ({
      id: uid('prow'),
      date: d.documentDate || '',
      description: d.title,
      copyType: d.copyType,
      purpose: d.purpose || '',
    }));
    const commonCaseId =
      scopedCaseId ||
      (picked.every((d) => d.caseId && d.caseId === picked[0].caseId)
        ? picked[0].caseId
        : undefined);
    onBuildPortfolio(rows, commonCaseId);
    setSelectedIds([]);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    await deleteDocumentBlobsForDocument(pendingDelete.id);
    onDeleteDocument(pendingDelete.id);
    setSelectedIds((prev) => prev.filter((id) => id !== pendingDelete.id));
    if (historyDocId === pendingDelete.id) setHistoryDocId(null);
    setPendingDelete(null);
    refreshBlobStats();
    onNotify('تم حذف المستند وكافة إصداراته المحلية من الخزينة.');
  };

  const isStandalone = !scopedCaseId;

  return (
    <div className="space-y-5 pb-8">
      {/* Header (only full heading when standalone) */}
      {isStandalone && (
        <SculptedSectionHeader
          visual={ARTWORK_MAP.vault}
          eyebrow={`${documents.length} مستند · ${blobStats.count} مرفق (${formatBytes(blobStats.totalBytes)})`}
          title="خزينة المستندات وإصداراتها"
          subtitle="حفظ محلي آمن للـ PDF والصور بسجل إصدارات كامل."
          action={
            <div className="flex flex-wrap items-center gap-2">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/30 bg-[#0C0C0F]/85 text-xs font-semibold text-[#F0CB68] hover:text-[#F8E39A] min-h-[44px]"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>الرئيسية</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="gold-btn-metallic inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] shrink-0"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>{showAddForm ? 'إغلاق نموذج الإضافة' : 'إضافة مستند جديد'}</span>
              </button>
            </div>
          }
        />
      )}

      {!isStandalone && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-2xl text-[#F5D982]">
              مستندات القضية ({filteredDocs.length})
            </h2>
            <p className="text-xs text-[#9E9788]">
              تعديل بيانات القضية لا يحذف أو يستبدل أي مستند أو إصدار داخل الخزينة.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="gold-btn-metallic inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold min-h-[44px] shrink-0"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>{showAddForm ? 'إغلاق النموذج' : 'إضافة مستند للقضية'}</span>
          </button>
        </div>
      )}

      {/* Selected Batch Bar -> Build Portfolio */}
      {selectedIds.length > 0 && (
        <div className="rounded-2xl border border-[#D4AF37]/50 bg-[#1B170B]/95 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-[#F8E39A] tabular-nums-ar">
            تم تحديد {selectedIds.length} مستنداً لتكوين حافظة مستندات A4
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAssemblePortfolio}
              className="gold-btn-metallic inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold min-h-[40px]"
            >
              <FolderOpen className="w-4 h-4" />
              <span>إنشاء حافظة مستندات A4</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-3 py-2 rounded-xl text-xs text-[#C8BFA8] border border-[#D4AF37]/25 hover:text-white min-h-[40px]"
            >
              إلغاء التحديد
            </button>
          </div>
        </div>
      )}

      {/* Add Document Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateDocument}
          className="gold-surface-card rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl text-[#F5D982]">إضافة مستند جديد للخزينة</h3>
            <button
              type="button"
              onClick={resetAddForm}
              aria-label="إغلاق"
              className="p-2 text-[#9E9788] hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[#C8BFA8] block">عنوان / وصف المستند *</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: عقد بيع ابتدائي محرر بين الطرفين"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[#C8BFA8] block">التصنيف</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VaultDocumentCategory)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              >
                {(Object.keys(DOCUMENT_CATEGORY_LABELS) as VaultDocumentCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {DOCUMENT_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#C8BFA8] block">نوع النسخة</span>
              <select
                value={copyType}
                onChange={(e) => setCopyType(e.target.value as VaultDocumentCopyType)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              >
                {COPY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#C8BFA8] block">تاريخ المستند</span>
              <input
                type="date"
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
              />
            </label>

            {isStandalone && (
              <label className="space-y-1">
                <span className="text-[#C8BFA8] block">ربط بقضية (اختياري)</span>
                <select
                  value={linkedCaseId}
                  onChange={(e) => setLinkedCaseId(e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                >
                  <option value="">بدون ربط بقضية محددة</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      قضية {c.caseNumber}/{c.caseYear} — {c.courtName}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="space-y-1">
              <span className="text-[#C8BFA8] block">اسم الموكل (اختياري)</span>
              <input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="لسهولة البحث والفرز"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[#C8BFA8] block">وسوم مختصرة (مفصولة بفاصلة)</span>
              <input
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="مثال: بيع، توقيع أصلي، شهر عقاري"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="text-[#C8BFA8] block">وجه الاستدلال / ملاحظات الحافظة</span>
              <input
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="مثال: لإثبات سداد كامل الثمن والحيازة الهادئة"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
            </label>

            {/* File Picker */}
            <div className="sm:col-span-2 space-y-2">
              <span className="text-[#C8BFA8] block">
                ملف المستند (PDF أو صورة من الهاتف — اختياري)
              </span>
              <input
                ref={addFileInputRef}
                type="file"
                accept="application/pdf,image/*"
                className="hidden"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => addFileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[44px]"
                >
                  <Upload className="w-4 h-4" />
                  <span>{selectedFile ? 'تغيير الملف' : 'اختيار PDF أو صورة'}</span>
                </button>
                {selectedFile ? (
                  <span className="text-xs text-[#E6DEC9]">
                    {selectedFile.name} ·{' '}
                    <span className="tabular-nums-ar">{formatBytes(selectedFile.size)}</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-[#8E8779]">
                    يُحفظ محلياً في خزينة منفصلة عن بيانات القضية (حتى 20 ميجابايت لكل إصدار).
                  </span>
                )}
              </div>
            </div>

            <label className="space-y-1 sm:col-span-2">
              <span className="text-[#C8BFA8] block">ملاحظة الإصدار الأول</span>
              <input
                value={versionNote}
                onChange={(e) => setVersionNote(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="gold-btn-metallic px-6 py-2.5 rounded-xl text-xs font-bold min-h-[44px] disabled:opacity-50"
            >
              {isSaving ? 'جارٍ الحفظ في الخزينة...' : 'حفظ المستند (v1)'}
            </button>
            <button
              type="button"
              onClick={resetAddForm}
              className="px-4 py-2.5 rounded-xl text-xs text-[#B8B1A1] border border-[#D4AF37]/20 hover:text-white min-h-[44px]"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Row */}
      <div className="grid sm:grid-cols-12 gap-2.5">
        <div className="relative sm:col-span-6">
          <Search className="w-4 h-4 text-[#9E9788] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالعنوان أو الموكل أو الوسم أو رقم القضية..."
            className="w-full bg-[#121216]/95 border border-[#D4AF37]/22 rounded-xl pr-9 pl-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | VaultDocumentCategory)}
          aria-label="تصفية حسب التصنيف"
          className={`bg-[#121216]/95 border border-[#D4AF37]/22 rounded-xl px-3 py-2.5 text-xs text-[#F7F3E8] min-h-[44px] ${
            isStandalone ? 'sm:col-span-3' : 'sm:col-span-6'
          }`}
        >
          <option value="all">كل التصنيفات</option>
          {(Object.keys(DOCUMENT_CATEGORY_LABELS) as VaultDocumentCategory[]).map((k) => (
            <option key={k} value={k}>
              {DOCUMENT_CATEGORY_LABELS[k]}
            </option>
          ))}
        </select>
        {isStandalone && (
          <select
            value={caseFilter}
            onChange={(e) => setCaseFilter(e.target.value)}
            aria-label="تصفية حسب القضية"
            className="sm:col-span-3 bg-[#121216]/95 border border-[#D4AF37]/22 rounded-xl px-3 py-2.5 text-xs text-[#F7F3E8] min-h-[44px]"
          >
            <option value="all">كل القضايا</option>
            <option value="unlinked">غير مرتبطة بقضية</option>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                قضية {c.caseNumber}/{c.caseYear}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Document List */}
      {filteredDocs.length === 0 ? (
        <section className="gold-surface-card rounded-2xl p-8 text-center space-y-2.5">
          <FolderOpen className="w-8 h-8 text-[#D4AF37]/60 mx-auto" />
          <p className="text-sm font-medium text-[#F7F3E8]">
            {documents.length === 0
              ? 'خزينة المستندات فارغة حالياً'
              : 'لا توجد مستندات تطابق بحثك'}
          </p>
          <p className="text-xs text-[#9E9788] max-w-md mx-auto leading-relaxed">
            أضف العقود، التوكيلات، المحاضر، الأحكام، أو الإيصالات واحتفظ بكل إصداراتها لتجميع
            حافظة مستندات A4 بضغطة واحدة.
          </p>
        </section>
      ) : (
        <section className="gold-surface-card rounded-2xl divide-y divide-[#D4AF37]/12 overflow-hidden">
          {filteredDocs.map((doc) => {
            const checked = selectedIds.includes(doc.id);
            const activeVer =
              doc.versions.find((v) => v.id === doc.currentVersionId) || doc.versions[0];
            const parentCase = cases.find((c) => c.id === doc.caseId);

            return (
              <article
                key={doc.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.015] transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleSelect(doc.id)}
                    aria-label={checked ? `إلغاء تحديد ${doc.title}` : `تحديد ${doc.title}`}
                    className="mt-0.5 text-[#F0CB68] shrink-0 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-[#D4AF37]/10"
                  >
                    {checked ? (
                      <CheckSquare className="w-5 h-5" />
                    ) : (
                      <Square className="w-5 h-5 text-[#8E8779]" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm font-bold text-[#F7F3E8] leading-snug">
                      {doc.title}
                    </h3>
                    <p className="text-xs text-[#9E9788] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="text-[#F0CB68]">{DOCUMENT_CATEGORY_LABELS[doc.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{doc.copyType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums-ar">الإصدار v{doc.currentVersionNumber}</span>
                      {doc.versions.length > 1 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums-ar">{doc.versions.length} إصدارات</span>
                        </>
                      )}
                      {doc.documentDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums-ar">{doc.documentDate}</span>
                        </>
                      )}
                    </p>
                    <p className="text-xs text-[#B8B1A1]">
                      {parentCase
                        ? `قضية ${parentCase.caseNumber}/${parentCase.caseYear} — ${parentCase.courtName}`
                        : 'غير مرتبط بقضية'}
                      {doc.clientName ? ` · الموكل: ${doc.clientName}` : ''}
                    </p>
                    {doc.purpose && (
                      <p className="text-xs text-[#918A7C]">وجه الاستدلال: {doc.purpose}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0 pr-9 sm:pr-0">
                  {activeVer?.hasBinaryBlob && (
                    <button
                      type="button"
                      onClick={() => handleOpenPreview(doc, activeVer)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs text-[#F0CB68] border border-[#D4AF37]/30 hover:bg-[#D4AF37]/10 min-h-[40px]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>معاينة</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryDocId(doc.id);
                      setNewVersionFile(null);
                      setNewVersionNote('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs text-[#E6DEC9] border border-[#D4AF37]/20 hover:border-[#D4AF37]/45 min-h-[40px]"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>الإصدارات ({doc.versions.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(doc)}
                    aria-label={`حذف ${doc.title}`}
                    className="p-2 rounded-xl text-[#9E9788] hover:text-red-300 border border-transparent hover:border-red-500/30 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Version History & Upload New Version Modal */}
      {historyDoc && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/78 p-0 sm:p-4">
          <div className="gold-surface-card w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-5 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs text-[#F0CB68]">سجل الإصدارات وتاريخ التعديلات</p>
                <h3 className="font-display text-2xl text-[#F7F3E8] truncate">
                  {historyDoc.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHistoryDocId(null)}
                aria-label="إغلاق"
                className="p-2 text-[#9E9788] hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Upload new version */}
            <form
              onSubmit={handleUploadNewVersion}
              className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/22 p-4 space-y-3 text-xs"
            >
              <p className="font-bold text-[#F5D982]">إضافة إصدار جديد (يحتفظ بالسابق كاملاً)</p>
              <input
                value={newVersionNote}
                onChange={(e) => setNewVersionNote(e.target.value)}
                placeholder="ما الجديد في هذا الإصدار؟ (مثال: نسخة موقّعة أوضح / بعد الختم)"
                className="w-full bg-[#141418] border border-[#D4AF37]/20 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[40px]"
              />
              <input
                ref={versionFileInputRef}
                type="file"
                accept="application/pdf,image/*"
                className="hidden"
                onChange={(e) => setNewVersionFile(e.target.files?.[0] || null)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => versionFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D4AF37]/30 text-[#F0CB68] hover:bg-[#D4AF37]/10 min-h-[40px]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{newVersionFile ? newVersionFile.name : 'إرفاق ملف جديد (اختياري)'}</span>
                </button>
                <button
                  type="submit"
                  disabled={isUploadingVersion}
                  className="gold-btn-metallic px-4 py-2 rounded-xl font-bold min-h-[40px] disabled:opacity-50"
                >
                  {isUploadingVersion ? 'جارٍ الحفظ...' : 'حفظ كإصدار جديد'}
                </button>
              </div>
            </form>

            {/* Versions timeline */}
            <div className="divide-y divide-[#D4AF37]/12">
              {historyDoc.versions.map((ver) => {
                const isActive = ver.id === historyDoc.currentVersionId;
                return (
                  <div key={ver.id} className="py-3.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-[#F7F3E8] tabular-nums-ar">
                        الإصدار v{ver.versionNumber}{' '}
                        <span className="font-normal text-[#F0CB68]">
                          {isActive ? '· الإصدار النشط الحالي' : ''}
                        </span>
                      </p>
                      <span className="text-[#9E9788] tabular-nums-ar">
                        {ver.createdAt.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                    <p className="text-[#C8BFA8]">{ver.note}</p>
                    <p className="text-[#8E8779] tabular-nums-ar">
                      {ver.fileName}
                      {ver.sizeBytes > 0 ? ` · ${formatBytes(ver.sizeBytes)}` : ''}
                      {ver.sha256 ? ` · SHA-256: ${ver.sha256.slice(0, 10)}…` : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {ver.hasBinaryBlob && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenPreview(historyDoc, ver)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D4AF37]/30 text-[#F0CB68] min-h-[36px]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>عرض</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadVersion(ver)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D4AF37]/20 text-[#E6DEC9] min-h-[36px]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>تنزيل</span>
                          </button>
                        </>
                      )}
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => handleRestoreVersion(historyDoc, ver)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/10 min-h-[36px]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>اعتماد هذا الإصدار</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Binary File Preview Modal */}
      {previewState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4">
          <div className="gold-surface-card w-full max-w-4xl max-h-[90dvh] rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-[#D4AF37]/20 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F7F3E8] truncate">{previewState.title}</p>
                <p className="text-[11px] text-[#9E9788] truncate">{previewState.fileName}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewState.url}
                  download={previewState.fileName}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/30 min-h-[38px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تنزيل</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(previewState.url);
                    setPreviewState(null);
                  }}
                  aria-label="إغلاق المعاينة"
                  className="p-2 text-[#C8BFA8] hover:text-white min-h-[38px] min-w-[38px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#0B0B0D] p-3 flex items-center justify-center min-h-[300px]">
              {previewState.mimeType.startsWith('image/') ? (
                <img
                  src={previewState.url}
                  alt={previewState.title}
                  className="max-w-full max-h-[75dvh] object-contain rounded-lg"
                />
              ) : previewState.mimeType === 'application/pdf' ? (
                <iframe
                  src={previewState.url}
                  title={previewState.title}
                  className="w-full h-[75dvh] rounded-lg bg-white"
                />
              ) : (
                <div className="text-center space-y-3 p-6 text-xs text-[#C8BFA8]">
                  <p>لا يدعم المتصفح المعاينة المباشرة لهذا النوع من الملفات.</p>
                  <a
                    href={previewState.url}
                    download={previewState.fileName}
                    className="gold-btn-metallic inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold"
                  >
                    <Download className="w-4 h-4" />
                    <span>تنزيل الملف</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {pendingDelete && (
        <ConfirmDeleteDialog
          title="تأكيد حذف المستند"
          targetLabel={`${pendingDelete.title} (${pendingDelete.versions.length} إصدار)`}
          warning="سيتم حذف المستند وكافة إصداراته ومرفقاته المحفوظة محلياً داخل الخزينة نهائياً."
          onConfirm={handleConfirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
