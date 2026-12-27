import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  definitionBody,
  glossaryBody,
  groupTerms,
  pageShell,
} from './page-chrome.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTICLES_JSON = path.join(__dirname, 'articles.json');
const INDEX_PATH = path.join(__dirname, 'index.html');
const ARTICLES_DIR = path.join(__dirname, 'articles');

const slugFromUrl = (url) => {
  const pathname = new URL(url).pathname.replace(/\/+$/, '');
  return pathname.split('/').filter(Boolean).at(-1);
};

const articles = JSON.parse(await readFile(ARTICLES_JSON, 'utf8'));
const localPages = new Map();
const terms = [];

await mkdir(ARTICLES_DIR, { recursive: true });

for (const item of articles) {
  if (!item.ok || !item.article?.html) continue;

  const slug = slugFromUrl(item.url);
  if (!slug) continue;

  const href = `articles/${slug}.html`;
  localPages.set(item.url.replace(/\/+$/, '') + '/', href);
  terms.push({
    href,
    source: item.url,
    title: item.article.title || slug,
    slug,
    html: item.article.html,
  });
}

terms.sort((a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }));

const groups = groupTerms(terms);
const availableLetters = new Set(groups.map((group) => group.letter));

for (const [index, term] of terms.entries()) {
  let body = term.html.replace(/<p>\s*<\/p>/g, '');
  body = body.replace(
    /href="(https:\/\/literarydevices\.net\/[^"]+)"/g,
    (match, href) => {
      const normalized = href.replace(/\/+$/, '') + '/';
      const local = localPages.get(normalized);
      return local ? `href="${path.basename(local)}"` : match;
    }
  );

  const prev = terms[index - 1];
  const next = terms[index + 1];

  await writeFile(
    path.join(ARTICLES_DIR, `${term.slug}.html`),
    pageShell({
      title: term.title,
      depth: 1,
      isDefinition: true,
      availableLetters,
      body: definitionBody({
        title: term.title,
        content: body.trim(),
        prev: prev ? { href: path.basename(prev.href), title: prev.title } : null,
        next: next ? { href: path.basename(next.href), title: next.title } : null,
      }),
    })
  );
}

await writeFile(
  INDEX_PATH,
  pageShell({
    title: 'Literary Terms',
    depth: 0,
    availableLetters,
    body: glossaryBody(terms.length ? groups : []),
  })
);

console.log(`Wrote ${terms.length} article pages and updated index.html`);
