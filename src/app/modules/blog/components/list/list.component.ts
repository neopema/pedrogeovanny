import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { FooterComponent } from '../../../../components/global/footer/footer.component';
import { HeaderComponent } from '../../../../components/global/header/header.component';
import { LifeBgComponent } from '../../../../components/global/life-bg/life-bg.component';
import { LifeControlsComponent } from '../../../../components/global/life-controls/life-controls.component';
import { ArticleMeta } from '../../../../interfaces/article';
import { MarkdownPostsService } from '../../services/markdown-posts';

@Component({
  selector: 'app-list',
  imports: [
    RouterLink,
    HeaderComponent,
    FooterComponent,
    LifeBgComponent,
    LifeControlsComponent,
  ],
  templateUrl: './list.component.html',
  styleUrl: './list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListComponent implements OnInit {
  private readonly postsService = inject(MarkdownPostsService);

  readonly articles = signal<readonly ArticleMeta[]>([]);
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);

  readonly activeTag = signal<string>('all');

  readonly lifePaused = signal<boolean>(false);
  readonly lifeReseed = signal<number>(0);
  readonly lifeClear = signal<number>(0);

  readonly availableTags = computed<readonly string[]>(() => {
    const tagSet = new Set<string>();
    for (const post of this.articles()) {
      for (const tag of post.tags || []) {
        if (tag.trim()) tagSet.add(tag.trim());
      }
    }
    return [...tagSet];
  });

  readonly filteredArticles = computed<readonly ArticleMeta[]>(() => {
    const tag = this.activeTag();
    if (tag === 'all') return this.articles();

    return this.articles().filter((post) =>
      (post.tags || []).some((t) => t.toLowerCase() === tag.toLowerCase())
    );
  });

  readonly featuredArticle = computed<ArticleMeta | null>(() => {
    const list = this.filteredArticles();
    if (list.length === 0 || this.activeTag() !== 'all') {
      return null;
    }
    return list[0];
  });

  readonly gridArticles = computed<readonly ArticleMeta[]>(() => {
    const list = this.filteredArticles();
    if (this.featuredArticle()) {
      return list.slice(1);
    }
    return list;
  });

  ngOnInit(): void {
    this.loadPosts();
  }

  loadPosts(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.postsService.listPosts().subscribe({
      next: (data) => {
        this.articles.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error al cargar los artículos Markdown:', err);
        this.errorMessage.set('No se pudieron cargar las publicaciones.');
        this.loading.set(false);
      },
    });
  }

  selectTag(tag: string): void {
    this.activeTag.set(tag);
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
