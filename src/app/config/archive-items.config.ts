export interface ArchiveItem {
  readonly id: string;
  readonly title: string;
  readonly desc: string;
  /** Imagen en resolución completa para el visor/modal (en /public/images/archive/). */
  readonly fullSrc: string;
  /** Miniatura optimizada para la cuadrícula de previews (en /public/images/archive/thumbs/). */
  readonly thumbSrc: string;
  readonly thumbWidth: number;
  readonly thumbHeight: number;
  readonly fullWidth: number;
  readonly fullHeight: number;
}

/**
 * Catálogo centralizado de obras en /archive.
 * Para agregar una nueva imagen:
 * 1. Sube la versión optimizada (.webp) en /public/images/archive/
 *    y su miniatura (~600px) en /public/images/archive/thumbs/
 * 2. Asegúrate de que no esté excluida en angular.json -> assets.ignore
 * 3. Añade un nuevo objeto al inicio o final de ARCHIVE_ITEMS.
 */
export const ARCHIVE_ITEMS: readonly ArchiveItem[] = [
  {
    id: 'abju-shot',
    title: 'shot del mundo de abju',
    desc: '"el mundo de abju" fue un videojuego desarrollado en 2014 para el concurso nacional del prototipos de la Secretaría de Educación Pública',
    fullSrc: '/images/archive/abju_shot.webp',
    thumbSrc: '/images/archive/thumbs/abju_shot.webp',
    thumbWidth: 600,
    thumbHeight: 600,
    fullWidth: 1024,
    fullHeight: 1024,
  },
  {
    id: 'me-gif',
    title: 'animación cuadro por cuadro',
    desc: 'animación realizada en adobe flash',
    fullSrc: '/images/archive/me_gif.webp',
    thumbSrc: '/images/archive/thumbs/me_gif.webp',
    thumbWidth: 600,
    thumbHeight: 587,
    fullWidth: 945,
    fullHeight: 925,
  },
  {
    id: 'dsc-0719',
    title: 'en vivo y en directo',
    desc: 'fotografía tomada durante un concierto en vivo',
    fullSrc: '/images/archive/DSC_0719.webp',
    thumbSrc: '/images/archive/thumbs/DSC_0719.webp',
    thumbWidth: 600,
    thumbHeight: 600,
    fullWidth: 1600,
    fullHeight: 1600,
  },
  {
    id: 'dsc-0758',
    title: 'aperturando el concierto',
    desc: 'fotografía tomada durante un concierto que tuve la oportunidad de aperturar',
    fullSrc: '/images/archive/DSC_0758.webp',
    thumbSrc: '/images/archive/thumbs/DSC_0758.webp',
    thumbWidth: 600,
    thumbHeight: 600,
    fullWidth: 1600,
    fullHeight: 1600,
  },
  {
    id: 'img-9031',
    title: 'entre la maleza',
    desc: 'una de las fotografías tomadas durante el rodaje del video "porno" del album "Jesús Arían" de Dari Alecio',
    fullSrc: '/images/archive/IMG_9031.webp',
    thumbSrc: '/images/archive/thumbs/IMG_9031.webp',
    thumbWidth: 526,
    thumbHeight: 600,
    fullWidth: 1346,
    fullHeight: 1536,
  },
  {
    id: 'font-des',
    title: 'diseño de fuente tipográfica',
    desc: 'fuente tipográfica diseñada para un proyecto cancelado',
    fullSrc: '/images/archive/font-des.webp',
    thumbSrc: '/images/archive/thumbs/font-des.webp',
    thumbWidth: 599,
    thumbHeight: 600,
    fullWidth: 1080,
    fullHeight: 1081,
  },
  {
    id: 'me',
    title: 'mirando al horizonte',
    desc: 'una de las fotografías tomadas durante el rodaje del video "porno" del album "Jesús Arían" de Dari Alecio',
    fullSrc: '/images/archive/me.webp',
    thumbSrc: '/images/archive/thumbs/me.webp',
    thumbWidth: 600,
    thumbHeight: 450,
    fullWidth: 1600,
    fullHeight: 1200,
  },
  {
    id: 'adellupov',
    title: 'un par de amigos',
    desc: 'diseño de personajes para un proyecto de animación',
    fullSrc: '/images/archive/adellupov.webp',
    thumbSrc: '/images/archive/thumbs/adellupov.webp',
    thumbWidth: 600,
    thumbHeight: 600,
    fullWidth: 960,
    fullHeight: 960,
  },
  {
    id: 'cuadricartoon',
    title: 'cuadricartoon',
    desc: 'cuadricartoon fue un proyecto de animación realizado de 2011 a 2015 y contaba con una página web que me encargué de diseñar y programar',
    fullSrc: '/images/archive/cuadricartoon.webp',
    thumbSrc: '/images/archive/thumbs/cuadricartoon.webp',
    thumbWidth: 600,
    thumbHeight: 343,
    fullWidth: 1133,
    fullHeight: 647,
  },
  {
    id: 'dsc-0754',
    title: 'a todo pulmón',
    desc: 'fotorgrafía tomada durante un concierto',
    fullSrc: '/images/archive/DSC_0754.webp',
    thumbSrc: '/images/archive/thumbs/DSC_0754.webp',
    thumbWidth: 600,
    thumbHeight: 600,
    fullWidth: 1600,
    fullHeight: 1600,
  },
  {
    id: 'gusaneo-0',
    title: 'en el gusaneo',
    desc: 'fotografía tomada durante un concierto realizado a inicios de 2025',
    fullSrc: '/images/archive/gusaneo_0.webp',
    thumbSrc: '/images/archive/thumbs/gusaneo_0.webp',
    thumbWidth: 600,
    thumbHeight: 400,
    fullWidth: 1600,
    fullHeight: 1067,
  },
  {
    id: 'animation',
    title: 'animación de personaje',
    desc: 'screenshot de una animación de personaje para un corto de cuadricartoon',
    fullSrc: '/images/archive/animation.webp',
    thumbSrc: '/images/archive/thumbs/animation.webp',
    thumbWidth: 600,
    thumbHeight: 424,
    fullWidth: 1009,
    fullHeight: 713,
  },
];
