import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import {
  Article,
  ArticleMeta,
  SaveArticlePayload,
} from '../../../interfaces/article';
import { parseMarkdownFile } from '../utils/markdown-parser';

const FALLBACK_ASSETS: readonly string[] = [
  '/images/_blog/concept.jpg',
  '/images/_blog/games_a.jpg',
  '/images/_blog/games_b.jpg',
  '/images/_blog/prepro-1.jpg',
  '/images/_blog/test.jpg',
  '/images/que-bailen-los-gusanos-cover.webp',
  '/images/arinu.webp',
  '/images/figmea.webp',
  '/images/wizard.jpg',
];

@Injectable({
  providedIn: 'root',
})
export class MarkdownPostsService {
  private readonly http = inject(HttpClient);

  listPosts(): Observable<ArticleMeta[]> {
    return this.http.get<ArticleMeta[]>('/api/posts').pipe(
      catchError(() =>
        this.http.get<ArticleMeta[]>('/posts/manifest.json').pipe(
          map((items) =>
            [...items].sort(
              (a, b) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime()
            )
          )
        )
      )
    );
  }

  getPostBySlug(slug: string): Observable<Article> {
    const safeSlug = encodeURIComponent(slug);
    return this.http.get<Article>(`/api/posts/${safeSlug}`).pipe(
      catchError(() =>
        this.http
          .get(`/posts/${safeSlug}.md`, { responseType: 'text' })
          .pipe(map((raw) => parseMarkdownFile(raw, slug)))
      )
    );
  }

  savePost(
    payload: SaveArticlePayload,
    originalSlug?: string | null
  ): Observable<Article> {
    if (originalSlug) {
      return this.http.put<Article>(
        `/api/posts/${encodeURIComponent(originalSlug)}`,
        payload
      );
    }
    return this.http.post<Article>('/api/posts', payload);
  }

  deletePost(slug: string): Observable<{ deleted: boolean; slug: string }> {
    return this.http.delete<{ deleted: boolean; slug: string }>(
      `/api/posts/${encodeURIComponent(slug)}`
    );
  }

  listAssets(): Observable<readonly string[]> {
    return this.http
      .get<string[]>('/api/assets')
      .pipe(catchError(() => of(FALLBACK_ASSETS)));
  }

  uploadImage(filename: string, dataUrl: string): Observable<{ url: string }> {
    return this.http.post<{ url: string }>('/api/upload', {
      filename,
      dataUrl,
    });
  }
}
