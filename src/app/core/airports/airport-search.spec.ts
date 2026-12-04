import type { Airport } from '../models/airport.model';
import { parseAirportDataset } from './airport-catalog';
import { type DatasetAirport, indexAirports, normalize, searchAirports } from './airport-search';
// The real generated asset: bundled into the TEST build only (the app fetches it lazily).
import realDataset from '../../../../public/data/airports.json';

/** A dataset row: Italian city where known, the English name as an alias. */
const airport = (
  iata: string,
  city: string,
  aliases: string[] = [],
  country = 'IT',
  name = `${city} Airport`,
): DatasetAirport => ({ iata, name, city, country, tz: 'Europe/Rome', aliases });

const FIXTURE = indexAirports([
  airport('FCO', 'Roma', ['Rome'], 'IT', 'Leonardo Da Vinci (Fiumicino) International Airport'),
  airport('CIA', 'Roma', ['Rome'], 'IT', 'Ciampino Airport'),
  airport('FRL', 'Forlì', ['Romagna']), // "Roma" is only a prefix of its alias
  airport('REO', 'Rome', [], 'US', 'Richard B. Russell Airport'), // Rome, Georgia
  airport('PRG', 'Praga', ['Prague'], 'CZ', 'Václav Havel Airport'),
  airport('LIS', 'Lisbona', ['Lisbon'], 'PT', 'Humberto Delgado Airport'),
  airport('NAP', 'Napoli', ['Naples'], 'IT', 'Naples International Airport'),
  airport('IND', 'Indianapolis', [], 'US'), // contains "napoli"
  airport('LHR', 'Londra', ['London'], 'GB', 'London Heathrow Airport'),
  airport('MUC', 'Monaco di Baviera', ['Munich'], 'DE', 'Munich Airport'),
  airport('MCM', 'Monaco', [], 'MC', 'Monaco Heliport'),
  airport('MXP', 'Milano', ['Milan'], 'IT', 'Malpensa International Airport'),
  airport('LIN', 'Milano', ['Milan'], 'IT', 'Linate Airport'),
  airport('BGY', 'Bergamo', [], 'IT', 'Il Caravaggio International Airport'),
  airport('ZRH', 'Zurigo', ['Zürich'], 'CH', 'Zürich Airport'),
  airport('CAI', 'Il Cairo', ['Cairo'], 'EG', 'Cairo International Airport'),
]);

const codes = (airports: Airport[]) => airports.map((a) => a.iata);
const find = (query: string) => codes(searchAirports(FIXTURE, query));

describe('normalize', () => {
  it('removes case, accents and surrounding spaces', () => {
    expect(normalize('  Zürich ')).toBe('zurich');
    expect(normalize('SÃO Paulo')).toBe('sao paulo');
    expect(normalize('Václav')).toBe('vaclav');
  });
});

describe('searchAirports', () => {
  it('returns nothing for a blank query', () => {
    expect(find('')).toEqual([]);
    expect(find('   ')).toEqual([]);
  });

  it('finds airports by their Italian city name', () => {
    expect(find('Roma').slice(0, 2)).toEqual(['CIA', 'FCO']);
    expect(find('Praga')).toEqual(['PRG']);
    expect(find('Lisbona')).toEqual(['LIS']);
    expect(find('Napoli')[0]).toBe('NAP');
    expect(find('Londra')).toEqual(['LHR']);
    expect(find('Monaco di Baviera')).toEqual(['MUC']);
    expect(find('Milano')).toEqual(['LIN', 'MXP']);
    expect(find('Il Cairo')).toEqual(['CAI']);
  });

  it('still finds them by English name (alias) and IATA code', () => {
    expect(find('Rome')).toEqual(expect.arrayContaining(['FCO', 'CIA']));
    expect(find('FCO')[0]).toBe('FCO');
    expect(find('Prague')).toEqual(['PRG']);
    expect(find('Munich')).toEqual(['MUC']);
    expect(find('Cairo')).toEqual(['CAI']);
  });

  it('ignores case and accents in the query, the city and the aliases', () => {
    expect(find('PRAGA')).toEqual(['PRG']);
    expect(find('napoli')[0]).toBe('NAP');
    expect(find('zürich')).toEqual(['ZRH']);
    expect(find('zurich')).toEqual(['ZRH']);
    expect(find('ZURIGO')).toEqual(['ZRH']);
    expect(find('forli')).toEqual(['FRL']);
  });

  it('matches airport name and Italian country name too', () => {
    expect(find('fiumicino')).toEqual(['FCO']);
    expect(find('caravaggio')).toEqual(['BGY']);
    expect(find('cechia')).toEqual(['PRG']);
  });

  it('ranks exact IATA, then city/alias prefix (whole names first), then the rest', () => {
    // Whole-name matches (Roma, Rome) before the "Romagna" prefix; then by city.
    expect(find('Roma')).toEqual(['CIA', 'FCO', 'FRL']);
    expect(find('Rome')).toEqual(['CIA', 'FCO', 'REO']);
    // "Monaco" is the whole name of MCM, a prefix of "Monaco di Baviera".
    expect(find('Monaco')).toEqual(['MCM', 'MUC']);
    // A city prefix comes before a match inside another city ("Indianapolis").
    expect(find('Napoli')).toEqual(['NAP', 'IND']);
    // The exact IATA code comes first.
    expect(find('lin')[0]).toBe('LIN');
  });

  it('returns at most 8 options by default', () => {
    const many = indexAirports(
      Array.from({ length: 20 }, (_, i) => airport(`R${String(i).padStart(2, '0')}`, 'Roma')),
    );
    expect(searchAirports(many, 'roma')).toHaveLength(8);
    expect(searchAirports(many, 'roma', 3)).toHaveLength(3);
  });

  it('never puts the aliases into the picked Airport snapshot', () => {
    const [fco] = searchAirports(FIXTURE, 'FCO');
    expect(fco).toEqual({
      iata: 'FCO',
      name: 'Leonardo Da Vinci (Fiumicino) International Airport',
      city: 'Roma',
      country: 'IT',
      tz: 'Europe/Rome',
    });
  });
});

describe('searchAirports on the real asset (public/data/airports.json)', () => {
  const index = indexAirports(parseAirportDataset(realDataset));
  const search = (query: string) => codes(searchAirports(index, query));

  it.each([
    ['Roma', ['FCO', 'CIA']],
    ['Praga', ['PRG']],
    ['Lisbona', ['LIS']],
    ['Napoli', ['NAP']],
    ['Londra', ['LHR']],
    ['Monaco di Baviera', ['MUC']],
    ['Milano', ['MXP', 'LIN']],
    ['Rome', ['FCO']],
    ['FCO', ['FCO']],
    ['PRAGA', ['PRG']],
    ['napoli', ['NAP']],
    ['zürich', ['ZRH']],
    ['zurigo', ['ZRH']],
  ])('"%s" finds %j', (query, expected) => {
    expect(search(query)).toEqual(expect.arrayContaining(expected));
  });

  it('shows the Italian city in the option label', () => {
    const [fco] = searchAirports(index, 'FCO');
    expect(fco.city).toBe('Roma');
    expect(searchAirports(index, 'MUC')[0].city).toBe('Monaco di Baviera');
  });
});
