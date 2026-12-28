import { useRef, useState } from 'react';
import {
  BookMarked,
  Cloud,
  CloudOff,
  Download,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CaseFile,
  CollaboratorRecord,
  ExperienceTemplate,
  LawyerProfile,
  SyncQueueItem,
  VaultSnapshot,
} from '../types/almizan';
import { SYNC_STATE_LABELS } from '../types/almizan';
import {
  decryptVaultBackup,
  encryptVaultBackup,
  triggerFileDownload,
} from '../lib/crypto';
import { redactSensitiveData } from '../lib/redaction';
import { uid } from '../lib/storage';
import { usePWAInstall } from '../hooks/usePWAInstall';

type ToolsTab = 'sync' | 'library' | 'backup' | 'team' | 'profile';

interface ToolsViewProps {
  profile: LawyerProfile;
  cases: CaseFile[];
  templates: ExperienceTemplate[];
  collaborators: CollaboratorRecord[];
  syncQueue: SyncQueueItem[];
  vaultSnapshot: VaultSnapshot;
  isOnline: boolean;
  user: User | null;
  isSyncing: boolean;
  onUpdateProfile: (profile: LawyerProfile) => void;
  onSaveTemplate: (tpl: ExperienceTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onAddCollaborator: (c: CollaboratorRecord) => void;
  onToggleCollaborator: (id: string) => void;
  onImportSnapshot: (snapshot: VaultSnapshot) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onRunSync: () => void;
  onNotify: (msg: string) => void;
}

export function ToolsView({
  profile,
  cases,
  templates,
  collaborators,
  syncQueue,
  vaultSnapshot,
  isOnline,
  user,
  isSyncing,
  onUpdateProfile,
  onSaveTemplate,
  onDeleteTemplate,
  onAddCollaborator,
  onToggleCollaborator,
  onImportSnapshot,
  onSignIn,
  onSignOut,
  onRunSync,
  onNotify,
}: ToolsViewProps) {
  const [tab, setTab] = useState<ToolsTab>('sync');
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Backup state
  const [exportPassword, setExportPassword] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [backupError, setBackupError] = useState('');
  const [isEncrypting, setIsEncrypting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleExportEncrypted = async (e: React.FormEvent) => {
    e.preventDefault();
    setBackupError('');
    setIsEncrypting(true);
    try {
      const envelope = await encryptVaultBackup(
        { ...vaultSnapshot, exportedAt: new Date().toISOString() },
        exportPassword,
      );
      const fname = `ala-mizan-backup-${new Date().toISOString().slice(0, 10)}.almizan.enc`;
      triggerFileDownload(fname, JSON.stringify(envelope, null, 2));
      setExportPassword('');
      onNotify('تم إنشاء وتنزيل النسخة الاحتياطية المشفرة (AES-GCM-256).');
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
      const restored = await decryptVaultBackup(text, importPassword);
      onImportSnapshot(restored);
      setImportPassword('');
      onNotify(`تم فك التشفير واستعادة ${restored.cases.length} قضية بنجاح.`);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'فشل فك تشفير الملف.');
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
      updatedAt: new Date().toISOString(),
    });
    setHolDate('');
    setHolName('');
    onNotify('تم تحديث جدول الإجازات الرسمية للحاسبة.');
  };

