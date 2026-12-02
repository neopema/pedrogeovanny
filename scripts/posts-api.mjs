import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const POSTS_DIR = path.join(ROOT_DIR, 'public', 'posts');
const BLOG_IMAGES_DIR = path.join(ROOT_DIR, 'public', 'images', '_blog');
const PUBLIC_IMAGES_DIR = path.join(ROOT_DIR, 'public', 'images');
const MANIFEST_PATH = path.join(POSTS_DIR, 'manifest.json');

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_BODY_BYTES = 8 * 1024 * 1024; // 8MB for image uploads

function sanitizeSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function resolvePostPath(slug) {
  if (!SLUG_RE.test(slug)) {
    throw new Error('Slug inválido');
  }
  const target = path.resolve(POSTS_DIR, `${slug}.md`);
  if (!target.startsWith(POSTS_DIR + path.sep)) {
    throw new Error('Ruta fuera de directorio permitido');
  }
  return target;
}

function estimateReadTime(markdownBody) {
  const words = String(markdownBody || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/:::[a-z]+[^\n]*/g, ' ')
    .replace(/[#*_`>\[\]()!-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 190));
}

function unquoteYaml(val) {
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

export function parseMarkdownDocument(raw, fallbackSlug = '') {
  const normalized = String(raw || '').replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const meta = {};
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

  const slug = sanitizeSlug(meta.slug || fallbackSlug) || fallbackSlug;
  const nowIso = new Date().toISOString();

  return {
    slug,
    title: String(meta.title || slug || 'Sin título'),
    summary: String(meta.summary || ''),
    image: String(meta.image || ''),
    tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
    accent: String(meta.accent || '#c5172e'),
    createdAt: String(meta.createdAt || nowIso),
    updatedAt: String(meta.updatedAt || meta.createdAt || nowIso),
    readTime: estimateReadTime(body),
    content: body,
  };
}

export function serializeMarkdownDocument(post) {
  const slug = sanitizeSlug(post.slug || post.title);
  const tags = Array.isArray(post.tags)
    ? post.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const createdAt = post.createdAt || new Date().toISOString();
  const updatedAt = new Date().toISOString();

  const yamlLines = [
    '---',
    `title: ${JSON.stringify(String(post.title || '').trim())}`,
    `slug: ${JSON.stringify(slug)}`,
    `summary: ${JSON.stringify(String(post.summary || '').trim())}`,
    `image: ${JSON.stringify(String(post.image || '').trim())}`,
    `tags: [${tags.map((t) => JSON.stringify(t)).join(', ')}]`,
    `accent: ${JSON.stringify(String(post.accent || '#c5172e').trim())}`,
    `createdAt: ${JSON.stringify(createdAt)}`,
    `updatedAt: ${JSON.stringify(updatedAt)}`,
    '---',
    '',
    String(post.content || '').replace(/\r\n/g, '\n').trim(),
    '',
  ];

  return yamlLines.join('\n');
}

async function readAllPosts() {
  await fs.mkdir(POSTS_DIR, { recursive: true });
  const entries = await fs.readdir(POSTS_DIR, { withFileTypes: true });
  const posts = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    const fallbackSlug = entry.name.replace(/\.md$/i, '');
    const raw = await fs.readFile(path.join(POSTS_DIR, entry.name), 'utf8');
    const parsed = parseMarkdownDocument(raw, fallbackSlug);
    posts.push(parsed);
  }

  posts.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return posts;
}

async function syncManifest() {
  const posts = await readAllPosts();
  const manifest = posts.map(({ content: _content, ...meta }) => meta);
  const nextJson = JSON.stringify(manifest, null, 2) + '\n';
  try {
    const prevJson = await fs.readFile(MANIFEST_PATH, 'utf8');
    if (prevJson === nextJson) return posts;
  } catch {
    // manifest doesn't exist yet
  }
  await fs.writeFile(MANIFEST_PATH, nextJson, 'utf8');
  return posts;
}

async function readIgnoredPublicAssets() {
  try {
    const raw = await fs.readFile(path.join(ROOT_DIR, 'angular.json'), 'utf8');
    const ng = JSON.parse(raw);
    const ignoreList =
      ng?.projects?.pedrogeovanny?.architect?.build?.options?.assets?.[0]?.ignore;
    if (Array.isArray(ignoreList)) {
      return new Set(ignoreList.map((entry) => String(entry).replace(/^\/+/, '')));
    }
  } catch {
    // ignore missing or malformed angular.json
  }
  return new Set();
}

async function listBlogAssets() {
  const ignored = await readIgnoredPublicAssets();
  const assets = [];

  const collectDir = async (dirPath, urlPrefix, allowArchive = false) => {
    try {
      const files = await fs.readdir(dirPath, { withFileTypes: true });
      for (const f of files) {
        if (!f.isFile() || !/\.(png|jpe?g|webp|gif)$/i.test(f.name)) continue;
        if (f.name.includes('-mobile') || f.name.startsWith('bg_site')) continue;
        const relAsset = `${urlPrefix}/${f.name}`.replace(/^\/+/, '');
        if (ignored.has(relAsset)) continue;
        if (!allowArchive && relAsset.startsWith('images/archive/')) continue;
        assets.push(`/${relAsset}`);
      }
    } catch {
      // ignore missing dir
    }
  };

  await collectDir(BLOG_IMAGES_DIR, '/images/_blog');
  await collectDir(path.join(PUBLIC_IMAGES_DIR, 'archive'), '/images/archive', true);
  await collectDir(PUBLIC_IMAGES_DIR, '/images');

  return assets;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload demasiado grande'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

export function startPostsApiServer(port = 3001) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    const pathname = url.pathname;
    const method = req.method || 'GET';

    try {
      if (method === 'GET' && pathname === '/api/posts') {
        const posts = await readAllPosts();
        return sendJson(
          res,
          200,
          posts.map(({ content: _c, ...meta }) => meta)
        );
      }

      if (method === 'GET' && pathname.startsWith('/api/posts/')) {
        const slug = sanitizeSlug(decodeURIComponent(pathname.slice('/api/posts/'.length)));
        const filePath = resolvePostPath(slug);
        try {
          const raw = await fs.readFile(filePath, 'utf8');
          const parsed = parseMarkdownDocument(raw, slug);
          return sendJson(res, 200, { ...parsed, rawMarkdown: raw });
        } catch {
          return sendJson(res, 404, { error: 'Artículo no encontrado' });
        }
      }

      if (method === 'POST' && pathname === '/api/posts') {
        const body = await readJsonBody(req);
        const slug = sanitizeSlug(body.slug || body.title);
        if (!SLUG_RE.test(slug)) {
          return sendJson(res, 400, { error: 'El slug es obligatorio y debe ser alfanumérico' });
        }
        const targetPath = resolvePostPath(slug);
        const markdown = serializeMarkdownDocument({ ...body, slug });
        await fs.mkdir(POSTS_DIR, { recursive: true });
        await fs.writeFile(targetPath, markdown, 'utf8');
        await syncManifest();
        const saved = parseMarkdownDocument(markdown, slug);
        return sendJson(res, 201, { ...saved, filePath: `public/posts/${slug}.md` });
      }

      if (method === 'PUT' && pathname.startsWith('/api/posts/')) {
        const originalSlug = sanitizeSlug(
          decodeURIComponent(pathname.slice('/api/posts/'.length))
        );
        const body = await readJsonBody(req);
        const nextSlug = sanitizeSlug(body.slug || originalSlug);
        if (!SLUG_RE.test(originalSlug) || !SLUG_RE.test(nextSlug)) {
          return sendJson(res, 400, { error: 'Slug inválido' });
        }

        const oldPath = resolvePostPath(originalSlug);
        const newPath = resolvePostPath(nextSlug);

        let createdAt = body.createdAt;
        try {
          const prevRaw = await fs.readFile(oldPath, 'utf8');
          const prevParsed = parseMarkdownDocument(prevRaw, originalSlug);
          if (!createdAt) createdAt = prevParsed.createdAt;
        } catch {
          // new file
        }

        const markdown = serializeMarkdownDocument({
          ...body,
          slug: nextSlug,
          createdAt,
        });
        await fs.mkdir(POSTS_DIR, { recursive: true });
        await fs.writeFile(newPath, markdown, 'utf8');

        if (originalSlug !== nextSlug) {
          await fs.unlink(oldPath).catch(() => {});
        }

        await syncManifest();
        const saved = parseMarkdownDocument(markdown, nextSlug);
        return sendJson(res, 200, { ...saved, filePath: `public/posts/${nextSlug}.md` });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/posts/')) {
        const slug = sanitizeSlug(
          decodeURIComponent(pathname.slice('/api/posts/'.length))
        );
        const targetPath = resolvePostPath(slug);
        await fs.unlink(targetPath);
        await syncManifest();
        return sendJson(res, 200, { deleted: true, slug });
      }

      if (method === 'GET' && pathname === '/api/assets') {
        const assets = await listBlogAssets();
        return sendJson(res, 200, assets);
      }

      if (method === 'POST' && pathname === '/api/upload') {
        const body = await readJsonBody(req);
        const dataUrl = String(body.dataUrl || '');
        const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return sendJson(res, 400, { error: 'Formato de imagen no soportado' });
        }
        const extMap = { jpeg: 'jpg', jpg: 'jpg', png: 'png', webp: 'webp', gif: 'gif' };
        const ext = extMap[match[1]] || 'png';
        const baseName = sanitizeSlug(
          String(body.filename || 'imagen').replace(/\.[^.]+$/, '')
        ) || 'imagen';
        const finalName = `${baseName}-${Date.now().toString(36)}.${ext}`;
        await fs.mkdir(BLOG_IMAGES_DIR, { recursive: true });
        const destPath = path.resolve(BLOG_IMAGES_DIR, finalName);
        if (!destPath.startsWith(BLOG_IMAGES_DIR + path.sep)) {
          return sendJson(res, 400, { error: 'Nombre de archivo inválido' });
        }
        const buffer = Buffer.from(match[2], 'base64');
        await fs.writeFile(destPath, buffer);
        return sendJson(res, 201, { url: `/images/_blog/${finalName}` });
      }

      return sendJson(res, 404, { error: 'Endpoint no encontrado' });
    } catch (err) {
      return sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Error interno',
      });
    }
  });

  server.listen(port, '127.0.0.1');
  return server;
}
