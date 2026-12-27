import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  definitionBody,
  glossaryBody,
  groupTerms,
  pageShell,
} from "./page-chrome.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_PATH = path.join(__dirname, "index.html");
const ARTICLES_DIR = path.join(__dirname, "articles");

const decodeHtml = (value) =>
  value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");

const parseIndexTerms = (html) => {
  const terms = [];
  const pattern =
    /<a class="term" href="([^"]+)"(?: data-source="([^"]*)")?>([^<]+)<\/a>|<a href="(articles\/[^"]+)"(?: data-source="([^"]*)")?>([^<]+)<\/a>/g;

  for (const match of html.matchAll(pattern)) {
    const href = match[1] || match[4];
    const source = match[2] || match[5] || "";
    const title = decodeHtml(match[3] || match[6]);
    terms.push({ href, source, title });
  }

  if (!terms.length) {
    throw new Error("No glossary terms found in index.html");
  }

  return terms;
};

const extractArticle = (html, fallbackTitle) => {
  const titleMatch = html.match(/<h1>([\s\S]*?)<\/h1>/);
  const articleMatch = html.match(/<article>([\s\S]*?)<\/article>/);
  if (!articleMatch) {
    throw new Error("Article markup missing");
  }

  const title = decodeHtml((titleMatch?.[1] || fallbackTitle).replace(/<[^>]+>/g, "").trim());
  const content = articleMatch[1].replace(/<h1>[\s\S]*?<\/h1>/, "").trim();
  return { title, content };
};

const indexHtml = await readFile(INDEX_PATH, "utf8");
const terms = parseIndexTerms(indexHtml);
const groups = groupTerms(terms);
const availableLetters = new Set(groups.map((group) => group.letter));

await writeFile(
  INDEX_PATH,
  pageShell({
    title: "Literary Terms",
    depth: 0,
    availableLetters,
    body: glossaryBody(groups),
  })
);

const files = (await readdir(ARTICLES_DIR)).filter((file) => file.endsWith(".html"));
const byHref = new Map(terms.map((term, index) => [term.href, index]));

for (const file of files) {
  const href = `articles/${file}`;
  const index = byHref.get(href);
  if (index === undefined) {
    throw new Error(`Article ${file} is not listed in the glossary`);
  }

  const filePath = path.join(ARTICLES_DIR, file);
  const html = await readFile(filePath, "utf8");
  const { title, content } = extractArticle(html, terms[index].title);
  const prevTerm = terms[index - 1];
  const nextTerm = terms[index + 1];

  await writeFile(
    filePath,
    pageShell({
      title,
      depth: 1,
      isDefinition: true,
      availableLetters,
      body: definitionBody({
        title,
        content,
        prev: prevTerm
          ? { href: path.basename(prevTerm.href), title: prevTerm.title }
          : null,
        next: nextTerm
          ? { href: path.basename(nextTerm.href), title: nextTerm.title }
          : null,
      }),
    })
  );
}

console.log(
  `Updated glossary (${terms.length} terms, letters ${[...availableLetters].join("")}) and ${files.length} definition pages`
);
