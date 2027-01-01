import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  GitMerge,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CaseFile,
  CollaboratorRecord,
  CourtSession,
  ExperienceTemplate,
  LawyerProfile,
  LegalFormDraft,
  SyncConflictRecord,
  SyncEntityPayload,
} from '../types/almizan';
import type { DecryptedBackupInspection } from '../lib/crypto';

export interface ConfirmDeleteDialogProps {
  title: string;
  targetLabel: string;
  warning: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteDialog({
  title,
  targetLabel,
  warning,
  confirmLabel = 'تأكيد الحذف النهائي',
  onConfirm,
  onCancel,
}: ConfirmDeleteDialogProps) {
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="gold-surface-card w-full max-w-md rounded-2xl border border-red-500/40 p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 text-red-300">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h3 className="font-display text-2xl">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق"
            className="p-2 rounded-lg text-[#9E9788] hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-red-950/35 border border-red-500/30 p-3.5 space-y-1.5 text-xs">
          <p className="text-[#F7F3E8] font-semibold">{targetLabel}</p>
          <p className="text-red-200/90 leading-relaxed">{warning}</p>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl text-xs font-medium text-[#C8BFA8] border border-[#D4AF37]/25 hover:text-white min-h-[44px]"
          >
            إلغاء والاحتفاظ به
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-red-600/85 hover:bg-red-500 text-white min-h-[44px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function summarizePayload(entityType: SyncConflictRecord['entityType'], data: SyncEntityPayload): {
  label: string;
  value: string;
}[] {
  if (entityType === 'case') {
    const c = data as CaseFile;
    return [
      { label: 'الرقم / السنة', value: `${c.caseNumber}/${c.caseYear}` },
      { label: 'المحكمة', value: c.courtName || '—' },
      { label: 'الحالة', value: c.status },
      { label: 'الموضوع', value: (c.subject || '—').slice(0, 120) },
      { label: 'الأطراف / العقد / الروابط', value: `${c.parties?.length || 0} / ${c.nodes?.length || 0} / ${c.links?.length || 0}` },
      { label: 'الخط الزمني', value: `${c.timeline?.length || 0} حدث` },
    ];
  }
  if (entityType === 'session') {
    const s = data as CourtSession;
    return [
      { label: 'تاريخ الجلسة', value: `${s.date} ${s.time || ''}`.trim() },
      { label: 'المحكمة / القاعة', value: `${s.court || '—'} · ${s.hall || '—'}` },
      { label: 'القرار', value: (s.decision || '—').slice(0, 140) },
      { label: 'الإجراء المطلوب', value: (s.requiredAction || '—').slice(0, 120) },
      { label: 'ملاحظة الطعن', value: s.appealNote || '—' },
    ];
  }
  if (entityType === 'form') {
    const f = data as LegalFormDraft;
    return [
      { label: 'العنوان', value: f.title },
      { label: 'الجهة', value: f.targetOffice || '—' },
      { label: 'المراجعة', value: f.reviewedByLawyer ? 'معتمدة' : 'مسودة' },
      { label: 'النص', value: (f.bodyText || '—').slice(0, 120) },
    ];
  }
  if (entityType === 'template') {
    const t = data as ExperienceTemplate;
    return [
      { label: 'العنوان', value: t.title },
      { label: 'التصنيف', value: t.category },
      { label: 'السند', value: (t.legalBasis || '—').slice(0, 120) },
      { label: 'مقتطف النص', value: (t.bodyRedacted || '—').slice(0, 120) },
    ];
  }
  if (entityType === 'collaborator') {
    const c = data as CollaboratorRecord;
    return [
      { label: 'الاسم', value: c.name },
      { label: 'الدور', value: c.role === 'partner' ? 'شريك' : 'متدرب' },
      { label: 'الحالة', value: c.status === 'active' ? 'مفعّل' : 'موقوف' },
    ];
  }
  const p = data as LawyerProfile;
  return [
    { label: 'الاسم', value: p.fullName },
    { label: 'رقم القيد', value: p.barNumber || '—' },
    { label: 'الهاتف', value: p.phone || '—' },
    { label: 'الرقم القومي', value: p.nationalId || '—' },
    { label: 'العطلات المخصّصة', value: `${p.customHolidays?.length || 0} يوم` },
  ];
}

export type ConflictChoice = 'keep_local' | 'take_remote' | 'keep_both';

interface ConflictResolutionModalProps {
  conflict: SyncConflictRecord;
  remainingCount: number;
  onResolve: (conflict: SyncConflictRecord, choice: ConflictChoice) => void;
  onClose: () => void;
}

export function ConflictResolutionModal({
  conflict,
  remainingCount,
  onResolve,
  onClose,
}: ConflictResolutionModalProps) {
  const localFields = summarizePayload(conflict.entityType, conflict.localData);
  const remoteFields = summarizePayload(conflict.entityType, conflict.remoteData);
  const remoteTitle = conflict.source === 'backup_restore' ? 'نسخة الملف الاحتياطي' : 'النسخة السحابية';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="gold-surface-card w-full sm:max-w-3xl rounded-t-3xl sm:rounded-2xl border border-[#D4AF37]/45 max-h-[92dvh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs text-[#F0CB68] font-medium">
              اكتشاف تعارض تعديلات · يتبقى {remainingCount} تعارض
            </p>
            <h2 className="font-display text-2xl gold-text-foil">{conflict.label}</h2>
            <p className="text-xs text-[#B8B1A1]">
              لم يُستبدل أي تعديل بصمت. قارن النسختين ثم اختر الإجراء الذي تريده:
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="تأجيل القرار الآن"
            className="p-2 rounded-lg text-[#9E9788] hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/30 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-[#D4AF37]/15 pb-2">
              <span className="font-bold text-[#F5D982]">النسخة المحلية (على هذا الجهاز)</span>
              <span className="text-[#9E9788] tabular-nums-ar">
                مراجعة {conflict.localRevision ?? 0}
              </span>
            </div>
            <p className="text-[11px] text-[#9E9788] tabular-nums-ar">
              آخر تعديل: {conflict.localUpdatedAt.slice(0, 19).replace('T', ' ')}
            </p>
            <dl className="space-y-1.5">
              {localFields.map((f, i) => {
                const differs = remoteFields[i]?.value !== f.value;
                return (
                  <div
                    key={f.label}
                    className={`rounded-lg px-2.5 py-1.5 ${differs ? 'bg-[#D4AF37]/12 border border-[#D4AF37]/30' : ''}`}
                  >
                    <dt className="text-[#9E9788] text-[10px]">{f.label}</dt>
                    <dd className="text-[#F7F3E8] break-words">{f.value}</dd>
                  </div>
                );
              })}
            </dl>
          </div>

          <div className="rounded-xl bg-[#0B0B0D] border border-emerald-500/30 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-emerald-500/15 pb-2">
              <span className="font-bold text-emerald-300">{remoteTitle}</span>
              <span className="text-[#9E9788] tabular-nums-ar">
                مراجعة {conflict.remoteRevision ?? 0}
              </span>
            </div>
            <p className="text-[11px] text-[#9E9788] tabular-nums-ar">
              آخر تعديل: {conflict.remoteUpdatedAt.slice(0, 19).replace('T', ' ')}
            </p>
            <dl className="space-y-1.5">
              {remoteFields.map((f, i) => {
                const differs = localFields[i]?.value !== f.value;
                return (
                  <div
                    key={f.label}
                    className={`rounded-lg px-2.5 py-1.5 ${differs ? 'bg-emerald-500/12 border border-emerald-500/30' : ''}`}
                  >
                    <dt className="text-[#9E9788] text-[10px]">{f.label}</dt>
                    <dd className="text-[#F7F3E8] break-words">{f.value}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onResolve(conflict, 'keep_local')}
            className="gold-btn-metallic inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-xs font-bold min-h-[44px]"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>اعتماد المحلية</span>
          </button>
          <button
            type="button"
            onClick={() => onResolve(conflict, 'take_remote')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-xs font-bold bg-emerald-600/20 text-emerald-200 border border-emerald-500/45 hover:bg-emerald-600/30 min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" />
            <span>اعتماد {conflict.source === 'backup_restore' ? 'الاحتياطية' : 'السحابية'}</span>
          </button>
          {conflict.entityType !== 'profile' && (
            <button
              type="button"
              onClick={() => onResolve(conflict, 'keep_both')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/40 hover:bg-[#D4AF37]/12 min-h-[44px]"
            >
              <Copy className="w-4 h-4" />
              <span>الاحتفاظ بالنسختين</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface RestoreModeModalProps {
  inspection: DecryptedBackupInspection;
  localCounts: {
    cases: number;
    sessions: number;
    forms: number;
    templates: number;
    collaborators: number;
  };
  onChooseMerge: () => void;
  onChooseReplace: () => void;
  onCancel: () => void;
}

export function RestoreModeModal({
  inspection,
  localCounts,
  onChooseMerge,
  onChooseReplace,
  onCancel,
}: RestoreModeModalProps) {
  const [confirmReplaceChecked, setConfirmReplaceChecked] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="gold-surface-card w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl border border-[#D4AF37]/45 max-h-[92dvh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-2xl gold-text-foil">
              تم فحص النسخة الاحتياطية بنجاح
            </h2>
            <p className="text-xs text-[#B8B1A1]">
              توجد بيانات محفوظة حالياً على جهازك؛ اختر كيف تريد الاستعادة دون استبدال غير مقصود:
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إلغاء الاستعادة"
            className="p-2 rounded-lg text-[#9E9788] hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-[#0B0B0D] border border-[#D4AF37]/25 p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#F5D982] font-semibold">
              نسخة إصدار v{inspection.version}
              {inspection.label ? ` — ${inspection.label}` : ''}
            </span>
            <span
              className={
                inspection.checksumVerified ? 'text-emerald-300 font-medium' : 'text-amber-300'
              }
            >
              {inspection.checksumVerified
                ? '✓ بصمة SHA-256 مطابقة'
                : 'نسخة قديمة (AES-GCM فقط)'}
            </span>
          </div>
          <p className="text-[#9E9788] tabular-nums-ar">
            تاريخ الإنشاء: {inspection.exportedAt.slice(0, 19).replace('T', ' ')}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 text-center">
            {[
              { label: 'قضايا', inc: inspection.counts.cases, loc: localCounts.cases },
              { label: 'جلسات', inc: inspection.counts.sessions, loc: localCounts.sessions },
              { label: 'نماذج', inc: inspection.counts.forms, loc: localCounts.forms },
              { label: 'صيغ', inc: inspection.counts.templates, loc: localCounts.templates },
              { label: 'فريق', inc: inspection.counts.collaborators, loc: localCounts.collaborators },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-lg bg-[#141418] border border-[#D4AF37]/15 py-2 px-1"
              >
                <p className="text-[10px] text-[#9E9788]">{row.label}</p>
                <p className="text-sm font-bold text-[#F5D982] tabular-nums-ar">{row.inc}</p>
                <p className="text-[10px] text-[#8E8779] tabular-nums-ar">حالي: {row.loc}</p>
              </div>
            ))}
          </div>
          {inspection.warnings.map((w, i) => (
            <p key={i} className="text-amber-300 pt-1">
              • {w}
            </p>
          ))}
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onChooseMerge}
            className="gold-btn-metallic w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold min-h-[48px]"
          >
            <GitMerge className="w-4 h-4" />
            <span>دمج آمن (يُبقي بياناتك الحالية ويُضيف الجديد)</span>
          </button>

          <div className="rounded-xl bg-red-950/25 border border-red-500/35 p-4 space-y-3">
            <div className="flex items-start gap-2 text-xs text-red-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                الاستبدال الكامل سيحفظ <strong>نسخة أمان تلقائية</strong> من بياناتك الحالية أولاً،
                ثم يستبدل السجلات المحلية بالكامل بمحتوى الملف المختار.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#E6DEC9] cursor-pointer">
              <input
                type="checkbox"
                checked={confirmReplaceChecked}
                onChange={(e) => setConfirmReplaceChecked(e.target.checked)}
                className="accent-red-500 w-4 h-4"
              />
              <span>أفهم ذلك وأؤكد رغبتي في الاستبدال الكامل بعد حفظ نسخة الأمان</span>
            </label>
            <button
              type="button"
              disabled={!confirmReplaceChecked}
              onClick={onChooseReplace}
              className="w-full py-2.5 rounded-xl text-xs font-bold bg-red-600/80 hover:bg-red-500 disabled:opacity-40 text-white min-h-[44px]"
            >
              استبدال كامل مع حفظ نسخة أمان تلقائية
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
