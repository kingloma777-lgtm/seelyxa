/**
 * One colour in, a surface family out.
 *
 * The palette setting used to offer four authored families and nothing else, so
 * a merchant whose paper is neither ivory nor cool grey had no way to say it.
 * The fix is not eight more pickers: a "surface" is never one colour, it is
 * three steps plus a muted ink measured against them. Asking the merchant for
 * all four is asking them to do the design work, and getting one of them wrong
 * is how a store ends up with an unreadable caption.
 *
 * So the panel asks for the ONE colour the merchant actually has an opinion
 * about — the paper — and this module builds the rest:
 *
 *   s1 = the paper itself (cards, panels)
 *   s2 = one step away from it (bands, section strips, the photo well)
 *   s3 = two steps (inputs, recessed areas)
 *   ink3 = the muted ink, walked until it clears WCAG AA against `s3`
 *
 * The steps move TOWARD the far end of the scale: a light paper darkens, a dark
 * paper lightens. That is what makes the same rule work for the day face and
 * the night face without a second setting — the night base is simply a dark
 * colour, so its ramp climbs instead of descending, and a raised night surface
 * stays lighter than the page the way every night theme does.
 *
 * The muted ink is not a formula over the paper's own lightness. It is the
 * lightest tone that still reads on `s3`, which is the strictest pair in the
 * ramp: `s3` is the furthest from the paper, so a dark ink has the least room
 * there. Walking from a plausible muted step and stopping at the first pass
 * keeps the ink as quiet as the paper allows instead of crushing it to black.
 *
 * Everything here returns literal hex, never `color-mix()`. The emitted value
 * has to be measurable — `storeSettings.test.ts` recomputes the WCAG ratio for
 * every family the resolver can produce, and a browser-computed mix cannot be
 * measured in a unit test.
 */

export interface ColorRamp {
  s1: string;
  s2: string;
  s3: string;
  /** the muted ink that stays readable on `s3` */
  ink3: string;
}

export interface CustomSurfaceFamily {
  day: ColorRamp;
  night: ColorRamp;
}

type Rgb = { r: number; g: number; b: number };

const BLACK: Rgb = { r: 0, g: 0, b: 0 };
const WHITE: Rgb = { r: 255, g: 255, b: 255 };

/** How far `s2` and `s3` sit from the paper. Two visible steps, not three
 *  near-identical bands: at 5.5% and 11% the ramp reads as "raised, base,
 *  recessed" on a light paper and still separates on a dark one. */
const STEP_2 = 0.055;
const STEP_3 = 0.11;

/** The bar the muted ink must clear — WCAG 2.1 AA for normal text, plus a
 *  hair of headroom so rounding to hex cannot drop it under. */
const MUTED_TARGET = 4.6;

/** Below this relative luminance a colour reads as "dark", so its ramp climbs. */
const DARK_BASE = 0.18;

