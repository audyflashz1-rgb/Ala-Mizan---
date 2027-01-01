import { useState } from 'react';
import type { VisualArtworkSpec } from '../lib/visualAssets';
import { GoldMotifArtwork } from './GoldMotifArtwork';

interface IllustratedOptionCardProps {
  visual: VisualArtworkSpec;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  footer?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: number;
  variant?: 'hero' | 'default' | 'compact' | 'primary';
  active?: boolean;
  className?: string;
  onClick: () => void;
}

/**
 * Unified RTL card with matte brushed-gold sculpture strictly on the LEFT
 * and a deep Nero Marquina scrim protecting the RIGHT Arabic reading zone.
 */
export function IllustratedOptionCard({
  visual,
  title,
  subtitle,
  eyebrow,
  footer,
  icon,
  badge,
  variant = 'default',
  active = false,
  className = '',
  onClick,
}: IllustratedOptionCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const isPrimary = variant === 'primary';
  const isHero = variant === 'hero';
  const isCompact = variant === 'compact';

  const heightClass = isHero
    ? 'min-h-[192px] sm:min-h-[212px]'
    : isCompact
      ? 'min-h-[68px]'
      : 'min-h-[120px] sm:min-h-[132px]';

  const borderClass = isPrimary
    ? 'gold-btn-metallic border border-[#FFF0B8]/50 shadow-[0_14px_34px_-12px_rgba(212,175,55,0.45)]'
    : active
      ? 'border border-[#F0CB68] bg-[#17140D] shadow-[0_0_0_1px_rgba(240,203,104,0.35)]'
      : 'border border-[#D4AF37]/28 hover:border-[#D4AF37]/65 bg-[#0C0C0F]';

  const textWidthClass = isHero
    ? 'max-w-[64%] sm:max-w-[60%]'
    : isCompact
      ? 'max-w-[74%]'
      : 'max-w-[66%] sm:max-w-[64%]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative overflow-hidden rounded-2xl text-right w-full flex flex-col justify-between transition-all active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0CB68] ${heightClass} ${borderClass} ${className}`}
    >
      {/* Left-anchored sculptural artwork */}
      {!isPrimary && visual.image && !imgFailed ? (
        <img
          src={visual.image}
          alt={visual.alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="print:hidden absolute inset-y-0 left-0 h-full w-[70%] sm:w-[66%] object-cover object-left transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <GoldMotifArtwork
          motif={visual.motif}
          tone={isPrimary ? 'onGold' : 'dark'}
          className="print:hidden absolute inset-0 w-full h-full opacity-95 transition-transform duration-300 group-hover:scale-[1.02]"
        />
      )}

      {/* Measured dark Nero Marquina scrim protecting RIGHT Arabic copy from LEFT sculpture */}
      {!isPrimary && (
        <>
          <div
            aria-hidden="true"
            className="print:hidden pointer-events-none absolute inset-0 bg-gradient-to-l from-[#0C0C0F] via-[#0C0C0F]/94 via-[44%] to-[#0C0C0F]/10"
          />
          <div
            aria-hidden="true"
            className="print:hidden pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C0C0F]/70 via-transparent to-[#0C0C0F]/20"
          />
        </>
      )}

      {isPrimary && (
        <div
          aria-hidden="true"
          className="print:hidden pointer-events-none absolute inset-0 bg-gradient-to-l from-[#E8C55B]/85 via-[#D4AF37]/55 to-transparent"
        />
      )}

      {/* Strict right-side safe text zone */}
      <div
        className={`relative z-10 w-full h-full flex flex-col justify-between gap-2.5 ${
          isHero ? 'p-5 sm:p-6' : isCompact ? 'px-3.5 py-3' : 'p-4 sm:p-5'
        }`}
      >
        <div className={`${textWidthClass} space-y-1.5`}>
          {eyebrow && (
            <p
              className={`text-[11px] leading-snug ${
                isPrimary ? 'text-[#2B2006] font-semibold' : 'text-[#DFD5BE]'
              }`}
            >
              {eyebrow}
            </p>
          )}

          <div className="flex items-center gap-2">
            {icon && (
              <span
                className={`inline-flex items-center justify-center rounded-xl shrink-0 ${
                  isCompact ? 'w-7 h-7' : 'w-8 h-8'
                } ${
                  isPrimary
                    ? 'bg-[#0B0B0D]/15 text-[#0B0B0D]'
                    : 'bg-[#D4AF37]/14 text-[#F5D982] border border-[#D4AF37]/30'
                }`}
              >
                {icon}
              </span>
            )}
            <span
              className={`font-bold leading-snug ${
                isHero
                  ? 'font-display text-2xl sm:text-3xl gold-text-foil'
                  : isCompact
                    ? 'text-xs sm:text-[13px]'
                    : 'text-sm sm:text-base'
              } ${
                isHero
                  ? ''
                  : isPrimary
                    ? 'text-[#0B0B0D]'
                    : active
                      ? 'text-[#F8E39A]'
                      : 'text-[#F7F3E8]'
              }`}
            >
              {title}
            </span>
            {badge && badge > 0 ? (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold bg-red-500/90 text-white shrink-0 tabular-nums-ar">
                {badge}
              </span>
            ) : null}
          </div>

          {subtitle && (
            <p
              className={`leading-relaxed ${
                isHero ? 'text-xs sm:text-[13px] text-[#E6DFD1]' : 'text-[11px] line-clamp-2'
              } ${
                isPrimary ? 'text-[#1E1705]/85 font-medium' : isHero ? '' : 'text-[#C8BFA8]'
              }`}
            >
              {subtitle}
            </p>
          )}
        </div>

        {footer && (
          <div
            className={`${textWidthClass} text-[11px] font-semibold ${
              isPrimary ? 'text-[#0B0B0D]' : 'text-[#F5D982]'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </button>
  );
}

interface SculptedSectionHeaderProps {
  visual: VisualArtworkSpec;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Reusable sculpted Nero Marquina banner for view headers, empty states, and comparison cards.
 * Keeps Arabic copy crisp on the RIGHT over a deep obsidian scrim, sculpture on the LEFT.
 */
export function SculptedSectionHeader({
  visual,
  title,
  subtitle,
  eyebrow,
  action,
  className = '',
}: SculptedSectionHeaderProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[#D4AF37]/28 bg-[#0C0C0F] ${className}`}
    >
      {visual.image && !imgFailed ? (
        <img
          src={visual.image}
          alt={visual.alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="print:hidden absolute inset-y-0 left-0 h-full w-[62%] sm:w-[54%] object-cover object-left opacity-80"
        />
      ) : (
        <GoldMotifArtwork
          motif={visual.motif}
          className="print:hidden absolute inset-0 w-full h-full opacity-90"
        />
      )}

      <div
        aria-hidden="true"
        className="print:hidden pointer-events-none absolute inset-0 bg-gradient-to-l from-[#0C0C0F] via-[#0C0C0F]/92 via-[52%] to-[#0C0C0F]/18"
      />
      <div
        aria-hidden="true"
        className="print:hidden pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C0C0F]/65 via-transparent to-transparent"
      />

      <div className="relative z-10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="max-w-[78%] sm:max-w-[68%] space-y-1.5">
          {eyebrow && (
            <p className="text-[11px] font-semibold text-[#F0CB68]">{eyebrow}</p>
          )}
          <h2 className="font-display text-2xl sm:text-3xl gold-text-foil leading-snug">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#D6CEBE] leading-relaxed">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0 relative z-10">{action}</div>}
      </div>
    </div>
  );
}
