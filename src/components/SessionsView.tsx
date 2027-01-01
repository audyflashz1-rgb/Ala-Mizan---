import { useMemo, useState } from 'react';
import { CalendarPlus, Copy, MessageCircle, Trash2, X } from 'lucide-react';
import type { CaseFile, CourtSession, LawyerProfile } from '../types/almizan';
import {
  buildOfficialWhatsAppMessage,
  formatEgyptWhatsAppPhone,
} from '../lib/formsLibrary';
import { uid } from '../lib/storage';
import { ConfirmDeleteDialog } from './SafetyDialogs';
import { ARTWORK_MAP } from '../lib/visualAssets';
import { SculptedSectionHeader } from './IllustratedOptionCard';
import { GoldMotifArtwork } from './GoldMotifArtwork';

interface SessionsViewProps {
  profile: LawyerProfile;
  cases: CaseFile[];
  sessions: CourtSession[];
  onSaveSession: (session: CourtSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onSelectCase: (caseId: string) => void;
  onNotify: (msg: string) => void;
}

export function SessionsView({
  profile,
  cases,
  sessions,
  onSaveSession,
  onDeleteSession,
  onSelectCase,
  onNotify,
}: SessionsViewProps) {
  const [filterMode, setFilterMode] = useState<'upcoming' | 'all' | 'past'>('upcoming');
  const [showAdd, setShowAdd] = useState(false);

  // Add Session state
  const [caseId, setCaseId] = useState(cases[0]?.id || '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('09:30');
  const [court, setCourt] = useState('');
  const [hall, setHall] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [decision, setDecision] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [requiredAction, setRequiredAction] = useState('');
  const [appealNote, setAppealNote] = useState('');

  // WhatsApp Preview Modal
  const [waSession, setWaSession] = useState<CourtSession | null>(null);
  const [waPhone, setWaPhone] = useState('');
  const [waText, setWaText] = useState('');
  const [pendingDeleteSession, setPendingDeleteSession] = useState<CourtSession | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const visibleSessions = useMemo(() => {
    return [...sessions]
      .filter((s) => {
        if (filterMode === 'upcoming') return s.date >= todayIso;
        if (filterMode === 'past') return s.date < todayIso;
        return true;
      })
      .sort((a, b) =>
        filterMode === 'past' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date),
      );
  }, [sessions, filterMode, todayIso]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const linkedCase = cases.find((c) => c.id === caseId);
    const now = new Date().toISOString();
    onSaveSession({
      id: uid('sess'),
      caseId: linkedCase?.id || 'general',
      date,
      time,
      court: court.trim() || linkedCase?.courtName || 'غير محددة',
      hall: hall.trim(),
      rollNumber: rollNumber.trim(),
      decision: decision.trim(),
      nextDate,
      requiredAction: requiredAction.trim(),
      appealNote: appealNote.trim(),
      syncState: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    setShowAdd(false);
    setHall('');
    setRollNumber('');
    setDecision('');
    setNextDate('');
    setRequiredAction('');
    setAppealNote('');
    onNotify('تم تسجيل الجلسة في دفتر الرول.');
  };

  const openWhatsAppComposer = (session: CourtSession) => {
    const parent = cases.find((c) => c.id === session.caseId);
    const client = parent?.parties.find((p) => p.phone) || parent?.parties[0];
    setWaSession(session);
    setWaPhone(client?.phone || '');
    setWaText(
      buildOfficialWhatsAppMessage({
        caseFile: parent || {
          id: 'manual',
          caseNumber: '....',
          caseYear: '....',
          caseType: 'civil',
          courtName: session.court,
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
        },
        lawyer: profile,
        session,
      }),
    );
  };

  const handleCopyWa = async () => {
    try {
      await navigator.clipboard.writeText(waText);
      onNotify('تم نسخ نص رسالة الموكل.');
    } catch {
      onNotify('تعذّر النسخ — يمكنك تحديد النص ونسخه يدوياً.');
    }
  };

  const handleMarkNotified = () => {
    if (!waSession) return;
    onSaveSession({
      ...waSession,
      clientNotifiedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      syncState: 'pending',
    });
    onNotify('تم توثيق تجهيز إشعار الموكل في سجل الجلسة.');
  };

  return (
    <div className="space-y-6 pb-8">
      <SculptedSectionHeader
        visual={ARTWORK_MAP.calculators}
        eyebrow="جدول المحاكم والمواعيد"
        title="دفتر الرول والجلسات"
        subtitle="متابعة الجلسات والقرارات والمواعيد مع تجهيز إشعار واتساب رسمي للموكل خالٍ من البيانات الداخلية."
        action={
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="gold-btn-metallic inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold min-h-[44px] whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>تسجيل جلسة جديدة</span>
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#141418] border border-[#D4AF37]/20">
        {[
          { id: 'upcoming', label: 'القادمة واليوم' },
          { id: 'all', label: 'كل الجلسات' },
          { id: 'past', label: 'السابقة' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilterMode(f.id as 'upcoming' | 'all' | 'past')}
            className={`px-4 py-2 rounded-lg text-xs font-medium min-h-[40px] transition-colors whitespace-nowrap ${
              filterMode === f.id
                ? 'bg-[#D4AF37]/20 text-[#F8E39A]'
                : 'text-[#B8B1A1] hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {visibleSessions.length === 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0C0C0F] p-10 text-center space-y-2">
          <GoldMotifArtwork motif="deadlines_clock" className="absolute inset-0 w-full h-full opacity-30" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-l from-[#0C0C0F]/92 via-[#0C0C0F]/75 to-[#0C0C0F]/35" />
          <div className="relative z-10 space-y-2">
            <p className="text-sm font-semibold text-[#F7F3E8]">لا توجد جلسات ضمن هذا النطاق</p>
            <p className="text-xs text-[#C8BFA8]">
              سجّل جلسة جديدة لتتبع الدور والقاعة والقرار وتجهيز إشعار واتساب رسمي للموكل.
            </p>
          </div>
        </div>
      ) : (
        <div className="gold-surface-card rounded-2xl divide-y divide-[#D4AF37]/14 overflow-hidden">
          {visibleSessions.map((s) => {
            const parent = cases.find((c) => c.id === s.caseId);
            return (
              <div
                key={s.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-bold text-[#F0CB68] tabular-nums-ar">
                      {s.date}
                      {s.time ? ` · ${s.time}` : ''}
                    </span>
                    <span className="text-[#9E9788]">·</span>
                    <span className="text-[#C8BFA8]">
                      {s.hall || 'القاعة غير محددة'}
                      {s.rollNumber ? ` · دور ${s.rollNumber}` : ''}
                    </span>
                    {s.clientNotifiedAt && (
                      <span className="text-emerald-300">· تم توثيق إشعار الموكل</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => parent && onSelectCase(parent.id)}
                    className="text-right text-base font-semibold text-[#F7F3E8] hover:text-[#F5D982] transition-colors"
                  >
                    {parent
                      ? `قضية رقم ${parent.caseNumber} / ${parent.caseYear} — ${parent.courtName}`
                      : s.court}
                  </button>
                  <p className="text-xs text-[#C8BFA8]">
                    {s.decision ? `القرار: ${s.decision}` : 'لم يُسجل قرار الجلسة بعد'}
                    {s.nextDate ? ` · الجلسة القادمة: ${s.nextDate}` : ''}
                  </p>
                  {s.requiredAction && (
                    <p className="text-xs text-[#9E9788]">المطلوب: {s.requiredAction}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openWhatsAppComposer(s)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-emerald-200 bg-emerald-500/12 border border-emerald-500/35 hover:bg-emerald-500/20 min-h-[44px] whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال إلى الموكل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteSession(s)}
                    aria-label="حذف الجلسة"
                    className="p-2.5 rounded-xl text-[#9E9788] hover:text-red-300 hover:bg-red-500/10 min-h-[44px] min-w-[44px] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Session Modal — 3-zone bottom sheet with pinned Save footer */}
      {showAdd && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="gold-surface-card w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#D4AF37]/35 mx-auto mt-2.5 shrink-0" />
            <div className="px-5 sm:px-6 pt-4 pb-3 flex items-center justify-between border-b border-[#D4AF37]/20 shrink-0">
              <h2 className="font-display text-xl sm:text-2xl gold-text-foil">تسجيل جلسة جديدة</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-[#B8B1A1] hover:text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form id="almizan-add-session-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3.5">
              <label className="block space-y-1 text-xs">
                <span className="text-[#C8BFA8]">القضية المرتبطة</span>
                <select
                  value={caseId}
                  onChange={(e) => setCaseId(e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                >
                  <option value="">جلسة عامة بدون ربط</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      قضية {c.caseNumber}/{c.caseYear} — {c.courtName}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8BFA8]">تاريخ الجلسة *</span>
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8BFA8]">الوقت</span>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  value={court}
                  onChange={(e) => setCourt(e.target.value)}
                  placeholder="المحكمة (إن اختلفت)"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
                <input
                  value={hall}
                  onChange={(e) => setHall(e.target.value)}
                  placeholder="القاعة"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                />
                <input
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="رقم الدور"
                  className="bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                />
              </div>

              <input
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
                placeholder="آخر قرار صادر (إن وُجد)"
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
              />
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8BFA8]">تاريخ الجلسة القادمة</span>
                  <input
                    type="date"
                    value={nextDate}
                    onChange={(e) => setNextDate(e.target.value)}
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#C8BFA8]">ملاحظة مواعيد طعن / سقوط</span>
                  <input
                    value={appealNote}
                    onChange={(e) => setAppealNote(e.target.value)}
                    placeholder="مثال: يبدأ ميعاد 40 يوماً من الإعلان"
                    className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] min-h-[44px]"
                  />
                </label>
              </div>
              <textarea
                rows={2}
                value={requiredAction}
                onChange={(e) => setRequiredAction(e.target.value)}
                placeholder="المطلوب تنفيذه قبل الجلسة التالية..."
                className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8]"
              />

            </form>

            <div className="shrink-0 px-5 sm:px-6 pt-3 pb-sheet-safe bg-[#0E0E12]/95 border-t border-[#D4AF37]/25 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-4 py-2.5 text-sm text-[#C8BFA8] min-h-[44px]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                form="almizan-add-session-form"
                className="gold-btn-metallic flex-1 sm:flex-none px-6 py-2.5 rounded-xl text-sm font-bold min-h-[46px]"
              >
                حفظ الجلسة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official WhatsApp Message Modal */}
      {waSession && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="gold-surface-card w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[90dvh] overflow-y-auto p-5 sm:p-6 pb-sheet-safe space-y-4">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#D4AF37]/35 mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl gold-text-foil">إشعار رسمي للموكل (واتساب)</h2>
              <button
                type="button"
                onClick={() => setWaSession(null)}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-[#B8B1A1] hover:text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#B8B1A1]">
              راجع النص الرسمي قبل الإرسال؛ لا يتضمن هذا النموذج أي أرقام قومية أو ملاحظات داخلية.
            </p>
            <input
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              placeholder="رقم واتساب الموكل (مثال: 01012345678)"
              className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl px-3 py-2.5 text-sm text-[#F7F3E8] tabular-nums-ar min-h-[44px]"
            />
            <textarea
              rows={9}
              value={waText}
              onChange={(e) => setWaText(e.target.value)}
              className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl p-3 text-sm text-[#F7F3E8] leading-relaxed"
            />
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={`https://wa.me/${formatEgyptWhatsAppPhone(waPhone)}?text=${encodeURIComponent(waText)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleMarkNotified}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>فتح في واتساب</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  handleCopyWa();
                  handleMarkNotified();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 min-h-[44px]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ النص وتوثيق الإشعار</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingDeleteSession && (
        <ConfirmDeleteDialog
          title="تأكيد حذف الجلسة"
          targetLabel={`جلسة بتاريخ ${pendingDeleteSession.date} — ${pendingDeleteSession.court || 'بدون محكمة'}`}
          warning="سيتم حذف سجل هذه الجلسة وقرارها وملاحظة الطعن من الجهاز وإدراج الحذف في صندوق المزامنة السحابية."
          onConfirm={() => {
            onDeleteSession(pendingDeleteSession.id);
            setPendingDeleteSession(null);
          }}
          onCancel={() => setPendingDeleteSession(null)}
        />
      )}
    </div>
  );
}
