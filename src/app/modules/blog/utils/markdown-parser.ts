import { marked, Renderer, Tokens } from 'marked';
import { Article, SaveArticlePayload } from '../../../interfaces/article';

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface RenderedMarkdown {
  html: string;
  headings: TocHeading[];
  wordCount: number;
  readTime: number;
}

export function slugify(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function estimateReadTime(markdownBody: string): {
  wordCount: number;
  readTime: number;
} {
  const words = String(markdownBody || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/:::[a-z]+[^\n]*/g, ' ')
    .replace(/[#*_`>\[\]()!-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    wordCount: words,
    readTime: Math.max(1, Math.ceil(words / 190)),
  };
}

function unquoteYaml(val: string): string {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    try {
      if (trimmed.startsWith('"')) return JSON.parse(trimmed);
    } catch {
      // fallback
    }
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function parseMarkdownFile(raw: string, fallbackSlug = ''): Article {
  const normalized = String(raw || '').replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const meta: Record<string, string | string[]> = {};
  let body = normalized;

  if (match) {
    const frontmatter = match[1];
    body = match[2].replace(/^\n+/, '');
    for (const line of frontmatter.split('\n')) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      const rawVal = line.slice(idx + 1).trim();
      if (!key) continue;

      if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
        const inner = rawVal.slice(1, -1).trim();
        meta[key] = inner
          ? inner
              .split(',')
              .map((item) => unquoteYaml(item))
              .filter(Boolean)
          : [];
      } else {
        meta[key] = unquoteYaml(rawVal);
      }
    }
  }

  const slug = slugify(String(meta['slug'] || fallbackSlug)) || fallbackSlug;
  const nowIso = new Date().toISOString();
  const { readTime } = estimateReadTime(body);

  return {
    slug,
    title: String(meta['title'] || slug || 'Sin título'),
    summary: String(meta['summary'] || ''),
    image: String(meta['image'] || ''),
    tags: Array.isArray(meta['tags']) ? meta['tags'] : [],
    accent: String(meta['accent'] || '#c5172e'),
    createdAt: String(meta['createdAt'] || nowIso),
    updatedAt: String(meta['updatedAt'] || meta['createdAt'] || nowIso),
    readTime,
    content: body,
    rawMarkdown: raw,
  };
}

export function serializeMarkdownFile(post: SaveArticlePayload): string {
  const slug = slugify(post.slug || post.title);
  const tags = (post.tags || []).map((t) => t.trim()).filter(Boolean);
  const createdAt = post.createdAt || new Date().toISOString();
  const updatedAt = new Date().toISOString();

  return [
    '---',
    `title: ${JSON.stringify(post.title.trim())}`,
    `slug: ${JSON.stringify(slug)}`,
    `summary: ${JSON.stringify(post.summary.trim())}`,
    `image: ${JSON.stringify(post.image.trim())}`,
    `tags: [${tags.map((t) => JSON.stringify(t)).join(', ')}]`,
    `accent: ${JSON.stringify((post.accent || '#c5172e').trim())}`,
    `createdAt: ${JSON.stringify(createdAt)}`,
    `updatedAt: ${JSON.stringify(updatedAt)}`,
    '---',
    '',
    post.content.replace(/\r\n/g, '\n').trim(),
    '',
  ].join('\n');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUrl(url: string): string {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '#';
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('#')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    // invalid url
  }
  return '#';
}

function parseAttrs(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([a-zA-Z0-9_-]+)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(attrString)) !== null) {
    attrs[m[1]] = m[2];
  }
  return attrs;
}

function extractYouTubeId(url: string): string | null {
  const m = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return m ? m[1] : null;
}

function extractVimeoId(url: string): string | null {
  const m = url.match(/vimeo\.com\/(?:video\/)?(\d{5,12})/);
  return m ? m[1] : null;
}

