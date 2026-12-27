export const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const letterForTerm = (title) => {
  const letter = String(title).trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(letter) ? letter : "#";
};

const assetPrefix = (depth) => (depth === 0 ? "" : "../");

const pwaHead = (prefix) => `  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#151515">
  <meta name="description" content="A glossary of literary terms and devices, available offline.">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="Literary Terms">
  <link rel="manifest" href="${prefix}manifest.webmanifest">
  <link rel="icon" href="${prefix}icons/icon.svg" type="image/svg+xml">
  <link rel="icon" href="${prefix}icons/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="${prefix}icons/apple-touch-icon.png">`;

const railHtml = ({ availableLetters }) => {
  const letters = [...availableLetters].sort();
  const buttons = letters
    .map(
      (letter) =>
        `    <button type="button" data-letter="${letter}">${letter}</button>`
    )
    .join("\n");

  return `  <nav id="rail" aria-label="Jump to letter">
${buttons}
  </nav>`;
};

const topbarHtml = ({ depth, isDefinition }) => {
  const prefix = assetPrefix(depth);
  const brand = isDefinition
    ? `<a class="brand brand-back" href="${prefix}index.html"><em>← Literary Terms</em></a>`
    : `<a class="brand" href="${prefix}index.html">Literary Terms</a>`;

  return `  <header class="topbar">
    ${brand}
    <button class="menu-toggle" id="toggle" type="button" aria-expanded="false" aria-controls="rail" aria-label="Show A to Z">
      <span class="menu-toggle-icon" aria-hidden="true"></span>
    </button>
  </header>`;
};

export const pageShell = ({
  title,
  depth = 0,
  isDefinition = false,
  availableLetters,
  body,
}) => {
  const prefix = assetPrefix(depth);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
${pwaHead(prefix)}
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400;1,7..72,600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${prefix}styles.css">
</head>
<body>
${topbarHtml({ depth, isDefinition })}
${railHtml({ availableLetters })}
${body}
  <script src="${prefix}app.js"></script>
</body>
</html>
`;
};

export const glossaryBody = (groups) => {
  const sections = groups
    .map(({ letter, terms }) => {
      const links = terms
        .map((term) => {
          const source = term.source
            ? ` data-source="${escapeHtml(term.source)}"`
            : "";
          return `    <a class="term" href="${escapeHtml(term.href)}"${source}>${escapeHtml(term.title)}</a>`;
        })
        .join("\n");
      return `    <h2 class="letter-heading" id="letter-${letter}">${letter}</h2>\n${links}`;
    })
    .join("\n");

  return `  <main class="glossary">
    <div class="glossary-columns">
${sections}
    </div>
  </main>`;
};

export const definitionBody = ({ title, content, prev, next }) => {
  const prevLink = prev
    ? `    <a class="prev" href="${escapeHtml(prev.href)}">← ${escapeHtml(prev.title)}</a>`
    : `    <span></span>`;
  const nextLink = next
    ? `    <a class="next" href="${escapeHtml(next.href)}">${escapeHtml(next.title)} →</a>`
    : "";

  return `  <main class="definition">
    <article>
      <h1>${escapeHtml(title)}</h1>
${content}
    </article>
    <nav class="term-nav" aria-label="Adjacent terms">
${prevLink}
${nextLink}
    </nav>
  </main>`;
};

export const groupTerms = (terms) => {
  const groups = [];
  for (const term of terms) {
    const letter = letterForTerm(term.title);
    const current = groups.at(-1);
    if (!current || current.letter !== letter) {
      groups.push({ letter, terms: [term] });
    } else {
      current.terms.push(term);
    }
  }
  return groups;
};
