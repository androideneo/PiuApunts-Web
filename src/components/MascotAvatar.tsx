import { useEffect, useState } from 'react';
import { getMascotDef, tintLegacyToBlendHex } from '../data/mascots';
import type { MascotAccessory, MascotId, MascotTint, MascotVariant } from '../types/piu';
import { applyImageBlendToRgb } from '../utils/gamification';
import { playMascotSound } from '../utils/soundManager';

interface MascotAvatarProps {
  mascotId?: MascotId;
  variant?: MascotVariant;
  tint?: MascotTint;
  blendColor?: string;
  blendStrength?: number; // 0..100
  accessory?: MascotAccessory;
  size?: number;
  className?: string;
  alt?: string;
  floating?: boolean;
  roundedClassName?: string;
  interactiveSound?: boolean;
  useProfilePhoto?: boolean;
}

// In-memory sprite cache so flood-fill cutout + image_blend multiply runs only once per asset/color
const cutoutCache = new Map<string, Promise<ImageData | null>>();
const blendedUrlCache = new Map<string, string>();

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 255,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 255,
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 255,
      parseInt(clean.slice(2, 4), 16) || 255,
      parseInt(clean.slice(4, 6), 16) || 255,
    ];
  }
  return [255, 255, 255];
}

/**
 * Flood-fills exterior near-white pixels starting from all 4 image edges so the
 * mascot background becomes 100% transparent while interior whites (eyes, cheeks, faces)
 * remain opaque and crisp.
 */
function removeExteriorWhiteBackground(imgData: ImageData): ImageData {
  const { width, height, data } = imgData;
  const visited = new Uint8Array(width * height);
  const stack: number[] = [];

  const isNearWhite = (idx: number): boolean => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const a = data[p + 3];
    if (a < 24) return true;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return r >= 232 && g >= 232 && b >= 232 && maxC - minC <= 22;
  };

  const pushIfBg = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    if (isNearWhite(idx)) {
      visited[idx] = 1;
      stack.push(idx);
    }
  };

  for (let x = 0; x < width; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    pushIfBg(0, y);
    pushIfBg(width - 1, y);
  }

  while (stack.length > 0) {
    const idx = stack.pop()!;
    const p = idx * 4;
    data[p + 3] = 0;
    const x = idx % width;
    const y = (idx - x) / width;
    pushIfBg(x + 1, y);
    pushIfBg(x - 1, y);
    pushIfBg(x, y + 1);
    pushIfBg(x, y - 1);
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (visited[idx]) continue;
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      if (r >= 220 && g >= 220 && b >= 220) {
        const touchesBg =
          visited[idx - 1] || visited[idx + 1] || visited[idx - width] || visited[idx + width];
        if (touchesBg) {
          data[p + 3] = Math.round(data[p + 3] * 0.25);
        }
      }
    }
  }

  return imgData;
}

function loadCutoutImageData(src: string, hasWhiteBg: boolean): Promise<ImageData | null> {
  const key = `${src}|${hasWhiteBg ? 'cut' : 'raw'}`;
  const cached = cutoutCache.get(key);
  if (cached) return cached;

  const promise = new Promise<ImageData | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        resolve(hasWhiteBg ? removeExteriorWhiteBackground(imgData) : imgData);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

  cutoutCache.set(key, promise);
  return promise;
}

