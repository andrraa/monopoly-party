import type { PawnId } from '@shared/types/game';

export interface PawnAssetMeta {
  id: PawnId;
  name: string;
  tagline: string;
  accentColor: string;
  glbUrl: string | null;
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
    tagline: 'Si kadal gendut bersyal pantai',
    accentColor: '#22C55E',
    glbUrl: null, // Drop-in override: '/assets/models/pawns/komodo.glb'
  },
  {
    id: 'ondel',
    name: 'Oni Ondel-Ondel',
    tagline: 'Ikon Betawi bermahkota kembang',
    accentColor: '#EC4899',
    glbUrl: null, // Drop-in override: '/assets/models/pawns/ondel.glb'
  },
  {
    id: 'bakso',
    name: 'Gerobak Bakso',
    tagline: 'Kelezatan keliling kuah hangat',
    accentColor: '#3B82F6',
    glbUrl: null, // Drop-in override: '/assets/models/pawns/bakso.glb'
  },
  {
    id: 'becak',
    name: 'Becak Ceria',
    tagline: 'Santai keliling kota Nusantara',
    accentColor: '#F59E0B',
    glbUrl: null, // Drop-in override: '/assets/models/pawns/becak.glb'
  },
  {
    id: 'garuda',
    name: 'Gara Garuda',
    tagline: 'Anak Garuda emas menggemaskan',
    accentColor: '#EAB308',
    glbUrl: null, // Drop-in override: '/assets/models/pawns/garuda.glb'
  },
  {
    id: 'orangutan',
    name: 'Uta Orangutan',
    tagline: 'Penjaga rimba penggemar pisang',
    accentColor: '#F97316',
    glbUrl: null, // Drop-in override: '/assets/models/pawns/orangutan.glb'
  },
] as const;

export const LANDMARK_ASSETS: Record<LandmarkAssetMeta['id'], LandmarkAssetMeta> = {
  monas: { id: 'monas', name: 'Monas Chubby', glbUrl: null },
  borobudur: { id: 'borobudur', name: 'Candi Borobudur Mini', glbUrl: null },
  pura: { id: 'pura', name: 'Gapura Pura Bali', glbUrl: null },
};

export function getPawnMeta(id: PawnId): PawnAssetMeta {
  return PAWN_ASSETS.find((p) => p.id === id) ?? PAWN_ASSETS[0];
}
