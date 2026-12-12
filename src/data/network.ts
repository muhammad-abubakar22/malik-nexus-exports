import type { CountryTradeNode } from '../types/content';

export const KARACHI_HUB = {
  name: 'Karachi',
  coordinates: [67.0011, 24.8607] as [number, number],
  label: '24.8607° N, 67.0011° E',
};

export const importCountries: CountryTradeNode[] = [
  {
    id: '156',
    name: 'China',
    region: 'Asia',
    roles: ['import'],
    anchor: [121.5, 31.2],
    categorySlugs: ['biomedical', 'electronics', 'solar-energy', 'machinery-hardware', 'chemicals'],
    status: 'confirmed',
  },
  {
    id: '764',
    name: 'Thailand',
    region: 'Asia',
    roles: ['import'],
    anchor: [100.5, 13.8],
    categorySlugs: ['scrap-tyres', 'betel-nuts-coconut', 'chemicals'],
    status: 'confirmed',
  },
  {
    id: '704',
    name: 'Vietnam',
    region: 'Asia',
    roles: ['import'],
    anchor: [106.6, 10.8],
    categorySlugs: ['betel-nuts-coconut', 'animal-feed', 'electronics'],
    status: 'confirmed',
  },
  {
    id: '458',
    name: 'Malaysia',
    region: 'Asia',
    roles: ['import'],
    anchor: [101.4, 3.0],
    isMicroCountry: true,
    categorySlugs: ['animal-feed', 'chemicals', 'betel-nuts-coconut'],
    status: 'confirmed',
  },
  {
    id: '360',
    name: 'Indonesia',
    region: 'Asia',
    roles: ['import'],
    anchor: [106.8, -6.2],
    categorySlugs: ['betel-nuts-coconut', 'animal-feed', 'chemicals'],
    status: 'confirmed',
  },
  {
    id: '144',
    name: 'Sri Lanka',
    region: 'Asia',
    roles: ['import'],
    anchor: [79.9, 6.9],
    isMicroCountry: true,
    categorySlugs: ['betel-nuts-coconut'],
    status: 'confirmed',
  },
  {
    id: '356',
    name: 'India',
    region: 'Asia',
    roles: ['import'],
    anchor: [72.9, 19.1],
    status: 'draft',
    note: 'Pending owner public-visibility sign-off.',
  },
  {
    id: '792',
    name: 'Turkey',
    region: 'Middle East',
    roles: ['import'],
    anchor: [29.0, 41.0],
    categorySlugs: ['machinery-hardware', 'biomedical', 'chemicals'],
    status: 'confirmed',
  },
  {
    id: '784',
    name: 'UAE',
    region: 'Middle East',
    roles: ['import'],
    anchor: [55.1, 25.0],
    isMicroCountry: true,
    categorySlugs: ['electronics', 'fire-safety', 'machinery-hardware'],
    status: 'confirmed',
  },
  {
    id: '364',
    name: 'Iran',
    region: 'Middle East',
    roles: ['import'],
    anchor: [56.3, 27.2],
    status: 'draft',
    note: 'Pending owner public-visibility sign-off.',
  },
];

export interface RegionNode {
  name: 'Asia' | 'Middle East' | 'Europe' | 'Africa' | 'Americas';
  anchor: [number, number];
}

export const importRegions: RegionNode[] = [
  { name: 'Europe', anchor: [10, 50] },
  { name: 'Africa', anchor: [20, 5] },
  { name: 'Americas', anchor: [-75, 38] },
];

// Export destination countries are absent from the PDF; keep empty until owner confirms.
export const exportCountries: CountryTradeNode[] = [];
