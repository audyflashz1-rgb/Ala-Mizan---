import {
  ArrowLeft,
  BookOpen,
  Calculator,
  CalendarClock,
  FileArchive,
  FileText,
  FolderOpen,
  Scale,
} from 'lucide-react';
import type {
  CaseFile,
  CourtSession,
  LawyerProfile,
} from '../types/almizan';
import {
  CASE_STATUS_LABELS,
  CASE_TYPE_LABELS,
} from '../types/almizan';
import { stripLawyerHonorific } from '../lib/storage';
import { ALL_CATALOG_ITEMS } from '../lib/legalLibraryData';
import { ARTWORK_MAP, DASHBOARD_ACTION_VISUALS } from '../lib/visualAssets';
import { IllustratedOptionCard } from './IllustratedOptionCard';
import { GoldMotifArtwork } from './GoldMotifArtwork';
import { PWAInstallBanner } from './PWAInstallBanner';

interface DashboardViewProps {
  profile: LawyerProfile;
  cases: CaseFile[];
  sessions: CourtSession[];
  formsCount: number;
  documentsCount: number;
  legislationCount?: number;
  onNavigate: (
    tab:
      | 'dashboard'
      | 'cases'
      | 'sessions'
      | 'forms'
      | 'portfolio'
      | 'vault'
      | 'library'
      | 'legislation'
      | 'calculators'
      | 'tools',
  ) => void;
  onOpenNewCase: () => void;
  onOpenSearch: () => void;
  onSelectCase: (caseId: string) => void;
  onLoadSampleData: () => void;
}

