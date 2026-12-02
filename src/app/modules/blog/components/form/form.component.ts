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
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FooterComponent } from '../../../../components/global/footer/footer.component';
import { HeaderComponent } from '../../../../components/global/header/header.component';
import { LifeBgComponent } from '../../../../components/global/life-bg/life-bg.component';
import { ArticleMeta, SaveArticlePayload } from '../../../../interfaces/article';
import {
  BLOG_ACCENT_PALETTE,
  BLOG_EDITOR_PASS,
} from '../../blog-editor.config';
import { MarkdownPostsService } from '../../services/markdown-posts';
import {
  estimateReadTime,
  serializeMarkdownFile,
  slugify,
} from '../../utils/markdown-parser';
import { FormatterComponent } from '../formatter/formatter.component';

type ActiveHelper = 'none' | 'image' | 'gallery' | 'video' | 'audio' | 'style' | 'cover';

@Component({
  selector: 'app-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    HeaderComponent,
    FooterComponent,
    LifeBgComponent,
    FormatterComponent,
  ],
  templateUrl: './form.component.html',
  styleUrl: './form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly postsService = inject(MarkdownPostsService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);

  @ViewChild('mdTextarea')
  private textareaRef?: ElementRef<HTMLTextAreaElement>;

  readonly master_password: string = BLOG_EDITOR_PASS;
  readonly authForm: FormGroup = this.fb.group({
    password: [''],
  });
  readonly unlocked = signal<boolean>(false);
  readonly authError = signal<boolean>(false);

  readonly accentPalette = BLOG_ACCENT_PALETTE;
  readonly isEditMode = signal<boolean>(false);
  readonly originalSlug = signal<string | null>(null);
  readonly createdAtIso = signal<string | undefined>(undefined);

  readonly existingPosts = signal<readonly ArticleMeta[]>([]);
  readonly projectAssets = signal<readonly string[]>([]);

  readonly viewMode = signal<'editor' | 'split' | 'preview'>('split');
  readonly previewTheme = signal<'light' | 'dark'>('light');
  readonly activeHelper = signal<ActiveHelper>('none');

  readonly saving = signal<boolean>(false);
  readonly uploading = signal<boolean>(false);
  readonly statusMessage = signal<{
    type: 'success' | 'error';
    text: string;
    slug?: string;
  } | null>(null);
  readonly confirmDeleteSlug = signal<string | null>(null);

  readonly liveContent = signal<string>('');
  readonly liveAccent = signal<string>('#c5172e');
  readonly liveTitle = signal<string>('');
  readonly liveSummary = signal<string>('');
  readonly liveImage = signal<string>('');

  readonly stats = computed(() => estimateReadTime(this.liveContent()));
  readonly pickerHex = computed(() => {
    const val = this.liveAccent().trim();
    return /^#[0-9a-fA-F]{6}$/.test(val) ? val : '#c5172e';
  });

  readonly articleForm: FormGroup = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(3)]],
    slug: [
      '',
      [
        Validators.required,
        Validators.minLength(3),
        Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      ],
    ],
    summary: ['', [Validators.required, Validators.minLength(10)]],
    tags: [''],
    accent: ['#c5172e'],
    image: [''],
    content: ['', [Validators.required, Validators.minLength(20)]],
  });

  // Helper sub-forms (pure Reactive Forms, no ngModel)
  readonly mediaImageForm = this.fb.group({
    src: ['/images/_blog/concept.jpg'],
    alt: [''],
    caption: [''],
  });

  readonly mediaGalleryForm = this.fb.group({
    img1: ['/images/_blog/games_a.jpg'],
    cap1: [''],
    img2: ['/images/_blog/games_b.jpg'],
    cap2: [''],
    img3: [''],
    cap3: [''],
  });

  readonly mediaVideoForm = this.fb.group({
    src: [''],
    caption: [''],
  });

  readonly mediaAudioForm = this.fb.group({
    src: [''],
    title: ['Pista de audio'],
  });

  readonly styleBlockForm = this.fb.group({
    kind: ['note'],
    noteType: ['info'],
    title: ['Nota editorial'],
    author: [''],
    body: ['Escribe aquí el contenido destacado.'],
  });

  private slugTouchedManually = false;

  ngOnInit(): void {
    this.articleForm.get('title')?.valueChanges.subscribe((val: string) => {
      this.liveTitle.set(val || '');
      if (!this.isEditMode() && !this.slugTouchedManually) {
        this.articleForm.patchValue(
          { slug: slugify(val || '') },
          { emitEvent: false }
        );
      }
    });

    this.articleForm.get('summary')?.valueChanges.subscribe((val: string) => {
      this.liveSummary.set(val || '');
    });

    this.articleForm.get('image')?.valueChanges.subscribe((val: string) => {
      this.liveImage.set(val || '');
    });

    this.articleForm.get('accent')?.valueChanges.subscribe((val: string) => {
      this.liveAccent.set(val || '#c5172e');
    });

    this.articleForm.get('content')?.valueChanges.subscribe((val: string) => {
      this.liveContent.set(val || '');
    });

    this.refreshPostsAndAssets();

    this.route.paramMap.subscribe((params) => {
      const slugParam = params.get('slug') || params.get('id');
      if (slugParam) {
        this.loadPostIntoEditor(slugParam);
      }
    });
  }

  unlockEditor(event?: Event): void {
    event?.preventDefault();
    const raw = this.authForm.getRawValue().password;
    const attempt = String(raw ?? '').trim();
    if (attempt === this.master_password) {
      this.unlocked.set(true);
      this.authError.set(false);
    } else {
      this.authError.set(true);
    }
  }

  onSlugInput(): void {
    this.slugTouchedManually = true;
  }

  refreshPostsAndAssets(): void {
    this.postsService.listPosts().subscribe({
      next: (posts) => this.existingPosts.set(posts),
      error: () => {},
    });
    this.postsService.listAssets().subscribe({
      next: (assets) => this.projectAssets.set(assets),
      error: () => {},
    });
  }

  loadPostIntoEditor(slug: string): void {
    this.isEditMode.set(true);
    this.originalSlug.set(slug);
    this.slugTouchedManually = true;
    this.statusMessage.set(null);

    this.postsService.getPostBySlug(slug).subscribe({
      next: (post) => {
        this.createdAtIso.set(post.createdAt);
        this.articleForm.patchValue({
          title: post.title,
          slug: post.slug,
          summary: post.summary,
          tags: (post.tags || []).join(', '),
          accent: post.accent || '#c5172e',
          image: post.image || '',
          content: post.content,
        });
        this.liveTitle.set(post.title);
        this.liveSummary.set(post.summary);
        this.liveImage.set(post.image || '');
        this.liveAccent.set(post.accent || '#c5172e');
        this.liveContent.set(post.content);
      },
      error: () => {
        this.statusMessage.set({
          type: 'error',
          text: `No se pudo cargar el archivo ${slug}.md`,
        });
      },
    });
  }

  startNewPost(): void {
    this.isEditMode.set(false);
    this.originalSlug.set(null);
    this.createdAtIso.set(undefined);
    this.slugTouchedManually = false;
    this.statusMessage.set(null);
    this.articleForm.reset({
      title: '',
      slug: '',
      summary: '',
      tags: '',
      accent: '#c5172e',
      image: '',
      content: '',
    });
    this.liveTitle.set('');
    this.liveSummary.set('');
    this.liveImage.set('');
    this.liveAccent.set('#c5172e');
    this.liveContent.set('');
    this.router.navigate(['/blog/crear']);
  }

  onSelectPostToEdit(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (!val) {
      this.startNewPost();
    } else {
      this.router.navigate(['/blog/editar', val]);
    }
  }

  setAccent(hex: string): void {
    this.articleForm.patchValue({ accent: hex });
  }

  onColorPickerInput(event: Event): void {
    const hex = (event.target as HTMLInputElement).value;
    if (hex) {
      this.setAccent(hex);
    }
  }

  toggleHelper(helper: ActiveHelper): void {
    this.activeHelper.update((cur) => (cur === helper ? 'none' : helper));
  }

  selectCoverAsset(url: string): void {
    this.articleForm.patchValue({ image: url });
    this.activeHelper.set('none');
  }

  selectMediaAsset(url: string): void {
    this.mediaImageForm.patchValue({ src: url });
  }

  onUploadImage(event: Event, target: 'cover' | 'inline'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      this.uploading.set(true);
      this.postsService.uploadImage(file.name, dataUrl).subscribe({
        next: ({ url }) => {
          this.uploading.set(false);
          this.projectAssets.update((list) => [url, ...list]);
          if (target === 'cover') {
            this.articleForm.patchValue({ image: url });
          } else {
            this.mediaImageForm.patchValue({ src: url });
          }
        },
        error: () => {
          this.uploading.set(false);
          this.statusMessage.set({
            type: 'error',
            text: 'No se pudo subir la imagen al proyecto. Asegúrate de usar PNG, JPG, WEBP o GIF (<5MB).',
          });
        },
      });
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  // Toolbar formatting helpers
  wrapSelection(before: string, after: string, fallbackText = 'texto'): void {
    const ta = this.textareaRef?.nativeElement;
    const current: string = this.articleForm.get('content')?.value || '';
    if (!ta) {
      this.articleForm.patchValue({
        content: `${current}${before}${fallbackText}${after}`,
      });
      return;
    }

    const start = ta.selectionStart ?? current.length;
    const end = ta.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || fallbackText;
    const next = `${current.slice(0, start)}${before}${selected}${after}${current.slice(end)}`;
    this.articleForm.patchValue({ content: next });

    setTimeout(() => {
      ta.focus();
      const cursorStart = start + before.length;
      ta.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  }

  insertSnippet(snippet: string): void {
    const ta = this.textareaRef?.nativeElement;
    const current: string = this.articleForm.get('content')?.value || '';
    if (!ta) {
      this.articleForm.patchValue({
        content: current ? `${current}\n\n${snippet}` : snippet,
      });
      return;
    }

    const start = ta.selectionStart ?? current.length;
    const end = ta.selectionEnd ?? current.length;
    const prefix = start > 0 && current[start - 1] !== '\n' ? '\n\n' : '';
    const suffix = end < current.length && current[end] !== '\n' ? '\n\n' : '';
    const next = `${current.slice(0, start)}${prefix}${snippet}${suffix}${current.slice(end)}`;
    this.articleForm.patchValue({ content: next });

    setTimeout(() => {
      ta.focus();
      const pos = start + prefix.length + snippet.length;
      ta.setSelectionRange(pos, pos);
    });
  }

  onEditorKeydown(event: KeyboardEvent): void {
    if (event.key === 'Tab') {
      event.preventDefault();
      this.wrapSelection('  ', '', '');
      return;
    }

    if (event.ctrlKey || event.metaKey) {
      const k = event.key.toLowerCase();
      if (k === 'b') {
        event.preventDefault();
        this.wrapSelection('**', '**', 'texto en negrita');
      } else if (k === 'i') {
        event.preventDefault();
        this.wrapSelection('*', '*', 'texto en cursiva');
      } else if (k === 'k') {
        event.preventDefault();
        this.wrapSelection('[', '](https://)', 'texto del enlace');
      }
    }
  }

  insertImageDirective(): void {
    const { src, alt, caption } = this.mediaImageForm.getRawValue();
    const safeSrc = (src || '').trim();
    if (!safeSrc) return;
    const safeAlt = (alt || 'Imagen').trim();
    const capPart = caption?.trim() ? ` "${caption.trim()}"` : '';
    this.insertSnippet(`![${safeAlt}](${safeSrc}${capPart})`);
    this.activeHelper.set('none');
  }

  insertGalleryDirective(): void {
    const v = this.mediaGalleryForm.getRawValue();
    const lines: string[] = [];
    const pairs: [string | null, string | null][] = [
      [v.img1, v.cap1],
      [v.img2, v.cap2],
      [v.img3, v.cap3],
    ];
    for (const [img, cap] of pairs) {
      if (img?.trim()) {
        const capPart = cap?.trim() ? ` "${cap.trim()}"` : '';
        lines.push(`![Galería](${img.trim()}${capPart})`);
      }
    }
    if (lines.length === 0) return;
    this.insertSnippet(`:::gallery\n${lines.join('\n')}\n:::`);
    this.activeHelper.set('none');
  }

  insertVideoDirective(): void {
    const { src, caption } = this.mediaVideoForm.getRawValue();
    if (!src?.trim()) return;
    const capAttr = caption?.trim() ? ` caption="${caption.trim()}"` : '';
    this.insertSnippet(`:::video src="${src.trim()}"${capAttr}\n:::`);
    this.activeHelper.set('none');
  }

  insertAudioDirective(): void {
    const { src, title } = this.mediaAudioForm.getRawValue();
    if (!src?.trim()) return;
    const titleAttr = title?.trim() ? ` title="${title.trim()}"` : '';
    this.insertSnippet(`:::audio src="${src.trim()}"${titleAttr}\n:::`);
    this.activeHelper.set('none');
  }

  insertStyleDirective(): void {
    const { kind, noteType, title, author, body } =
      this.styleBlockForm.getRawValue();
    const content = (body || '').trim();

    if (kind === 'quote') {
      const authorAttr = author?.trim() ? ` author="${author.trim()}"` : '';
      this.insertSnippet(`:::quote${authorAttr}\n${content}\n:::`);
    } else if (kind === 'columns') {
      this.insertSnippet(
        `:::columns\n### Columna izquierda\n\n${content}\n---col---\n### Columna derecha\n\nTexto o imagen complementaria.\n:::`
      );
    } else {
      const typeAttr = noteType ? ` type="${noteType}"` : '';
      const titleAttr = title?.trim() ? ` title="${title.trim()}"` : '';
      this.insertSnippet(`:::note${typeAttr}${titleAttr}\n${content}\n:::`);
    }
    this.activeHelper.set('none');
  }

  private buildPayload(): SaveArticlePayload {
    const raw = this.articleForm.getRawValue();
    const tags = String(raw.tags || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    return {
      title: String(raw.title || '').trim(),
      slug: slugify(String(raw.slug || raw.title || '')),
      summary: String(raw.summary || '').trim(),
      image: String(raw.image || '').trim(),
      tags,
      accent: String(raw.accent || '#c5172e').trim(),
      content: String(raw.content || '').trim(),
      createdAt: this.createdAtIso(),
    };
  }

  onSubmit(): void {
    if (this.articleForm.invalid) {
      this.articleForm.markAllAsTouched();
      return;
    }

    const payload = this.buildPayload();
    this.saving.set(true);
    this.statusMessage.set(null);

    this.postsService.savePost(payload, this.originalSlug()).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.isEditMode.set(true);
        this.originalSlug.set(saved.slug);
        this.createdAtIso.set(saved.createdAt);
        this.refreshPostsAndAssets();
        this.statusMessage.set({
          type: 'success',
          text: `Guardado en public/posts/${saved.slug}.md`,
          slug: saved.slug,
        });
      },
      error: () => {
        this.saving.set(false);
        this.statusMessage.set({
          type: 'error',
          text: 'No se pudo escribir directamente en el servidor local. Usa "Descargar .md" para guardar el archivo en public/posts/.',
        });
      },
    });
  }

  downloadMarkdown(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const payload = this.buildPayload();
    const markdown = serializeMarkdownFile(payload);
    const filename = `${payload.slug || 'nuevo-post'}.md`;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = this.document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  copyMarkdown(): void {
    if (!isPlatformBrowser(this.platformId) || !navigator.clipboard) return;
    const markdown = serializeMarkdownFile(this.buildPayload());
    navigator.clipboard.writeText(markdown).then(() => {
      this.statusMessage.set({
        type: 'success',
        text: 'Markdown completo (con frontmatter YAML) copiado al portapapeles.',
      });
    });
  }

  requestDelete(slug: string): void {
    this.confirmDeleteSlug.set(slug);
  }

  cancelDelete(): void {
    this.confirmDeleteSlug.set(null);
  }

  confirmDelete(slug: string): void {
    this.postsService.deletePost(slug).subscribe({
      next: () => {
        this.confirmDeleteSlug.set(null);
        this.refreshPostsAndAssets();
        if (this.originalSlug() === slug) {
          this.startNewPost();
        }
        this.statusMessage.set({
          type: 'success',
          text: `Archivo public/posts/${slug}.md eliminado.`,
        });
      },
      error: () => {
        this.confirmDeleteSlug.set(null);
        this.statusMessage.set({
          type: 'error',
          text: 'No se pudo eliminar el archivo .md.',
        });
      },
    });
  }
}
