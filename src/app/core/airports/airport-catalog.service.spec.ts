import { TestBed } from '@angular/core/testing';
import {
  AIRPORT_DATASET_LOADER,
  AirportCatalogService,
  parseAirportDataset,
} from './airport-catalog.service';
import { TEST_AIRPORTS, testAirportDataset } from './test-airports.fixture';

describe('parseAirportDataset', () => {
  it('maps tuples by the declared field order', () => {
    const dataset = {
      source: 'test',
      fields: ['tz', 'iata', 'country', 'city', 'name'],
      airports: [['Europe/Rome', 'BRI', 'IT', 'Bari', 'Bari Palese']],
    };
    expect(parseAirportDataset(dataset)).toEqual([
      {
        iata: 'BRI',
        name: 'Bari Palese',
        city: 'Bari',
        country: 'IT',
        tz: 'Europe/Rome',
        aliases: [],
      },
    ]);
  });

  it('splits the optional "|"-separated aliases field', () => {
    const dataset = {
      source: 'test',
      fields: ['iata', 'name', 'city', 'country', 'tz', 'aliases'],
      airports: [
        ['FCO', 'Fiumicino', 'Roma', 'IT', 'Europe/Rome', 'Rome|Rom'],
        ['BRI', 'Bari Palese', 'Bari', 'IT', 'Europe/Rome', ''],
      ],
    };
    expect(parseAirportDataset(dataset).map((a) => a.aliases)).toEqual([['Rome', 'Rom'], []]);
  });

  it('rejects a dataset without the expected fields', () => {
    expect(() => parseAirportDataset({ source: 'x', fields: ['iata'], airports: [] })).toThrow();
  });
});

describe('AirportCatalogService', () => {
  function setup(loader: () => Promise<ReturnType<typeof testAirportDataset>>) {
    TestBed.configureTestingModule({
      providers: [{ provide: AIRPORT_DATASET_LOADER, useValue: loader }],
    });
    return TestBed.inject(AirportCatalogService);
  }

  it('loads nothing until load() is called, then loads only once', async () => {
    const loader = vi.fn(async () => testAirportDataset());
    const catalog = setup(loader);
    expect(loader).not.toHaveBeenCalled();
    expect(catalog.index()).toBeNull();

    await Promise.all([catalog.load(), catalog.load()]);
    await catalog.load();

    expect(loader).toHaveBeenCalledTimes(1);
    expect(catalog.index()?.map((e) => e.airport)).toContainEqual(TEST_AIRPORTS.BRI);
  });

  it('reports a failure and retries on the next load()', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const loader = vi
      .fn<() => Promise<ReturnType<typeof testAirportDataset>>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(testAirportDataset());
    const catalog = setup(loader);

    await catalog.load();
    expect(catalog.error()).toBe(true);
    expect(catalog.index()).toBeNull();

    await catalog.load();
    expect(catalog.error()).toBe(false);
    expect(catalog.index()).not.toBeNull();
    vi.restoreAllMocks();
  });
});
