import { useState } from 'react';
import { Scale } from 'lucide-react';

export const EMBLEM_SRC = '/src/assets/images/ala_mizan_emblem_1798494664665.jpg';
export const HERO_MARBLE_SRC = '/src/assets/images/ala_mizan_hero_marble_1798494665214.jpg';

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
        ? 'w-9 h-9'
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
        size === 'hero'
          ? 'ring-1 ring-[#D4AF37]/45 shadow-[0_24px_70px_-15px_rgba(212,175,55,0.42)]'
          : 'ring-1 ring-[#D4AF37]/30'
      } ${className}`}
    >
      <img
        src={EMBLEM_SRC}
        alt="ميزان عدالة ذهبي ضخم — شعار آل ميزان"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-center select-none"
      />
      {size === 'hero' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/40 via-transparent to-[#F8E39A]/5"
        />
      )}
    </div>
  );
}

/**
 * Custom calligraphic wordmark preserving balanced separation between "آل" and "ميزان".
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
      ? 'text-5xl sm:text-6xl md:text-7xl leading-[1.12]'
      : size === 'sm'
        ? 'text-xl leading-none'
        : 'text-2xl sm:text-3xl leading-none';

  const gapClass = size === 'hero' ? 'gap-3.5 sm:gap-4' : size === 'sm' ? 'gap-1.5' : 'gap-2';

  return (
    <span
      className={`inline-flex items-baseline ${gapClass} font-display font-bold gold-text-foil whitespace-nowrap select-none ${sizeClass} ${className}`}
    >
      <span>آل</span>
      <span>ميزان</span>
    </span>
  );
}
