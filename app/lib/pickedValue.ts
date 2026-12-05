/* ==========================================================================
   PICKED VALUES — what a merchant's setting actually contains.

   A picker does not store a string. It stores `{label, value, key}` — usually
   inside an array, and which key holds the real choice depends on the field.
   An image setting arrives as a plain url, as `{url, small_url, alt}`, or
   wrapped in a picker array. A collection arrives as an array, a JSON string,
   a single unwrapped row, or rows keyed by an index. Every one of those shapes
   is legal, and reading it at the call site means the rule is written twice
   and drifts.

   So the reading lives here, once, and the call site asks for a string.

   This file is EXTRACTED from the dev theme's `curtainSlots.ts`, which mixed
   these four normalisers with a featured-slot ("curtain") system this theme
   does not ship. Only the normalisers came across; the curtain half stayed
   behind with its consumers.
   ========================================================================== */

/** Every candidate key a picker/`items` field may carry, in the order the
 * value wins. `value` leads because that is where the panel's picker writes
 * the merchant's choice — reading `url` first is what made a saved image
 * resolve to `undefined` and the setting look empty while it was stored. */
const PICKER_KEYS = ['value', 'url', 'link', 'id', 'label', 'title', 'name'];

/** A picker does NOT store a bare string — it stores `{label, value, key}`,
 * usually inside an array. Flatten every shape to its texts, recursing into
 * array ELEMENTS; walking PICKER_KEYS against the array itself was the
 * original silent-empty-map bug. */
export const pickerValue = (value: unknown): string[] => {
  const out: string[] = [];
  const push = (input: unknown) => {
    if (input === null || input === undefined) return;
    if (Array.isArray(input)) {
      input.forEach(push);
      return;
    }
    if (typeof input === 'object') {
      const obj = input as Record<string, unknown>;
      PICKER_KEYS.forEach((key) => push(obj[key]));
      return;
    }
    const text = String(input).trim();
    if (text && !out.includes(text)) out.push(text);
  };
  push(value);
  return out;
};

/** First flattened text of a normaliser chain — `''` when nothing was stored. */
export const scalar = (value: unknown): string => pickerValue(value)[0] ?? '';

/** Image settings arrive as a plain url, a `{url, small_url, alt}` object, or
 * wrapped in a picker array — all three resolve here, not at the call. */
export const imgSrc = (value: unknown): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return imgSrc(value[0]);
  const obj = value as { url?: string; small_url?: string; value?: string; src?: string };
  return obj.url || obj.small_url || obj.value || obj.src || '';
};

/** A collection need not arrive as an array — accepting only arrays is a
 * SILENT failure, so every observed shape is accepted. */
export const rowsFrom = (value: unknown): Record<string, unknown>[] => {
  if (!value) return [];
  if (Array.isArray(value)) return value as Record<string, unknown>[];
  if (typeof value === 'string') {
    try {
      return rowsFrom(JSON.parse(value) as unknown);
    } catch {
      return [];
    }
  }
  if (typeof value !== 'object') return [];
  const obj = value as Record<string, unknown>;
  /* one row handed back unwrapped: a known row field sits at the top level */
  const ROW_FIELDS = ['category', 'type', 'product', 'image', 'title'];
  if (ROW_FIELDS.some((key) => Object.prototype.hasOwnProperty.call(obj, key))) {
    return [obj];
  }
  const keys = Object.keys(obj);
  /* one wrapper key holding the real list */
  if (keys.length === 1 && Array.isArray(obj[keys[0]])) {
    return obj[keys[0]] as Record<string, unknown>[];
  }
  /* rows keyed by index or a generated id */
  if (
    keys.length &&
    keys.every(
      (key) => obj[key] && typeof obj[key] === 'object' && !Array.isArray(obj[key])
    )
  ) {
    return keys.map((key) => obj[key] as Record<string, unknown>);
  }
  return [];
};
