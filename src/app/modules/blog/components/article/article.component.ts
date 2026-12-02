import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FooterComponent } from '../../../../components/global/footer/footer.component';
import { HeaderComponent } from '../../../../components/global/header/header.component';
import { LifeBgComponent } from '../../../../components/global/life-bg/life-bg.component';
import { LifeControlsComponent } from '../../../../components/global/life-controls/life-controls.component';
import { Article, ArticleMeta } from '../../../../interfaces/article';
import { MarkdownPostsService } from '../../services/markdown-posts';
import { TocHeading } from '../../utils/markdown-parser';
import {
  FormatterComponent,
  ZoomImagePayload,
} from '../formatter/formatter.component';

@Component({
  selector: 'app-article',
  imports: [
    RouterLink,
    HeaderComponent,
    FooterComponent,
    FormatterComponent,
    LifeBgComponent,
    LifeControlsComponent,
  ],
  templateUrl: './article.component.html',
  styleUrl: './article.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:keydown.escape)': 'closeLightbox()',
  },
})
export class ArticleComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly postsService = inject(MarkdownPostsService);
  private readonly titleService = inject(Title);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);

  @ViewChild('articleShell')
  private shellRef?: ElementRef<HTMLDivElement>;

  readonly article = signal<Article | null>(null);
  readonly loading = signal<boolean>(true);
  readonly notFound = signal<boolean>(false);
  readonly allPosts = signal<readonly ArticleMeta[]>([]);

  readonly headings = signal<TocHeading[]>([]);
  readonly wordCount = signal<number>(0);
  readonly readTime = signal<number>(1);
  readonly readProgress = signal<number>(0);

  readonly readingTheme = signal<'light' | 'dark'>('light');
  readonly fontSizeRem = signal<number>(1);
  readonly lifePaused = signal<boolean>(false);
  readonly lifeReseed = signal<number>(0);
  readonly lifeClear = signal<number>(0);
  readonly mobileTocOpen = signal<boolean>(false);
  readonly lightboxImage = signal<ZoomImagePayload | null>(null);

  readonly formattedDate = computed<string>(() => {
    const art = this.article();
    if (!art) return '';
    return this.formatDate(art.createdAt);
  });

  readonly adjacentPosts = computed<{
    prev: ArticleMeta | null;
    next: ArticleMeta | null;
  }>(() => {
    const current = this.article();
    const list = this.allPosts();
    if (!current || list.length === 0) return { prev: null, next: null };
    const idx = list.findIndex((p) => p.slug === current.slug);
    if (idx === -1) return { prev: null, next: null };
    return {
      prev: idx > 0 ? list[idx - 1] : null,
      next: idx < list.length - 1 ? list[idx + 1] : null,
    };
  });

  ngOnInit(): void {
    this.postsService.listPosts().subscribe({
      next: (list) => this.allPosts.set(list),
      error: () => {},
    });

    this.route.paramMap.subscribe((params) => {
      const slug = params.get('slug');
      if (!slug) {
        this.loading.set(false);
        this.notFound.set(true);
        return;
      }

      this.loading.set(true);
      this.notFound.set(false);
      this.readProgress.set(0);

      this.postsService.getPostBySlug(slug).subscribe({
        next: (data) => {
          this.article.set(data);
          this.readTime.set(data.readTime);
          this.loading.set(false);
          this.titleService.setTitle(`pedro geovanny | ${data.title}`);
          if (
            isPlatformBrowser(this.platformId) &&
            this.shellRef?.nativeElement
          ) {
            this.shellRef.nativeElement.scrollTo({ top: 0 });
          }
        },
        error: () => {
          this.article.set(null);
          this.loading.set(false);
          this.notFound.set(true);
        },
      });
    });
  }

  onScroll(): void {
    const el = this.shellRef?.nativeElement;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      this.readProgress.set(100);
      return;
    }
    const pct = Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100));
    this.readProgress.set(Math.round(pct));
  }

  onHeadingsChange(list: TocHeading[]): void {
    this.headings.set(list);
  }

  onMetricsChange(metrics: { wordCount: number; readTime: number }): void {
    this.wordCount.set(metrics.wordCount);
    this.readTime.set(metrics.readTime);
  }

  toggleTheme(): void {
    this.readingTheme.update((t) => (t === 'light' ? 'dark' : 'light'));
  }

  adjustFontSize(delta: number): void {
    this.fontSizeRem.update((val) => {
      const next = Number((val + delta).toFixed(2));
      return Math.min(1.22, Math.max(0.88, next));
    });
  }

  toggleLife(): void {
    this.lifePaused.update((v) => !v);
  }

  reseedLife(): void {
    this.lifeReseed.update((v) => v + 1);
  }

  clearLife(): void {
    this.lifeClear.update((v) => v + 1);
  }

  toggleMobileToc(): void {
    this.mobileTocOpen.update((v) => !v);
  }

  scrollToHeading(id: string): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const target = this.document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.mobileTocOpen.set(false);
    }
  }

  openLightbox(payload: ZoomImagePayload): void {
    this.lightboxImage.set(payload);
  }

  closeLightbox(): void {
    if (this.lightboxImage()) {
      this.lightboxImage.set(null);
    }
  }

  onLightboxBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeLightbox();
    }
  }

  formatDate(fechaISO: string): string {
    const meses = [
      'enero',
      'febrero',
      'marzo',
      'abril',
      'mayo',
      'junio',
      'julio',
      'agosto',
      'septiembre',
      'octubre',
      'noviembre',
      'diciembre',
    ];
    const fecha = new Date(fechaISO);
    if (Number.isNaN(fecha.getTime())) return '';
    return `${fecha.getDate()} de ${meses[fecha.getMonth()]} de ${fecha.getFullYear()}`;
  }
}
