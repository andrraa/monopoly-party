import type { PawnId } from '@shared/types/game';

export interface PawnAssetMeta {
  id: PawnId;
  name: string;
  tagline: string;
  accentColor: string;
  glbUrl: string | null;
  quips: {
    buy: string;
    rent: string;
    bankrupt: string;
  };
}

export interface LandmarkAssetMeta {
  id: 'monas' | 'borobudur' | 'pura';
  name: string;
  glbUrl: string | null;
}

export const PAWN_ASSETS: readonly PawnAssetMeta[] = [
  {
    id: 'komodo',
    name: 'Komo Komodo',
    tagline: 'Merayap pelan, rebutnya pasti.',
    accentColor: '#2e9e6b',
    glbUrl: null,
    quips: {
      buy: 'Pelan-pelan, kota ini resmi masuk wilayah Komo.',
      rent: 'Jangan buru-buru lewat, setor sewa dulu ya.',
      bankrupt: 'Komo pulang dulu ke pulau buat isi tenaga.',
    },
  },
  {
    id: 'ondel',
    name: 'Oni Ondel-Ondel',
    tagline: 'Di mana ada Oni, di situ ada pesta.',
    accentColor: '#c94c3a',
    glbUrl: null,
    quips: {
      buy: 'Pasang kembang kelapa! Kota baru buat pesta Oni.',
      rent: 'Mampir ke hajatan Oni, bayar sewanya dulu.',
      bankrupt: 'Musik berhenti dulu, Oni kehabisan modal.',
    },
  },
  {
    id: 'bakso',
    name: 'Gerobak Bakso',
    tagline: 'Sewa boleh mahal, bakso tetap hangat.',
    accentColor: '#f07d2b',
    glbUrl: null,
    quips: {
      buy: 'Buka cabang baru, kuah hangat siap melayani.',
      rent: 'Mampir makan bakso sekalian bayar sewa ya.',
      bankrupt: 'Gerobak dorong pulang dulu, stok kuah habis.',
    },
  },
  {
    id: 'becak',
    name: 'Becak Ceria',
    tagline: 'Kayuh terus sampai Jakarta.',
    accentColor: '#12907f',
    glbUrl: null,
    quips: {
      buy: 'Parkir becak di sini, rutenya makin panjang.',
      rent: 'Kring-kring! Ongkos mampir jangan lupa.',
      bankrupt: 'Rantai lepas, Becak Ceria menepi dulu.',
    },
  },
  {
    id: 'garuda',
    name: 'Gara Garuda',
    tagline: 'Terbang tinggi, lihat semua kota.',
    accentColor: '#f2b705',
    glbUrl: null,
    quips: {
      buy: 'Dari atas sudah kelihatan, kota ini milik Gara.',
      rent: 'Mendarat di wilayah Gara ada tarifnya.',
      bankrupt: 'Gara melipat sayap dulu untuk ronde ini.',
    },
  },
  {
    id: 'orangutan',
    name: 'Uta Orangutan',
    tagline: 'Tangan panjang, jangkauan properti luas.',
    accentColor: '#d96f26',
    glbUrl: null,
    quips: {
      buy: 'Satu tarikan tangan, kota ini langsung aman.',
      rent: 'Titip ongkos sewa sebelum lanjut jalan.',
      bankrupt: 'Uta istirahat dulu sambil makan pisang.',
    },
  },
] as const;

export const LANDMARK_ASSETS: Record<LandmarkAssetMeta['id'], LandmarkAssetMeta> = {
  monas: { id: 'monas', name: 'Monas Pasar Malam', glbUrl: null },
  borobudur: { id: 'borobudur', name: 'Candi Borobudur Mini', glbUrl: null },
  pura: { id: 'pura', name: 'Gapura Pura Bali', glbUrl: null },
};

export function getPawnMeta(id: PawnId): PawnAssetMeta {
  return PAWN_ASSETS.find((p) => p.id === id) ?? PAWN_ASSETS[0];
}
