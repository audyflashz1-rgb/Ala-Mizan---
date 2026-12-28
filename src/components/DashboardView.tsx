import { useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Calculator,
  Database,
  FileText,
  FolderPlus,
  Layers,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import type {
  CaseFile,
  CourtSession,
  LawyerProfile,
  SyncQueueItem,
} from '../types/almizan';
import {
  CASE_STATUS_LABELS,
  CASE_TYPE_LABELS,
  SYNC_STATE_LABELS,
} from '../types/almizan';
import { AlaMizanWordmark, HERO_MARBLE_SRC, ScaleEmblem } from './GoldScaleBrand';

interface DashboardViewProps {
  profile: LawyerProfile;
  cases: CaseFile[];
  sessions: CourtSession[];
  syncQueue: SyncQueueItem[];
  onNavigate: (tab: 'dashboard' | 'cases' | 'sessions' | 'forms' | 'calculators' | 'tools') => void;
  onOpenNewCase: () => void;
  onSelectCase: (caseId: string) => void;
  onLoadSampleData: () => void;
}

export function DashboardView({
  profile,
  cases,
  sessions,
  syncQueue,
  onNavigate,
  onOpenNewCase,
  onSelectCase,
  onLoadSampleData,
}: DashboardViewProps) {
  const [marbleFailed, setMarbleFailed] = useState(false);
  const todayIso = new Date().toISOString().slice(0, 10);

  const upcomingSessions = [...sessions]
    .filter((s) => s.date >= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const pendingSyncCount = syncQueue.filter((i) => i.status === 'pending' || i.status === 'failed').length;
  const activeCasesCount = cases.filter((c) => c.status !== 'archived').length;
  const recentCases = [...cases]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4);

  return (
    <div className="space-y-8 pb-8">
      {/* Monumental Hero Showcase */}
      <section className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/30 bg-[#0B0B0D]">
        {!marbleFailed && (
          <img
            src={HERO_MARBLE_SRC}
            alt="خلفية رخام أسود بنقوش ذهبية"
            referrerPolicy="no-referrer"
            onError={() => setMarbleFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-l from-[#0B0B0D]/92 via-[#0B0B0D]/72 to-[#0B0B0D]/88"
        />

        <div className="relative z-10 grid lg:grid-cols-[1fr_auto] gap-8 lg:gap-12 items-center p-6 sm:p-10 lg:p-12">
          <div className="space-y-5 text-center lg:text-right">
            <p className="text-xs sm:text-sm text-[#F0CB68] tracking-wide font-medium">
              Ala Mizan · منظومة العمل القانوني المصري
            </p>
            <div className="flex justify-center lg:justify-start">
              <AlaMizanWordmark size="hero" />
            </div>
            <p className="font-display text-xl sm:text-2xl text-[#F7F3E8] max-w-2xl mx-auto lg:mx-0 leading-relaxed text-balance">
              أهلُ الميزان؛ نضعُ كلَّ روايةٍ في كفّةِ دليلها.
            </p>
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1 text-sm text-[#C8BFA8]">
              <span className="font-medium text-[#F5D982]">
                {profile.fullName || 'الأستاذ محمد زكريا السيد'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{profile.barGrade || 'المحامي'}</span>
              {profile.barNumber && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    قيد رقم <span className="tabular-nums-ar">{profile.barNumber}</span>
                  </span>
                </>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-3">
              <button
                type="button"
                onClick={onOpenNewCase}
                className="gold-btn-metallic inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold min-h-[46px] whitespace-nowrap shrink-0"
              >
                <FolderPlus className="w-4 h-4" />
                <span>تسجيل قضية جديدة</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('forms')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-[#F7F3E8] bg-white/[0.05] hover:bg-white/[0.09] border border-[#D4AF37]/30 transition-colors min-h-[46px] whitespace-nowrap shrink-0"
              >
                <FileText className="w-4 h-4 text-[#F0CB68]" />
                <span>إصدار طلب رسمي A4</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center">
            <ScaleEmblem size="hero" />
          </div>
        </div>
      </section>

      {/* Clean 4-Metric Operational Row (Full Width) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('cases')}
          className="gold-surface-subtle hover:border-[#D4AF37]/40 transition-colors rounded-2xl p-5 text-right space-y-1.5 min-h-[96px]"
        >
          <p className="text-xs text-[#B8B1A1]">القضايا المتداولة</p>
          <p className="text-3xl font-bold text-[#F5D982] tabular-nums-ar">{activeCasesCount}</p>
          <p className="text-xs text-[#8E8779]">من إجمالي {cases.length} ملفاً محلياً</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sessions')}
          className="gold-surface-subtle hover:border-[#D4AF37]/40 transition-colors rounded-2xl p-5 text-right space-y-1.5 min-h-[96px]"
        >
          <p className="text-xs text-[#B8B1A1]">الجلسات القادمة</p>
          <p className="text-3xl font-bold text-[#F7F3E8] tabular-nums-ar">
            {upcomingSessions.length}
          </p>
          <p className="text-xs text-[#8E8779]">في دفتر الرول الموحّد</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('calculators')}
          className="gold-surface-subtle hover:border-[#D4AF37]/40 transition-colors rounded-2xl p-5 text-right space-y-1.5 min-h-[96px]"
        >
          <p className="text-xs text-[#B8B1A1]">الحاسبات القانونية</p>
          <p className="text-3xl font-bold text-[#F7F3E8] tabular-nums-ar">4</p>
          <p className="text-xs text-[#8E8779]">مواعيد · اختصاص · رسوم · مواريث</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tools')}
          className="gold-surface-subtle hover:border-[#D4AF37]/40 transition-colors rounded-2xl p-5 text-right space-y-1.5 min-h-[96px]"
        >
          <p className="text-xs text-[#B8B1A1]">صندوق العمل المعلّق</p>
          <p
            className={`text-3xl font-bold tabular-nums-ar ${
              pendingSyncCount > 0 ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {pendingSyncCount}
          </p>
          <p className="text-xs text-[#8E8779]">
            {pendingSyncCount > 0 ? 'بانتظار المزامنة عند الاتصال' : 'جميع السجلات المحلية محفوظة'}
          </p>
        </button>
      </section>

      {/* Main Split: Recent Cases & Upcoming Sessions */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Recent Cases */}
        <section className="lg:col-span-7 gold-surface-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl text-[#F7F3E8]">ملفات القضايا النشطة</h2>
              <p className="text-xs text-[#B8B1A1] mt-0.5">
                كل قضية معزولة تماماً بهيكل الزوايا الثلاث وخريطة الأدلة
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cases')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F0CB68] hover:text-[#F8E39A] whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <span>عرض الكل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="gold-hairline" />

          {recentCases.length === 0 ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#F0CB68]">
                <Scale className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="text-sm font-medium text-[#F7F3E8]">لا توجد قضايا مسجلة بعد</p>
                <p className="text-xs text-[#B8B1A1] leading-relaxed">
                  ابدأ بتسجيل أول ملف قضية حقيقي محفوظ محلياً على جهازك، أو حمّل ملفاً تدريبياً
                  موسوماً بوضوح لتجربة الزوايا الثلاث وخريطة القضية والطلبات الرسمية فوراً.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onOpenNewCase}
                  className="gold-btn-metallic px-5 py-2.5 rounded-xl text-xs font-bold min-h-[44px]"
                >
                  إنشاء أول قضية
                </button>
                <button
                  type="button"
                  onClick={onLoadSampleData}
                  className="px-4 py-2.5 rounded-xl text-xs font-medium text-[#F0CB68] border border-[#D4AF37]/35 hover:bg-[#D4AF37]/10 transition-colors min-h-[44px]"
                >
                  تحميل ملف تدريبي للعرض
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#D4AF37]/12">
              {recentCases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCase(c.id)}
                  className="w-full py-4 first:pt-1 last:pb-1 text-right hover:bg-white/[0.02] transition-colors flex items-start justify-between gap-4 rounded-lg px-2"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-[#F7F3E8]">
                      <span>
                        قضية رقم <span className="tabular-nums-ar">{c.caseNumber}</span> لسنة{' '}
                        <span className="tabular-nums-ar">{c.caseYear}</span>
                      </span>
                      {c.isSample && (
                        <span className="text-[11px] font-normal text-amber-300">
                          · بيانات تدريبية
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#C8BFA8] truncate">{c.subject || 'بدون وصف مختصر'}</p>
                    <p className="text-xs text-[#918A7C]">
                      {CASE_TYPE_LABELS[c.caseType]} · {c.courtName || 'جهة غير محددة'} ·{' '}
                      {CASE_STATUS_LABELS[c.status]} · {SYNC_STATE_LABELS[c.syncState]}
                    </p>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Sessions */}
        <section className="lg:col-span-5 gold-surface-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl text-[#F7F3E8]">أجندة الجلسات القادمة</h2>
              <p className="text-xs text-[#B8B1A1] mt-0.5">متابعة الرول وإشعارات الموكلين</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sessions')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F0CB68] hover:text-[#F8E39A] whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <span>دفتر الرول</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="gold-hairline" />

          {upcomingSessions.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <CalendarClock className="w-8 h-8 text-[#D4AF37]/60 mx-auto" />
              <p className="text-sm text-[#C8BFA8]">لا توجد جلسات قادمة مسجلة</p>
              <p className="text-xs text-[#8E8779]">
                أضف جلسة من دفتر الرول أو من داخل أي ملف قضية.
              </p>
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
                    className="w-full py-3.5 first:pt-1 last:pb-1 text-right hover:bg-white/[0.02] transition-colors rounded-lg px-2 space-y-1"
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
                      {parent ? `قضية ${parent.caseNumber}/${parent.caseYear} — ${parent.courtName}` : s.court}
                    </p>
                    {s.requiredAction && (
                      <p className="text-xs text-[#B8B1A1] line-clamp-1">{s.requiredAction}</p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Foundational Principles Strip */}
      <section className="grid sm:grid-cols-3 gap-5 pt-1">
        <div className="gold-surface-subtle rounded-2xl p-5 space-y-2">
          <Layers className="w-5 h-5 text-[#F0CB68]" />
          <h3 className="text-sm font-semibold text-[#F7F3E8]">ثلاث زوايا مستقلة</h3>
          <p className="text-xs text-[#B8B1A1] leading-relaxed">
            يفصل كل ملف قضية بين زاوية المدعي وزاوية الدفاع وزاوية المحكمة والنيابة دون دمج الروايات
            في رأي واحد.
          </p>
        </div>
        <div className="gold-surface-subtle rounded-2xl p-5 space-y-2">
          <Calculator className="w-5 h-5 text-[#F0CB68]" />
          <h3 className="text-sm font-semibold text-[#F7F3E8]">توثيق تشريعي صارم</h3>
          <p className="text-xs text-[#B8B1A1] leading-relaxed">
            تظهر كل حاسبة نص القانون وسند التعديل (مثل القانون 157 لسنة 2024)، وتُنبّه صراحةً عند
            غياب مصدر موثوق.
          </p>
        </div>
        <div className="gold-surface-subtle rounded-2xl p-5 space-y-2">
          <ShieldCheck className="w-5 h-5 text-[#F0CB68]" />
          <h3 className="text-sm font-semibold text-[#F7F3E8]">سرية الموكل أولاً</h3>
          <p className="text-xs text-[#B8B1A1] leading-relaxed">
            تخزين محلي أوفلاين، وإخفاء تلقائي للبيانات الحساسة عند حفظ الصيغ العامة، ونسخ احتياطي
            مشفر بـ AES-GCM.
          </p>
        </div>
      </section>

      {/* Subtle Roadmap Note */}
      <section className="rounded-2xl border border-[#D4AF37]/15 bg-[#121216]/80 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Database className="w-4 h-4 text-[#D4AF37] mt-0.5 shrink-0" />
          <p className="text-xs text-[#B8B1A1] leading-relaxed">
            <span className="text-[#F5D982] font-medium">نطاق النسخة الحالية (MVP):</span> إدارة
            القضايا والزوايا الثلاث وخريطة الروابط، النماذج الرسمية A4 وحزمة المشوار، دفتر الرول
            ورسائل واتساب، الحاسبات الموثقة، مكتبة الخبرة منزوعة البيانات، والمزامنة الهجينة. أدوات
            OCR للخط اليدوي ومصفوفة التناقضات الآلية وغرفة الصياغة الثلاثية جاهزة معمارياً للمرحلة
            الثانية.
          </p>
        </div>
      </section>
    </div>
  );
}
