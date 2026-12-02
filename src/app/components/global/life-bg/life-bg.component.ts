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
  effect,
  inject,
  input,
} from '@angular/core';

interface PaletteStop {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

const DARK_PALETTE: readonly PaletteStop[] = [
  { r: 197, g: 23, b: 46 },   // crimson
  { r: 255, g: 165, b: 93 },  // warm amber
  { r: 252, g: 242, b: 89 },  // solar yellow
  { r: 23, g: 197, b: 90 },   // emerald
  { r: 56, g: 189, b: 248 },  // cyan
  { r: 168, g: 85, b: 247 },  // violet
];

const LIGHT_PALETTE: readonly PaletteStop[] = [
  { r: 197, g: 23, b: 46 },   // cinnabar ink
  { r: 217, g: 119, b: 6 },   // ochre
  { r: 16, g: 145, b: 98 },   // sage
  { r: 37, g: 99, b: 235 },   // cobalt
  { r: 124, g: 58, b: 237 },  // plum
  { r: 219, g: 39, b: 119 },  // rose
];

const GLIDERS: readonly (readonly [number, number])[][] = [
  [
    [0, -1],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ],
  [
    [0, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [0, 1],
  ],
];

const R_PENTOMINO: readonly [number, number][] = [
  [0, -1],
  [1, -1],
  [-1, 0],
  [0, 0],
  [0, 1],
];

@Component({
  selector: 'app-life-bg',
  template: `<canvas
    #lifeCanvas
    class="life-bg-canvas"
    aria-hidden="true"
  ></canvas>`,
  styles: [
    `
      :host {
        position: fixed;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        display: block;
      }

      .life-bg-canvas {
        width: 100%;
        height: 100%;
        display: block;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LifeBgComponent implements AfterViewInit, OnDestroy {
  readonly theme = input<'dark' | 'light'>('dark');
  readonly showGrid = input<boolean>(false);
  readonly paused = input<boolean>(false);
  readonly reseedTrigger = input<number>(0);
  readonly clearTrigger = input<number>(0);

  @ViewChild('lifeCanvas', { static: true })
  private canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly ngZone = inject(NgZone);

  private ctx: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private destroyed = false;
  private isVisible = true;
  private viewReady = false;
  private reducedMotion = false;

  private cols = 0;
  private rows = 0;
  private cellSize = 12;
  private width = 0;
  private height = 0;

  private alive = new Uint8Array(0);
  private nextAlive = new Uint8Array(0);
  private age = new Uint16Array(0);
  private trail = new Float32Array(0);
  private hue = new Float32Array(0);
  private nextHue = new Float32Array(0);

  private lastFrameTime = 0;
  private stepAccumulator = 0;
  private lastPointerPaint = 0;
  private lastSeenReseed = 0;
  private lastSeenClear = 0;
  private activeHue = 0;

  constructor() {
    effect(() => {
      const reseed = this.reseedTrigger();
      if (this.viewReady && reseed !== this.lastSeenReseed) {
        this.lastSeenReseed = reseed;
        this.ngZone.runOutsideAngular(() => this.seedEcosystem(0.16));
      }
    });

    effect(() => {
      const clear = this.clearTrigger();
      if (this.viewReady && clear !== this.lastSeenClear) {
        this.lastSeenClear = clear;
        this.ngZone.runOutsideAngular(() => this.clearGrid());
      }
    });

    effect(() => {
      this.theme();
      this.showGrid();
      this.paused();
      if (this.viewReady && this.ctx) {
        this.ngZone.runOutsideAngular(() => this.draw());
      }
    });
  }

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.viewReady || this.cols === 0) return;
    const now = performance.now();
    if (now - this.lastPointerPaint < 24) return;
    this.lastPointerPaint = now;

    const gx = Math.floor(e.clientX / this.cellSize);
    const gy = Math.floor(e.clientY / this.cellSize);
    this.activeHue = (this.activeHue + 0.012) % 1;
    this.paintBrush(gx, gy, this.activeHue);
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    if (!this.viewReady || this.cols === 0) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        'a, button, input, textarea, select, label, [role="button"], .article-paper, .editor-shell, .life-dock'
      )
    ) {
      return;
    }
    const gx = Math.floor(e.clientX / this.cellSize);
    const gy = Math.floor(e.clientY / this.cellSize);
    this.activeHue = (this.activeHue + 0.17) % 1;
    this.spawnPattern(
      gx,
      gy,
      Math.random() > 0.35 ? 'glider' : 'r-pentomino',
      this.activeHue
    );
  };

  private readonly onVisibilityChange = () => {
    this.isVisible = !this.document.hidden;
    if (this.isVisible && this.ctx && !this.destroyed && this.rafId === null) {
      this.lastFrameTime = performance.now();
      this.rafId = window.requestAnimationFrame(this.loop);
    } else if (!this.isVisible && this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  };

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const canvas = this.canvasRef.nativeElement;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    this.ctx = ctx;

    this.reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.ngZone.runOutsideAngular(() => {
      this.viewReady = true;
      this.lastSeenReseed = this.reseedTrigger();
      this.lastSeenClear = this.clearTrigger();
      this.resizeCanvas();
      this.seedEcosystem(0.15);

      this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
      this.resizeObserver.observe(canvas);

      window.addEventListener('pointermove', this.onPointerMove, {
        passive: true,
      });
      window.addEventListener('pointerdown', this.onPointerDown, {
        passive: true,
      });
      this.document.addEventListener(
        'visibilitychange',
        this.onVisibilityChange
      );

      this.isVisible = !this.document.hidden;
      this.lastFrameTime = performance.now();
      this.rafId = window.requestAnimationFrame(this.loop);
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (!isPlatformBrowser(this.platformId)) return;

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerdown', this.onPointerDown);
    this.document.removeEventListener(
      'visibilitychange',
      this.onVisibilityChange
    );
    this.ctx = null;
  }

  private readonly loop = (now: number) => {
    if (this.destroyed || !this.isVisible || !this.ctx) {
      this.rafId = null;
      return;
    }

    const dt = Math.min((now - this.lastFrameTime) * 0.001, 0.08);
    this.lastFrameTime = now;

    if (!this.paused()) {
      const stepInterval = this.reducedMotion ? 0.65 : 0.135;
      this.stepAccumulator += dt;
      if (this.stepAccumulator >= stepInterval) {
        this.stepAccumulator %= stepInterval;
        this.stepGeneration();
      }
    }

    this.updateVisualTrails(dt);
    this.draw();
    this.rafId = window.requestAnimationFrame(this.loop);
  };

  private resizeCanvas(): void {
    if (!this.ctx) return;
    const canvas = this.canvasRef.nativeElement;
    const w = Math.max(320, canvas.clientWidth || window.innerWidth);
    const h = Math.max(320, canvas.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Smaller crisp square cells
    const nextCellSize = w < 640 ? 10 : 12;
    const nextCols = Math.max(20, Math.ceil(w / nextCellSize));
    const nextRows = Math.max(20, Math.ceil(h / nextCellSize));

    this.width = w;
    this.height = h;
    this.cellSize = nextCellSize;

    if (nextCols !== this.cols || nextRows !== this.rows) {
      this.reallocateGrid(nextCols, nextRows);
    }
  }

  private reallocateGrid(newCols: number, newRows: number): void {
    const oldCols = this.cols;
    const oldRows = this.rows;
    const oldAlive = this.alive;
    const oldAge = this.age;
    const oldTrail = this.trail;
    const oldHue = this.hue;

    const total = newCols * newRows;
    this.cols = newCols;
    this.rows = newRows;

    this.alive = new Uint8Array(total);
    this.nextAlive = new Uint8Array(total);
    this.age = new Uint16Array(total);
    this.trail = new Float32Array(total);
    this.hue = new Float32Array(total);
    this.nextHue = new Float32Array(total);

    if (oldCols > 0 && oldRows > 0) {
      const copyCols = Math.min(oldCols, newCols);
      const copyRows = Math.min(oldRows, newRows);
      for (let y = 0; y < copyRows; y++) {
        for (let x = 0; x < copyCols; x++) {
          const oldIdx = y * oldCols + x;
          const newIdx = y * newCols + x;
          this.alive[newIdx] = oldAlive[oldIdx];
          this.age[newIdx] = oldAge[oldIdx];
          this.trail[newIdx] = oldTrail[oldIdx];
          this.hue[newIdx] = oldHue[oldIdx];
        }
      }
    }
  }

  private clearGrid(): void {
    this.alive.fill(0);
    this.nextAlive.fill(0);
    this.age.fill(0);
    this.trail.fill(0);
    this.draw();
  }

  private seedEcosystem(density: number): void {
    this.clearGrid();
    const cols = this.cols;
    const rows = this.rows;
    if (cols === 0 || rows === 0) return;

    const clusterCount = Math.max(12, Math.round((cols * rows * density) / 48));
    for (let c = 0; c < clusterCount; c++) {
      const cx = Math.floor(Math.random() * cols);
      const cy = Math.floor(Math.random() * rows);
      const clusterHue = (c / clusterCount + Math.random() * 0.12) % 1;

      if (c % 3 === 0) {
        this.spawnPattern(cx, cy, 'glider', clusterHue);
      } else {
        const radius = 2 + Math.floor(Math.random() * 3);
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (Math.random() < 0.42) {
              const x = (cx + dx + cols) % cols;
              const y = (cy + dy + rows) % rows;
              const idx = y * cols + x;
              this.alive[idx] = 1;
              this.age[idx] = 1;
              this.trail[idx] = 0.85;
              this.hue[idx] =
                (clusterHue + (Math.random() - 0.5) * 0.08 + 1) % 1;
            }
          }
        }
      }
    }
  }

  private spawnPattern(
    cx: number,
    cy: number,
    kind: 'glider' | 'r-pentomino',
    baseHue: number
  ): void {
    const cols = this.cols;
    const rows = this.rows;
    if (cols === 0 || rows === 0) return;

    const coords =
      kind === 'glider'
        ? GLIDERS[Math.floor(Math.random() * GLIDERS.length)]
        : R_PENTOMINO;

    for (const [dx, dy] of coords) {
      const x = (((cx + dx) % cols) + cols) % cols;
      const y = (((cy + dy) % rows) + rows) % rows;
      const idx = y * cols + x;
      this.alive[idx] = 1;
      this.age[idx] = 1;
      this.trail[idx] = 1;
      this.hue[idx] = (baseHue + Math.random() * 0.07) % 1;
    }
  }

  private paintBrush(gx: number, gy: number, baseHue: number): void {
    const cols = this.cols;
    const rows = this.rows;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 1 && Math.random() > 0.35) continue;
        const x = (((gx + dx) % cols) + cols) % cols;
        const y = (((gy + dy) % rows) + rows) % rows;
        const idx = y * cols + x;
        if (!this.alive[idx]) {
          this.alive[idx] = 1;
          this.age[idx] = 1;
          this.trail[idx] = 0.95;
          this.hue[idx] = (baseHue + (Math.random() - 0.5) * 0.06 + 1) % 1;
        }
      }
    }
  }

  private stepGeneration(): void {
    const cols = this.cols;
    const rows = this.rows;
    if (cols === 0 || rows === 0) return;

    const alive = this.alive;
    const nextAlive = this.nextAlive;
    const hue = this.hue;
    const nextHue = this.nextHue;
    const age = this.age;

    let liveCount = 0;

    for (let y = 0; y < rows; y++) {
      const yUp = (y - 1 + rows) % rows;
      const yDown = (y + 1) % rows;
      const rowOffset = y * cols;
      const upOffset = yUp * cols;
      const downOffset = yDown * cols;

      for (let x = 0; x < cols; x++) {
        const xLeft = (x - 1 + cols) % cols;
        const xRight = (x + 1) % cols;

        const n0 = upOffset + xLeft;
        const n1 = upOffset + x;
        const n2 = upOffset + xRight;
        const n3 = rowOffset + xLeft;
        const n4 = rowOffset + xRight;
        const n5 = downOffset + xLeft;
        const n6 = downOffset + x;
        const n7 = downOffset + xRight;

        const neighbors =
          alive[n0] +
          alive[n1] +
          alive[n2] +
          alive[n3] +
          alive[n4] +
          alive[n5] +
          alive[n6] +
          alive[n7];

        const idx = rowOffset + x;
        const isAlive = alive[idx] === 1;

        if (isAlive) {
          if (neighbors === 2 || neighbors === 3) {
            nextAlive[idx] = 1;
            age[idx] = Math.min(age[idx] + 1, 200);
            nextHue[idx] = (hue[idx] + 0.004) % 1;
            liveCount++;
          } else {
            nextAlive[idx] = 0;
            age[idx] = 0;
            nextHue[idx] = hue[idx];
          }
        } else {
          if (neighbors === 3) {
            nextAlive[idx] = 1;
            age[idx] = 1;
            let sinSum = 0;
            let cosSum = 0;
            const nIndices = [n0, n1, n2, n3, n4, n5, n6, n7];
            for (let k = 0; k < 8; k++) {
              const ni = nIndices[k];
              if (alive[ni]) {
                const rad = hue[ni] * Math.PI * 2;
                sinSum += Math.sin(rad);
                cosSum += Math.cos(rad);
              }
            }
            const avg = Math.atan2(sinSum, cosSum) / (Math.PI * 2);
            nextHue[idx] = (avg + 1 + 0.008) % 1;
            liveCount++;
          } else {
            nextAlive[idx] = 0;
            nextHue[idx] = hue[idx];
          }
        }
      }
    }

    this.alive = nextAlive;
    this.nextAlive = alive;
    this.hue = nextHue;
    this.nextHue = hue;

    if (liveCount < cols * rows * 0.015) {
      const rx = Math.floor(Math.random() * cols);
      const ry = Math.floor(Math.random() * rows);
      this.spawnPattern(rx, ry, 'glider', Math.random());
    }
  }

  private updateVisualTrails(dt: number): void {
    const total = this.cols * this.rows;
    const alive = this.alive;
    const trail = this.trail;
    const rise = Math.min(1, dt * 11);
    const decay = Math.pow(0.18, dt);

    for (let i = 0; i < total; i++) {
      if (alive[i]) {
        trail[i] += (1 - trail[i]) * rise;
      } else if (trail[i] > 0.004) {
        trail[i] *= decay;
      } else {
        trail[i] = 0;
      }
    }
  }

  private samplePalette(
    t: number,
    palette: readonly PaletteStop[]
  ): PaletteStop {
    const len = palette.length;
    const scaled = (((t % 1) + 1) % 1) * len;
    const i0 = Math.floor(scaled) % len;
    const i1 = (i0 + 1) % len;
    const f = scaled - Math.floor(scaled);
    const a = palette[i0];
    const b = palette[i1];
    return {
      r: Math.round(a.r + (b.r - a.r) * f),
      g: Math.round(a.g + (b.g - a.g) * f),
      b: Math.round(a.b + (b.b - a.b) * f),
    };
  }

  private draw(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const isLight = this.theme() === 'light';
    const w = this.width;
    const h = this.height;

    ctx.fillStyle = isLight ? '#f4f1ea' : '#06060b';
    ctx.fillRect(0, 0, w, h);

    const grad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      Math.min(w, h) * 0.08,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    if (isLight) {
      grad.addColorStop(0, 'rgba(252, 250, 245, 0.72)');
      grad.addColorStop(1, 'rgba(235, 229, 218, 0.45)');
    } else {
      grad.addColorStop(0, 'rgba(14, 14, 24, 0.35)');
      grad.addColorStop(1, 'rgba(4, 4, 8, 0.85)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const palette = isLight ? LIGHT_PALETTE : DARK_PALETTE;
    const cols = this.cols;
    const rows = this.rows;
    const cs = this.cellSize;

    const alive = this.alive;
    const trail = this.trail;
    const hue = this.hue;
    const age = this.age;

    // Sharp square cells with zero border radius and zero gap
    for (let y = 0; y < rows; y++) {
      const py = y * cs;
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        const tr = trail[idx];
        if (tr <= 0.02) continue;

        const isAlive = alive[idx] === 1;
        const ageFactor = Math.min(1, age[idx] / 18);
        const col = this.samplePalette(hue[idx] + ageFactor * 0.08, palette);

        let alpha: number;
        if (isLight) {
          alpha = isAlive ? 0.14 + tr * 0.16 : tr * 0.12;
        } else {
          alpha = isAlive ? 0.24 + tr * 0.34 : tr * 0.18;
        }

        const px = x * cs;
        ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${alpha.toFixed(3)})`;
        ctx.fillRect(px, py, cs, cs);
      }
    }

    // Optional grid hairlines (enabled on article view only)
    if (this.showGrid()) {
      ctx.strokeStyle = isLight
        ? 'rgba(30, 28, 24, 0.045)'
        : 'rgba(255, 255, 255, 0.032)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= cols; x++) {
        const px = x * cs + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
      }
      for (let y = 0; y <= rows; y++) {
        const py = y * cs + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
      }
      ctx.stroke();
    }
  }
}
