import type { ColorGroup, TileDef } from '../types/game';

export const STARTING_CASH = 2000;
export const GO_SALARY = 300;
export const JAIL_TILE_INDEX = 10;
export const GO_TO_JAIL_TILE_INDEX = 30;
export const JAIL_FINE = 50;
export const MAX_HOUSES_POOL = 32;
export const MAX_HOTELS_POOL = 12;

export const GROUP_COLORS: Record<ColorGroup, string> = {
  brown: '#8B5A2B',
  lightBlue: '#5EC8F2',
  pink: '#E85D9E',
  orange: '#FF8C32',
  red: '#EF4747',
  yellow: '#F7C927',
  green: '#2EB872',
  darkBlue: '#2F5FD0',
};

export const GROUP_LABELS: Record<ColorGroup, string> = {
  brown: 'Sumatera Selatan',
  lightBlue: 'Sumatera',
  pink: 'Kalimantan',
  orange: 'Sulawesi',
  red: 'Indonesia Timur',
  yellow: 'Jawa Tengah & Timur',
  green: 'Jawa Barat & Bali',
  darkBlue: 'Premium Nusantara',
};

export const PLAYER_COLORS = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'] as const;

export const BOARD_TILES: readonly TileDef[] = [
  { index: 0, name: 'MULAI (GO)', shortName: 'MULAI', type: 'go', subtitle: `+${formatRupiah(GO_SALARY)}` },
  {
    index: 1,
    name: 'Palembang',
    shortName: 'Palembang',
    type: 'property',
    group: 'brown',
    price: 60,
    houseCost: 50,
    rent: [2, 10, 30, 90, 160, 250],
  },
  { index: 2, name: 'Dana Nusantara', shortName: 'Dana', type: 'community' },
  {
    index: 3,
    name: 'Lampung',
    shortName: 'Lampung',
    type: 'property',
    group: 'brown',
    price: 60,
    houseCost: 50,
    rent: [4, 20, 60, 180, 320, 450],
  },
  { index: 4, name: 'Pajak Penghasilan', shortName: 'Pajak', type: 'tax', taxAmount: 200, subtitle: 'Rp 200K' },
  { index: 5, name: 'Stasiun Gambir', shortName: 'Gambir', type: 'transport', price: 200 },
  {
    index: 6,
    name: 'Padang',
    shortName: 'Padang',
    type: 'property',
    group: 'lightBlue',
    price: 100,
    houseCost: 50,
    rent: [6, 30, 90, 270, 400, 550],
  },
  { index: 7, name: 'Kartu Kejutan', shortName: 'Kejutan', type: 'chance' },
  {
    index: 8,
    name: 'Pekanbaru',
    shortName: 'Pekanbaru',
    type: 'property',
    group: 'lightBlue',
    price: 100,
    houseCost: 50,
    rent: [6, 30, 90, 270, 400, 550],
  },
  {
    index: 9,
    name: 'Medan',
    shortName: 'Medan',
    type: 'property',
    group: 'lightBlue',
    price: 120,
    houseCost: 50,
    rent: [8, 40, 100, 300, 450, 600],
  },
  { index: 10, name: 'Penjara / Lewat', shortName: 'PENJARA', type: 'jail', subtitle: 'Hanya berkunjung jika lewat; masuk sel perlu angka kembar atau denda Rp 50K.' },
  {
    index: 11,
    name: 'Pontianak',
    shortName: 'Pontianak',
    type: 'property',
    group: 'pink',
    price: 140,
    houseCost: 100,
    rent: [10, 50, 150, 450, 625, 750],
  },
  { index: 12, name: 'PLN (Listrik)', shortName: 'PLN', type: 'utility', price: 150 },
  {
    index: 13,
    name: 'Banjarmasin',
    shortName: 'Banjarmasin',
    type: 'property',
    group: 'pink',
    price: 140,
    houseCost: 100,
    rent: [10, 50, 150, 450, 625, 750],
  },
  {
    index: 14,
    name: 'Balikpapan',
    shortName: 'Balikpapan',
    type: 'property',
    group: 'pink',
    price: 160,
    houseCost: 100,
    rent: [12, 60, 180, 500, 700, 900],
  },
  { index: 15, name: 'Pelabuhan Tj. Priok', shortName: 'Tj. Priok', type: 'transport', price: 200 },
  {
    index: 16,
    name: 'Manado',
    shortName: 'Manado',
    type: 'property',
    group: 'orange',
    price: 180,
    houseCost: 100,
    rent: [14, 70, 200, 550, 750, 950],
  },
  { index: 17, name: 'Dana Nusantara', shortName: 'Dana', type: 'community' },
  {
    index: 18,
    name: 'Toraja',
    shortName: 'Toraja',
    type: 'property',
    group: 'orange',
    price: 180,
    houseCost: 100,
    rent: [14, 70, 200, 550, 750, 950],
  },
  {
    index: 19,
    name: 'Makassar',
    shortName: 'Makassar',
    type: 'property',
    group: 'orange',
    price: 200,
    houseCost: 100,
    rent: [16, 80, 220, 600, 800, 1000],
  },
  { index: 20, name: 'Parkir Bebas', shortName: 'PARKIR', type: 'freeParking', subtitle: 'Zona istirahat aman (Global Rules) — tidak ada biaya atau hadiah uang.' },
  {
    index: 21,
    name: 'Ambon',
    shortName: 'Ambon',
    type: 'property',
    group: 'red',
    price: 220,
    houseCost: 150,
    rent: [18, 90, 250, 700, 875, 1050],
  },
  { index: 22, name: 'Kartu Kejutan', shortName: 'Kejutan', type: 'chance' },
  {
    index: 23,
    name: 'Labuan Bajo',
    shortName: 'Labuan Bajo',
    type: 'property',
    group: 'red',
    price: 220,
    houseCost: 150,
    rent: [18, 90, 250, 700, 875, 1050],
  },
  {
    index: 24,
    name: 'Raja Ampat',
    shortName: 'Raja Ampat',
    type: 'property',
    group: 'red',
    price: 240,
    houseCost: 150,
    rent: [20, 100, 300, 750, 925, 1100],
  },
  { index: 25, name: 'Bandara Soetta', shortName: 'Soetta', type: 'transport', price: 200 },
  {
    index: 26,
    name: 'Semarang',
    shortName: 'Semarang',
    type: 'property',
    group: 'yellow',
    price: 260,
    houseCost: 150,
    rent: [22, 110, 330, 800, 975, 1150],
  },
  {
    index: 27,
    name: 'Yogyakarta',
    shortName: 'Yogyakarta',
    type: 'property',
    group: 'yellow',
    price: 260,
    houseCost: 150,
    rent: [22, 110, 330, 800, 975, 1150],
  },
  { index: 28, name: 'PDAM (Air Bersih)', shortName: 'PDAM', type: 'utility', price: 150 },
  {
    index: 29,
    name: 'Surabaya',
    shortName: 'Surabaya',
    type: 'property',
    group: 'yellow',
    price: 280,
    houseCost: 150,
    rent: [24, 120, 360, 850, 1025, 1200],
  },
  { index: 30, name: 'Masuk Penjara!', shortName: 'MASUK SEL', type: 'goToJail', subtitle: 'Langsung masuk Penjara tanpa melewati MULAI.' },
  {
    index: 31,
    name: 'Bandung',
    shortName: 'Bandung',
    type: 'property',
    group: 'green',
    price: 300,
    houseCost: 200,
    rent: [26, 130, 390, 900, 1100, 1275],
  },
  {
    index: 32,
    name: 'Lombok',
    shortName: 'Lombok',
    type: 'property',
    group: 'green',
    price: 300,
    houseCost: 200,
    rent: [26, 130, 390, 900, 1100, 1275],
  },
  { index: 33, name: 'Dana Nusantara', shortName: 'Dana', type: 'community' },
  {
    index: 34,
    name: 'Ubud (Bali)',
    shortName: 'Ubud',
    type: 'property',
    group: 'green',
    price: 320,
    houseCost: 200,
    rent: [28, 150, 450, 1000, 1200, 1400],
  },
  { index: 35, name: 'Kereta Cepat Whoosh', shortName: 'Whoosh', type: 'transport', price: 200 },
  { index: 36, name: 'Kartu Kejutan', shortName: 'Kejutan', type: 'chance' },
  {
    index: 37,
    name: 'Nusa Dua (Bali)',
    shortName: 'Nusa Dua',
    type: 'property',
    group: 'darkBlue',
    price: 350,
    houseCost: 200,
    rent: [35, 175, 500, 1100, 1300, 1500],
  },
  { index: 38, name: 'Pajak Barang Mewah', shortName: 'Pajak Mewah', type: 'tax', taxAmount: 100, subtitle: 'Rp 100K' },
  {
    index: 39,
    name: 'Jakarta (SCBD)',
    shortName: 'Jakarta',
    type: 'property',
    group: 'darkBlue',
    price: 400,
    houseCost: 200,
    rent: [50, 200, 600, 1400, 1700, 2000],
  },
] as const;

export const COLOR_GROUP_TILES: Record<ColorGroup, number[]> = {
  brown: [1, 3],
  lightBlue: [6, 8, 9],
  pink: [11, 13, 14],
  orange: [16, 18, 19],
  red: [21, 23, 24],
  yellow: [26, 27, 29],
  green: [31, 32, 34],
  darkBlue: [37, 39],
};

export const TRANSPORT_TILES = [5, 15, 25, 35] as const;
export const UTILITY_TILES = [12, 28] as const;
export const OWNABLE_TILES = BOARD_TILES.filter(
  (t) => t.type === 'property' || t.type === 'transport' || t.type === 'utility'
).map((t) => t.index);

export function getTile(index: number): TileDef {
  return BOARD_TILES[((index % 40) + 40) % 40];
}

export function isOwnableTile(tile: TileDef): boolean {
  return tile.type === 'property' || tile.type === 'transport' || tile.type === 'utility';
}

export function formatRupiah(amountInK: number): string {
  const abs = Math.abs(Math.round(amountInK));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return amountInK < 0 ? `-Rp ${formatted}K` : `Rp ${formatted}K`;
}
