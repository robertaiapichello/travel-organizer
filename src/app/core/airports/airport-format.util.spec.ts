import { airportCity, airportLabel, countryName } from './airport-format.util';
import { TEST_AIRPORTS } from './test-airports.fixture';

describe('airport format', () => {
  it('shows country names in Italian', () => {
    expect(countryName('IT')).toBe('Italia');
    expect(countryName('CZ')).toBe('Cechia');
    expect(countryName('US')).toBe('Stati Uniti');
  });

  it('formats the option label as "BRI – Bari, Italia"', () => {
    expect(airportLabel(TEST_AIRPORTS.BRI)).toBe('BRI – Bari, Italia');
    expect(airportLabel(TEST_AIRPORTS.JFK)).toBe('JFK – New York, Stati Uniti');
  });

  it('falls back to the airport name when the city is missing', () => {
    const noCity = { ...TEST_AIRPORTS.BRI, city: '' };
    expect(airportCity(noCity)).toBe('Bari / Palese International Airport');
  });
});
