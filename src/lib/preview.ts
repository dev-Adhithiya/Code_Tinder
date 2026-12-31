export function isMarkdownDocument(code: string, filename = "", lang = "") {
  const name = filename.toLowerCase();
  const base = name.split(/[/\\]/).pop() ?? name;
  const language = lang.toLowerCase();
  const trimmed = code.trim();
  if (!trimmed) return false;
  if (language === "diff") return false;
  if (
    /^(diff --git |@@ -|\+\+\+ |--- )/m.test(trimmed.slice(0, 400)) &&
    trimmed.includes("\n@@ ")
  ) {
    return false;
  }

  return (
    name.endsWith(".md") ||
    name.endsWith(".markdown") ||
    name.endsWith(".mdx") ||
    language === "markdown" ||
    language === "md" ||
    /^readme(\.|$)/.test(base)
  );
}

export function previewDocument(code: string, filename = "", lang = "") {
  const name = filename.toLowerCase();
  const language = lang.toLowerCase();
  const trimmed = code.trim();
  if (!trimmed) return null;

  if (isMarkdownDocument(trimmed, filename, lang)) {
    return wrapReadmeHtml(renderMarkdown(trimmed));
  }

  if (name.endsWith(".html") || name.endsWith(".htm") || /<!doctype html>|<html[\s>]/i.test(trimmed)) {
    const embedded = trimmed.match(/(<!doctype html>[\s\S]*?<\/html>|<html\b[\s\S]*?<\/html>)/i)?.[1];
    return prepareHtml(embedded ?? trimmed);
  }

  if (name.endsWith(".vue") || /<template\b[^>]*>[\s\S]*<\/template>/i.test(trimmed)) {
    const tpl = trimmed.match(/<template\b[^>]*>([\s\S]*?)<\/template>/i)?.[1]?.trim();
    const style = trimmed.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i)?.[1]?.trim() ?? "";
    if (tpl) {
      return wrapHtml(`${style ? `<style>${style}</style>` : ""}${cleanTemplateMarkup(tpl)}`);
    }
  }

  if (name.endsWith(".svg") || language === "svg" || trimmed.startsWith("<svg")) {
    return wrapHtml(trimmed);
  }

  if (name.endsWith(".css") || language === "css") {
    return wrapHtml(`<style>${trimmed}</style><main><h1>Style preview</h1><p>Sample UI</p><button>Continue</button></main>`);
  }

  if (
    /<(div|main|section|header|footer|nav|article|button|form|h1|p|ul)\b/i.test(trimmed) &&
    !/\b(function|const|let|var|import|export|class)\b/.test(trimmed.slice(0, 240))
  ) {
    return wrapHtml(cleanTemplateMarkup(trimmed));
  }

  const jsx = extractJsx(trimmed);
  if (jsx) return wrapHtml(jsx);
  return null;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeUrl(raw: string, allowDataImage = false) {
  const url = raw.trim();
  if (!url) return "";
  if (url.startsWith("#") || url.startsWith("/") || url.startsWith("./") || url.startsWith("../")) {
    return escapeHtml(url);
  }
  if (/^https?:\/\//i.test(url) || /^mailto:/i.test(url)) {
    return escapeHtml(url);
  }
  if (allowDataImage && /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(url)) {
    return escapeHtml(url);
  }
  if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) {
    return escapeHtml(url);
  }
  return "";
}

