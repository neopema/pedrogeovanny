import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-life-controls',
  template: `
    <div
      class="life-dock"
      [class.dock-light]="theme() === 'light'"
      role="toolbar"
      aria-label="Controles del fondo y lectura"
    >
      @if (showReadingControls()) {
      <div class="dock-group">
        <button
          type="button"
          class="dock-btn"
          (click)="toggleTheme.emit()"
          [attr.aria-label]="
            theme() === 'light' ? 'Cambiar a modo nocturno' : 'Cambiar a modo papel'
          "
          [title]="theme() === 'light' ? 'Modo nocturno' : 'Modo papel'"
        >
          @if (theme() === 'light') {
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
          } @else {
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path
              d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
            />
          </svg>
          }
        </button>

        <button
          type="button"
          class="dock-btn"
          (click)="fontDecrease.emit()"
          aria-label="Reducir tamaño de texto"
          title="Reducir texto"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 18L9 6l5 12M6 14h6M16 12h5" />
          </svg>
        </button>

        <button
          type="button"
          class="dock-btn"
          (click)="fontIncrease.emit()"
          aria-label="Aumentar tamaño de texto"
          title="Aumentar texto"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 18L8 6l5 12M5 14h6M18 9v6M15 12h6" />
          </svg>
        </button>
      </div>
      }

      <div class="dock-group">
        <button
          type="button"
          class="dock-btn"
          (click)="togglePause.emit()"
          [attr.aria-label]="paused() ? 'Reanudar simulación' : 'Pausar simulación'"
          [title]="paused() ? 'Reanudar fondo' : 'Pausar fondo'"
        >
          @if (paused()) {
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <polygon points="7 5 19 12 7 19 7 5" />
          </svg>
          } @else {
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <line x1="8" y1="5" x2="8" y2="19" />
            <line x1="16" y1="5" x2="16" y2="19" />
          </svg>
          }
        </button>

        <button
          type="button"
          class="dock-btn"
          (click)="reseed.emit()"
          aria-label="Generar nueva semilla"
          title="Nueva semilla"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="4" width="4" height="4" />
            <rect x="16" y="4" width="4" height="4" />
            <rect x="10" y="10" width="4" height="4" />
            <rect x="4" y="16" width="4" height="4" />
            <rect x="16" y="16" width="4" height="4" />
          </svg>
        </button>

        <button
          type="button"
          class="dock-btn"
          (click)="clear.emit()"
          aria-label="Limpiar fondo"
          title="Limpiar fondo"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <line x1="6" y1="6" x2="18" y2="18" />
            <line x1="18" y1="6" x2="6" y2="18" />
          </svg>
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      .life-dock {
        --dock-bg: rgba(8, 8, 14, 0.78);
        --dock-fg: #ffffff;
        --dock-border: rgba(255, 255, 255, 0.16);
        --dock-hover-bg: #ffffff;
        --dock-hover-fg: #07070b;

        position: fixed;
        top: 0.9rem;
        right: 0.9rem;
        z-index: 45;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 0.3rem;
      }

      .life-dock.dock-light {
        --dock-bg: rgba(251, 249, 244, 0.86);
        --dock-fg: #18181b;
        --dock-border: rgba(24, 24, 27, 0.18);
        --dock-hover-bg: #18181b;
        --dock-hover-fg: #ffffff;
      }

      .dock-group {
        display: flex;
        gap: 0.25rem;
      }

      .dock-btn {
        appearance: none;
        width: 2.35rem;
        height: 2.35rem;
        padding: 0;
        margin: 0;
        border-radius: 0;
        border: 1px solid var(--dock-border);
        background: var(--dock-bg);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        color: var(--dock-fg);
        display: grid;
        place-items: center;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease,
          border-color 0.15s ease;
      }

      .dock-btn svg {
        width: 1.05rem;
        height: 1.05rem;
        stroke: var(--dock-fg);
        fill: none;
        stroke-width: 1.9;
        stroke-linecap: square;
        stroke-linejoin: miter;
        color: var(--dock-fg);
        display: block;
      }

      .dock-btn svg * {
        color: inherit;
        stroke: inherit;
      }

      .dock-btn:hover,
      .dock-btn:focus-visible {
        background: var(--dock-hover-bg);
        color: var(--dock-hover-fg);
        border-color: var(--dock-hover-bg);
        outline: none;
      }

      .dock-btn:hover svg,
      .dock-btn:focus-visible svg {
        color: var(--dock-hover-fg);
        stroke: var(--dock-hover-fg);
      }

      @media (width >= 640px) {
        .life-dock {
          flex-direction: row;
          align-items: center;
          gap: 0.35rem;
        }
      }

      @media (width >= 1024px) {
        .life-dock {
          top: 1.1rem;
          right: 1.4rem;
        }

        .dock-btn {
          width: 2rem;
          height: 2rem;
        }

        .dock-btn svg {
          width: 0.92rem;
          height: 0.92rem;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LifeControlsComponent {
  readonly theme = input<'dark' | 'light'>('dark');
  readonly paused = input<boolean>(false);
  readonly showReadingControls = input<boolean>(false);

  readonly togglePause = output<void>();
  readonly reseed = output<void>();
  readonly clear = output<void>();
  readonly toggleTheme = output<void>();
  readonly fontDecrease = output<void>();
  readonly fontIncrease = output<void>();
}
