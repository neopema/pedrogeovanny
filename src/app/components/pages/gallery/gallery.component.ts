import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  ARCHIVE_ITEMS,
  ArchiveItem,
} from '../../../config/archive-items.config';
import { PAGE_BACKGROUNDS } from '../../../config/page-backgrounds.config';
import { FooterComponent } from '../../global/footer/footer.component';
import { HeaderComponent } from '../../global/header/header.component';
import { InteractiveBgComponent } from '../../global/interactive-bg/interactive-bg.component';

export interface GalleryCell {
  readonly item: ArchiveItem;
  readonly index: number;
  readonly flexGrow: number;
}

export interface GalleryBlock {
  readonly id: string;
  readonly kind: 'stack' | 'bento-top-split' | 'bento-bottom-split';
  readonly widthRem: number;
  readonly widthMobileVw: number;
  readonly primaryGrow: number;
  readonly secondaryGrow: number;
  readonly cells: readonly GalleryCell[];
}

@Component({
  selector: 'app-gallery',
  imports: [HeaderComponent, FooterComponent, InteractiveBgComponent],
  templateUrl: './gallery.component.html',
  styleUrl: './gallery.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryComponent implements AfterViewInit, OnDestroy {
  readonly bg = PAGE_BACKGROUNDS.archive;
  readonly webglReady = signal<boolean>(false);

  @ViewChild('scrollTrack', { static: true })
  private scrollTrackRef!: ElementRef<HTMLDivElement>;

  private readonly platformId = inject(PLATFORM_ID);
  private readonly ngZone = inject(NgZone);
  private readonly document = inject(DOCUMENT);

  readonly items: readonly ArchiveItem[] = ARCHIVE_ITEMS;
  readonly blocks = signal<readonly GalleryBlock[]>(
    this.buildGapFreeMosaic(ARCHIVE_ITEMS, isPlatformBrowser(this.platformId))
  );

  readonly activeIndex = signal<number | null>(null);
  readonly canScrollLeft = signal<boolean>(false);
  readonly canScrollRight = signal<boolean>(true);

  readonly activeItem = computed<ArchiveItem | null>(() => {
    const idx = this.activeIndex();
    if (idx === null) return null;
    return this.items[idx] ?? null;
  });

  readonly activeCounter = computed<string>(() => {
    const idx = this.activeIndex();
    if (idx === null) return '';
    return `${String(idx + 1).padStart(2, '0')} / ${String(this.items.length).padStart(2, '0')}`;
  });

  private resizeObserver: ResizeObserver | null = null;
  private scrollRafId: number | null = null;
  private suppressNextClick = false;
  private suppressTimer: ReturnType<typeof setTimeout> | null = null;
  private preloadedSrcs = new Set<string>();
  private cleanupListeners: (() => void)[] = [];

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const track = this.scrollTrackRef.nativeElement;

    this.ngZone.runOutsideAngular(() => {
      const onWheel = (e: WheelEvent) => {
        if (this.activeIndex() !== null) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
          e.preventDefault();
          track.scrollLeft += e.deltaY;
        }
      };

      let isDragging = false;
      let hasMoved = false;
      let startX = 0;
      let startScrollLeft = 0;

      const onPointerDown = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        isDragging = true;
        hasMoved = false;
        startX = e.clientX;
        startScrollLeft = track.scrollLeft;
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - startX;
        if (!hasMoved && Math.abs(dx) > 6) {
          hasMoved = true;
          track.classList.add('is-dragging');
        }
        if (hasMoved) {
          track.scrollLeft = startScrollLeft - dx;
        }
      };

      const stopDragging = () => {
        if (!isDragging) return;
        isDragging = false;
        track.classList.remove('is-dragging');
        if (hasMoved) {
          this.suppressNextClick = true;
          if (this.suppressTimer) clearTimeout(this.suppressTimer);
          this.suppressTimer = setTimeout(() => {
            this.suppressNextClick = false;
          }, 60);
        }
        hasMoved = false;
      };

      const scheduleScrollSync = () => {
        if (this.scrollRafId !== null) return;
        this.scrollRafId = window.requestAnimationFrame(() => {
          this.scrollRafId = null;
          this.syncScrollButtons();
        });
      };

      const onKeyDown = (e: KeyboardEvent) => {
        const idx = this.activeIndex();
        if (idx !== null) {
          if (e.key === 'Escape') {
            e.preventDefault();
            this.ngZone.run(() => this.closeModal());
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            this.ngZone.run(() => this.prevModal());
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            this.ngZone.run(() => this.nextModal());
          }
          return;
        }

        const activeTag = this.document.activeElement?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

        if (e.key === 'ArrowRight') {
          track.scrollBy({ left: track.clientWidth * 0.55, behavior: 'smooth' });
        } else if (e.key === 'ArrowLeft') {
          track.scrollBy({
            left: -track.clientWidth * 0.55,
            behavior: 'smooth',
          });
        }
      };

      track.addEventListener('wheel', onWheel, { passive: false });
      track.addEventListener('pointerdown', onPointerDown, { passive: true });
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerup', stopDragging, { passive: true });
      window.addEventListener('pointercancel', stopDragging, { passive: true });
      track.addEventListener('scroll', scheduleScrollSync, { passive: true });
      window.addEventListener('keydown', onKeyDown);

      this.resizeObserver = new ResizeObserver(scheduleScrollSync);
      this.resizeObserver.observe(track);

      this.cleanupListeners.push(
        () => track.removeEventListener('wheel', onWheel),
        () => track.removeEventListener('pointerdown', onPointerDown),
        () => window.removeEventListener('pointermove', onPointerMove),
        () => window.removeEventListener('pointerup', stopDragging),
        () => window.removeEventListener('pointercancel', stopDragging),
        () => track.removeEventListener('scroll', scheduleScrollSync),
        () => window.removeEventListener('keydown', onKeyDown)
      );

      scheduleScrollSync();
    });
  }

  ngOnDestroy(): void {
    for (const cleanup of this.cleanupListeners) {
      cleanup();
    }
    this.cleanupListeners = [];

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.scrollRafId !== null && isPlatformBrowser(this.platformId)) {
      window.cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
    if (this.suppressTimer) {
      clearTimeout(this.suppressTimer);
      this.suppressTimer = null;
    }
  }

  scrollGallery(direction: -1 | 1): void {
    const track = this.scrollTrackRef?.nativeElement;
    if (!track) return;
    const distance = Math.max(260, Math.round(track.clientWidth * 0.65));
    track.scrollBy({ left: direction * distance, behavior: 'smooth' });
  }

  preloadFullImage(item: ArchiveItem): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (this.preloadedSrcs.has(item.fullSrc)) return;
    this.preloadedSrcs.add(item.fullSrc);
    const img = new Image();
    img.decoding = 'async';
    img.src = item.fullSrc;
  }

  openModal(index: number): void {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }
    if (index < 0 || index >= this.items.length) return;
    this.activeIndex.set(index);
  }

  closeModal(): void {
    this.activeIndex.set(null);
  }

  prevModal(): void {
    const idx = this.activeIndex();
    const total = this.items.length;
    if (idx === null || total === 0) return;
    this.activeIndex.set((idx - 1 + total) % total);
  }

  nextModal(): void {
    const idx = this.activeIndex();
    const total = this.items.length;
    if (idx === null || total === 0) return;
    this.activeIndex.set((idx + 1) % total);
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }

  private syncScrollButtons(): void {
    const track = this.scrollTrackRef?.nativeElement;
    if (!track) return;
    const nextLeft = track.scrollLeft > 8;
    const nextRight =
      track.scrollLeft + track.clientWidth < track.scrollWidth - 8;

    if (
      nextLeft !== this.canScrollLeft() ||
      nextRight !== this.canScrollRight()
    ) {
      this.ngZone.run(() => {
        this.canScrollLeft.set(nextLeft);
        this.canScrollRight.set(nextRight);
      });
    }
  }

  /**
   * Empaqueta todos los previews en columnas flexibles de alto completo (100%),
   * garantizando 0 espacios en blanco y tamaños aleatorios en cada carga.
   */
  private buildGapFreeMosaic(
    items: readonly ArchiveItem[],
    randomize: boolean
  ): GalleryBlock[] {
    const blocks: GalleryBlock[] = [];
    const total = items.length;
    let cursor = 0;
    let blockIdx = 0;

    const rand = (min: number, max: number) =>
      randomize ? min + Math.random() * (max - min) : (min + max) * 0.5;
    const pick = <T>(arr: readonly T[]): T =>
      randomize ? arr[Math.floor(Math.random() * arr.length)] : arr[0];

    while (cursor < total) {
      const remaining = total - cursor;
      let count = 2;

      if (remaining === 1) {
        count = 1;
      } else if (remaining === 2) {
        count = pick([1, 2, 2] as const);
      } else if (remaining === 3) {
        count = pick([1, 2, 3] as const);
      } else {
        count = pick([1, 2, 2, 2, 3, 3] as const);
      }

      const slice = items.slice(cursor, cursor + count);
      const cells: GalleryCell[] = slice.map((item, offset) => ({
        item,
        index: cursor + offset,
        flexGrow: Number(rand(0.85, 2.25).toFixed(2)),
      }));

      if (count === 1) {
        blocks.push({
          id: `b-${blockIdx}-${slice[0].id}`,
          kind: 'stack',
          widthRem: Number(rand(15, 24).toFixed(2)),
          widthMobileVw: Math.round(rand(58, 76)),
          primaryGrow: 1,
          secondaryGrow: 1,
          cells,
        });
      } else if (count === 2) {
        const w = rand(14, 26);
        blocks.push({
          id: `b-${blockIdx}-${slice[0].id}`,
          kind: 'stack',
          widthRem: Number(w.toFixed(2)),
          widthMobileVw: Math.round(rand(48, 70)),
          primaryGrow: 1,
          secondaryGrow: 1,
          cells,
        });
      } else {
        const kind = pick(['bento-top-split', 'bento-bottom-split'] as const);
        blocks.push({
          id: `b-${blockIdx}-${slice[0].id}`,
          kind,
          widthRem: Number(rand(22, 33).toFixed(2)),
          widthMobileVw: Math.round(rand(70, 86)),
          primaryGrow: Number(rand(1.05, 1.85).toFixed(2)),
          secondaryGrow: Number(rand(0.95, 1.45).toFixed(2)),
          cells,
        });
      }

      cursor += count;
      blockIdx++;
    }

    return blocks;
  }
}