function renderInline(raw: string) {
  const codeSpans: string[] = [];
  let text = raw.replace(/`([^`]+)`/g, (_match, code: string) => {
    const idx = codeSpans.push(`<code>${escapeHtml(code)}</code>`) - 1;
    return `\u0000CODE${idx}\u0000`;
  });

  text = escapeHtml(text);

  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, alt: string, url: string) => {
    const safe = sanitizeUrl(url, true);
    if (!safe) return alt;
    return `<img src="${safe}" alt="${alt}" loading="lazy" />`;
  });

  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, url: string) => {
    const safe = sanitizeUrl(url, false);
    if (!safe) return label;
    return `<a href="${safe}" target="_blank" rel="noreferrer">${label}</a>`;
  });

  text = text
    .replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/~~([^~]+)~~/g, "<del>$1</del>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/(^|[^_\w])_([^_\n]+)_(?=[^_\w]|$)/g, "$1<em>$2</em>");

  return text.replace(/\u0000CODE(\d+)\u0000/g, (_match, idx: string) => codeSpans[Number(idx)] ?? "");
}

function splitTableRow(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string) {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

export function renderMarkdownHtml(markdown: string) {
  return renderMarkdown(markdown.trim());
}

function renderMarkdown(markdown: string) {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fence = line.match(/^\s*(```+|~~~+)\s*([A-Za-z0-9_+-]*)\s*$/);
    if (fence) {
      const marker = fence[1][0];
      const minLen = fence[1].length;
      const codeLang = fence[2] ? escapeHtml(fence[2]) : "";
      const body: string[] = [];
      i += 1;
      while (i < lines.length) {
        if (new RegExp(`^\\s*${marker}{${minLen},}\\s*$`).test(lines[i])) {
          i += 1;
          break;
        }
        body.push(lines[i]);
        i += 1;
      }
      const badge = codeLang ? `<div class="code-lang">${codeLang}</div>` : "";
      out.push(`<div class="code-wrap">${badge}<pre><code>${escapeHtml(body.join("\n"))}</code></pre></div>`);
      continue;
    }

    const heading = line.match(/^\s*(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) {
      const level = heading[1].length;
      out.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      out.push("<hr />");
      i += 1;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      out.push(`<blockquote>${renderMarkdown(quoteLines.join("\n"))}</blockquote>`);
      continue;
    }

    if (line.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      const alignments = splitTableRow(lines[i + 1]).map((cell) => {
        if (cell.startsWith(":") && cell.endsWith(":")) return "center";
        if (cell.endsWith(":")) return "right";
        return "left";
      });
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      const headHtml = headers
        .map((cell, idx) => `<th style="text-align:${alignments[idx] ?? "left"}">${renderInline(cell)}</th>`)
        .join("");
      const bodyHtml = rows
        .map(
          (row) =>
            `<tr>${headers
              .map(
                (_h, idx) =>
                  `<td style="text-align:${alignments[idx] ?? "left"}">${renderInline(row[idx] ?? "")}</td>`,
              )
              .join("")}</tr>`,
        )
        .join("");
      out.push(`<div class="table-wrap"><table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`);
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const content = lines[i].replace(/^\s*[-*+]\s+/, "");
        const task = content.match(/^\[([ xX])\]\s+([\s\S]*)$/);
        if (task) {
          const checked = task[1].toLowerCase() === "x";
          items.push(
            `<li class="task"><input type="checkbox" disabled ${checked ? "checked" : ""} /> <span>${renderInline(task[2])}</span></li>`,
          );
        } else {
          items.push(`<li>${renderInline(content)}</li>`);
        }
        i += 1;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+[.)]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*(#{1,6}\s+|```+|~~~+|>\s*|[-*+]\s+|\d+[.)]\s+|([-*_])(?:\s*\2){2,}\s*$)/.test(lines[i]) &&
      !(lines[i].includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paragraph.push(lines[i].trim());
      i += 1;
    }
    if (paragraph.length) {
      out.push(`<p>${paragraph.map(renderInline).join("<br />")}</p>`);
    } else {
      out.push(`<p>${renderInline(line.trim())}</p>`);
      i += 1;
    }
  }

  return out.join("\n");
}

