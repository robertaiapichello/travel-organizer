import type { Airport } from '../models/airport.model';
import { indexAirports, normalize, searchAirports } from './airport-search';
import { TEST_AIRPORTS } from './test-airports';

const airport = (
  iata: string,
  city: string,
  name = `${city} Airport`,
  country = 'IT',
): Airport => ({
  iata,
  name,
  city,
  country,
  tz: 'Europe/Rome',
});

const codes = (airports: Airport[]) => airports.map((a) => a.iata);

describe('normalize', () => {
  it('removes case, accents and surrounding spaces', () => {
    expect(normalize('  Zürich ')).toBe('zurich');
    expect(normalize('SÃO Paulo')).toBe('sao paulo');
    expect(normalize('Václav')).toBe('vaclav');
  });
});

describe('searchAirports', () => {
  const index = indexAirports(Object.values(TEST_AIRPORTS));

  it('returns nothing for a blank query', () => {
    expect(searchAirports(index, '')).toEqual([]);
    expect(searchAirports(index, '   ')).toEqual([]);
  });

  it('matches IATA code, city, name and Italian country name, ignoring case', () => {
    expect(codes(searchAirports(index, 'bri'))).toEqual(['BRI']);
    expect(codes(searchAirports(index, 'PRAGUE'))).toEqual(['PRG']);
    expect(codes(searchAirports(index, 'heathrow'))).toEqual(['LHR']);
    expect(codes(searchAirports(index, 'stati uniti'))).toEqual(['JFK']);
    expect(codes(searchAirports(index, 'italia'))).toEqual(['BRI', 'FCO']);
  });

  it('ignores accents in both the query and the data', () => {
    expect(codes(searchAirports(index, 'zurich'))).toEqual(['ZRH']);
    expect(codes(searchAirports(index, 'ZÜRICH'))).toEqual(['ZRH']);
    expect(codes(searchAirports(index, 'vaclav'))).toEqual(['PRG']);
    expect(codes(searchAirports(index, 'Svizzera'))).toEqual(['ZRH']);
  });

  it('ranks exact IATA match, then city prefix, then the rest', () => {
    const ranked = indexAirports([
      airport('AAA', 'Lombardia', 'Bergamo Orio al Serio'), // name contains "ber"
      airport('BRB', 'Bertinoro'), // city prefix
      airport('BER', 'Berlin', 'Berlin Brandenburg', 'DE'), // exact IATA
      airport('ABE', 'Allentown', 'Lehigh Valley Berry Airport', 'US'), // name contains
      airport('BEA', 'Albera'), // city contains
    ]);
    expect(codes(searchAirports(ranked, 'ber'))).toEqual(['BER', 'BRB', 'BEA', 'ABE', 'AAA']);
  });

  it('returns at most 8 options by default', () => {
    const many = indexAirports(
      Array.from({ length: 20 }, (_, i) => airport(`R${String(i).padStart(2, '0')}`, 'Roma')),
    );
    expect(searchAirports(many, 'roma')).toHaveLength(8);
    expect(searchAirports(many, 'roma', 3)).toHaveLength(3);
  });
});
