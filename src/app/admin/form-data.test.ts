import { describe, expect, it } from 'vitest';
import { contentFromForm, lines, paragraphs, pricesFromForm, toMinor } from './form-data';

const form = (entries: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
};

describe('text helpers', () => {
  it('splits lines and paragraphs', () => {
    expect(lines(' a \n\n b\r\nc ')).toEqual(['a', 'b', 'c']);
    expect(paragraphs('one\ntwo\n\n  three  \n \n')).toEqual(['one\ntwo', 'three']);
  });

  it('converts baht text to satang without floats', () => {
    expect(toMinor('1,500')).toBe(150000);
    expect(toMinor('45.5')).toBe(4550);
    expect(toMinor('0.07')).toBe(7);
    expect(toMinor('')).toBeNull();
    expect(toMinor('-1')).toBeNaN();
    expect(toMinor('1.234')).toBeNaN();
  });
});

describe('contentFromForm', () => {
  it('pairs TOS rows in order and drops empty rows', () => {
    const f = form([['title', 'A'], ['body', 'a'], ['title', ''], ['body', ''], ['title', 'B'], ['body', 'b']]);
    expect(contentFromForm.tos(f)).toEqual({ items: [{ title: 'A', body: 'a' }, { title: 'B', body: 'b' }] });
  });

  it('marks the primary link by row index and empties URL to null', () => {
    const f = form([
      ['id', 'vgen'], ['label', 'VGen'], ['handle', 'h'], ['href', 'https://vgen.co'],
      ['id', 'fb'], ['label', 'Facebook'], ['handle', 'h'], ['href', ' '],
      ['primary', '0'],
    ]);
    expect(contentFromForm.links(f)).toEqual({
      items: [
        { id: 'vgen', label: 'VGen', handle: 'h', href: 'https://vgen.co', primary: true },
        { id: 'fb', label: 'Facebook', handle: 'h', href: null, primary: false },
      ],
    });
  });
});

describe('pricesFromForm', () => {
  const row = (id: string, name: string, thb: string, usd = '') =>
    [['id', id], ['name', name], ['detail', ''], ['thb', thb], ['usd', usd]] as [string, string][];

  it('reads rows in order with checkbox flags by index', () => {
    const f = form([...row('bust-up', 'Bust Up', '2000', '60'), ...row('bg', 'Background', '1300'), ['active', '0'], ['startingAt', '1']]);
    expect(pricesFromForm(f)).toEqual({
      ok: true,
      rows: [
        { id: 'bust-up', name: 'Bust Up', detail: '', priceThbMinor: 200000, priceUsdMinor: 6000, startingAt: false, active: true, sortOrder: 0 },
        { id: 'bg', name: 'Background', detail: '', priceThbMinor: 130000, priceUsdMinor: null, startingAt: true, active: false, sortOrder: 1 },
      ],
    });
  });

  it('rejects bad ids, prices and duplicates', () => {
    expect(pricesFromForm(form(row('Bad Id', 'X', '1'))).ok).toBe(false);
    expect(pricesFromForm(form(row('a', 'X', 'abc'))).ok).toBe(false);
    expect(pricesFromForm(form([...row('a', 'X', '1'), ...row('a', 'Y', '2')])).ok).toBe(false);
  });
});
