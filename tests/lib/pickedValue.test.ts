import { describe, it, expect } from 'vitest';
import { imgSrc, pickerValue, rowsFrom, scalar } from '../../app/lib/pickedValue';

describe('pickerValue / scalar', () => {
  it('flattens arrays of picker objects — NOT the array itself', () => {
    const picker = [{ label: 'فئة', value: 'store.sa/cat-7', key: 'k1' }];
    // `key` is not one of the flattened picker shapes — value and label are
    expect(pickerValue(picker)).toEqual(['store.sa/cat-7', 'فئة']);
    expect(scalar(picker)).toBe('store.sa/cat-7');
  });

  it('dedupes and skips empties across nesting', () => {
    const value = [
      { value: 'a', label: 'b' },
      'a',
      ['', null],
      'b',
    ];
    expect(pickerValue(value)).toEqual(['a', 'b']);
  });
});

describe('imgSrc', () => {
  it('reads a url, a builder object, or a picker array — all three', () => {
    expect(imgSrc('https://cdn.store/i.png')).toBe('https://cdn.store/i.png');
    expect(imgSrc({ url: 'u', small_url: 's', alt: 'a' })).toBe('u');
    expect(imgSrc({ small_url: 's' })).toBe('s');
    expect(imgSrc([{ value: null, url: 'u' }])).toBe('u');
    expect(imgSrc(undefined)).toBe('');
    expect(imgSrc({})).toBe('');
  });
});

describe('rowsFrom', () => {
  it('takes an array as-is', () => {
    const rows = [{ category: 'a' }];
    expect(rowsFrom(rows)).toEqual(rows);
  });

  it('parses a JSON string, and keeps a broken string empty (not a crash)', () => {
    expect(rowsFrom('[{"category":"a"}]')).toEqual([{ category: 'a' }]);
    expect(rowsFrom('not json')).toEqual([]);
  });

  it('unwraps a single row handed back unwrapped', () => {
    /* The dev theme asserted this with a slot-prefixed key
       (`curtain_slots.category`) because its recogniser only knew those. The
       behaviour under test is "a lone row is accepted, not dropped", so the
       fixture uses a neutral row field — the same one every `items` collection
       in this theme writes. */
    const row = { category: { value: 'a' } };
    expect(rowsFrom(row)).toEqual([row]);
  });

  it('unwraps one wrapper key holding the real list', () => {
    const wrapped = { rows: [{ category: 'a' }] };
    expect(rowsFrom(wrapped)).toEqual([{ category: 'a' }]);
  });

  it('unwraps rows keyed by index or generated id', () => {
    const indexed = { r1: { category: 'a' }, r2: { category: 'b' } };
    expect(rowsFrom(indexed)).toEqual([{ category: 'a' }, { category: 'b' }]);
  });

  it('rejects scalars and empty shapes', () => {
    expect(rowsFrom(7)).toEqual([]);
    expect(rowsFrom({})).toEqual([]);
    expect(rowsFrom(null)).toEqual([]);
  });
});
