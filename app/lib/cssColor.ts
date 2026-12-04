/**
 * One colour check, one file.
 *
 * It lives here rather than in `storeSettings.ts` because the background module
 * needs it too, and `storeSettings` imports the background module — a cycle that
 * would work only by accident of evaluation order. `storeSettings` re-exports
 * this function, so every existing importer is unchanged.
 *
 * A settings payload is not a trusted channel: it is JSON a merchant can paste
 * into, and it ends up inside a `style` attribute. Anything that is not a hex
 * colour or a plain `rgb()/hsl()` call is dropped, so a pasted `url(…)` or
 * `;background:red` cannot escape into the stylesheet. Same reason
 * `MapLocation.mapSrc()` exists.
 */
export function isCssColor(value: string): boolean {
  const text = value.trim();
  if (!text) return false;
  if (/^#[0-9a-f]{3,8}$/i.test(text)) return true;
  return /^(rgb|hsl)a?\(\s*[0-9.,%\s/]+\)$/i.test(text);
}

/**
 * A URL that is safe to put inside `url("…")`.
 *
 * Two gates, both needed:
 *  - the scheme, because `javascript:` and `data:text/html` are valid URLs;
 *  - the characters, because the value is interpolated into a CSS string and
 *    `") ; background: red ; ("` is a valid URL's *tail* in some parsers.
 *
 * Spaces are rejected rather than encoded: a real CDN URL has none, and an
 * encoded space in a path is a different resource anyway.
 *
 * A `data:` URL is rejected on purpose. It looks like the easy way to preview a
 * local file, but the dev server already accepts an upload and hands back a
 * short URL (`/__twilight/preview/image/<hash>.png`), and the preview state is
 * capped at 2 MB — inlining a picture would spend that budget on one string and
 * make every later save slow. Uploading is also what the hosted picker does.
 */
export function isCssUrl(value: string): boolean {
  const text = value.trim();
  if (!text) return false;
  if (/["'()\\\s]/.test(text)) return false;
  if (text.startsWith('/') && !text.startsWith('//')) return true;
  try {
    const { protocol } = new URL(text);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}
