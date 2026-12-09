import { exportFileName, slugify, tripsFileSlug } from './export-file-name.util';

describe('slugify', () => {
  it('removes accents, lowers case and joins words with hyphens', () => {
    expect(slugify('Città di Mèxico')).toBe('citta-di-mexico');
    expect(slugify('  Estate   2027  ')).toBe('estate-2027');
  });

  it('replaces slashes, punctuation and symbols safely', () => {
    expect(slugify('Roma/Parigi: andata & ritorno!')).toBe('roma-parigi-andata-ritorno');
    expect(slugify(String.raw`..\..\etc`)).toBe('etc');
    expect(slugify('Ferie ✈️ 2027')).toBe('ferie-2027');
  });

  it('falls back to "viaggio" when nothing usable is left', () => {
    expect(slugify('')).toBe('viaggio');
    expect(slugify('✈️ / ✈️')).toBe('viaggio');
  });

  it('keeps names short', () => {
    expect(slugify('a'.repeat(200))).toHaveLength(60);
    expect(slugify(`${'a'.repeat(59)} b`)).toBe('a'.repeat(59));
  });
});

describe('tripsFileSlug / exportFileName', () => {
  it('uses the trip name for one trip and "viaggi" for several', () => {
    expect(tripsFileSlug([{ name: 'Lisbona' }])).toBe('lisbona');
    expect(tripsFileSlug([{ name: 'Lisbona' }, { name: 'Praga' }])).toBe('viaggi');
  });

  it('builds travel-organizer_<slug>_<date>.<ext>', () => {
    expect(exportFileName('lisbona', '2026-12-09', 'pdf')).toBe(
      'travel-organizer_lisbona_2026-12-09.pdf',
    );
    expect(exportFileName('viaggi', '2026-12-09', 'docx')).toBe(
      'travel-organizer_viaggi_2026-12-09.docx',
    );
    expect(exportFileName('viaggi', '2026-12-09', 'json')).toBe(
      'travel-organizer_viaggi_2026-12-09.json',
    );
  });
});
