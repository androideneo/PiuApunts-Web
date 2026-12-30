import { MASCOT_ASSETS } from '../data/seedData';
import type { MascotAccessory, MascotTint, MascotVariant } from '../types/piu';

interface MascotAvatarProps {
  variant?: MascotVariant;
  tint?: MascotTint;
  accessory?: MascotAccessory;
  size?: number;
  className?: string;
  alt?: string;
  floating?: boolean;
}

const TINT_FILTERS: Record<MascotTint, string> = {
  groc: 'none',
  blanc: 'saturate(0.18) brightness(1.08)',
  blau: 'hue-rotate(155deg) saturate(0.9)',
  rosa: 'hue-rotate(-48deg) saturate(0.95)',
  menta: 'hue-rotate(92deg) saturate(0.88)',
};

export function MascotAvatar({
  variant = 'static',
  tint = 'groc',
  accessory = 'cap',
  size = 64,
  className = '',
  alt = 'Mascota oficial de PiuApunts',
  floating = false,
}: MascotAvatarProps) {
  const src = MASCOT_ASSETS[variant] || MASCOT_ASSETS.static;
  const filter = TINT_FILTERS[tint] || 'none';

  const isAnimatedGif = variant !== 'static';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        isAnimatedGif
          ? 'rounded-2xl bg-[#FFFDF7] dark:bg-[#FDF6DE] p-1 border border-[var(--piu-border)] dark:border-white/15 shadow-xs'
          : ''
      } ${floating ? 'piu-mascot-float' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`w-full h-full object-contain ${isAnimatedGif ? 'rounded-xl mix-blend-multiply' : 'rounded-xl'}`}
        style={{ filter }}
      />
      {accessory !== 'cap' && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -right-1 text-[11px] font-bold bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] px-1.5 py-0.5 rounded-md border border-white dark:border-[#162130] leading-none"
        >
          {accessory === 'ulleres'
            ? 'OO'
            : accessory === 'corbata'
              ? '♦'
              : accessory === 'gorra'
                ? '▲'
                : '✦'}
        </span>
      )}
    </div>
  );
}