export function DashboardView({
  profile,
  cases,
  sessions,
  formsCount,
  documentsCount,
  legislationCount,
  onNavigate,
  onOpenNewCase,
  onOpenSearch,
  onSelectCase,
  onLoadSampleData,
}: DashboardViewProps) {
  const todayIso = new Date().toISOString().slice(0, 10);

  const upcomingSessions = [...sessions]
    .filter((s) => s.date >= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  const activeCasesCount = cases.filter((c) => c.status !== 'archived').length;
  const recentCases = [...cases]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4);

  const lawyerName = stripLawyerHonorific(profile.fullName);

  // Deterministic next hearing countdown (zero AI guesswork)
  const nextHearingLabel = (() => {
    if (upcomingSessions.length === 0) return 'لا توجد جلسات قادمة';
    const nextDate = upcomingSessions[0].date;
    const t0 = new Date(`${todayIso}T00:00:00`).getTime();
    const t1 = new Date(`${nextDate}T00:00:00`).getTime();
    const diffDays = Math.round((t1 - t0) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return 'أقرب جلسة: اليوم';
    if (diffDays === 1) return 'أقرب جلسة: غداً';
    if (diffDays === 2) return 'أقرب جلسة: خلال يومين';
    return `أقرب جلسة: خلال ${diffDays} أيام`;
  })();

  const quickActions = [
    {
      id: 'library',
      title: 'نماذج الدعاوى',
      subtitle: `8 أقسام · ${ALL_CATALOG_ITEMS.length} صيغة مفهرسة`,
      icon: <BookOpen className="w-5 h-5" />,
      primary: true,
      onClick: () => onNavigate('library'),
    },
    {
      id: 'legislation',
      title: 'مكتبة التشريعات',
      subtitle: `${legislationCount ?? 55} تشريعاً · سارٍ ومؤجل`,
      icon: <Scale className="w-4 h-4" />,
      primary: false,
      onClick: () => onNavigate('legislation'),
    },
    {
      id: 'sessions',
      title: 'دفتر الرول',
      subtitle: 'الجلسات وإشعارات واتساب',
      icon: <CalendarClock className="w-5 h-5" />,
      primary: false,
      onClick: () => onNavigate('sessions'),
    },
    {
      id: 'vault',
      title: 'خزينة المستندات',
      subtitle: `${documentsCount} مستند بإصداراته`,
      icon: <FileArchive className="w-5 h-5" />,
      primary: false,
      onClick: () => onNavigate('vault'),
    },
    {
      id: 'unified-form',
      title: 'الطلب الموحّد A4',
      subtitle: 'استمارة النيابة الرسمية',
      icon: <FileText className="w-5 h-5" />,
      primary: false,
      onClick: () => onNavigate('forms'),
    },
    {
      id: 'portfolio',
      title: 'حافظة المستندات',
      subtitle: 'فهرس وهوية مكتبك A4',
      icon: <FolderOpen className="w-5 h-5" />,
      primary: false,
      onClick: () => onNavigate('portfolio'),
    },
    {
      id: 'calculators',
      title: 'الحاسبات والفاحص',
      subtitle: '9 محاور · مواعيد · اختصاص',
      icon: <Calculator className="w-5 h-5" />,
      primary: false,
      onClick: () => onNavigate('calculators'),
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Calm Dignified Office Greeting */}
      <section className="pt-1 pb-2 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="inline-flex flex-col self-start max-w-full">
          <h1 className="font-display text-2xl sm:text-3xl text-[#F7F3E8] leading-snug">
            {lawyerName ? (
              <>
                مكتب الأستاذ <span className="gold-text-foil">{lawyerName}</span>
              </>
            ) : (
              <span className="gold-text-foil">لوحة المكتب القانوني</span>
            )}
          </h1>
          <div className="mt-1 flex items-center gap-2.5 -translate-x-1.5 sm:-translate-x-3">
            <span
              aria-hidden="true"
              className="flex-1 min-w-[28px] h-px bg-gradient-to-l from-transparent via-[#D4AF37]/25 to-[#D4AF37]/65"
            />
            <p className="text-[13px] sm:text-sm text-[#D8CFAF] tracking-wide whitespace-nowrap shrink-0">
              {lawyerName
                ? `${profile.barGrade || 'المحامي'}${profile.barNumber ? ` · قيد ${profile.barNumber}` : ''}`
                : 'آل ميزان'}
            </p>
          </div>
        </div>
        <p className="text-xs text-[#9E9788] sm:pb-0.5">
          أهلُ الميزان؛ نضعُ كلَّ روايةٍ في كفّةِ دليلها.
        </p>
      </section>

      {/* Prominent In-App PWA Install Banner (auto-hides once installed) */}
      <PWAInstallBanner variant="banner" />

      {/* Illustrated Mobile-First Launcher Grid */}
      <section aria-label="الوصول السريع" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
        {quickActions.map((action) => (
          <IllustratedOptionCard
            key={action.id}
            visual={DASHBOARD_ACTION_VISUALS[action.id] || ARTWORK_MAP.civil}
            variant={action.primary ? 'primary' : 'default'}
            icon={action.icon}
            title={action.title}
            subtitle={action.subtitle}
            onClick={action.onClick}
          />
        ))}
      </section>

      {/* Quiet 3-Stat Office Pulse Strip */}
      <section className="grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('cases')}
          className="relative overflow-hidden gold-surface-subtle hover:border-[#D4AF37]/45 transition-colors rounded-2xl px-3 py-3.5 sm:p-4 text-center space-y-0.5 min-h-[82px]"
        >
          <GoldMotifArtwork motif="new_case_folio" className="absolute inset-0 w-full h-full opacity-22" />
          <div aria-hidden="true" className="absolute inset-0 bg-[#0C0C0F]/65" />
          <div className="relative z-10">
            <p className="text-2xl font-bold text-[#F5D982] tabular-nums-ar">{activeCasesCount}</p>
            <p className="text-[11px] text-[#C8BFA8]">قضايا نشطة</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sessions')}
          className="relative overflow-hidden gold-surface-subtle hover:border-[#D4AF37]/45 transition-colors rounded-2xl px-3 py-3.5 sm:p-4 text-center space-y-0.5 min-h-[82px]"
        >
          <GoldMotifArtwork motif="deadlines_clock" className="absolute inset-0 w-full h-full opacity-22" />
          <div aria-hidden="true" className="absolute inset-0 bg-[#0C0C0F]/65" />
          <div className="relative z-10">
            <p className="text-2xl font-bold text-[#F7F3E8] tabular-nums-ar">
              {upcomingSessions.length}
            </p>
            <p className="text-[11px] text-[#C8BFA8]">
              جلسات قادمة · {nextHearingLabel.replace('أقرب جلسة: ', '')}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vault')}
          className="relative overflow-hidden gold-surface-subtle hover:border-[#D4AF37]/45 transition-colors rounded-2xl px-3 py-3.5 sm:p-4 text-center space-y-0.5 min-h-[82px]"
        >
          <GoldMotifArtwork motif="vault_fallback" className="absolute inset-0 w-full h-full opacity-22" />
          <div aria-hidden="true" className="absolute inset-0 bg-[#0C0C0F]/65" />
          <div className="relative z-10">
            <p className="text-2xl font-bold text-[#F7F3E8] tabular-nums-ar">{documentsCount}</p>
            <p className="text-[11px] text-[#C8BFA8]">
              مستندات الخزينة{formsCount > 0 ? ` · ${formsCount} نموذج` : ''}
            </p>
          </div>
        </button>
      </section>

      {/* Upcoming Sessions & Recent Cases */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Upcoming Sessions First for Daily Court Work */}
        <section className="lg:col-span-5 gold-surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl sm:text-2xl text-[#F7F3E8]">أقرب الجلسات</h2>
            <button
              type="button"
              onClick={() => onNavigate('sessions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#F0CB68] hover:text-[#F8E39A] whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <span>دفتر الرول</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="gold-hairline" />

          {upcomingSessions.length === 0 ? (
            <div className="relative overflow-hidden rounded-xl border border-[#D4AF37]/20 bg-[#0C0C0F] py-7 px-4 text-center space-y-1.5">
              <GoldMotifArtwork motif="deadlines_clock" className="absolute inset-0 w-full h-full opacity-28" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-l from-[#0C0C0F]/90 via-[#0C0C0F]/75 to-[#0C0C0F]/40" />
              <div className="relative z-10 space-y-1.5">
                <CalendarClock className="w-7 h-7 text-[#F0CB68] mx-auto" />
                <p className="text-sm text-[#F7F3E8] font-semibold">لا توجد جلسات قادمة مسجلة</p>
                <p className="text-xs text-[#C8BFA8]">أضف أول جلسة من دفتر الرول أو من داخل القضية.</p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#D4AF37]/12">
              {upcomingSessions.map((s) => {
                const parent = cases.find((c) => c.id === s.caseId);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => (parent ? onSelectCase(parent.id) : onNavigate('sessions'))}
                    className="w-full py-3.5 first:pt-1 last:pb-1 text-right hover:bg-white/[0.02] transition-colors rounded-lg px-2 space-y-1 min-h-[60px]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#F0CB68] tabular-nums-ar">
                        {s.date}
                        {s.time ? ` · ${s.time}` : ''}
                      </span>
                      <span className="text-[#9E9788]">
                        {s.rollNumber ? `دور ${s.rollNumber}` : 'بدون رقم دور'}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#F7F3E8] truncate">
                      {parent
                        ? `قضية ${parent.caseNumber}/${parent.caseYear} — ${parent.courtName}`
                        : s.court}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Cases */}
        <section className="lg:col-span-7 gold-surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl sm:text-2xl text-[#F7F3E8]">آخر القضايا</h2>
            <button
              type="button"
              onClick={() => onNavigate('cases')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#F0CB68] hover:text-[#F8E39A] whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <span>كل القضايا</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="gold-hairline" />

          {recentCases.length === 0 ? (
            <div className="relative overflow-hidden rounded-xl border border-[#D4AF37]/20 bg-[#0C0C0F] py-8 px-4 text-center space-y-4">
              <GoldMotifArtwork motif="jurisdiction_scale" className="absolute inset-0 w-full h-full opacity-28" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-l from-[#0C0C0F]/92 via-[#0C0C0F]/78 to-[#0C0C0F]/38" />
              <div className="relative z-10 space-y-4">
                <div className="w-11 h-11 mx-auto rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-[#F0CB68]">
                  <Scale className="w-5 h-5" />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <p className="text-sm font-semibold text-[#F7F3E8]">ابدأ بإضافة أول ملف قضية</p>
                  <p className="text-xs text-[#C8BFA8] leading-relaxed">
                    كل بيانات قضاياك محفوظة على جهازك مباشرة وجاهزة في أي وقت داخل المحكمة أو المكتب.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenNewCase}
                    className="gold-btn-metallic px-5 py-2.5 rounded-xl text-xs font-bold min-h-[44px]"
                  >
                    تسجيل أول قضية
                  </button>
                  <button
                    type="button"
                    onClick={onLoadSampleData}
                    className="px-4 py-2.5 rounded-xl text-xs font-medium text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 transition-colors min-h-[44px]"
                  >
                    تجربة بملف عرض
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#D4AF37]/12">
              {recentCases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCase(c.id)}
                  className="w-full py-3.5 first:pt-1 last:pb-1 text-right hover:bg-white/[0.02] transition-colors flex items-center justify-between gap-3 rounded-lg px-2 min-h-[64px]"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-semibold text-[#F7F3E8] truncate">
                      قضية <span className="tabular-nums-ar">{c.caseNumber}</span>/
                      <span className="tabular-nums-ar">{c.caseYear}</span>
                      {c.subject ? ` — ${c.subject}` : ''}
                    </p>
                    <p className="text-xs text-[#9E9788] truncate">
                      {CASE_TYPE_LABELS[c.caseType]}
                      {c.criminalOffenseType ? ` (${c.criminalOffenseType})` : ''} ·{' '}
                      {c.courtName || 'جهة غير محددة'} · {CASE_STATUS_LABELS[c.status]}
                    </p>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-[#D4AF37] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