function extractSpotifyEmbedUrl(url: string): string | null {
  const m = url.match(
    /open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(track|album|playlist|artist|episode)\/([A-Za-z0-9]+)/
  );
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0` : null;
}

function renderCustomBlock(
  directive: string,
  attrsRaw: string,
  inner: string,
  renderInnerMd: (md: string) => string
): string {
  const attrs = parseAttrs(attrsRaw);
  const kind = directive.toLowerCase();

  if (kind === 'quote') {
    const author = attrs['author'] ? `<cite>— ${escapeHtml(attrs['author'])}</cite>` : '';
    return `<figure class="md-pullquote"><blockquote>${renderInnerMd(inner.trim())}</blockquote>${author}</figure>`;
  }

  if (kind === 'note' || kind === 'callout') {
    const variant = ['info', 'warm', 'accent'].includes(attrs['type'])
      ? attrs['type']
      : 'info';
    const title = attrs['title']
      ? `<div class="md-callout-title">${escapeHtml(attrs['title'])}</div>`
      : '';
    return `<aside class="md-callout md-callout-${variant}">${title}<div class="md-callout-body">${renderInnerMd(inner.trim())}</div></aside>`;
  }

  if (kind === 'gallery') {
    const imgMatches = [...inner.matchAll(/!\[([^\]]*)\]\(([^\s")]+)(?:\s+"([^"]*)")?\)/g)];
    if (imgMatches.length === 0) return '';
    const items = imgMatches
      .map((m) => {
        const alt = escapeHtml(m[1] || 'Imagen de galería');
        const src = escapeHtml(sanitizeUrl(m[2]));
        const caption = m[3] ? `<figcaption>${escapeHtml(m[3])}</figcaption>` : '';
        return `<figure class="md-gallery-item"><img src="${src}" alt="${alt}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-zoomable="true" />${caption}</figure>`;
      })
      .join('');
    const colsClass = imgMatches.length === 3 ? 'cols-3' : 'cols-2';
    return `<div class="md-gallery ${colsClass}">${items}</div>`;
  }

  if (kind === 'video') {
    const src = sanitizeUrl(attrs['src'] || inner.trim());
    const caption = attrs['caption']
      ? `<figcaption>${escapeHtml(attrs['caption'])}</figcaption>`
      : '';
    const ytId = extractYouTubeId(src);
    if (ytId) {
      return `<figure class="md-media-embed"><div class="md-video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${ytId}" title="Video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>${caption}</figure>`;
    }
    const vimeoId = extractVimeoId(src);
    if (vimeoId) {
      return `<figure class="md-media-embed"><div class="md-video-frame"><iframe src="https://player.vimeo.com/video/${vimeoId}" title="Video" loading="lazy" allowfullscreen></iframe></div>${caption}</figure>`;
    }
    return `<figure class="md-media-embed"><video controls preload="metadata" src="${escapeHtml(src)}"></video>${caption}</figure>`;
  }

  if (kind === 'audio') {
    const src = sanitizeUrl(attrs['src'] || inner.trim());
    const title = escapeHtml(attrs['title'] || 'Pista de audio');
    const spotifyUrl = extractSpotifyEmbedUrl(src);
    if (spotifyUrl) {
      return `<div class="md-audio-card"><div class="md-audio-label">${title}</div><iframe class="md-spotify-frame" src="${spotifyUrl}" height="152" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe></div>`;
    }
    return `<div class="md-audio-card"><div class="md-audio-label">${title}</div><audio controls preload="metadata" src="${escapeHtml(src)}"></audio></div>`;
  }

  if (kind === 'columns') {
    const parts = inner.split(/\n---col---\n/);
    const colsHtml = parts
      .map((part) => `<div class="md-col">${renderInnerMd(part.trim())}</div>`)
      .join('');
    return `<div class="md-columns">${colsHtml}</div>`;
  }

  return `<div class="md-custom-block">${renderInnerMd(inner.trim())}</div>`;
}

