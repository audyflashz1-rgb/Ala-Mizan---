import { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { GoldMotifArtwork } from './GoldMotifArtwork';

interface PWAInstallBannerProps {
  variant?: 'banner' | 'compact';
  className?: string;
}

const DISMISS_KEY = 'ala_mizan_pwa_banner_dismissed';

/**
 * Smart in-app PWA install UI for Android, Chromium, and iOS Safari.
 * Auto-hides permanently when running in standalone (installed) mode.
 */
export function PWAInstallBanner({
  variant = 'banner',
  className = '',
}: PWAInstallBannerProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (isInstalled || (variant === 'banner' && dismissed)) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <>
      {variant === 'banner' ? (
        <section
          aria-label="تثبيت التطبيق على الهاتف"
          className={`no-print relative overflow-hidden rounded-2xl border border-[#D4AF37]/42 bg-[#0C0C0F] ${className}`}
        >
          <GoldMotifArtwork
            motif="cloud_sync"
            className="absolute inset-0 w-full h-full opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-l from-[#0C0C0F] via-[#0C0C0F]/92 via-[52%] to-[#0C0C0F]/18"
          />

          <div className="relative z-10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="flex items-start gap-3 max-w-[88%] sm:max-w-[66%]">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-[#F5D982] shrink-0 mt-0.5">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm sm:text-[15px] font-bold text-[#F7F3E8] leading-snug">
                  تثبيت «آل ميزان» على الهاتف
                </p>
                <p className="text-xs text-[#D4CCB9] leading-relaxed">
                  {isInstallable
                    ? 'افتحه مباشرةً من الشاشة الرئيسية بملء الشاشة وبدون إنترنت داخل المحكمة.'
                    : isIOS
                      ? 'أضف التطبيق إلى الشاشة الرئيسية عبر قائمة المشاركة في Safari ليعمل كتطبيق مستقل.'
                      : 'أضفه إلى الشاشة الرئيسية ليعمل بسرعة كتطبيق مستقل وبدون إنترنت.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAction}
                className="gold-btn-metallic inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold min-h-[44px] flex-1 sm:flex-none whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{isInstallable ? 'تثبيت الآن' : 'طريقة التثبيت'}</span>
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="إخفاء بطاقة التثبيت مؤقتاً"
                className="w-11 h-11 rounded-xl border border-[#D4AF37]/22 bg-[#0C0C0F]/80 text-[#BEB7A8] hover:text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          className={`no-print inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#F0CB68] border border-[#D4AF37]/40 bg-[#0C0C0F]/85 hover:bg-[#D4AF37]/20 min-h-[44px] whitespace-nowrap shrink-0 ${className}`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{isInstallable ? 'تثبيت التطبيق على الهاتف' : isIOS ? 'تثبيت على iPhone' : 'طريقة التثبيت'}</span>
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="خطوات تثبيت آل ميزان على الهاتف"
          onClick={() => setShowGuide(false)}
          className="no-print fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm gold-surface-card rounded-2xl border border-[#D4AF37]/45 p-6 space-y-4 text-right shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="font-display text-xl text-[#F5D982]">
                  {isIOS ? 'التثبيت على iPhone / iPad' : 'التثبيت على هاتف أندرويد'}
                </h2>
                <p className="text-xs text-[#C8BFA8]">خطوات بسيطة دون الحاجة لكمبيوتر أو متجر</p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="w-10 h-10 rounded-xl border border-[#D4AF37]/25 flex items-center justify-center text-[#C8BFA8] hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="gold-hairline" />

            {isIOS ? (
              <ol className="space-y-3 text-xs sm:text-sm text-[#F7F3E8] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37]/18 border border-[#D4AF37]/35 text-[#F5D982] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    افتح الرابط في متصفح <strong>Safari</strong> ثم اضغط زر{' '}
                    <strong className="inline-flex items-center gap-1">
                      المشاركة <Share className="w-3.5 h-3.5 text-[#F0CB68]" />
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37]/18 border border-[#D4AF37]/35 text-[#F5D982] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37]/18 border border-[#D4AF37]/35 text-[#F5D982] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    اضغط <strong>إضافة</strong> وسيظهر «آل ميزان» كأيقونة مستقلة.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-xs sm:text-sm text-[#F7F3E8] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37]/18 border border-[#D4AF37]/35 text-[#F5D982] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    افتح الرابط في متصفح <strong>Chrome</strong> أو <strong>Edge</strong> (يفضَّل استخدام الرابط المنشور).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37]/18 border border-[#D4AF37]/35 text-[#F5D982] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    اضغط قائمة المتصفح{' '}
                    <MoreVertical className="w-3.5 h-3.5 inline text-[#F0CB68]" /> أعلى الشاشة.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37]/18 border border-[#D4AF37]/35 text-[#F5D982] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    اختر <strong>تثبيت التطبيق</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="gold-btn-metallic w-full py-2.5 rounded-xl text-xs font-bold min-h-[44px]"
            >
              فهمت، إغلاق
            </button>
          </div>
        </div>
      )}
    </>
  );
}
