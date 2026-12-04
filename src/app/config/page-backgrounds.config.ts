export type BgEffectId =
  | 'solarized'
  | 'halftone'
  | 'slit-scan'
  | 'topo'
  | 'glass'
  | 'prism-aura';

export interface PageBackgroundConfig {
  readonly effect: BgEffectId;
  /**
   * Ruta pública de la imagen usada por el shader (relativa a /public).
   * Puedes reemplazarla por cualquier imagen (.webp, .jpg, .png) y de cualquier resolución.
   */
  readonly imageSrc: string;
  /**
   * Miniatura opcional para carga progresiva instantánea antes de la imagen final.
   */
  readonly thumbSrc?: string;
  /**
   * Punto focal normalizado [x, y] en coordenadas UV de WebGL (0..1; y=0 abajo, y=1 arriba).
   * Se ajusta automáticamente a cualquier resolución o relación de aspecto (desktop y mobile).
   */
  readonly focus: readonly [number, number];
}

export type PageBackgroundKey =
  | 'home'
  | 'bio'
  | 'music'
  | 'games'
  | 'archive'
  | 'linktree';

/**
 * Configuración centralizada de los fondos interactivos WebGL2 por página.
 * Para cambiar la imagen de cualquier ruta, edita la propiedad `imageSrc` correspondiente.
 */
export const PAGE_BACKGROUNDS: Readonly<
  Record<PageBackgroundKey, PageBackgroundConfig>
> = {
  home: {
    effect: 'slit-scan',
    imageSrc: '/images/archive/me.webp',
    thumbSrc: '/images/archive/thumbs/me.webp',
    focus: [0.39, 0.56],
  },
  bio: {
    effect: 'halftone',
    imageSrc: '/images/bio-portrait.webp',
    thumbSrc: '/images/bio-portrait-mobile.webp',
    focus: [0.35, 0.62],
  },
  music: {
    effect: 'solarized',
    imageSrc: '/images/wizard.jpg',
    focus: [0.5, 0.42],
  },
  games: {
    effect: 'topo',
    imageSrc: '/images/games.webp',
    focus: [0.5, 0.5],
  },
  archive: {
    effect: 'glass',
    imageSrc: '/images/gallery.webp',
    focus: [0.46, 0.48],
  },
  linktree: {
    effect: 'prism-aura',
    imageSrc: '/images/me.webp',
    thumbSrc: '/images/me-mobile.webp',
    focus: [0.4, 0.5],
  },
};
