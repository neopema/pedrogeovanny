import { Component, signal } from '@angular/core';
import { PAGE_BACKGROUNDS } from '../../../config/page-backgrounds.config';
import { HeaderComponent } from '../../global/header/header.component';
import { FooterComponent } from '../../global/footer/footer.component';
import { InteractiveBgComponent } from '../../global/interactive-bg/interactive-bg.component';

interface ArchiveItem {
  tileClass: string;
  title: string;
  desc: string;
  fullSrc: string;
  thumbSrc: string;
  thumbWidth: number;
  thumbHeight: number;
  fullWidth: number;
  fullHeight: number;
  eager: boolean;
}

@Component({
  selector: 'app-gallery',
  imports: [HeaderComponent, FooterComponent, InteractiveBgComponent],
  templateUrl: './gallery.component.html',
  styleUrl: './gallery.component.scss',
})
export class GalleryComponent {
  readonly bg = PAGE_BACKGROUNDS.archive;
  readonly webglReady = signal<boolean>(false);

  modalOpen: boolean = false;
  items: ArchiveItem[] = [
    {
      tileClass: 'div1',
      title: 'shot del mundo de abju',
      desc: '"el mundo de abju" fue un videojuego desarrollado en 2014 para el concurso nacional del prototipos de la Secretaría de Educación Pública',
      fullSrc: '/images/archive/abju_shot.webp',
      thumbSrc: '/images/archive/thumbs/abju_shot.webp',
      thumbWidth: 600,
      thumbHeight: 600,
      fullWidth: 1024,
      fullHeight: 1024,
      eager: true,
    },
    {
      tileClass: 'div2',
      title: 'animación cuadro por cuadro',
      desc: 'animación realizada en adobe flash',
      fullSrc: '/images/archive/me_gif.webp',
      thumbSrc: '/images/archive/thumbs/me_gif.webp',
      thumbWidth: 600,
      thumbHeight: 587,
      fullWidth: 945,
      fullHeight: 925,
      eager: true,
    },
    {
      tileClass: 'div3',
      title: 'en vivo y en directo',
      desc: 'fotografía tomada durante un concierto en vivo',
      fullSrc: '/images/archive/DSC_0719.webp',
      thumbSrc: '/images/archive/thumbs/DSC_0719.webp',
      thumbWidth: 600,
      thumbHeight: 600,
      fullWidth: 1600,
      fullHeight: 1600,
      eager: true,
    },
    {
      tileClass: 'div4',
      title: 'aperturando el concierto',
      desc: 'fotografía tomada durante un concierto que tuve la oportunidad de aperturar',
      fullSrc: '/images/archive/DSC_0758.webp',
      thumbSrc: '/images/archive/thumbs/DSC_0758.webp',
      thumbWidth: 600,
      thumbHeight: 600,
      fullWidth: 1600,
      fullHeight: 1600,
      eager: false,
    },
    {
      tileClass: 'div5',
      title: 'entre la maleza',
      desc: 'una de las fotografías tomadas durante el rodaje del video "porno" del album "Jesús Arían" de Dari Alecio',
      fullSrc: '/images/archive/IMG_9031.webp',
      thumbSrc: '/images/archive/thumbs/IMG_9031.webp',
      thumbWidth: 526,
      thumbHeight: 600,
      fullWidth: 1346,
      fullHeight: 1536,
      eager: true,
    },
    {
      tileClass: 'div6',
      title: 'diseño de fuente tipográfica',
      desc: 'fuente tipográfica diseñada para un proyecto cancelado',
      fullSrc: '/images/archive/font-des.webp',
      thumbSrc: '/images/archive/thumbs/font-des.webp',
      thumbWidth: 599,
      thumbHeight: 600,
      fullWidth: 1080,
      fullHeight: 1081,
      eager: true,
    },
    {
      tileClass: 'div7',
      title: 'mirando al horizonte',
      desc: 'una de las fotografías tomadas durante el rodaje del video "porno" del album "Jesús Arían" de Dari Alecio',
      fullSrc: '/images/archive/me.webp',
      thumbSrc: '/images/archive/thumbs/me.webp',
      thumbWidth: 600,
      thumbHeight: 450,
      fullWidth: 1600,
      fullHeight: 1200,
      eager: false,
    },
    {
      tileClass: 'div8',
      title: 'un par de amigos',
      desc: 'diseño de personajes para un proyecto de animación',
      fullSrc: '/images/archive/adellupov.webp',
      thumbSrc: '/images/archive/thumbs/adellupov.webp',
      thumbWidth: 600,
      thumbHeight: 600,
      fullWidth: 960,
      fullHeight: 960,
      eager: false,
    },
    {
      tileClass: 'div9',
      title: 'cuadricartoon',
      desc: 'cuadricartoon fue un proyecto de animación realizado de 2011 a 2015 y contaba con una página web que me encargué de diseñar y programar',
      fullSrc: '/images/archive/cuadricartoon.webp',
      thumbSrc: '/images/archive/thumbs/cuadricartoon.webp',
      thumbWidth: 600,
      thumbHeight: 343,
      fullWidth: 1133,
      fullHeight: 647,
      eager: true,
    },
    {
      tileClass: 'div10',
      title: 'a todo pulmón',
      desc: 'fotorgrafía tomada durante un concierto',
      fullSrc: '/images/archive/DSC_0754.webp',
      thumbSrc: '/images/archive/thumbs/DSC_0754.webp',
      thumbWidth: 600,
      thumbHeight: 600,
      fullWidth: 1600,
      fullHeight: 1600,
      eager: false,
    },
    {
      tileClass: 'div11',
      title: 'en el gusaneo',
      desc: 'fotografía tomada durante un concierto realizado a inicios de 2025',
      fullSrc: '/images/archive/gusaneo_0.webp',
      thumbSrc: '/images/archive/thumbs/gusaneo_0.webp',
      thumbWidth: 600,
      thumbHeight: 400,
      fullWidth: 1600,
      fullHeight: 1067,
      eager: true,
    },
    {
      tileClass: 'div12',
      title: 'animación de personaje',
      desc: 'screenshot de una animación de personaje para un corto de cuadricartoon',
      fullSrc: '/images/archive/animation.webp',
      thumbSrc: '/images/archive/thumbs/animation.webp',
      thumbWidth: 600,
      thumbHeight: 424,
      fullWidth: 1009,
      fullHeight: 713,
      eager: false,
    },
  ];

  modals: string[][] = this.items.map((item) => [
    item.title,
    item.desc,
    item.fullSrc,
  ]);
  current_modal: string[] = ['', '', ''];
  currentDimensions: [number, number] = [0, 0];

  openModal(indice: number): void {
    const item = this.items[indice];
    if (!item) return;
    this.modalOpen = true;
    this.current_modal = this.modals[indice];
    this.currentDimensions = [item.fullWidth, item.fullHeight];
  }

  closeModal(): void {
    this.modalOpen = false;
  }
}