const HEX = /^#([0-9a-f]{3,8})$/i;
const RGB = /^rgba?\(\s*([0-9.]+%?)[\s,]+([0-9.]+%?)[\s,]+([0-9.]+%?)/i;
const HSL = /^hsla?\(\s*([0-9.]+)(?:deg)?[\s,]+([0-9.]+)%[\s,]+([0-9.]+)%/i;

const clamp = (value: number): number => Math.min(255, Math.max(0, Math.round(value)));

function channel(raw: string): number {
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return 0;
  return raw.trim().endsWith('%') ? (value / 100) * 255 : value;
}

function fromHsl(hue: number, sat: number, light: number): Rgb {
  const h = ((hue % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = light - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

/**
 * A colour string as three channels, or `undefined`.
 *
 * The three shapes `isCssColor()` already allows are the three that reach here:
 * hex, `rgb()/rgba()` and `hsl()/hsla()`. Anything else is rejected rather than
 * guessed at — a palette built on a colour we did not understand would be a
 * family the merchant never chose.
 */
export function parseColor(value: string): Rgb | undefined {
  const text = value.trim();

  const hex = HEX.exec(text);
  if (hex) {
    const digits = hex[1];
    if (digits.length === 3 || digits.length === 4) {
      const [r, g, b] = [...digits.slice(0, 3)].map((digit) => Number.parseInt(digit + digit, 16));
      return { r, g, b };
    }
    if (digits.length === 6 || digits.length === 8) {
      return {
        r: Number.parseInt(digits.slice(0, 2), 16),
        g: Number.parseInt(digits.slice(2, 4), 16),
        b: Number.parseInt(digits.slice(4, 6), 16),
      };
    }
    return undefined;
  }

  const rgb = RGB.exec(text);
  if (rgb) return { r: channel(rgb[1]), g: channel(rgb[2]), b: channel(rgb[3]) };

  const hsl = HSL.exec(text);
  if (hsl) {
    const hue = Number.parseFloat(hsl[1]);
    const sat = Number.parseFloat(hsl[2]) / 100;
    const light = Number.parseFloat(hsl[3]) / 100;
    if (![hue, sat, light].every(Number.isFinite)) return undefined;
    return fromHsl(hue, sat, light);
  }

  return undefined;
}

export function toHex(color: Rgb): string {
  return `#${[color.r, color.g, color.b]
    .map((value) => clamp(value).toString(16).padStart(2, '0'))
    .join('')}`;
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return {
    r: from.r + (to.r - from.r) * amount,
    g: from.g + (to.g - from.g) * amount,
    b: from.b + (to.b - from.b) * amount,
  };
}

const linear = (value: number): number => {
  const c = clamp(value) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance. */
export function luminance(color: Rgb): number {
  return 0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
}

/** WCAG contrast ratio, 1…21. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const first = luminance(a);
  const second = luminance(b);
  const high = Math.max(first, second);
  const low = Math.min(first, second);
  return (high + 0.05) / (low + 0.05);
}

/** The muted ink: the lightest step toward the side with the most room that
 *  still passes on `surface`.
 *
 *  The side is chosen by HEADROOM, not by the paper's own lightness. A
 *  saturated mid-tone paper (`#0066ff`) is "dark" by luminance, yet even pure
 *  white only reaches 4.1:1 on the band derived from it — while black reaches
 *  5.1:1. Deciding the ink's direction from the paper would have produced a
 *  muted ink that cannot exist. */
function mutedInk(base: Rgb, surface: Rgb): Rgb {
  const direction =
    contrastRatio(BLACK, surface) >= contrastRatio(WHITE, surface) ? BLACK : WHITE;

  for (let amount = 0.55; amount <= 0.98; amount += 0.03) {
    const candidate = mix(base, direction, amount);
    if (contrastRatio(candidate, surface) >= MUTED_TARGET) return candidate;
  }
  return direction;
}

/**
 * The family one colour implies.
 *
 * Returns `undefined` for a colour we cannot read, so the caller can reject the
 * whole family instead of emitting three of four values — a half-built ramp is
 * a surface that is the merchant's by day and the theme's by night.
 */
export function surfaceRamp(base: string): ColorRamp | undefined {
  const paper = parseColor(base);
  if (!paper) return undefined;

  const direction = luminance(paper) < DARK_BASE ? WHITE : BLACK;
  const s2 = mix(paper, direction, STEP_2);
  const s3 = mix(paper, direction, STEP_3);

  return {
    s1: toHex(paper),
    s2: toHex(s2),
    s3: toHex(s3),
    ink3: toHex(mutedInk(paper, s3)),
  };
}

/** Both faces. A palette with only one face is not a palette. */
export function customSurfaceFamily(day: string, night: string): CustomSurfaceFamily | undefined {
  const light = surfaceRamp(day);
  const dark = surfaceRamp(night);
  if (!light || !dark) return undefined;
  return { day: light, night: dark };
}