function wrapReadmeHtml(body: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    :root{color-scheme:light}
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;margin:0;padding:24px 28px;color:#1f2328;background:#fff;font-size:14px;line-height:1.6}
    .readme{max-width:860px;margin:0 auto}
    h1,h2,h3,h4,h5,h6{margin:20px 0 10px;font-weight:700;line-height:1.25;color:#1d1848}
    h1{font-size:1.75em;padding-bottom:.3em;border-bottom:1px solid #d8dee4;margin-top:0}
    h2{font-size:1.35em;padding-bottom:.25em;border-bottom:1px solid #e6ebf1}
    h3{font-size:1.12em}
    p,ul,ol,blockquote,.code-wrap,.table-wrap{margin:0 0 12px}
    ul,ol{padding-left:22px}
    li{margin:4px 0}
    li.task{list-style:none;margin-left:-18px;display:flex;align-items:flex-start;gap:8px}
    li.task input{margin-top:4px}
    a{color:#6d4aff;text-decoration:none}
    a:hover{text-decoration:underline}
    code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.88em;background:#f3f1ff;color:#2f275a;padding:.15em .4em;border-radius:6px}
    .code-wrap{background:#f6f8fa;border:1px solid #e1e4e8;border-radius:10px;overflow:hidden}
    .code-lang{padding:4px 12px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:#57606a;border-bottom:1px solid #e1e4e8;background:#eef1f5}
    pre{margin:0;padding:12px 14px;overflow-x:auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.5}
    pre code{background:transparent;padding:0;color:#1f2328}
    blockquote{border-left:4px solid #c9bff8;padding:4px 14px;color:#57606a;background:#faf9ff;border-radius:0 8px 8px 0}
    blockquote > :last-child{margin-bottom:0}
    hr{border:0;border-top:1px solid #d8dee4;margin:18px 0}
    img{max-width:100%;height:auto;border-radius:8px}
    .table-wrap{overflow-x:auto}
    table{border-collapse:collapse;width:100%}
    th,td{border:1px solid #d8dee4;padding:6px 12px}
    th{background:#f6f8fa;font-weight:700}
    tr:nth-child(2n){background:#fbfcfe}
  </style></head><body><article class="readme">${body}</article></body></html>`;
}

function stripCodeFences(code: string) {
  const match = code.trim().match(/^```[A-Za-z0-9_+-]*\n([\s\S]*?)\n```$/);
  return match ? match[1].trim() : code;
}

function findMatchingParen(source: string, openIndex: number) {
  let depth = 0;
  let quote: string | null = null;
  for (let i = openIndex; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === "\\") {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "(") depth += 1;
    else if (ch === ")") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function cleanTemplateMarkup(fragment: string) {
  return fragment
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\sclassName=/g, " class=")
    .replace(/\shtmlFor=/g, " for=")
    .replace(/\son[A-Z][A-Za-z]*=\{(?:[^{}]|\{[^{}]*\})*\}/g, "")
    .replace(/\sstyle=\{\{[\s\S]*?\}\}/g, "")
    .replace(/\{\s*["'`]([^"'`]*)["'`]\s*\}/g, "$1")
    .replace(/\{[^{}]*\}/g, "")
    .replace(/<>/g, "<div>")
    .replace(/<\/>/g, "</div>")
    .replace(/\s(?:v-if|v-else-if|v-else|v-for|@click|:class|:key)="[^"]*"/g, "")
    .replace(/\{\{[^}]*\}\}/g, "");
}

function extractJsx(rawCode: string) {
  const code = stripCodeFences(rawCode);
  const candidates: string[] = [];

  // 1. All `return ( <...> )` blocks with balanced parenthesis matching
  const returnParen = /\breturn\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = returnParen.exec(code)) !== null) {
    const openIdx = code.indexOf("(", m.index);
    const closeIdx = findMatchingParen(code, openIdx);
    if (closeIdx > openIdx) {
      const inner = code.slice(openIdx + 1, closeIdx).trim();
      if (inner.startsWith("<")) candidates.push(inner);
    }
  }

  // 2. Implicit arrow returns: `=> ( <...> )`
  const arrowParen = /=>\s*\(/g;
  while ((m = arrowParen.exec(code)) !== null) {
    const openIdx = code.indexOf("(", m.index);
    const closeIdx = findMatchingParen(code, openIdx);
    if (closeIdx > openIdx) {
      const inner = code.slice(openIdx + 1, closeIdx).trim();
      if (inner.startsWith("<")) candidates.push(inner);
    }
  }

  // 3. Direct `return <tag ...>` without parentheses
  if (candidates.length === 0) {
    const direct = code.match(/\breturn\s+(<[A-Za-z][^;]*>)\s*;?/);
    if (direct?.[1]) candidates.push(direct[1].trim());
  }

  // 4. Fallback: largest outer JSX element block for short samples
  if (candidates.length === 0) {
    const tagMatch = code.match(/<(main|section|div|article|header|form|nav)\b[\s\S]*<\/\1>/i);
    if (tagMatch?.[0]) candidates.push(tagMatch[0].trim());
  }

  if (candidates.length === 0) return null;
  const best = candidates.sort((a, b) => b.length - a.length)[0];
  return cleanTemplateMarkup(best);
}

function wrapHtml(body: string) {
  return prepareHtml(`<!doctype html><html><head><meta charset="utf-8"><style>
    :root{color-scheme:light}
    *{box-sizing:border-box}
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;margin:0;padding:24px;color:#1f1a3d;background:#faf9ff;line-height:1.5}
    h1,h2,h3{margin:0 0 10px;color:#1d1848}
    p{margin:0 0 12px;color:#4f4973}
    button,input[type="submit"]{background:#7b5cf5;color:#fff;border:0;border-radius:10px;padding:8px 14px;font-weight:600;cursor:pointer}
    button:hover{filter:brightness(1.06)}
    input,select,textarea{border:1px solid #d5cef3;border-radius:10px;padding:8px 10px;font:inherit;background:#fff}
    main,section,article,form{max-width:760px}
    ul,ol{padding-left:20px}
    a{color:#6d4aff}
    img{max-width:100%;height:auto}
  </style></head><body>${body}</body></html>`);
}

function prepareHtml(html: string) {
  return html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (_full, attrs: string, body: string) => {
    const isTs = /\slang=(["'])(?:ts|typescript)\1/i.test(attrs);
    const classic = attrs
      .replace(/\stype=(["'])module\1/i, "")
      .replace(/\slang=(["'])(?:ts|typescript)\1/i, "");
    if (!isTs) return `<script${classic}>${body}</script>`;
    const js = body
      .replace(/:\s*(?:string|number|boolean|any|void|unknown|never|null|undefined|HTMLElement|HTMLInputElement|HTMLButtonElement)(?:\s*\|\s*(?:string|number|boolean|any|void|unknown|never|null|undefined|HTMLElement|HTMLInputElement|HTMLButtonElement))*/g, "")
      .replace(/\bas\s+(?:const|string|number|boolean|any|HTMLElement|HTMLInputElement|HTMLButtonElement)\b/g, "");
    return `<script${classic}>${js}</script>`;
  });
}
