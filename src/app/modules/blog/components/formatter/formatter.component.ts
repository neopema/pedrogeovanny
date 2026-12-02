import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { TocHeading, renderRichMarkdown } from '../../utils/markdown-parser';

export interface ZoomImagePayload {
  src: string;
  alt: string;
  caption?: string;
}

@Component({
  selector: 'app-formatter',
  imports: [],
  templateUrl: './formatter.component.html',
  styleUrl: './formatter.component.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormatterComponent {
  readonly content = input<string>('');
  readonly theme = input<'light' | 'dark'>('light');
  readonly accent = input<string>('#c5172e');

  readonly headingsChange = output<TocHeading[]>();
  readonly metricsChange = output<{ wordCount: number; readTime: number }>();
  readonly imageZoom = output<ZoomImagePayload>();

  private readonly sanitizer = inject(DomSanitizer);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly compiled = computed(() => renderRichMarkdown(this.content()));

  readonly safeHtml = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(this.compiled().html)
  );

  constructor() {
    effect(() => {
      const result = this.compiled();
      this.headingsChange.emit(result.headings);
      this.metricsChange.emit({
        wordCount: result.wordCount,
        readTime: result.readTime,
      });
    });
  }

  onProseClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const copyBtn = target.closest('.md-copy-btn') as HTMLButtonElement | null;
    if (copyBtn) {
      const codeEl = copyBtn
        .closest('.md-code-wrap')
        ?.querySelector('pre code');
      const codeText = codeEl?.textContent ?? '';
      if (
        isPlatformBrowser(this.platformId) &&
        navigator.clipboard &&
        codeText
      ) {
        navigator.clipboard.writeText(codeText).then(() => {
          copyBtn.textContent = 'Copiado';
          setTimeout(() => {
            copyBtn.textContent = 'Copiar';
          }, 1500);
        });
      }
      return;
    }

    const img = target.closest(
      'img[data-zoomable="true"]'
    ) as HTMLImageElement | null;
    if (img) {
      const figcaption = img.closest('figure')?.querySelector('figcaption');
      this.imageZoom.emit({
        src: img.currentSrc || img.src,
        alt: img.alt || 'Imagen del artículo',
        caption: figcaption?.textContent?.trim() || undefined,
      });
    }
  }
}