  const toolsTabs: { id: ToolsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'sync', label: 'صندوق المعلّقات والمزامنة', icon: <Cloud className="w-4 h-4" /> },
    { id: 'library', label: 'مكتبة الخبرة وحارس السرية', icon: <BookMarked className="w-4 h-4" /> },
    { id: 'backup', label: 'النسخ الاحتياطي المشفّر', icon: <Lock className="w-4 h-4" /> },
    { id: 'team', label: 'الشريك والمتدرب', icon: <Users className="w-4 h-4" /> },
    { id: 'profile', label: 'المحامي والإجازات', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl gold-text-foil">
            الأدوات وحارس السرية والمزامنة
          </h1>
          <p className="text-sm text-[#B8B1A1] mt-1">
            التحكم الكامل في العمل أوفلاين، إخفاء البيانات الحساسة، التشفير المحلي، وفريق المكتب
          </p>
        </div>

        {/* In-App PWA Install Trigger */}
        {!isInstalled && (isInstallable || isIOS) && (
          <button
            type="button"
            onClick={() => (isInstallable ? install() : setShowIOSGuide(true))}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-4 h-4" />
            <span>{isInstallable ? 'تثبيت على الهاتف (PWA)' : 'تثبيت على iPhone'}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {toolsTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 min-h-[44px] transition-colors ${
              tab === t.id
                ? 'gold-btn-metallic font-bold'
                : 'bg-[#141418] text-[#B8B1A1] hover:text-white border border-[#D4AF37]/15'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'sync' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl text-[#F5D982]">حالة الاتصال والحساب السحابي</h2>
              <p className="text-xs text-[#B8B1A1]">
                كل بياناتك تُحفظ محلياً أولاً؛ ولا يُرسل أي سجل إلى السحابة إلا بعد تسجيل دخولك
                وتوفر الإنترنت.
              </p>
            </div>
            <div className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/20 p-4 space-y-2 text-xs">
              <p className="flex items-center gap-2 font-medium text-[#F7F3E8]">
                {isOnline ? (
                  <Cloud className="w-4 h-4 text-emerald-400" />
                ) : (
                  <CloudOff className="w-4 h-4 text-amber-400" />
                )}
                <span>{isOnline ? 'متصل بالإنترنت' : 'وضع عدم الاتصال — العمل المحلي مستمر'}</span>
              </p>
              <p className="text-[#9E9788]">
                الحساب السحابي:{' '}
                {user ? (
                  <span className="text-[#F0CB68]">{user.email}</span>
                ) : (
                  <span>غير مسجل الدخول (وضع محلي فقط)</span>
                )}
              </p>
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
                    <span>{isSyncing ? 'جارٍ المزامنة...' : 'مزامنة الصندوق الآن'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs text-[#C8BFA8] border border-[#D4AF37]/25 hover:text-white min-h-[44px]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>تسجيل الخروج</span>
                  </button>
                </>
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

          <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F7F3E8]">
              صندوق العمل المعلّق ({syncQueue.length})
            </h2>
            <div className="gold-hairline" />
            {syncQueue.length === 0 ? (
              <p className="text-sm text-[#9E9788] py-8 text-center">
                لا توجد عمليات معلّقة في قائمة الانتظار حالياً.
              </p>
            ) : (
              <div className="divide-y divide-[#D4AF37]/12 max-h-96 overflow-y-auto">
                {syncQueue.slice(0, 40).map((item) => (
                  <div key={item.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <p className="text-[#F7F3E8] font-medium">{item.label}</p>
                      <p className="text-[#918A7C] tabular-nums-ar">{item.updatedAt.slice(0, 16).replace('T', ' ')}</p>
                      {item.errorMessage && (
                        <p className="text-red-300">{item.errorMessage}</p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 font-medium ${
                        item.status === 'synced'
                          ? 'text-emerald-300'
                          : item.status === 'failed'
                            ? 'text-red-300'
                            : 'text-amber-300'
                      }`}
                    >
                      {SYNC_STATE_LABELS[item.status]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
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
                          {t.category} · عناصر محجوبة: {t.redactionCount}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteTemplate(t.id)}
                        aria-label="حذف الصيغة"
                        className="p-2 text-[#9E9788] hover:text-red-300"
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
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F5D982] flex items-center gap-2">
              <Download className="w-5 h-5" />
              <span>تصدير نسخة احتياطية مشفّرة (.almizan.enc)</span>
            </h2>
            <p className="text-xs text-[#B8B1A1] leading-relaxed">
              تُشفَّر جميع بيانات القضايا والأطراف والأرقام القومية محلياً باستخدام{' '}
              <span className="font-mono text-[#F0CB68]">AES-GCM-256 + PBKDF2</span> قبل تنزيل
              الملف، فلا يمكن قراءة أي رقم قومي أو اسم كنص عادي خارج التطبيق.
            </p>
            <form onSubmit={handleExportEncrypted} className="space-y-3">
              <input
                type="password"
                required
                minLength={6}
                value={exportPassword}
                onChange={(e) => setExportPassword(e.target.value)}
                placeholder="اختر كلمة مرور قوية للتشفير (6 أحرف فأكثر)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <button
                type="submit"
                disabled={isEncrypting}
                className="gold-btn-metallic w-full py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
              >
                {isEncrypting ? 'جارٍ التشفير...' : 'تشفير وتنزيل النسخة الاحتياطية'}
              </button>
            </form>
          </section>

          <section className="gold-surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F5D982] flex items-center gap-2">
              <Upload className="w-5 h-5" />
              <span>استعادة نسخة احتياطية مشفّرة</span>
            </h2>
            <p className="text-xs text-[#B8B1A1] leading-relaxed">
              أدخل نفس كلمة المرور المستخدمة عند التصدير ثم اختر ملف{' '}
              <span className="font-mono">.almizan.enc</span> لاسترجاع كامل القضايا والجلسات.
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
              اختيار ملف النسخة الاحتياطية وفك التشفير
            </button>
            {backupError && (
              <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                {backupError}
              </p>
            )}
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
              ملاحظة أمنية: المشاركة الفعلية عبر الإنترنت وإرفاق صور أختام النيابة مفعّلة في
              المرحلة الثانية لضمان عزل كامل لبيانات الموكلين.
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
                        {c.email || 'بدون بريد'} · {c.status === 'active' ? 'مفعّل' : 'موقوف'}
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
              تُستخدم تلقائياً في ترويسة وتوقيع النماذج الرسمية A4 ورسائل واتساب المرسلة للموكلين.
            </p>
            <div className="space-y-3">
              <input
                value={profile.fullName}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, fullName: e.target.value, updatedAt: new Date().toISOString() })
                }
                placeholder="اسم المحامي"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={profile.barNumber}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, barNumber: e.target.value, updatedAt: new Date().toISOString() })
                  }
                  placeholder="رقم القيد بالنقابة"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
                <input
                  value={profile.barGrade}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, barGrade: e.target.value, updatedAt: new Date().toISOString() })
                  }
                  placeholder="درجة القيد"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
              </div>
              <input
                value={profile.phone}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, phone: e.target.value, updatedAt: new Date().toISOString() })
                }
                placeholder="هاتف المكتب"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
              />
              <input
                value={profile.officeAddress}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, officeAddress: e.target.value, updatedAt: new Date().toISOString() })
                }
                placeholder="عنوان المكتب (المحلي المختار للإنذارات)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <input
                value={profile.whatsappSignature}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, whatsappSignature: e.target.value, updatedAt: new Date().toISOString() })
                }
                placeholder="توقيع رسائل واتساب"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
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

      {/* iOS PWA Guide */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="gold-surface-card w-full max-w-sm rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-2xl gold-text-foil">تثبيت آل ميزان على iPhone</h3>
            <p className="text-xs text-[#C8BFA8] leading-relaxed">
              1. اضغط على زر <strong>مشاركة (Share)</strong> في شريط Safari.
              <br />
              2. اختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="gold-btn-metallic w-full py-2.5 rounded-xl text-xs font-bold min-h-[44px]"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
