import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { APP_BACKGROUND_SRC, AlaMizanWordmark, ScaleEmblem } from './GoldScaleBrand';

interface WelcomeScreenProps {
  onEnter: () => void;
  durationSeconds?: number;
}

export function WelcomeScreen({ onEnter, durationSeconds = 5 }: WelcomeScreenProps) {
  const [remaining, setRemaining] = useState(durationSeconds);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const totalMs = durationSeconds * 1000;
    const startedAt = Date.now();

    const tick = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      setProgress(pct);
      setRemaining(Math.max(0, Math.ceil((totalMs - elapsed) / 1000)));
    }, 100);

    const timer = window.setTimeout(() => {
      onEnter();
    }, totalMs);

    return () => {
      window.clearInterval(tick);
      window.clearTimeout(timer);
    };
  }, [durationSeconds, onEnter]);

  return (
    <div
      dir="rtl"
      className="relative min-h-dvh w-full bg-[#0B0B0D] text-[#F7F3E8] flex items-center justify-center p-5 sm:p-8 overflow-y-auto"
    >
      {/* Calm Obsidian & Gold Marble Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0B0B0D]"
      >
        <img
          src={APP_BACKGROUND_SRC}
          alt=""
          className="w-full h-full object-cover object-center opacity-85 select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0B0D]/42 via-[#0B0B0D]/22 to-[#0B0B0D]/55" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(11,11,13,0.18)_0%,rgba(11,11,13,0.62)_100%)]" />
      </div>

      {/* Centered Dignified Welcome Card */}
      <main className="relative z-10 w-full max-w-xl mx-auto">
        <div className="rounded-3xl border border-[#D4AF37]/38 bg-[#0E0E12]/78 backdrop-blur-md shadow-[0_28px_80px_-20px_rgba(0,0,0,0.9)] px-6 py-9 sm:px-11 sm:py-12 text-center space-y-6">
          {/* Emblem & Wordmark */}
          <div className="flex flex-col items-center gap-3.5">
            <ScaleEmblem
              size="md"
              className="w-20 h-20 sm:w-24 sm:h-24 ring-[#D4AF37]/50 shadow-[0_14px_40px_-10px_rgba(212,175,55,0.45)]"
            />
            <AlaMizanWordmark size="md" />
          </div>

          <div className="gold-hairline max-w-[160px] mx-auto" />

          {/* Exact Verbatim Opening Message */}
          <div className="space-y-4 font-display text-[17px] sm:text-[19px] leading-[1.95] text-[#F4EFE0] text-balance">
            <p className="text-[#F5D982] text-xl sm:text-2xl font-semibold">
              أهلاً بكم في آل ميزان...
            </p>
            <p>
              عملٌ وُضع بعناية، ليكون رفيقاً في رحلة العمل القانوني، ويجمع أدواته في مساحة واحدة،
              تجمع بين دقة التنظيم وسهولة الاستخدام.
            </p>
            <p>
              نسأل الله أن يكون فيه النفع والتيسير، وأن يظل العلم والعمل سبيلنا إلى إتقان ما نحمل
              من أمانة.
            </p>
          </div>

          <div className="pt-2 space-y-1">
            <p className="text-xs sm:text-sm text-[#C8BFA8]">مع خالص التقدير والترحيب</p>
            <p className="font-display text-xl sm:text-2xl font-bold text-[#F5D982]">
              محمد زكريا السيد
            </p>
            <p className="text-xs sm:text-sm text-[#B8B1A1]">المحامي</p>
          </div>

          {/* Subtle 5-second countdown + instant skip */}
          <div className="pt-3 space-y-3">
            <div className="w-full max-w-[260px] mx-auto h-1 rounded-full bg-[#D4AF37]/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-l from-[#F5D982] to-[#D4AF37] transition-all duration-100 ease-linear"
                style={{ width: `${progress}%` }}
              />
            </div>

            <button
              type="button"
              onClick={onEnter}
              className="gold-btn-metallic w-full sm:w-auto sm:min-w-[240px] inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-2xl text-sm sm:text-base font-bold min-h-[52px] transition-transform active:scale-[0.98]"
            >
              <span>الدخول الآن{remaining > 0 ? ` (${remaining})` : ''}</span>
              <ArrowLeft className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

