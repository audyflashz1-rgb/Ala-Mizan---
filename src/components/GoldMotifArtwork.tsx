import { useId } from 'react';
import type { GoldMotifKey } from '../lib/visualAssets';

interface GoldMotifArtworkProps {
  motif: GoldMotifKey;
  tone?: 'dark' | 'onGold';
  className?: string;
}

/**
 * Bespoke matte brushed-gold sculptural SVG motifs over Nero Marquina marble veins.
 * Positioned strictly on the LEFT zone so right-side Arabic copy stays crisp and unobstructed.
 */
export function GoldMotifArtwork({
  motif,
  tone = 'dark',
  className = '',
}: GoldMotifArtworkProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `gm-gold-${uid}`;
  const gradSoftId = `gm-soft-${uid}`;
  const bgId = `gm-bg-${uid}`;
  const glowId = `gm-glow-${uid}`;

  const isOnGold = tone === 'onGold';
  const strokeMain = isOnGold ? '#2D2106' : `url(#${gradId})`;
  const strokeDim = isOnGold ? 'rgba(30,22,5,0.45)' : 'rgba(212,175,55,0.28)';
  const fillSoft = isOnGold ? 'rgba(20,15,4,0.16)' : `url(#${gradSoftId})`;
  const veinColor = isOnGold ? 'rgba(255,246,204,0.22)' : 'rgba(212,175,55,0.14)';

  const renderGlyph = () => {
    switch (motif) {
      case 'rent_real_estate':
        return (
          <g stroke={strokeMain} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M54 148V82a34 34 0 0 1 68 0v66" fill={fillSoft} />
            <path d="M68 148V86a20 20 0 0 1 40 0v62" strokeWidth="1.6" />
            <line x1="42" y1="148" x2="134" y2="148" strokeWidth="3" />
            <circle cx="88" cy="108" r="10" fill={fillSoft} />
            <path d="M88 118v18M88 128h8M88 134h6" />
          </g>
        );
      case 'tax_finance':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <ellipse cx="78" cy="76" rx="28" ry="10" fill={fillSoft} />
            <path d="M50 76v22c0 5.5 12.5 10 28 10s28-4.5 28-10V76" />
            <path d="M50 98v22c0 5.5 12.5 10 28 10s28-4.5 28-10V98" />
            <path d="M50 120v20c0 5.5 12.5 10 28 10s28-4.5 28-10v-20" />
            <rect x="96" y="48" width="44" height="58" rx="4" fill={fillSoft} />
            <line x1="106" y1="64" x2="130" y2="64" strokeWidth="1.8" />
            <line x1="106" y1="76" x2="130" y2="76" strokeWidth="1.8" />
            <line x1="106" y1="88" x2="122" y2="88" strokeWidth="1.8" />
          </g>
        );
      case 'search_loupe':
        return (
          <g stroke={strokeMain} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="86" cy="84" r="36" fill={fillSoft} />
            <circle cx="86" cy="84" r="24" strokeWidth="1.4" opacity="0.7" />
            <path d="M113 111l28 28" strokeWidth="6" />
            <path d="M74 72a16 16 0 0 1 18-4" strokeWidth="1.8" opacity="0.85" />
          </g>
        );
      case 'cloud_sync':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="90" cy="96" r="46" strokeDasharray="6 6" strokeWidth="1.4" opacity="0.6" />
            <path
              d="M66 112h48a18 18 0 0 0 3-35.7 24 24 0 0 0-46-6.2A16 16 0 0 0 66 112Z"
              fill={fillSoft}
            />
            <path d="M84 89l-7 7 7 7M96 103l7-7-7-7" strokeWidth="2.2" />
            <line x1="78" y1="96" x2="102" y2="96" strokeWidth="1.8" />
          </g>
        );
      case 'team_seals':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="72" cy="76" r="16" fill={fillSoft} />
            <path d="M44 134c0-18 12-30 28-30s28 12 28 30" fill={fillSoft} />
            <circle cx="114" cy="84" r="13" fill={fillSoft} />
            <path d="M96 134c1-14 8-24 20-24 11 0 19 9 20 24" />
            <path d="M62 142h64" strokeWidth="1.6" opacity="0.7" />
          </g>
        );
      case 'experience_books':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M46 122l44-22 44 22-44 22-44-22Z" fill={fillSoft} />
            <path d="M46 102l44-22 44 22-44 22-44-22Z" fill={fillSoft} />
            <path d="M46 82l44-22 44 22-44 22-44-22Z" fill={fillSoft} />
            <path d="M90 60v14" strokeWidth="1.6" />
          </g>
        );
      case 'profile_pen':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M126 46c-22 10-44 34-54 64l-8 26 26-8c30-10 54-32 64-54-12 2-24-4-28-28Z" fill={fillSoft} />
            <path d="M64 136l32-32" strokeWidth="1.8" />
            <circle cx="101" cy="99" r="3.5" fill={strokeMain} />
            <line x1="48" y1="146" x2="128" y2="146" strokeWidth="2" opacity="0.7" />
          </g>
        );
      case 'new_case_folio':
        return (
          <g stroke={strokeMain} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M46 66h34l10 12h46v62a6 6 0 0 1-6 6H52a6 6 0 0 1-6-6V66Z" fill={fillSoft} />
            <line x1="91" y1="98" x2="91" y2="126" strokeWidth="3.2" />
            <line x1="77" y1="112" x2="105" y2="112" strokeWidth="3.2" />
            <path d="M56 58h24" strokeWidth="1.8" opacity="0.6" />
          </g>
        );
      case 'portfolio_binder':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <rect x="48" y="48" width="76" height="98" rx="6" fill={fillSoft} />
            <rect x="58" y="40" width="76" height="98" rx="6" strokeWidth="1.6" opacity="0.55" />
            <line x1="64" y1="74" x2="108" y2="74" strokeWidth="2" />
            <line x1="64" y1="90" x2="108" y2="90" strokeWidth="2" />
            <line x1="64" y1="106" x2="94" y2="106" strokeWidth="2" />
            <circle cx="96" cy="126" r="7" fill={fillSoft} />
          </g>
        );
      case 'checker_shield':
        return (
          <g stroke={strokeMain} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M90 42l44 16v34c0 28-19 46-44 58-25-12-44-30-44-58V58l44-16Z" fill={fillSoft} />
            <path d="M90 54l32 12v25c0 20-13 34-32 44-19-10-32-24-32-44V66l32-12Z" strokeWidth="1.2" opacity="0.65" />
            <path d="M74 96l11 11 23-25" strokeWidth="3.2" />
          </g>
        );
      case 'jurisdiction_scale':
      case 'criminal_fallback':
      case 'civil_fallback':
      case 'family_fallback':
      case 'companies_fallback':
      case 'procedural_fallback':
      case 'labor_fallback':
      case 'enforcement_fallback':
      case 'admin_fallback':
      case 'vault_fallback':
      case 'calculators_fallback':
        return (
          <g stroke={strokeMain} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="90" y1="44" x2="90" y2="142" strokeWidth="3" />
            <line x1="64" y1="142" x2="116" y2="142" strokeWidth="3" />
            <line x1="48" y1="68" x2="132" y2="68" strokeWidth="2.6" />
            <path d="M48 68l-14 34h28L48 68Z" fill={fillSoft} />
            <path d="M132 68l-14 34h28l-14-34Z" fill={fillSoft} />
            <circle cx="90" cy="48" r="5" fill={strokeMain} />
          </g>
        );
      case 'deadlines_clock':
        return (
          <g stroke={strokeMain} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="90" cy="96" r="44" fill={fillSoft} />
            <circle cx="90" cy="96" r="34" strokeWidth="1.2" strokeDasharray="3 5" />
            <path d="M90 68v28l20 12" strokeWidth="3" />
            <line x1="78" y1="44" x2="102" y2="44" strokeWidth="3" />
          </g>
        );
      case 'fees_stamp':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M72 60a18 18 0 1 1 36 0c0 12-8 16-8 26H80c0-10-8-14-8-26Z" fill={fillSoft} />
            <rect x="54" y="86" width="72" height="28" rx="6" fill={fillSoft} />
            <rect x="44" y="122" width="92" height="16" rx="4" fill={fillSoft} />
          </g>
        );
      case 'inheritance_tree':
        return (
          <g stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="90" cy="56" r="14" fill={fillSoft} />
            <line x1="90" y1="70" x2="90" y2="92" />
            <line x1="52" y1="92" x2="128" y2="92" />
            <line x1="52" y1="92" x2="52" y2="112" />
            <line x1="90" y1="92" x2="90" y2="112" />
            <line x1="128" y1="92" x2="128" y2="112" />
            <circle cx="52" cy="124" r="11" fill={fillSoft} />
            <circle cx="90" cy="124" r="11" fill={fillSoft} />
            <circle cx="128" cy="124" r="11" fill={fillSoft} />
          </g>
        );
      case 'environment':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M52 138c2-52 30-86 82-92-4 54-30 82-82 92Z" fill={fillSoft} />
            <path d="M52 138c24-28 48-52 82-92" strokeWidth="1.6" />
          </g>
        );
      case 'health':
        return (
          <g stroke={strokeMain} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <rect x="48" y="54" width="84" height="84" rx="18" fill={fillSoft} />
            <line x1="90" y1="74" x2="90" y2="118" strokeWidth="4" />
            <line x1="68" y1="96" x2="112" y2="96" strokeWidth="4" />
          </g>
        );
      case 'education':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M38 86l52-24 52 24-52 24-52-24Z" fill={fillSoft} />
            <path d="M60 96v26c0 10 14 18 30 18s30-8 30-18V96" fill={fillSoft} />
            <line x1="142" y1="86" x2="142" y2="122" strokeWidth="2.2" />
          </g>
        );
      case 'banking':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M40 76l50-28 50 28H40Z" fill={fillSoft} />
            <line x1="56" y1="76" x2="56" y2="128" strokeWidth="3" />
            <line x1="90" y1="76" x2="90" y2="128" strokeWidth="3" />
            <line x1="124" y1="76" x2="124" y2="128" strokeWidth="3" />
            <line x1="38" y1="130" x2="142" y2="130" strokeWidth="3.5" />
          </g>
        );
      case 'telecom':
        return (
          <g stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="90" cy="94" r="10" fill={fillSoft} />
            <path d="M64 116a34 34 0 0 1 0-44M116 72a34 34 0 0 1 0 44" />
            <path d="M46 132a58 58 0 0 1 0-76M134 56a58 58 0 0 1 0 76" opacity="0.7" />
            <line x1="90" y1="104" x2="90" y2="144" strokeWidth="2.8" />
          </g>
        );
      case 'nationality':
        return (
          <g stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <rect x="52" y="44" width="76" height="104" rx="10" fill={fillSoft} />
            <circle cx="90" cy="88" r="22" strokeWidth="1.8" />
            <ellipse cx="90" cy="88" rx="10" ry="22" strokeWidth="1.3" />
            <line x1="68" y1="88" x2="112" y2="88" strokeWidth="1.3" />
            <line x1="70" y1="128" x2="110" y2="128" strokeWidth="2" />
          </g>
        );
      case 'customs':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M52 104h76l-10 30H62l-10-30Z" fill={fillSoft} />
            <rect x="66" y="70" width="48" height="34" rx="3" fill={fillSoft} />
            <line x1="90" y1="70" x2="90" y2="48" strokeWidth="2.8" />
            <line x1="76" y1="56" x2="104" y2="56" strokeWidth="2" />
          </g>
        );
      case 'ngos':
        return (
          <g stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="90" cy="96" r="42" fill={fillSoft} strokeWidth="1.8" />
            <path d="M64 96a26 26 0 0 1 52 0 26 26 0 0 1-52 0Z" />
            <path d="M90 66c12 12 12 48 0 60-12-12-12-48 0-60Z" />
            <line x1="56" y1="96" x2="124" y2="96" strokeWidth="1.4" />
          </g>
        );
      case 'public_authorities':
        return (
          <g stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M52 96a38 38 0 0 1 76 0Z" fill={fillSoft} />
            <line x1="90" y1="42" x2="90" y2="58" strokeWidth="2.8" />
            <rect x="44" y="96" width="92" height="40" rx="3" fill={fillSoft} />
            <line x1="66" y1="96" x2="66" y2="136" strokeWidth="2" />
            <line x1="90" y1="96" x2="90" y2="136" strokeWidth="2" />
            <line x1="114" y1="96" x2="114" y2="136" strokeWidth="2" />
          </g>
        );
    }
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 190"
      preserveAspectRatio="xMinYMid slice"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
          {isOnGold ? (
            <>
              <stop offset="0%" stopColor="rgba(166,121,22,0.12)" />
              <stop offset="100%" stopColor="rgba(255,242,189,0.02)" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#141310" />
              <stop offset="48%" stopColor="#0E0E11" />
              <stop offset="100%" stopColor="#0B0B0D" />
            </>
          )}
        </linearGradient>
        <radialGradient id={glowId} cx="26%" cy="50%" r="44%">
          <stop
            offset="0%"
            stopColor={isOnGold ? 'rgba(255,248,214,0.35)' : 'rgba(212,175,55,0.22)'}
          />
          <stop
            offset="65%"
            stopColor={isOnGold ? 'rgba(212,175,55,0.05)' : 'rgba(212,175,55,0.04)'}
          />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF0B8" />
          <stop offset="45%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#8A6412" />
        </linearGradient>
        <linearGradient id={gradSoftId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(240,203,104,0.24)" />
          <stop offset="100%" stopColor="rgba(138,100,18,0.08)" />
        </linearGradient>
      </defs>

      <rect width="360" height="190" fill={`url(#${bgId})`} />
      <rect width="360" height="190" fill={`url(#${glowId})`} />

      {/* Subtle Nero Marquina marble veins strictly on left & fading away */}
      <path
        d="M-10 38 C 48 64, 92 22, 165 68 S 250 110, 310 92"
        stroke={veinColor}
        strokeWidth="1.2"
        fill="none"
      />
      <path
        d="M12 158 C 72 132, 118 164, 184 128 S 260 98, 320 132"
        stroke={strokeDim}
        strokeWidth="0.9"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M-6 96 C 34 84, 70 112, 128 88"
        stroke={veinColor}
        strokeWidth="0.8"
        fill="none"
        opacity="0.5"
      />

      {/* Sculptural focal glyph placed cleanly inside the LEFT 42% */}
      <g transform="translate(8, 2)">{renderGlyph()}</g>
    </svg>
  );
}
