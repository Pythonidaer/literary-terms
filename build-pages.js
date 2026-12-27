import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTICLES_JSON = path.join(__dirname, 'articles.json');
const INDEX_PATH = path.join(__dirname, 'index.html');
const ARTICLES_DIR = path.join(__dirname, 'articles');

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const slugFromUrl = (url) => {
  const pathname = new URL(url).pathname.replace(/\/+$/, '');
  return pathname.split('/').filter(Boolean).at(-1);
};

const pageHtml = ({ title, body }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      font-family: Georgia, serif;
      margin: 2rem auto;
      max-width: 40rem;
      padding: 0 1rem;
      color: #222;
      background: #fff;
      line-height: 1.55;
    }

    h1, h2, h3 {
      font-weight: normal;
      color: #222;
    }

    a {
      color: #2b6cb0;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 1rem 0;
    }

    td {
      border: 1px solid #ddd;
      padding: 0.4rem 0.6rem;
      vertical-align: top;
    }

    .back {
      display: inline-block;
      margin-bottom: 1.25rem;
    }
  </style>
</head>
<body>
  <a class="back" href="../index.html">Literary Terms</a>
  <article>
    <h1>${escapeHtml(title)}</h1>
    ${body}
  </article>
</body>
</html>
`;

const articles = JSON.parse(await readFile(ARTICLES_JSON, 'utf8'));
const localPages = new Map();

await mkdir(ARTICLES_DIR, { recursive: true });

for (const item of articles) {
  if (!item.ok || !item.article?.html) continue;

  const slug = slugFromUrl(item.url);
  if (!slug) continue;

  localPages.set(item.url.replace(/\/+$/, '') + '/', `articles/${slug}.html`);
}

for (const item of articles) {
  if (!item.ok || !item.article?.html) continue;

  const slug = slugFromUrl(item.url);
  if (!slug) continue;

  let body = item.article.html.replace(/<p>\s*<\/p>/g, '');
  body = body.replace(
    /href="(https:\/\/literarydevices\.net\/[^"]+)"/g,
    (match, href) => {
      const normalized = href.replace(/\/+$/, '') + '/';
      const local = localPages.get(normalized);
      return local ? `href="${path.basename(local)}"` : match;
    }
  );

  const title = item.article.title || slug;
  await writeFile(
    path.join(ARTICLES_DIR, `${slug}.html`),
    pageHtml({ title, body })
  );
}

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

let indexHtml = await readFile(INDEX_PATH, 'utf8');
for (const [remoteUrl, localHref] of localPages) {
  const pattern = new RegExp(
    `<a href="(?:${escapeRegExp(remoteUrl)}|${escapeRegExp(localHref)})"(?: data-source="[^"]*")?>`,
    'g'
  );
  indexHtml = indexHtml.replace(
    pattern,
    `<a href="${localHref}" data-source="${remoteUrl}">`
  );
}
await writeFile(INDEX_PATH, indexHtml);

console.log(`Wrote ${localPages.size} article pages and updated index.html`);
