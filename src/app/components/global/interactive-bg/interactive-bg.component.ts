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
  output,
} from '@angular/core';
import { BgEffectId } from '../../../config/page-backgrounds.config';
import {
  SHADERS_BY_EFFECT,
  VERTEX_SHADER_SRC,
} from './interactive-bg.shaders';

interface CompiledProgram {
  program: WebGLProgram;
  uniforms: {
    uTex: WebGLUniformLocation | null;
    uRes: WebGLUniformLocation | null;
    uTexRes: WebGLUniformLocation | null;
    uFocus: WebGLUniformLocation | null;
    uTime: WebGLUniformLocation | null;
    uPointer: WebGLUniformLocation | null;
    uPointerVel: WebGLUniformLocation | null;
    uEnergy: WebGLUniformLocation | null;
    uPulse: WebGLUniformLocation | null;
    uReduced: WebGLUniformLocation | null;
  };
}

@Component({
  selector: 'app-interactive-bg',
  template: `<canvas
    #bgCanvas
    class="interactive-bg-canvas"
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

      .interactive-bg-canvas {
        width: 100%;
        height: 100%;
        display: block;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InteractiveBgComponent implements AfterViewInit, OnDestroy {
  readonly effect = input.required<BgEffectId>();
  readonly imageSrc = input.required<string>();
  readonly thumbSrc = input<string | undefined>(undefined);
  readonly focus = input<readonly [number, number]>([0.5, 0.5]);

  readonly webglReady = output<boolean>();

  @ViewChild('bgCanvas', { static: true })
  private canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly ngZone = inject(NgZone);

  private gl: WebGL2RenderingContext | null = null;
  private activeProgram: CompiledProgram | null = null;
  private activeEffectId: BgEffectId | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private texture: WebGLTexture | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private destroyed = false;
  private isVisible = true;
  private viewInitialized = false;

  private texWidth = 1024;
  private texHeight = 1024;
  private loadedImageKey = '';
  private elapsed = 0;
  private lastTime = 0;

  private readonly pointer = {
    targetX: 0.45,
    targetY: 0.55,
    x: 0.45,
    y: 0.55,
    vx: 0,
    vy: 0,
    energy: 0,
    pulse: 0,
    lastActive: 0,
  };

  constructor() {
    effect(() => {
      const nextEffect = this.effect();
      const nextSrc = this.imageSrc();
      const nextThumb = this.thumbSrc();

      if (!this.viewInitialized || !this.gl || this.destroyed) {
        return;
      }

      this.ngZone.runOutsideAngular(() => {
        if (nextEffect !== this.activeEffectId) {
          this.compileActiveProgram(nextEffect);
        }
        const key = `${nextThumb ?? ''}|${nextSrc}`;
        if (key !== this.loadedImageKey) {
          this.loadedImageKey = key;
          this.loadTextureImages(nextSrc, nextThumb);
        }
      });
    });
  }

  private readonly onPointerMove = (e: PointerEvent) => {
    this.updatePointer(e.clientX, e.clientY, false);
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    this.updatePointer(e.clientX, e.clientY, true);
  };

  private readonly onDeviceOrientation = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return;
    const gx = Math.max(-30, Math.min(30, e.gamma)) / 60;
    const gy = Math.max(-30, Math.min(30, e.beta - 45)) / 60;
    this.pointer.targetX = 0.5 + gx * 0.7;
    this.pointer.targetY = 0.5 - gy * 0.7;
    this.pointer.lastActive = performance.now();
  };

  private readonly onVisibilityChange = () => {
    this.isVisible = !this.document.hidden;
    if (this.isVisible && this.gl && !this.destroyed && this.rafId === null) {
      this.lastTime = performance.now();
      this.rafId = window.requestAnimationFrame(this.renderFrame);
    } else if (!this.isVisible && this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  };

  private readonly renderFrame = (now: number) => {
    if (this.destroyed || !this.isVisible || !this.gl) {
      this.rafId = null;
      return;
    }

    const dt = Math.min((now - this.lastTime) * 0.001, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    const p = this.pointer;
    const idleMs = now - p.lastActive;
    const targetEnergy = idleMs < 2400 ? 1.0 : 0.0;
    p.energy += (targetEnergy - p.energy) * Math.min(1, dt * 2.5);
    p.pulse = Math.max(0, p.pulse - dt * 0.85);

    const autoX = 0.44 + Math.sin(this.elapsed * 0.38) * 0.16;
    const autoY = 0.54 + Math.cos(this.elapsed * 0.29) * 0.12;
    const aimX = p.targetX * p.energy + autoX * (1 - p.energy);
    const aimY = p.targetY * p.energy + autoY * (1 - p.energy);

    const prevX = p.x;
    const prevY = p.y;
    const smooth = Math.min(1, dt * 6.5);
    p.x += (aimX - p.x) * smooth;
    p.y += (aimY - p.y) * smooth;

    const instVx = (p.x - prevX) / Math.max(dt, 0.008);
    const instVy = (p.y - prevY) / Math.max(dt, 0.008);
    p.vx += (instVx - p.vx) * Math.min(1, dt * 8.0);
    p.vy += (instVy - p.vy) * Math.min(1, dt * 8.0);

    const gl = this.gl;
    const active = this.activeProgram;
    if (active && this.texture) {
      gl.useProgram(active.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);

      const canvas = this.canvasRef.nativeElement;
      const u = active.uniforms;
      const [fx, fy] = this.focus();
      gl.uniform1i(u.uTex, 0);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform2f(u.uTexRes, this.texWidth, this.texHeight);
      gl.uniform2f(u.uFocus, fx, fy);
      gl.uniform1f(u.uTime, this.elapsed);
      gl.uniform2f(u.uPointer, p.x, p.y);
      gl.uniform2f(
        u.uPointerVel,
        Math.max(-1.2, Math.min(1.2, p.vx * 0.35)),
        Math.max(-1.2, Math.min(1.2, p.vy * 0.35))
      );
      gl.uniform1f(u.uEnergy, p.energy);
      gl.uniform1f(u.uPulse, p.pulse);
      // Motion Full across all experiences as requested
      gl.uniform1f(u.uReduced, 0.0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    this.rafId = window.requestAnimationFrame(this.renderFrame);
  };

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      const ok = this.initWebGL();
      if (!ok) {
        this.ngZone.run(() => this.webglReady.emit(false));
        return;
      }

      this.viewInitialized = true;
      const initialEffect = this.effect();
      const compiledOk = this.compileActiveProgram(initialEffect);
      if (!compiledOk) {
        this.cleanupWebGL();
        this.ngZone.run(() => this.webglReady.emit(false));
        return;
      }

      this.ngZone.run(() => this.webglReady.emit(true));

      window.addEventListener('pointermove', this.onPointerMove, {
        passive: true,
      });
      window.addEventListener('pointerdown', this.onPointerDown, {
        passive: true,
      });
      window.addEventListener('deviceorientation', this.onDeviceOrientation, {
        passive: true,
      });
      this.document.addEventListener(
        'visibilitychange',
        this.onVisibilityChange
      );

      this.resizeCanvas();
      this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
      this.resizeObserver.observe(this.canvasRef.nativeElement);

      const initialSrc = this.imageSrc();
      const initialThumb = this.thumbSrc();
      this.loadedImageKey = `${initialThumb ?? ''}|${initialSrc}`;
      this.loadTextureImages(initialSrc, initialThumb);

      this.isVisible = !this.document.hidden;
      this.lastTime = performance.now();
      this.rafId = window.requestAnimationFrame(this.renderFrame);
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    this.document.removeEventListener(
      'visibilitychange',
      this.onVisibilityChange
    );

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.cleanupWebGL();
  }

  private cleanupWebGL(): void {
    if (!this.gl) return;
    if (this.activeProgram) {
      this.gl.deleteProgram(this.activeProgram.program);
      this.activeProgram = null;
    }
    if (this.texture) {
      this.gl.deleteTexture(this.texture);
      this.texture = null;
    }
    if (this.vao) {
      this.gl.deleteVertexArray(this.vao);
      this.vao = null;
    }
    this.gl = null;
  }

  private updatePointer(clientX: number, clientY: number, isTap: boolean): void {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.pointer.targetX = Math.max(0, Math.min(1, clientX / w));
    this.pointer.targetY = Math.max(0, Math.min(1, 1 - clientY / h));
    this.pointer.lastActive = performance.now();
    if (isTap) {
      this.pointer.pulse = 1.0;
    }
  }

  private resizeCanvas(): void {
    if (!this.gl) return;
    const canvas = this.canvasRef.nativeElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      this.gl.viewport(0, 0, width, height);
    }
  }

  private initWebGL(): boolean {
    const canvas = this.canvasRef.nativeElement;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });

    if (!gl) {
      return false;
    }

    const vao = gl.createVertexArray();
    const texture = gl.createTexture();
    if (!vao || !texture) {
      if (vao) gl.deleteVertexArray(vao);
      if (texture) gl.deleteTexture(texture);
      return false;
    }

    gl.bindVertexArray(vao);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([10, 10, 14, 255])
    );

    this.gl = gl;
    this.vao = vao;
    this.texture = texture;
    return true;
  }

  private compileActiveProgram(effectId: BgEffectId): boolean {
    if (!this.gl) return false;
    const fragSrc = SHADERS_BY_EFFECT[effectId];
    const next = this.buildProgram(this.gl, VERTEX_SHADER_SRC, fragSrc);
    if (!next) return false;

    if (this.activeProgram) {
      this.gl.deleteProgram(this.activeProgram.program);
    }
    this.activeProgram = next;
    this.activeEffectId = effectId;
    return true;
  }

  private buildProgram(
    gl: WebGL2RenderingContext,
    vertSrc: string,
    fragSrc: string
  ): CompiledProgram | null {
    const vs = this.compileShader(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return null;

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return null;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(
        '[InteractiveBg] Program link error:',
        gl.getProgramInfoLog(program)
      );
      gl.deleteProgram(program);
      return null;
    }

    return {
      program,
      uniforms: {
        uTex: gl.getUniformLocation(program, 'uTex'),
        uRes: gl.getUniformLocation(program, 'uRes'),
        uTexRes: gl.getUniformLocation(program, 'uTexRes'),
        uFocus: gl.getUniformLocation(program, 'uFocus'),
        uTime: gl.getUniformLocation(program, 'uTime'),
        uPointer: gl.getUniformLocation(program, 'uPointer'),
        uPointerVel: gl.getUniformLocation(program, 'uPointerVel'),
        uEnergy: gl.getUniformLocation(program, 'uEnergy'),
        uPulse: gl.getUniformLocation(program, 'uPulse'),
        uReduced: gl.getUniformLocation(program, 'uReduced'),
      },
    };
  }

  private compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    source: string
  ): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(
        '[InteractiveBg] Shader compile error:',
        gl.getShaderInfoLog(shader)
      );
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private normalizeImageUrl(src: string): string {
    if (
      src.startsWith('/') ||
      src.startsWith('http://') ||
      src.startsWith('https://') ||
      src.startsWith('data:') ||
      src.startsWith('blob:')
    ) {
      return src;
    }
    return `/${src}`;
  }

  private loadTextureImages(imageSrc: string, thumbSrc?: string): void {
    const activeKey = this.loadedImageKey;
    let fullLoaded = false;
    let thumbLoaded = false;
    const resolvedFullSrc = this.normalizeImageUrl(imageSrc);
    const resolvedThumbSrc = thumbSrc
      ? this.normalizeImageUrl(thumbSrc)
      : undefined;

    const upload = (img: HTMLImageElement) => {
      if (
        this.destroyed ||
        !this.gl ||
        !this.texture ||
        activeKey !== this.loadedImageKey
      ) {
        return;
      }

      const gl = this.gl;
      const natW = img.naturalWidth || 1024;
      const natH = img.naturalHeight || 1024;
      const maxTexSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096;

      let source: TexImageSource = img;
      let uploadW = natW;
      let uploadH = natH;

      // Safely fit oversized (e.g. 8K+) images inside the GPU's MAX_TEXTURE_SIZE
      if (natW > maxTexSize || natH > maxTexSize) {
        const scale = Math.min(maxTexSize / natW, maxTexSize / natH);
        uploadW = Math.max(1, Math.floor(natW * scale));
        uploadH = Math.max(1, Math.floor(natH * scale));
        const offscreen = this.document.createElement('canvas');
        offscreen.width = uploadW;
        offscreen.height = uploadH;
        const ctx = offscreen.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, uploadW, uploadH);
          source = offscreen;
        }
      }

      this.texWidth = uploadW;
      this.texHeight = uploadH;

      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source
      );
      gl.generateMipmap(gl.TEXTURE_2D);
    };

    if (resolvedThumbSrc) {
      const thumb = new Image();
      thumb.crossOrigin = 'anonymous';
      thumb.decoding = 'async';
      thumb.onload = () => {
        if (!fullLoaded) {
          thumbLoaded = true;
          upload(thumb);
        }
      };
      thumb.src = resolvedThumbSrc;
    }

    const full = new Image();
    full.crossOrigin = 'anonymous';
    full.decoding = 'async';
    full.onload = () => {
      fullLoaded = true;
      this.canvasRef.nativeElement.style.display = '';
      upload(full);
    };
    full.onerror = () => {
      console.error(
        '[InteractiveBg] Failed to load background texture:',
        resolvedFullSrc
      );
      if (!thumbLoaded && !this.destroyed && activeKey === this.loadedImageKey) {
        this.canvasRef.nativeElement.style.display = 'none';
        this.ngZone.run(() => this.webglReady.emit(false));
      }
    };
    full.src = resolvedFullSrc;
  }
}
