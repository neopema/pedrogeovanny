import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  Inject,
  NgZone,
  OnDestroy,
  PLATFORM_ID,
} from '@angular/core';

interface CablesNamespace {
  Patch?: new (options: Record<string, unknown>) => { dispose?: () => void };
  exportedPatch?: unknown;
  patch?: { dispose?: () => void } | null;
  logErrorConsole?: (prefix: string, ...args: unknown[]) => void;
}

@Component({
  selector: 'app-home',
  imports: [],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements AfterViewInit, OnDestroy {
  private desktopQuery: MediaQueryList | null = null;
  private patchInitialized = false;
  private destroyed = false;
  private canvasEl: HTMLElement | null = null;
  private rafId: number | null = null;

  private readonly onTouchMove = (e: Event) => {
    e.preventDefault();
  };

  private readonly onMediaChange = (e: MediaQueryListEvent) => {
    if (e.matches) {
      this.loadAndInitCables();
    }
  };

  private readonly onCablesLoaded = () => {
    this.initPatch();
  };

  constructor(
    @Inject(PLATFORM_ID) private platformId: object,
    @Inject(DOCUMENT) private document: Document,
    private ngZone: NgZone
  ) {}

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      this.canvasEl = this.document.getElementById('glcanvas');
      if (this.canvasEl) {
        this.canvasEl.addEventListener('touchmove', this.onTouchMove, {
          passive: false,
        });
      }

      this.desktopQuery = window.matchMedia('(min-width: 1024px)');
      this.desktopQuery.addEventListener('change', this.onMediaChange);

      if (this.desktopQuery.matches) {
        this.rafId = window.requestAnimationFrame(() => {
          this.rafId = null;
          this.loadAndInitCables();
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;

    if (this.rafId !== null && isPlatformBrowser(this.platformId)) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.canvasEl) {
      this.canvasEl.removeEventListener('touchmove', this.onTouchMove);
      this.canvasEl = null;
    }

    if (this.desktopQuery) {
      this.desktopQuery.removeEventListener('change', this.onMediaChange);
      this.desktopQuery = null;
    }

    this.document.removeEventListener('CABLES.jsLoaded', this.onCablesLoaded);

    if (isPlatformBrowser(this.platformId)) {
      const cables = (window as unknown as { CABLES?: CablesNamespace }).CABLES;
      if (cables?.patch?.dispose) {
        cables.patch.dispose();
        cables.patch = null;
      }
    }
  }

  private loadAndInitCables(): void {
    if (this.destroyed || this.patchInitialized) {
      return;
    }

    const cables = (window as unknown as { CABLES?: CablesNamespace }).CABLES;
    if (cables?.Patch && cables.exportedPatch) {
      this.initPatch();
      return;
    }

    this.document.removeEventListener('CABLES.jsLoaded', this.onCablesLoaded);
    this.document.addEventListener('CABLES.jsLoaded', this.onCablesLoaded, {
      once: true,
    });

    if (!this.document.querySelector('script[data-cables-patch]')) {
      const script = this.document.createElement('script');
      script.type = 'text/javascript';
      script.src = 'js/patch.js';
      script.async = true;
      script.setAttribute('data-cables-patch', 'true');
      this.document.body.appendChild(script);
    }
  }

  private initPatch(): void {
    if (this.destroyed || this.patchInitialized) {
      return;
    }

    const cables = (window as unknown as { CABLES?: CablesNamespace }).CABLES;
    if (!cables?.Patch || !cables.exportedPatch) {
      return;
    }

    this.patchInitialized = true;

    const showError = (initiator: string, ...args: unknown[]) => {
      cables.logErrorConsole?.('[' + initiator + ']', ...args);
    };

    const patchInitialized = (_patch: unknown) => {};
    const patchFinishedLoading = (_patch: unknown) => {};

    cables.patch = new cables.Patch({
      patch: cables.exportedPatch,
      prefixAssetPath: '',
      assetPath: 'assets/',
      jsPath: 'js/',
      glCanvasId: 'glcanvas',
      glCanvasResizeToWindow: true,
      onError: showError,
      onPatchLoaded: patchInitialized,
      onFinishedLoading: patchFinishedLoading,
      canvas: { alpha: true, premultipliedAlpha: true },
    });
  }
}