export function renderRichMarkdown(markdown: string): RenderedMarkdown {
  const source = String(markdown || '').replace(/\r\n/g, '\n');
  const { wordCount, readTime } = estimateReadTime(source);
  const headings: TocHeading[] = [];
  const usedIds = new Map<string, number>();

  const blocks: string[] = [];
  const directiveRegex = /^:::([a-zA-Z]+)([^\n]*)\n([\s\S]*?)^:::\s*$/gm;

  const compileMarkdownFragment = (fragment: string, collectToc: boolean): string => {
    // Support ==highlight== syntax safely before marked
    const withHighlight = fragment.replace(
      /==([^\n=]+)==/g,
      (_m, text) => `<mark class="md-mark">${escapeHtml(text)}</mark>`
    );

    const renderer = new Renderer();

    renderer.html = ({ text }: Tokens.HTML | Tokens.Tag) => {
      // Allow <mark class="md-mark">...</mark> generated above, escape any arbitrary raw HTML
      if (text.startsWith('<mark class="md-mark">') || text === '</mark>') {
        return text;
      }
      return escapeHtml(text);
    };

    renderer.heading = ({ tokens, depth }: Tokens.Heading) => {
      const htmlText = renderer.parser.parseInline(tokens);
      const plainText = htmlText.replace(/<[^>]+>/g, '').trim();
      const baseId = slugify(plainText) || `sec-${headings.length + 1}`;
      const count = usedIds.get(baseId) ?? 0;
      usedIds.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count}`;

      if (collectToc && (depth === 2 || depth === 3)) {
        headings.push({ id, text: plainText, level: depth });
      }
      return `<h${depth} id="${id}" class="md-heading"><a class="md-anchor" href="#${id}" aria-hidden="true">#</a>${htmlText}</h${depth}>\n`;
    };

    renderer.link = ({ href, title, tokens }: Tokens.Link) => {
      const safeHref = escapeHtml(sanitizeUrl(href));
      const text = renderer.parser.parseInline(tokens);
      const isExternal = safeHref.startsWith('http://') || safeHref.startsWith('https://');
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      const targetAttr = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${safeHref}"${titleAttr}${targetAttr}>${text}</a>`;
    };

    renderer.image = ({ href, title, text }: Tokens.Image) => {
      const safeSrc = escapeHtml(sanitizeUrl(href));
      const alt = escapeHtml(text || '');
      const caption = title ? `<figcaption>${escapeHtml(title)}</figcaption>` : '';
      return `<figure class="md-figure"><img src="${safeSrc}" alt="${alt}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-zoomable="true" />${caption}</figure>`;
    };

    renderer.code = ({ text, lang }: Tokens.Code) => {
      const safeLang = escapeHtml((lang || 'texto').trim());
      const safeCode = escapeHtml(text);
      return `<div class="md-code-wrap"><div class="md-code-bar"><span class="md-code-lang">${safeLang}</span><button type="button" class="md-copy-btn" data-copy-code="true">Copiar</button></div><pre><code class="language-${safeLang}">${safeCode}</code></pre></div>\n`;
    };

    return marked.parse(withHighlight, {
      renderer,
      gfm: true,
      breaks: true,
    }) as string;
  };

  // Replace custom :::directive blocks with placeholders before running marked
  const processed = source.replace(
    directiveRegex,
    (_full, directive: string, attrsRaw: string, inner: string) => {
      const htmlBlock = renderCustomBlock(directive, attrsRaw, inner, (md) =>
        compileMarkdownFragment(md, false)
      );
      const tokenIdx = blocks.length;
      blocks.push(htmlBlock);
      return `\n\n@@MD_CUSTOM_BLOCK_${tokenIdx}@@\n\n`;
    }
  );

  let html = compileMarkdownFragment(processed, true);
  html = html.replace(
    /(?:<p>)?@@MD_CUSTOM_BLOCK_(\d+)@@(?:<\/p>)?/g,
    (_m, idxStr) => blocks[Number(idxStr)] ?? ''
  );

  return {
    html,
    headings,
    wordCount,
    readTime,
  };
}