function renderImageBlendDataUrl(baseData: ImageData, blendHex: string, strengthPct: number): string {
  const [br, bg, bb] = parseHexRgb(blendHex);
  const strength = Math.max(0, Math.min(1, strengthPct / 100));
  const canvas = document.createElement('canvas');
  canvas.width = baseData.width;
  canvas.height = baseData.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const out = new ImageData(new Uint8ClampedArray(baseData.data), baseData.width, baseData.height);
  const d = out.data;

  if (!(br === 255 && bg === 255 && bb === 255) && strength > 0) {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const [nr, ng, nb] = applyImageBlendToRgb(d[i], d[i + 1], d[i + 2], br, bg, bb, strength);
      d[i] = nr;
      d[i + 1] = ng;
      d[i + 2] = nb;
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas.toDataURL('image/png');
}

export function MascotAvatar({
  mascotId = 'none',
  variant = 'static',
  tint = 'groc',
  blendColor,
  blendStrength = 85,
  accessory = 'cap',
  size = 64,
  className = '',
  alt,
  floating = false,
  roundedClassName = 'rounded-xl',
  interactiveSound = false,
  useProfilePhoto,
}: MascotAvatarProps) {
  const [tapBounce, setTapBounce] = useState(false);
  const def = getMascotDef(mascotId);
  const resolvedBlendHex = (blendColor || tintLegacyToBlendHex(tint) || '#FFFFFF').toUpperCase();
  const isNeutralBlend = resolvedBlendHex === '#FFFFFF' || blendStrength <= 0;

  const shouldUseProfilePhoto = Boolean(
    def?.avatarSrc && (useProfilePhoto ?? (roundedClassName === 'rounded-full' && variant === 'static')),
  );

  // Use animated GIF for mascots that define animations (keep animated even when tinted via CSS multiply overlay!)
  const gifVariantKey =
    variant === 'happy' ||
    variant === 'thinking' ||
    variant === 'celebrating' ||
    variant === 'writing' ||
    variant === 'sad' ||
    variant === 'angry'
      ? variant
      : null;
  const animatedGifUrl =
    !shouldUseProfilePhoto && def && def.animations && gifVariantKey
      ? def.animations[gifVariantKey] || (gifVariantKey === 'angry' ? def.animations.sad : undefined) || def.animations.happy || null
      : null;
  const useAnimatedGif = Boolean(animatedGifUrl);

  const sourceForCanvas = shouldUseProfilePhoto ? def?.avatarSrc || def?.src || '' : def?.src || '';
  const hasWhiteBgForCanvas = shouldUseProfilePhoto ? false : Boolean(def?.hasWhiteBackground);
  const cacheKey = `${sourceForCanvas}|${hasWhiteBgForCanvas ? '1' : '0'}|${resolvedBlendHex}|${blendStrength}`;
  const [renderedSrc, setRenderedSrc] = useState<string | null>(() => {
    if (!def) return null;
    if (useAnimatedGif && animatedGifUrl) return animatedGifUrl;
    return blendedUrlCache.get(cacheKey) || null;
  });

  useEffect(() => {
    if (!def) {
      setRenderedSrc(null);
      return;
    }
    if (useAnimatedGif && animatedGifUrl) {
      setRenderedSrc(animatedGifUrl);
      return;
    }
    const existing = blendedUrlCache.get(cacheKey);
    if (existing) {
      setRenderedSrc(existing);
      return;
    }
    let cancelled = false;
    loadCutoutImageData(sourceForCanvas, hasWhiteBgForCanvas).then((baseData) => {
      if (cancelled || !baseData) return;
      const dataUrl = renderImageBlendDataUrl(baseData, resolvedBlendHex, blendStrength);
      if (dataUrl) {
        if (blendedUrlCache.size > 160) blendedUrlCache.clear();
        blendedUrlCache.set(cacheKey, dataUrl);
        setRenderedSrc(dataUrl);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [def, useAnimatedGif, animatedGifUrl, sourceForCanvas, hasWhiteBgForCanvas, resolvedBlendHex, blendStrength, cacheKey]);

  if (!def) {
    return (
      <div
        role="img"
        aria-label={alt || 'Sense foto de perfil'}
        className={`relative inline-flex items-center justify-center shrink-0 select-none overflow-hidden bg-[#CBD5E1] dark:bg-[#334155] text-white/95 dark:text-slate-300 ${roundedClassName} ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 64 64" className="w-[74%] h-[74%] translate-y-[8%]" aria-hidden="true">
          <circle cx="32" cy="22" r="12.5" fill="currentColor" />
          <path d="M10 58c0-11.5 9.8-19 22-19s22 7.5 22 19z" fill="currentColor" />
        </svg>
      </div>
    );
  }

  const isBorradog = def.id === 'borradog';
  const shouldApplyCssAnim = !useAnimatedGif || tapBounce || variant === 'sad' || variant === 'angry' || isBorradog;
  const animClass = tapBounce
    ? 'piu-mascot-celebrate'
    : !shouldApplyCssAnim
      ? floating
        ? 'piu-mascot-float'
        : ''
      : variant === 'writing'
        ? 'piu-mascot-write'
        : variant === 'celebrating'
          ? 'piu-mascot-celebrate'
          : variant === 'thinking'
            ? 'piu-mascot-think'
            : variant === 'happy'
              ? 'piu-mascot-happy'
              : variant === 'sad'
                ? 'piu-mascot-sad'
                : variant === 'angry'
                  ? 'piu-mascot-angry'
                  : floating || (isBorradog && !shouldUseProfilePhoto)
                    ? 'piu-mascot-float'
                    : '';

  const fallbackBlendFilter = !renderedSrc && !isNeutralBlend ? 'saturate(1.15)' : 'none';
  const showBadge = accessory !== 'cap' && size >= 40;

  const handleTap = () => {
    if (!interactiveSound) return;
    playMascotSound(def.id, variant === 'static' ? 'tap' : variant);
    setTapBounce(true);
    window.setTimeout(() => setTapBounce(false), 620);
  };

  return (
    <div
      role={interactiveSound ? 'button' : undefined}
      tabIndex={interactiveSound ? 0 : undefined}
      title={interactiveSound ? `Toca per escoltar ${def.name}` : undefined}
      onClick={interactiveSound ? handleTap : undefined}
      onKeyDown={
        interactiveSound
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleTap();
              }
            }
          : undefined
      }
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        useAnimatedGif
          ? `${roundedClassName} bg-[#FFFDF7] dark:bg-[#FDF6DE] p-1 border border-[var(--piu-border)] dark:border-white/15 shadow-xs`
          : shouldUseProfilePhoto
            ? `${roundedClassName} border border-[var(--piu-border)] dark:border-white/15 shadow-xs`
            : ''
      } ${interactiveSound ? 'cursor-pointer active:scale-95 transition-transform' : ''} ${animClass} ${className}`}
      style={{ width: size, height: size }}
    >
      <span className={`relative w-full h-full flex items-center justify-center ${roundedClassName} overflow-hidden`}>
        <img
          src={renderedSrc || sourceForCanvas}
          alt={alt || `Mascota ${def.name} de PiuApunts`}
          referrerPolicy="no-referrer"
          className={`w-full h-full ${
            shouldUseProfilePhoto
              ? `object-cover ${roundedClassName}`
              : useAnimatedGif
                ? `object-contain ${roundedClassName} mix-blend-multiply`
                : `object-contain ${roundedClassName} ${!renderedSrc && def.hasWhiteBackground ? 'mix-blend-multiply dark:mix-blend-normal' : ''}`
          }`}
          style={!renderedSrc ? { filter: fallbackBlendFilter } : undefined}
        />
      </span>
      {useAnimatedGif && !isNeutralBlend && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 pointer-events-none ${roundedClassName} mix-blend-multiply`}
          style={{
            backgroundColor: resolvedBlendHex,
            opacity: Math.max(0, Math.min(1, blendStrength / 100)),
          }}
        />
      )}
      {showBadge && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -right-1 text-[10px] font-bold bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] px-1.5 py-0.5 rounded-md border border-white dark:border-[#162130] leading-none"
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
