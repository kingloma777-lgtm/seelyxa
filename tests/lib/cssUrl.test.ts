import { describe, it, expect } from 'vitest';
import { isCssUrl } from '../../app/lib/cssColor';

/**
 * `isCssUrl` is the only gate between a merchant-typed string and a
 * `url("…")` inside a `style` attribute, so its rejections matter as much as
 * its acceptances.
 */

const PREVIEW_ASSET = '/__twilight/preview/image/2f8a1c0d4e6b9a3f.png';

describe('ordinary URLs', () => {
  it('accepts https, http and a root-relative path', () => {
    expect(isCssUrl('https://cdn.salla.sa/store/bg.jpg')).toBe(true);
    expect(isCssUrl('http://localhost:5173/bg.jpg')).toBe(true);
    expect(isCssUrl('/images/bg.jpg')).toBe(true);
  });

  it('accepts the short URL the dev upload endpoint hands back', () => {
    expect(isCssUrl(PREVIEW_ASSET)).toBe(true);
  });

  it('rejects a protocol-relative path, a bare word and an empty string', () => {
    expect(isCssUrl('//cdn.salla.sa/bg.jpg')).toBe(false);
    expect(isCssUrl('bg.jpg')).toBe(false);
    expect(isCssUrl('   ')).toBe(false);
  });
});

describe('the injection gate', () => {
  it('rejects quotes, parens, backslashes and spaces', () => {
    for (const bad of [
      'https://cdn/x.jpg") ; background: red ; ("',
      'https://cdn/x(1).jpg',
      'https://cdn/x\\1.jpg',
      'https://cdn/x 1.jpg',
      "https://cdn/x'.jpg",
    ]) {
      expect(isCssUrl(bad), bad).toBe(false);
    }
  });

  it('rejects script and document schemes', () => {
    expect(isCssUrl('javascript:alert(1)')).toBe(false);
    expect(isCssUrl('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);
  });

  /**
   * A picture is UPLOADED, not inlined: the dev server stores it and returns a
   * short URL, and the preview state has a 2 MB ceiling that one base64 string
   * would eat. Keeping `data:` out is a decision, so it is pinned here.
   */
  it('rejects an inlined image, including an SVG document', () => {
    expect(isCssUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==')).toBe(false);
    expect(isCssUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBe(false);
  });
});
