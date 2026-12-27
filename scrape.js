import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_PATH = path.join(__dirname, 'index.html');
const START_URL = pathToFileURL(INDEX_PATH).href;
const TARGET_HOST = 'literarydevices.net';
const OUTPUT_PATH = path.join(__dirname, 'articles.json');
const PAUSE_MS = 1000;
const LIMIT = Number.parseInt(process.env.LIMIT ?? '', 10);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const loadExisting = async () => {
  try {
    const parsed = JSON.parse(await readFile(OUTPUT_PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const existing = await loadExisting();
const completed = new Map(
  existing.filter((item) => item?.ok && item.url).map((item) => [item.url, item])
);

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const listPage = await context.newPage();

await listPage.goto(START_URL, { waitUntil: 'domcontentloaded' });

const urls = await listPage.evaluate((host) => {
  const found = new Set();

  for (const a of document.querySelectorAll('#tables a[href]')) {
    try {
      const raw = a.getAttribute('data-source') || a.href;
      const url = new URL(raw, window.location.href);
      url.hash = '';
      if (url.hostname === host && /^https?:$/.test(url.protocol)) {
        found.add(url.toString());
      }
    } catch {
      // Ignore malformed hrefs
    }
  }

  return [...found];
}, TARGET_HOST);

const pendingUrls = urls.filter((url) => !completed.has(url));
const selectedUrls =
  Number.isFinite(LIMIT) && LIMIT > 0 ? pendingUrls.slice(0, LIMIT) : pendingUrls;
const resultsByUrl = new Map(existing.filter((item) => item?.url).map((item) => [item.url, item]));
const articlePage = await context.newPage();

console.log(
  `Found ${urls.length} links. Already collected ${completed.size}. Scraping ${selectedUrls.length}.`
);

for (const [index, url] of selectedUrls.entries()) {
  try {
    await articlePage.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await articlePage.waitForSelector('article .entry-content', { timeout: 8000 });

    const article = await articlePage.evaluate(() => {
      const root = document.querySelector('article');
      const content = document.querySelector('article .entry-content');
      if (!root || !content) return null;

      const clone = content.cloneNode(true);
      for (const junk of clone.querySelectorAll(
        '.code-block, .yarpp, .ez-video-wrap, .taboola-below-article-thumbnails, script, style'
      )) {
        junk.remove();
      }

      return {
        title: document.querySelector('h1.entry-title, article h1')?.textContent?.trim() ?? null,
        text: clone.innerText.trim(),
        html: clone.innerHTML,
      };
    });

    resultsByUrl.set(url, { url, ok: Boolean(article), article });
    console.log(`[${index + 1}/${selectedUrls.length}] ${article?.title ?? 'no article'} — ${url}`);
  } catch (err) {
    resultsByUrl.set(url, { url, ok: false, error: err.message });
    console.log(`[${index + 1}/${selectedUrls.length}] failed — ${url}`);
  }

  const orderedResults = urls
    .map((itemUrl) => resultsByUrl.get(itemUrl))
    .filter(Boolean);
  await writeFile(OUTPUT_PATH, JSON.stringify(orderedResults, null, 2));

  if (index < selectedUrls.length - 1) {
    await sleep(PAUSE_MS);
  }
}

await browser.close();

const finalResults = urls.map((itemUrl) => resultsByUrl.get(itemUrl)).filter(Boolean);
const okCount = finalResults.filter((result) => result.ok).length;
console.log(`Saved ${okCount}/${finalResults.length} articles to ${OUTPUT_PATH}`);
