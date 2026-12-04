import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PAGE_BACKGROUNDS } from '../../config/page-backgrounds.config';
import { ArticleMeta } from '../../interfaces/article';
import { MarkdownPostsService } from '../../modules/blog/services/markdown-posts';
import { InteractiveBgComponent } from '../global/interactive-bg/interactive-bg.component';

interface LinkDestination {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  readonly route: string;
  readonly previewImage: string;
  readonly accent: string;
}

@Component({
  selector: 'app-linktree',
  imports: [RouterLink, InteractiveBgComponent],
  templateUrl: './linktree.component.html',
  styleUrl: './linktree.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinktreeComponent implements OnInit, OnDestroy {
  private readonly postsService = inject(MarkdownPostsService);

  readonly bg = PAGE_BACKGROUNDS.linktree;
  readonly webglReady = signal<boolean>(false);

  readonly latestPost = signal<ArticleMeta | null>(null);
  readonly loadingPost = signal<boolean>(true);
  readonly postCoverFailed = signal<boolean>(false);

  readonly activeLinkId = signal<string | null>(null);
  readonly copiedEmail = signal<boolean>(false);

  readonly emailAddress = 'hello@pedrogeovanny.com';
  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;

  readonly destinations: readonly LinkDestination[] = [
    {
      id: 'web',
      label: 'sitio web',
      hint: 'portafolio principal y experiencias interactivas',
      route: '/',
      previewImage: '/images/shot.webp',
      accent: '#fcf259',
    },
    {
      id: 'blog',
      label: 'blog',
      hint: 'ensayos sobre shaders, código y procesos creativos',
      route: '/blog',
      previewImage: '/images/shot_b.webp',
      accent: '#c5172e',
    },
    {
      id: 'music',
      label: 'música · demus',
      hint: 'discografía, textura sonora y lanzamientos',
      route: '/music',
      previewImage: '/images/que-bailen-los-gusanos-cover.webp',
      accent: '#ffa55d',
    },
    {
      id: 'games',
      label: 'juegos · arinu',
      hint: 'figmea y desarrollo independiente',
      route: '/games',
      previewImage: '/images/games.webp',
      accent: '#91ff14',
    },
    {
      id: 'archive',
      label: 'archivo',
      hint: 'galería visual, bocetos y experimentos',
      route: '/archive',
      previewImage: '/images/gallery.webp',
      accent: '#85193c',
    },
  ];

  readonly postCoverUrl = computed<string>(() => {
    if (this.postCoverFailed()) {
      return '/images/gallery-mobile.webp';
    }
    const img = this.latestPost()?.image?.trim();
    return img ? img : '/images/gallery-mobile.webp';
  });

  readonly postAccent = computed<string>(() => {
    return this.latestPost()?.accent?.trim() || '#c5172e';
  });

  ngOnInit(): void {
    this.postsService.listPosts().subscribe({
      next: (posts) => {
        this.latestPost.set(posts[0] ?? null);
        this.loadingPost.set(false);
      },
      error: () => {
        this.latestPost.set(null);
        this.loadingPost.set(false);
      },
    });
  }

  ngOnDestroy(): void {
    if (this.copyResetTimer !== null) {
      clearTimeout(this.copyResetTimer);
      this.copyResetTimer = null;
    }
  }

  onCardPointerMove(event: PointerEvent): void {
    const el = event.currentTarget as HTMLElement | null;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
  }

  setActiveLink(id: string | null): void {
    this.activeLinkId.set(id);
  }

  onPostCoverError(): void {
    this.postCoverFailed.set(true);
  }

  async copyEmail(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.emailAddress);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = this.emailAddress;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    this.copiedEmail.set(true);
    if (this.copyResetTimer !== null) {
      clearTimeout(this.copyResetTimer);
    }
    this.copyResetTimer = setTimeout(() => {
      this.copiedEmail.set(false);
      this.copyResetTimer = null;
    }, 2000);
  }

  formatShortDate(iso: string): string {
    const months = [
      'ene',
      'feb',
      'mar',
      'abr',
      'may',
      'jun',
      'jul',
      'ago',
      'sep',
      'oct',
      'nov',
      'dic',
    ];
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }
}
