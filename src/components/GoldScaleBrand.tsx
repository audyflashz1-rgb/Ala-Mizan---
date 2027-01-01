import { useState } from 'react';
import { Scale } from 'lucide-react';
import obsidianGoldBg from '../assets/images/obsidian_gold_background_1798566927622.jpg';

export const EMBLEM_SRC = '/assets/ala_mizan_logo.png?v=4';
export const APP_BACKGROUND_SRC = obsidianGoldBg;
export const HERO_MARBLE_SRC = APP_BACKGROUND_SRC;

interface ScaleEmblemProps {
  size?: 'sm' | 'md' | 'hero';
  className?: string;
}

export function ScaleEmblem({ size = 'md', className = '' }: ScaleEmblemProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'hero'
      ? 'w-56 h-56 sm:w-64 sm:h-64 md:w-72 md:h-72'
      : size === 'sm'
        ? 'w-11 h-11'
        : 'w-16 h-16';

  if (failed) {
    return (
      <div
        className={`${dims} rounded-2xl bg-gradient-to-b from-[#1E1A11] to-[#0B0B0D] border border-[#D4AF37]/45 flex items-center justify-center text-[#F0CB68] shrink-0 ${className}`}
        aria-label="شعار ميزان العدالة الذهبي آل ميزان"
      >
        <Scale className={size === 'hero' ? 'w-28 h-28' : size === 'sm' ? 'w-5 h-5' : 'w-8 h-8'} />
      </div>
    );
  }

  return (
    <div
      className={`${dims} relative rounded-2xl overflow-hidden shrink-0 ${
        size === 'hero' ? 'drop-shadow-[0_24px_60px_rgba(212,175,55,0.35)]' : ''
      } ${className}`}
    >
      <img
        src={EMBLEM_SRC}
        alt="شعار آل ميزان"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain object-center select-none"
      />
    </div>
  );
}

/**
 * Custom Arabic Ruqaa calligraphic wordmark preserving the clear madda on "آل"
 * and balanced visual separation between "آل" and "ميزان".
 */
export function AlaMizanWordmark({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md' | 'hero';
  className?: string;
}) {
  const sizeClass =
    size === 'hero'
      ? 'text-5xl sm:text-6xl md:text-7xl leading-[1.45]'
      : size === 'sm'
        ? 'text-[22px] sm:text-2xl leading-[1.45]'
        : 'text-3xl sm:text-4xl leading-[1.45]';

  const gapClass = size === 'hero' ? 'gap-4 sm:gap-5' : size === 'sm' ? 'gap-2' : 'gap-2.5';

  return (
    <span
      dir="rtl"
      className={`inline-flex items-baseline ${gapClass} font-ruqaa font-bold gold-text-foil whitespace-nowrap select-none tracking-normal ${sizeClass} ${className}`}
      aria-label="آل ميزان"
    >
      <span>آل</span>
      <span>ميزان</span>
    </span>
  );
}
