import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  HardDrive,
  History,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  BackupRecord,
  CaseFile,
  CollaboratorRecord,
  ExperienceTemplate,
  LawyerProfile,
  StorageHealth,
  SyncConflictRecord,
  SyncLogEntry,
  SyncQueueItem,
  VaultMeta,
  VaultSnapshot,
} from '../types/almizan';
import { SYNC_STATE_LABELS } from '../types/almizan';
import {
  UI_FONT_OPTIONS,
  type UiFontChoice,
  applyUiFont,
  getStoredUiFont,
} from '../lib/uiPreferences';
import {
  type DecryptedBackupInspection,
  computeEntityCounts,
  decryptVaultBackupDetailed,
  encryptVaultBackup,
  getBackupReminderStatus,
  hasAnyLocalData,
} from '../lib/crypto';
import { exportTextFile, isNativeApp } from '../lib/platformBridge';
import { redactSensitiveData } from '../lib/redaction';
import { formatBytes, uid } from '../lib/storage';
import { ConfirmDeleteDialog, RestoreModeModal } from './SafetyDialogs';
import { ARTWORK_MAP, TOOLS_TAB_VISUALS } from '../lib/visualAssets';
import { IllustratedOptionCard, SculptedSectionHeader } from './IllustratedOptionCard';
import { PWAInstallBanner } from './PWAInstallBanner';

type ToolsTab = 'sync' | 'library' | 'backup' | 'team' | 'profile';

interface ToolsViewProps {
  initialTab?: ToolsTab;
  profile: LawyerProfile;
  cases: CaseFile[];
  templates: ExperienceTemplate[];
  collaborators: CollaboratorRecord[];
  syncQueue: SyncQueueItem[];
  syncLog: SyncLogEntry[];
  conflicts: SyncConflictRecord[];
  vaultSnapshot: VaultSnapshot;
  meta: VaultMeta;
  storageHealth: StorageHealth;
  isOnline: boolean;
  user: User | null;
  isSyncing: boolean;
  onUpdateProfile: (profile: LawyerProfile) => void;
  onSaveTemplate: (tpl: ExperienceTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onAddCollaborator: (c: CollaboratorRecord) => void;
  onToggleCollaborator: (id: string) => void;
  onMergeBackupSnapshot: (inspection: DecryptedBackupInspection) => Promise<void>;
  onReplaceBackupSnapshot: (inspection: DecryptedBackupInspection) => Promise<void>;
  onRecordBackupCreated: (record: BackupRecord) => void;
  onRequestPersist: () => void;
  onRefreshStorageHealth: () => void;
  onOpenConflict: (conflict: SyncConflictRecord) => void;
  onRetryFailedSync: () => void;
  onClearLocalVault: () => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
  onRunSync: () => void;
  onOpenWelcome?: () => void;
  onNotify: (msg: string) => void;
}

export function ToolsView({
  initialTab = 'sync',
  profile,
  cases,
  templates,
  collaborators,
  syncQueue,
  syncLog,
  conflicts,
  vaultSnapshot,
  meta,
  storageHealth,
  isOnline,
  user,
  isSyncing,
  onUpdateProfile,
  onSaveTemplate,
  onDeleteTemplate,
  onAddCollaborator,
  onToggleCollaborator,
  onMergeBackupSnapshot,
  onReplaceBackupSnapshot,
  onRecordBackupCreated,
  onRequestPersist,
  onRefreshStorageHealth,
  onOpenConflict,
  onRetryFailedSync,
  onClearLocalVault,
  onSignIn,
  onSignOut,
  onRunSync,
  onOpenWelcome,
  onNotify,
}: ToolsViewProps) {
  const [tab, setTab] = useState<ToolsTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Sync sub-section toggle
  const [showAuditLog, setShowAuditLog] = useState(true);
  const [uiFont, setUiFont] = useState<UiFontChoice>(() => getStoredUiFont());

  const handleSelectUiFont = (choice: UiFontChoice) => {
    setUiFont(choice);
    applyUiFont(choice);
    const chosen = UI_FONT_OPTIONS.find((o) => o.id === choice);
    onNotify(`تم تغيير خط الواجهة إلى: ${chosen?.label || choice}`);
  };

  // Backup state
  const [exportPassword, setExportPassword] = useState('');
  const [exportLabel, setExportLabel] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [backupError, setBackupError] = useState('');
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<DecryptedBackupInspection | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Delete confirmation for templates
  const [pendingDeleteTemplate, setPendingDeleteTemplate] = useState<ExperienceTemplate | null>(null);

  // Redaction Sandbox / Add template
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategory, setTplCategory] = useState('دفوع مدنية');
  const [tplRawText, setTplRawText] = useState('');
  const [tplBasis, setTplBasis] = useState('');

  // Team collaborator form
  const [colName, setColName] = useState('');
  const [colEmail, setColEmail] = useState('');
  const [colRole, setColRole] = useState<'partner' | 'trainee'>('trainee');

  // Holiday add form
  const [holDate, setHolDate] = useState('');
  const [holName, setHolName] = useState('');

  const liveRedaction = redactSensitiveData(
    tplRawText,
    cases.flatMap((c) => c.parties),
  );

  const localCounts = computeEntityCounts(vaultSnapshot);
  const backupStatus = getBackupReminderStatus(meta.lastBackupAt, meta.backupReminderDays || 7);
  const failedCount = syncQueue.filter((i) => i.status === 'failed').length;
  const pendingCount = syncQueue.filter((i) => i.status === 'pending').length;

