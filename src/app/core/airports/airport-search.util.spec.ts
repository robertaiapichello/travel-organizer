import type { Airport } from '../models/airport.model';
import { parseAirportDataset } from './airport-catalog.service';
import {
  type DatasetAirport,
  indexAirports,
  normalize,
  searchAirports,
} from './airport-search.util';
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
  airport('IBR', 'Omitama', ['Tokyo', 'Mito'], 'JP', 'Hyakuri Airport'), // alias only
  airport('NRT', 'Tokyo', [], 'JP', 'Narita International Airport'),
  airport('HND', 'Tokyo', [], 'JP', 'Tokyo International Airport'),
  airport('EWR', 'Newark', ['New York'], 'US', 'Newark Liberty International Airport'),
  airport('LGA', 'New York', [], 'US', 'Laguardia Airport'),
  airport('JFK', 'New York', [], 'US', 'John F Kennedy International Airport'),
  airport('TYO', '', [], 'JP', 'Tokyo Heliport'), // no city: the name is displayed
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
    // A displayed city "Rome" (Georgia, US) comes before an alias-only match.
    expect(find('Rome')).toEqual(['REO', 'CIA', 'FCO']);
    // "Monaco" is the whole name of MCM, a prefix of "Monaco di Baviera".
    expect(find('Monaco')).toEqual(['MCM', 'MUC']);
    // A city prefix comes before a match inside another city ("Indianapolis").
    expect(find('Napoli')).toEqual(['NAP', 'IND']);
    // The exact IATA code comes first.
    expect(find('lin')[0]).toBe('LIN');
  });

  it('lists airports whose displayed city matches before alias-only matches', () => {
    expect(find('Tokyo')).toEqual(['HND', 'NRT', 'IBR', 'TYO']);
    expect(find('New York')).toEqual(['JFK', 'LGA', 'EWR']);
    // An airport without city displays its name, which then counts as its city.
    expect(find('heliport')).toEqual(['TYO', 'MCM']);
  });

  it('keeps the exact IATA code first, even before a displayed-city match', () => {
    expect(find('IBR')[0]).toBe('IBR');
    expect(find('ewr')).toEqual(['EWR']);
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

  // Resulting order with the real asset (see the commit message of this change):
  // Tokyo    HND, NRT, IBR
  // New York ISP, JFK, LGA, NYS, SWF, EWR, JHW
  // Londra   BQH, LCY, LGW, LHR, LTN, STN, SEN
  // Parigi   CDG, LBG, ORY, XCR
  // Milano   LIN, MXP
  it.each([
    ['Tokyo', ['HND', 'NRT', 'IBR']],
    ['New York', ['ISP', 'JFK', 'LGA', 'NYS', 'SWF', 'EWR', 'JHW']],
    ['Londra', ['BQH', 'LCY', 'LGW', 'LHR', 'LTN', 'STN', 'SEN']],
    ['Parigi', ['CDG', 'LBG', 'ORY', 'XCR']],
    ['Milano', ['LIN', 'MXP']],
  ])('ranks the displayed city first for "%s": %j', (query, expected) => {
    expect(search(query)).toEqual(expected);
  });

  it('lists HND and NRT before IBR for "Tokyo", JFK and LGA before EWR for "New York"', () => {
    const tokyo = search('Tokyo');
    expect(tokyo.indexOf('IBR')).toBeGreaterThan(
      Math.max(tokyo.indexOf('HND'), tokyo.indexOf('NRT')),
    );
    const newYork = search('New York');
    expect(newYork.indexOf('EWR')).toBeGreaterThan(
      Math.max(newYork.indexOf('JFK'), newYork.indexOf('LGA')),
    );
    expect(newYork.length).toBeLessThanOrEqual(8);
    expect(search('NRT')[0]).toBe('NRT');
  });

  it('shows the Italian city in the option label', () => {
    const [fco] = searchAirports(index, 'FCO');
    expect(fco.city).toBe('Roma');
    expect(searchAirports(index, 'MUC')[0].city).toBe('Monaco di Baviera');
  });
});