  const handleExportEncrypted = async (e: React.FormEvent) => {
    e.preventDefault();
    setBackupError('');
    setIsEncrypting(true);
    try {
      const exportedAt = new Date().toISOString();
      const envelope = await encryptVaultBackup(
        { ...vaultSnapshot, exportedAt },
        exportPassword,
        exportLabel,
      );
      const safeTag = exportLabel
        .trim()
        .replace(/[^\p{L}\p{N}_-]+/gu, '-')
        .slice(0, 28);
      const dateStamp = exportedAt.slice(0, 16).replace(/[:T]/g, '-');
      const fname = `ala-mizan-backup-${dateStamp}${safeTag ? `-${safeTag}` : ''}.almizan.enc`;
      const serialized = JSON.stringify(envelope, null, 2);
      const outcome = await exportTextFile({
        filename: fname,
        content: serialized,
        mime: 'application/json',
        title: 'نسخة آل ميزان الاحتياطية المشفّرة',
      });
      onRecordBackupCreated({
        id: uid('bkp'),
        createdAt: exportedAt,
        filename: fname,
        label: exportLabel.trim() || undefined,
        version: 2,
        checksumSha256: envelope.checksumSha256,
        sizeBytes: serialized.length,
        counts: envelope.manifest?.counts || localCounts,
      });
      setExportPassword('');
      setExportLabel('');
      onNotify(
        outcome === 'shared'
          ? 'تم إنشاء النسخة المشفّرة — اختر حفظها أو مشاركتها (Drive / Files / WhatsApp).'
          : 'تم إنشاء وتنزيل النسخة المشفرة (AES-GCM-256 + SHA-256) وتحديث عداد النسخ الاحتياطي.',
      );
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'تعذّر تشفير النسخة الاحتياطية.');
    } finally {
      setIsEncrypting(false);
    }
  };

  const handleImportFile = async (file: File | null) => {
    if (!file) return;
    setBackupError('');
    try {
      const text = await file.text();
      const inspection = await decryptVaultBackupDetailed(text, importPassword);
      setImportPassword('');
      if (hasAnyLocalData(vaultSnapshot)) {
        // Always prompt user when local data already exists (confirmed Phase 1 preference)
        setPendingRestore(inspection);
      } else {
        await onReplaceBackupSnapshot(inspection);
        onNotify(
          `تم التحقق من السلامة واستعادة ${inspection.counts.cases} قضية و${inspection.counts.sessions} جلسة و${inspection.counts.forms} مسودة.`,
        );
      }
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'فشل التحقق من الملف أو فك التشفير.');
    }
  };

  const handleSaveRedactedTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplTitle.trim() || !tplRawText.trim()) return;
    const now = new Date().toISOString();
    onSaveTemplate({
      id: uid('tpl'),
      title: tplTitle.trim(),
      category: tplCategory,
      bodyRedacted: liveRedaction.redactedText,
      legalBasis: tplBasis.trim() || 'لم يُحدد سند تشريعي بعد — يُرجى المراجعة قبل الاستخدام',
      redactionCount: liveRedaction.mappings.length,
      syncState: 'pending',
      revision: 1,
      createdAt: now,
      updatedAt: now,
    });
    setTplTitle('');
    setTplRawText('');
    setTplBasis('');
    onNotify(
      `تم الحفظ في مكتبة الخبرة بعد حجب ${liveRedaction.mappings.length} بياناً حساساً تلقائياً.`,
    );
  };

  const handleAddCollab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!colName.trim()) return;
    const now = new Date().toISOString();
    onAddCollaborator({
      id: uid('collab'),
      name: colName.trim(),
      email: colEmail.trim(),
      role: colRole,
      status: 'active',
      assignedCaseIds: [],
      syncState: 'pending',
      revision: 1,
      createdAt: now,
      updatedAt: now,
    });
    setColName('');
    setColEmail('');
    onNotify('تمت إضافة العضو إلى فريق المكتب.');
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!holDate || !holName.trim()) return;
    onUpdateProfile({
      ...profile,
      customHolidays: [
        ...profile.customHolidays,
        {
          date: holDate,
          name: holName.trim(),
          source: 'إدخال يدوي بواسطة المحامي',
        },
      ].sort((a, b) => a.date.localeCompare(b.date)),
      revision: (profile.revision || 0) + 1,
      updatedAt: new Date().toISOString(),
    });
    setHolDate('');
    setHolName('');
    onNotify('تم تحديث جدول الإجازات الرسمية للحاسبة.');
  };

  const toolsTabs: { id: ToolsTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'sync',
      label: 'المزامنة والتخزين',
      icon: <Cloud className="w-4 h-4" />,
      badge: conflicts.length + failedCount,
    },
    { id: 'library', label: 'صيغ مكتبي المحفوظة', icon: <BookMarked className="w-4 h-4" /> },
    {
      id: 'backup',
      label: 'النسخ الاحتياطي المشفّر',
      icon: <Lock className="w-4 h-4" />,
      badge: backupStatus.isOverdue ? 1 : 0,
    },
    { id: 'team', label: 'الشريك والمتدرب', icon: <Users className="w-4 h-4" /> },
    { id: 'profile', label: 'المحامي والإجازات', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 pb-8">
      <SculptedSectionHeader
        visual={ARTWORK_MAP.vault}
        eyebrow="الأمان والمزامنة والخطوط"
        title="الأدوات وحارس السرية والمزامنة"
        subtitle="التحكم الكامل في التخزين المحلي، المزامنة الكاملة، حل التعارضات، والنسخ الاحتياطي المشفّر."
        action={<PWAInstallBanner variant="compact" />}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {toolsTabs.map((t) => (
          <IllustratedOptionCard
            key={t.id}
            visual={TOOLS_TAB_VISUALS[t.id]}
            variant="compact"
            active={tab === t.id}
            icon={t.icon}
            title={t.label}
            badge={t.badge}
            onClick={() => setTab(t.id)}
          />
        ))}
      </div>

      {tab === 'sync' && (
        <div className="space-y-6">
          {/* Active Conflicts Banner */}
          {conflicts.length > 0 && (
            <section className="rounded-2xl bg-[#1F180A] border border-[#D4AF37]/60 p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#F8E39A] font-semibold text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>توجد {conflicts.length} تعارضات تعديلات بانتظار قرارك (لم يُستبدل أي سجل بصمت)</span>
              </div>
              <div className="space-y-2">
                {conflicts.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0B0B0D]/80 border border-[#D4AF37]/25 px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#F7F3E8]">{c.label}</p>
                      <p className="text-[#9E9788] tabular-nums-ar">
                        {c.source === 'backup_restore' ? 'من نسخة احتياطية' : 'مزامنة سحابية'} · محلي:{' '}
                        {c.localUpdatedAt.slice(0, 16).replace('T', ' ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenConflict(c)}
                      className="gold-btn-metallic px-4 py-2 rounded-xl text-xs font-bold min-h-[40px]"
                    >
                      مقارنة وحسم التعارض
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Connection + Storage Health */}
            <div className="lg:col-span-5 space-y-6">
              <section className="gold-surface-card rounded-2xl p-6 space-y-5">
                <div className="space-y-1">
                  <h2 className="font-display text-2xl text-[#F5D982]">حالة المزامنة السحابية</h2>
                  <p className="text-xs text-[#B8B1A1]">
                    تُرفع جميع الكيانات تلقائياً عند توفر الإنترنت (القضايا، الجلسات، مسودات النماذج،
                    الصيغ، المتعاونون، والملف الشخصي) مع زر فحص ومطابقة يدوي.
                  </p>
                </div>

                <div className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/20 p-4 space-y-2 text-xs">
                  <p className="flex items-center gap-2 font-medium text-[#F7F3E8]">
                    {isOnline ? (
                      <Cloud className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <CloudOff className="w-4 h-4 text-amber-400" />
                    )}
                    <span>{isOnline ? 'متصل بالإنترنت — المزامنة التلقائية مفعّلة' : 'وضع عدم الاتصال — التعديلات محفوظة في الانتظار'}</span>
                  </p>
                  <p className="text-[#9E9788]">
                    الحساب:{' '}
                    {user ? (
                      <span className="text-[#F0CB68]">{user.email}</span>
                    ) : (
                      <span>غير مسجل الدخول (وضع محلي فقط)</span>
                    )}
                  </p>
                  <p className="text-[#9E9788] tabular-nums-ar">
                    معلّق: <span className="text-amber-300">{pendingCount}</span> · فشل:{' '}
                    <span className="text-red-300">{failedCount}</span> · تعارض:{' '}
                    <span className="text-[#F5D982]">{conflicts.length}</span>
                  </p>
                  {meta.lastFullSyncAt && (
                    <p className="text-[#8E8779] tabular-nums-ar">
                      آخر فحص ومطابقة كاملة: {meta.lastFullSyncAt.slice(0, 16).replace('T', ' ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {user ? (
                    <>
                      <button
                        type="button"
                        disabled={isSyncing || !isOnline}
                        onClick={onRunSync}
                        className="gold-btn-metallic inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] disabled:opacity-50"
                      >
                        <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                        <span>{isSyncing ? 'جارٍ الفحص والمزامنة...' : 'فحص ومزامنة كاملة الآن'}</span>
                      </button>
                      {failedCount > 0 && (
                        <button
                          type="button"
                          disabled={isSyncing || !isOnline}
                          onClick={onRetryFailedSync}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-amber-200 border border-amber-500/40 hover:bg-amber-500/10 min-h-[44px] disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إعادة محاولة الفاشل ({failedCount})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs text-[#C8BFA8] border border-[#D4AF37]/25 hover:text-white min-h-[44px]"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>تسجيل الخروج</span>
                      </button>
                    </>
                  ) : isNativeApp() ? (
                    <div className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0B0D]/80 p-4 space-y-3 text-xs">
                      <p className="text-[#F7F3E8] leading-relaxed">
                        تمنع سياسة Google نافذة تسجيل الدخول المنبثقة داخل تطبيق الأندرويد المدمج (WebView).
                        بياناتك محفوظة بأمان كامل على هاتفك بدون إنترنت؛ لنقلها أو نسخها سحابياً الآن:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setTab('backup')}
                          className="gold-btn-metallic inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold min-h-[44px]"
                        >
                          <Lock className="w-4 h-4" />
                          <span>نسخ احتياطي مشفّر ومشاركة فورية</span>
                        </button>
                        <a
                          href="https://ais-pre-ouzz2wxum6tdjerrmfxjsj-340418496835.europe-west2.run.app"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[44px]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>فتح نسخة المتصفح للمزامنة السحابية</span>
                        </a>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignIn}
                      disabled={!isOnline}
                      className="gold-btn-metallic inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] disabled:opacity-50"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>تسجيل الدخول بحساب Google لتفعيل المزامنة</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Local Storage Health Monitor */}
              <section className="gold-surface-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl text-[#F5D982] flex items-center gap-2">
                    <HardDrive className="w-4 h-4" />
                    <span>سلامة ومساحة التخزين المحلي</span>
                  </h2>
                  <button
                    type="button"
                    onClick={onRefreshStorageHealth}
                    className="text-xs text-[#C8BFA8] hover:text-[#F5D982]"
                  >
                    تحديث الفحص
                  </button>
                </div>

                <div className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/20 p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#B8B1A1]">التخزين الدائم (persist):</span>
                    <span
                      className={
                        storageHealth.persisted ? 'text-emerald-300 font-semibold' : 'text-amber-300'
                      }
                    >
                      {!storageHealth.supported
                        ? 'غير مدعوم بالمتصفح'
                        : storageHealth.persisted
                          ? 'مفعّل ومحمي ✓'
                          : 'غير مثبت بعد'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#B8B1A1]">المساحة المستخدمة / المتاحة:</span>
                    <span className="text-[#F7F3E8] tabular-nums-ar">
                      {storageHealth.quotaBytes > 0
                        ? `${formatBytes(storageHealth.usageBytes)} من ${formatBytes(storageHealth.quotaBytes)}`
                        : 'غير متاح'}
                    </span>
                  </div>
                  {storageHealth.quotaBytes > 0 && (
                    <div className="w-full h-2 rounded-full bg-[#1E1E24] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          storageHealth.usagePercent >= 90
                            ? 'bg-red-500'
                            : storageHealth.usagePercent >= 75
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                        }`}
                        style={{ width: `${Math.max(2, storageHealth.usagePercent)}%` }}
                      />
                    </div>
                  )}
                  {storageHealth.lastSaveError && (
                    <p className="text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg p-2.5">
                      {storageHealth.lastSaveError}
                    </p>
                  )}
                  {!storageHealth.persisted && storageHealth.supported && (
                    <button
                      type="button"
                      onClick={onRequestPersist}
                      className="w-full mt-1 py-2 rounded-lg text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[40px]"
                    >
                      طلب تثبيت التخزين الدائم من المتصفح
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#918A7C] leading-relaxed">
                  إصدار قاعدة البيانات المحلية: v{meta.schemaVersion} (جداول منفصلة مع لقطة أمان
                  قبل أي ترقية).
                </p>
              </section>
            </div>

            {/* Drift Report + Queue + Audit Log */}
            <div className="lg:col-span-7 space-y-6">
              {/* Local vs Cloud Drift Reconciliation Report */}
              {meta.lastDriftReport && (
                <section className="gold-surface-card rounded-2xl p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-2xl text-[#F7F3E8]">
                      تقرير المطابقة بين الجهاز والسحابة
                    </h2>
                    <span
                      className={`text-xs font-semibold ${
                        meta.lastDriftReport.isInSync ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {meta.lastDriftReport.isInSync
                        ? '✓ مطابقة كاملة'
                        : 'يوجد فرق يحتاج مراجعة'}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                    {meta.lastDriftReport.entities.map((e) => {
                      const drift =
                        e.missingLocallyIds.length > 0 ||
                        e.missingRemotelyIds.length > 0 ||
                        e.divergentIds.length > 0;
                      return (
                        <div
                          key={e.entityType}
                          className={`rounded-xl p-3 border space-y-1 ${
                            drift
                              ? 'bg-amber-950/20 border-amber-500/35'
                              : 'bg-[#0B0B0D] border-[#D4AF37]/15'
                          }`}
                        >
                          <p className="font-semibold text-[#F5D982]">{e.label}</p>
                          <p className="text-[#C8BFA8] tabular-nums-ar">
                            محلي: {e.localCount} · سحابي: {e.remoteCount}
                          </p>
                          {drift ? (
                            <p className="text-[11px] text-amber-300 tabular-nums-ar">
                              {e.missingLocallyIds.length > 0 && `ناقص محلياً: ${e.missingLocallyIds.length} `}
                              {e.missingRemotelyIds.length > 0 && `ناقص سحابياً: ${e.missingRemotelyIds.length} `}
                              {e.divergentIds.length > 0 && `مختلف: ${e.divergentIds.length}`}
                            </p>
                          ) : (
                            <p className="text-[11px] text-emerald-300">متطابق ✓</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Sync Queue */}
              <section className="gold-surface-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl text-[#F7F3E8]">
                    صندوق العمليات والمعلّقات ({syncQueue.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowAuditLog((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#F0CB68] hover:text-[#F8E39A]"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>{showAuditLog ? 'إخفاء السجل التفصيلي' : 'عرض السجل التفصيلي'}</span>
                  </button>
                </div>
                <div className="gold-hairline" />
                {syncQueue.length === 0 ? (
                  <p className="text-sm text-[#9E9788] py-6 text-center">
                    لا توجد عمليات معلّقة في قائمة الانتظار حالياً.
                  </p>
                ) : (
                  <div className="divide-y divide-[#D4AF37]/12 max-h-72 overflow-y-auto">
                    {syncQueue.slice(0, 60).map((item) => (
                      <div key={item.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-[#F7F3E8] font-medium">{item.label}</p>
                          <p className="text-[#918A7C] tabular-nums-ar">
                            {item.updatedAt.slice(0, 16).replace('T', ' ')}
                            {item.retryCount ? ` · محاولات: ${item.retryCount}` : ''}
                          </p>
                          {item.errorMessage && (
                            <p className="text-red-300 break-words">{item.errorMessage}</p>
                          )}
                        </div>
                        <span
                          className={`shrink-0 font-medium ${
                            item.status === 'synced'
                              ? 'text-emerald-300'
                              : item.status === 'failed'
                                ? 'text-red-300'
                                : item.status === 'conflict'
                                  ? 'text-[#F5D982]'
                                  : 'text-amber-300'
                          }`}
                        >
                          {SYNC_STATE_LABELS[item.status]}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {showAuditLog && (
                  <div className="pt-4 border-t border-[#D4AF37]/15 space-y-2">
                    <h3 className="text-xs font-bold text-[#F0CB68]">
                      سجل التدقيق الدائم ({syncLog.length})
                    </h3>
                    {syncLog.length === 0 ? (
                      <p className="text-xs text-[#8E8779]">لا توجد أحداث مسجلة بعد.</p>
                    ) : (
                      <div className="max-h-56 overflow-y-auto space-y-1.5 text-[11px]">
                        {syncLog.slice(0, 50).map((entry) => (
                          <div
                            key={entry.id}
                            className="rounded-lg bg-[#0B0B0D] border border-[#D4AF37]/12 px-3 py-2 flex items-start justify-between gap-2"
                          >
                            <span
                              className={
                                entry.level === 'error'
                                  ? 'text-red-300'
                                  : entry.level === 'conflict'
                                    ? 'text-[#F8E39A]'
                                    : entry.level === 'warning'
                                      ? 'text-amber-300'
                                      : entry.level === 'success'
                                        ? 'text-emerald-300'
                                        : 'text-[#C8BFA8]'
                              }
                            >
                              {entry.message}
                            </span>
                            <span className="text-[#8E8779] shrink-0 tabular-nums-ar">
                              {entry.timestamp.slice(11, 16)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {tab === 'library' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 gold-surface-card rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl text-[#F5D982]">
                إضافة صيغة مع إخفاء تلقائي للبيانات (Auto-Redaction)
              </h2>
              <p className="text-xs text-[#B8B1A1] mt-1">
                يحجب النظام تلقائياً الأرقام القومية والهواتف والبريد الإلكتروني وأسماء الأطراف
                المسجلة بالقضايا قبل الحفظ في المكتبة العامة.
              </p>
            </div>
            <form onSubmit={handleSaveRedactedTemplate} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  required
                  value={tplTitle}
                  onChange={(e) => setTplTitle(e.target.value)}
                  placeholder="عنوان الصيغة أو الدفع *"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
                <input
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                  placeholder="التصنيف"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </div>
              <textarea
                required
                rows={4}
                value={tplRawText}
                onChange={(e) => setTplRawText(e.target.value)}
                placeholder="الصق نص الصيغة هنا (جرّب وضع رقم قومي مثل 29001011234567 أو هاتف 01012345678 لترى الإخفاء اللحظي)..."
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl p-3 text-sm text-[#F7F3E8]"
              />
              {tplRawText.trim() && (
                <div className="rounded-xl bg-[#0E0E13] border border-[#D4AF37]/30 p-3 space-y-1.5 text-xs">
                  <p className="text-[#F0CB68] font-medium">
                    معاينة النص بعد الإخفاء ({liveRedaction.mappings.length} عنصر محجوب):
                  </p>
                  <p className="text-[#E6DEC9] whitespace-pre-wrap leading-relaxed">
                    {liveRedaction.redactedText}
                  </p>
                </div>
              )}
              <input
                value={tplBasis}
                onChange={(e) => setTplBasis(e.target.value)}
                placeholder="السند التشريعي (اختياري — اتركه فارغاً إن لم يُتحقق)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <button
                type="submit"
                className="gold-btn-metallic w-full py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
              >
                حفظ الصيغة المنظّفة في المكتبة
              </button>
            </form>
          </section>

          <section className="lg:col-span-6 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F7F3E8]">
              الصيغ المحفوظة ({templates.length})
            </h2>
            <div className="gold-hairline" />
            {templates.length === 0 ? (
              <p className="text-sm text-[#9E9788] py-8 text-center">
                مكتبة الخبرة فارغة حالياً. أضف صيغتك الأولى أو صدّر طلباً من مولّد النماذج.
              </p>
            ) : (
              <div className="divide-y divide-[#D4AF37]/12">
                {templates.map((t) => (
                  <div key={t.id} className="py-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#F5D982]">{t.title}</p>
                        <p className="text-xs text-[#918A7C]">
                          {t.category} · عناصر محجوبة: {t.redactionCount} · {SYNC_STATE_LABELS[t.syncState]}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteTemplate(t)}
                        aria-label="حذف الصيغة"
                        className="p-2 text-[#9E9788] hover:text-red-300 min-h-[40px] min-w-[40px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#E6DEC9] whitespace-pre-wrap leading-relaxed bg-[#0B0B0D] rounded-xl p-3 border border-[#D4AF37]/12">
                      {t.bodyRedacted}
                    </p>
                    <p className="text-[11px] text-[#9E9788]">المرجع: {t.legalBasis}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'backup' && (
        <div className="space-y-6">
          {/* 7-Day Backup Reminder & Counter */}
          <section
            className={`rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              backupStatus.isOverdue
                ? 'bg-amber-950/30 border-amber-500/50'
                : 'bg-[#121614] border-emerald-500/35'
            }`}
          >
            <div className="space-y-1">
              <p
                className={`text-sm font-bold flex items-center gap-2 ${
                  backupStatus.isOverdue ? 'text-amber-200' : 'text-emerald-200'
                }`}
              >
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  {!backupStatus.hasEverBackedUp
                    ? 'لم يتم إنشاء أي نسخة احتياطية مشفّرة مستقلة بعد'
                    : backupStatus.isOverdue
                      ? `مضى ${backupStatus.daysSinceLastBackup} يوماً على آخر نسخة احتياطية — حان موعد حفظ نسخة جديدة`
                      : `مضى ${backupStatus.daysSinceLastBackup} يوم · متبقٍ ${backupStatus.daysRemaining} يوم على التذكير القادم`}
                </span>
              </p>
              <p className="text-xs text-[#C8BFA8] leading-relaxed">
                وجود البيانات على السحابة <strong>لا يُغني</strong> عن حفظ نسخة احتياطية مشفّرة
                مستقلة (`.almizan.enc`) خارج الهاتف. التذكير مضبوط كل{' '}
                <strong className="tabular-nums-ar">{meta.backupReminderDays || 7}</strong> أيام.
              </p>
            </div>
            {meta.lastBackupAt && (
              <div className="text-xs text-[#B8B1A1] shrink-0 tabular-nums-ar">
                آخر نسخة: {meta.lastBackupAt.slice(0, 16).replace('T', ' ')}
              </div>
            )}
          </section>

          <div className="grid lg:grid-cols-2 gap-6">
            <section className="gold-surface-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-2xl text-[#F5D982] flex items-center gap-2">
                <Download className="w-5 h-5" />
                <span>تصدير نسخة احتياطية مشفّرة v2</span>
              </h2>
              <p className="text-xs text-[#B8B1A1] leading-relaxed">
                تشمل <strong>كافة بيانات البرنامج وعلاقاتها</strong>: الملف الشخصي ({localCounts.cases}{' '}
                قضية، {localCounts.sessions} جلسة، {localCounts.forms} مسودة نموذج،{' '}
                {localCounts.templates} صيغة، {localCounts.collaborators} عضو فريق)، مشفّرة بـ{' '}
                <span className="font-mono text-[#F0CB68]">AES-GCM-256 + SHA-256</span>.
              </p>
              <form onSubmit={handleExportEncrypted} className="space-y-3">
                <input
                  value={exportLabel}
                  onChange={(e) => setExportLabel(e.target.value)}
                  placeholder="تسمية مميزة للنسخة (اختياري — مثال: قبل جلسة النقض)"
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={exportPassword}
                  onChange={(e) => setExportPassword(e.target.value)}
                  placeholder="اختر كلمة مرور قوية للتشفير (6 أحرف فأكثر — احفظها جيداً)"
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
                <button
                  type="submit"
                  disabled={isEncrypting}
                  className="gold-btn-metallic w-full py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
                >
                  {isEncrypting ? 'جارٍ التشفير وبناء بصمة السلامة...' : 'تشفير وتنزيل نسخة بتاريخ اليوم'}
                </button>
              </form>
              <p className="text-[11px] text-amber-300/90">
                تنبيه مهم: لا يمكن استرجاع النسخة إذا نسيت كلمة المرور — احتفظ بالملف خارج الهاتف
                (مثل Google Drive أو وحدة تخزين أخرى).
              </p>
            </section>

            <section className="gold-surface-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-2xl text-[#F5D982] flex items-center gap-2">
                <Upload className="w-5 h-5" />
                <span>فحص واستعادة نسخة مشفّرة (v1 أو v2)</span>
              </h2>
              <p className="text-xs text-[#B8B1A1] leading-relaxed">
                يتحقق التطبيق من كلمة المرور وبصمة <span className="font-mono">SHA-256</span> وعدد
                السجلات قبل لمس بياناتك. وإذا وُجدت بيانات محلية سيخيّرك كل مرة بين{' '}
                <strong>الدمج الآمن</strong> أو <strong>الاستبدال الكامل مع نسخة أمان</strong>.
              </p>
              <input
                type="password"
                value={importPassword}
                onChange={(e) => setImportPassword(e.target.value)}
                placeholder="كلمة مرور فك التشفير"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".enc,.json"
                className="hidden"
                onChange={(e) => {
                  handleImportFile(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[44px]"
              >
                اختيار ملف النسخة الاحتياطية وفحص سلامته
              </button>
              {backupError && (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                  {backupError}
                </p>
              )}
            </section>
          </div>

          {/* Backup History */}
          <section className="gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F7F3E8]">
              سجل النسخ الاحتياطية المنشأة من هذا الجهاز ({meta.backupHistory.length})
            </h2>
            {meta.backupHistory.length === 0 ? (
              <p className="text-xs text-[#9E9788]">
                لا توجد نسخ مسجلة بعد. احتفظ بنسخ متعددة بتواريخ مختلفة لسهولة الرجوع لأي مرحلة.
              </p>
            ) : (
              <div className="divide-y divide-[#D4AF37]/12 max-h-64 overflow-y-auto text-xs">
                {meta.backupHistory.map((b) => (
                  <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-[#F5D982] font-medium truncate">
                        {b.label || b.filename}
                      </p>
                      <p className="text-[#9E9788] tabular-nums-ar">
                        {b.createdAt.slice(0, 16).replace('T', ' ')} · {formatBytes(b.sizeBytes)} ·{' '}
                        {b.counts.cases} قضية / {b.counts.sessions} جلسة / {b.counts.forms} نموذج
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-emerald-300 text-[11px] shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>v{b.version}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Danger Zone: Clear Local Storage */}
          <section className="rounded-2xl bg-red-950/20 border border-red-500/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-red-200 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>مسح التخزين المحلي لهذا الجهاز</span>
              </p>
              <p className="text-xs text-red-200/80">
                عملية خطرة — لا تستخدمها إلا بعد التأكد من حفظ نسخة احتياطية مشفّرة خارج الهاتف.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-red-600/25 text-red-200 border border-red-500/45 hover:bg-red-600/40 min-h-[44px] shrink-0"
            >
              مسح البيانات المحلية...
            </button>
          </section>
        </div>
      )}

      {tab === 'team' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F5D982] flex items-center gap-2">
              <UserPlus className="w-5 h-5" />
              <span>إضافة شريك أو متدرب</span>
            </h2>
            <form onSubmit={handleAddCollab} className="space-y-3">
              <input
                required
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                placeholder="الاسم الكامل *"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <input
                type="email"
                value={colEmail}
                onChange={(e) => setColEmail(e.target.value)}
                placeholder="البريد الإلكتروني (اختياري)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <select
                value={colRole}
                onChange={(e) => setColRole(e.target.value as 'partner' | 'trainee')}
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              >
                <option value="trainee">متدرب (مهام محدودة فقط)</option>
                <option value="partner">شريك (مراجعة قضايا محددة)</option>
              </select>
              <button
                type="submit"
                className="gold-btn-metallic w-full py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
              >
                إضافة إلى الفريق
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F7F3E8]">
              أعضاء المكتب ({collaborators.length})
            </h2>
            <p className="text-xs text-[#9E9788]">
              ملاحظة أمنية: تُحفظ قائمة أعضاء المكتب معزولة تحت حسابك فقط ولا تُشارك بيانات القضايا
              مع أي حساب خارجي تلقائياً.
            </p>
            <div className="gold-hairline" />
            {collaborators.length === 0 ? (
              <p className="text-sm text-[#9E9788] py-6 text-center">لم يُضف شركاء أو متدربون بعد.</p>
            ) : (
              <div className="divide-y divide-[#D4AF37]/12">
                {collaborators.map((c) => (
                  <div key={c.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#F7F3E8]">{c.name}</p>
                      <p className="text-xs text-[#9E9788]">
                        {c.role === 'partner' ? 'شريك' : 'متدرب'} ·{' '}
                        {c.email || 'بدون بريد'} · {c.status === 'active' ? 'مفعّل' : 'موقوف'} ·{' '}
                        {SYNC_STATE_LABELS[c.syncState]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleCollaborator(c.id)}
                      className="px-3.5 py-2 rounded-lg text-xs border border-[#D4AF37]/30 text-[#F0CB68] min-h-[40px]"
                    >
                      {c.status === 'active' ? 'إيقاف الصلاحية' : 'إعادة تفعيل'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F5D982]">بيانات المحامي والمكتب</h2>
            <p className="text-xs text-[#B8B1A1]">
              تُستخدم تلقائياً في ترويسة وتوقيع النماذج الرسمية A4 ورسائل واتساب وتُزامَن كاملةً مع
              حسابك السحابي.
            </p>
            <div className="space-y-3">
              <input
                value={profile.fullName}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    fullName: e.target.value,
                    revision: (profile.revision || 0) + 1,
                    updatedAt: new Date().toISOString(),
                  })
                }
                placeholder="اسم المحامي"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={profile.barNumber}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      barNumber: e.target.value,
                      revision: (profile.revision || 0) + 1,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="رقم القيد بالنقابة"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
                <input
                  value={profile.barGrade}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      barGrade: e.target.value,
                      revision: (profile.revision || 0) + 1,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="درجة القيد"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </div>
              <input
                value={profile.phone}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    phone: e.target.value,
                    revision: (profile.revision || 0) + 1,
                    updatedAt: new Date().toISOString(),
                  })
                }
                placeholder="هاتف المكتب"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
              />
              <input
                value={profile.nationalId || ''}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    nationalId: e.target.value,
                    revision: (profile.revision || 0) + 1,
                    updatedAt: new Date().toISOString(),
                  })
                }
                maxLength={14}
                placeholder="الرقم القومي للمحامي (يُدرج تلقائياً في نموذج النيابة)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={profile.poaNumberAndYear || ''}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      poaNumberAndYear: e.target.value,
                      revision: (profile.revision || 0) + 1,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="رقم التوكيل وسنة إصداره"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
                <input
                  value={profile.poaTypeAndOffice || ''}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      poaTypeAndOffice: e.target.value,
                      revision: (profile.revision || 0) + 1,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="نوع التوكيل ومكتب إصداره"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </div>
              <input
                value={profile.officeAddress}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    officeAddress: e.target.value,
                    revision: (profile.revision || 0) + 1,
                    updatedAt: new Date().toISOString(),
                  })
                }
                placeholder="عنوان المكتب (المحلي المختار للإنذارات)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <input
                value={profile.whatsappSignature}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    whatsappSignature: e.target.value,
                    revision: (profile.revision || 0) + 1,
                    updatedAt: new Date().toISOString(),
                  })
                }
                placeholder="توقيع رسائل واتساب"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              {onOpenWelcome && (
                <button
                  type="button"
                  onClick={onOpenWelcome}
                  className="w-full py-2.5 rounded-xl text-xs font-medium text-[#F0CB68] border border-[#D4AF37]/30 hover:bg-[#D4AF37]/10 min-h-[42px]"
                >
                  عرض كلمة الترحيب الافتتاحية
                </button>
              )}
              <div className="pt-3 border-t border-[#D4AF37]/15 space-y-2.5">
                <div>
                  <p className="text-sm font-bold text-[#F5D982]">خط الواجهة والقراءة</p>
                  <p className="text-xs text-[#B8B1A1]">
                    تُحفظ تفضيلاتك على الجهاز مباشرة — تبقى أوراق الطباعة A4 بخط النسخ الكلاسيكي (Amiri).
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {UI_FONT_OPTIONS.map((opt) => {
                    const active = uiFont === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectUiFont(opt.id)}
                        className={`rounded-xl p-3 text-right border transition-colors min-h-[60px] space-y-0.5 font-preview-${opt.id} ${
                          active
                            ? 'gold-btn-metallic border-transparent'
                            : 'bg-[#0B0B0D] border-[#D4AF37]/25 text-[#F7F3E8] hover:border-[#D4AF37]/50'
                        }`}
                      >
                        <p className="text-sm font-bold leading-snug">{opt.label}</p>
                        <p
                          className={`text-[11px] leading-snug ${
                            active ? 'text-[#0B0B0D]/85' : 'text-[#B8B1A1]'
                          }`}
                        >
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F7F3E8]">
              الإجازات الرسمية المعتمدة ({profile.customHolidays.length})
            </h2>
            <form onSubmit={handleAddHoliday} className="grid grid-cols-[140px_1fr_auto] gap-2">
              <input
                type="date"
                required
                value={holDate}
                onChange={(e) => setHolDate(e.target.value)}
                className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-2 py-2 text-xs text-[#F7F3E8] tabular-nums-ar min-h-[42px]"
              />
              <input
                required
                value={holName}
                onChange={(e) => setHolName(e.target.value)}
                placeholder="اسم الإجازة الرسمية"
                className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#F7F3E8] min-h-[42px]"
              />
              <button
                type="submit"
                className="gold-btn-metallic px-3 py-2 rounded-xl text-xs font-bold min-h-[42px]"
              >
                إضافة
              </button>
            </form>
            <div className="divide-y divide-[#D4AF37]/10 max-h-72 overflow-y-auto text-xs">
              {profile.customHolidays.map((h) => (
                <div key={`${h.date}_${h.name}`} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[#F7F3E8]">{h.name}</p>
                    <p className="text-[#8E8779] text-[11px]">{h.source}</p>
                  </div>
                  <span className="tabular-nums-ar text-[#F0CB68] shrink-0">{h.date}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Template Delete Confirmation */}
      {pendingDeleteTemplate && (
        <ConfirmDeleteDialog
          title="تأكيد حذف الصيغة"
          targetLabel={pendingDeleteTemplate.title}
          warning="سيتم حذف هذه الصيغة من مكتبة الخبرة على جهازك وإدراج حذفها في صندوق المزامنة السحابية."
          onConfirm={() => {
            onDeleteTemplate(pendingDeleteTemplate.id);
            setPendingDeleteTemplate(null);
          }}
          onCancel={() => setPendingDeleteTemplate(null)}
        />
      )}

      {/* Restore Mode Modal (Merge vs Replace with Safety Backup) */}
      {pendingRestore && (
        <RestoreModeModal
          inspection={pendingRestore}
          localCounts={localCounts}
          onChooseMerge={async () => {
            await onMergeBackupSnapshot(pendingRestore);
            setPendingRestore(null);
          }}
          onChooseReplace={async () => {
            await onReplaceBackupSnapshot(pendingRestore);
            setPendingRestore(null);
          }}
          onCancel={() => setPendingRestore(null)}
        />
      )}

      {/* Reset Local Vault Confirmation */}
      {showResetConfirm && (
        <ConfirmDeleteDialog
          title="تحذير: مسح كافة البيانات المحلية"
          targetLabel={`سيتم مسح ${localCounts.cases} قضية، ${localCounts.sessions} جلسة، ${localCounts.forms} نموذج، ${localCounts.templates} صيغة`}
          warning="هذه العملية لا يمكن التراجع عنها على هذا الجهاز (يُحفظ نسخة أمان داخلية مؤقتة، لكن يُفضّل تنزيل ملف مشفّر خارجي أولاً). لن يتم حذف البيانات الموجودة على السحابة."
          confirmLabel="مسح التخزين المحلي الآن"
          onConfirm={async () => {
            setShowResetConfirm(false);
            await onClearLocalVault();
          }}
          onCancel={() => setShowResetConfirm(false)}
        />
      )}
    </div>
  );
}
