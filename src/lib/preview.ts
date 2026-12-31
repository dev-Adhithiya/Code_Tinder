export function previewDocument(code: string, filename = "", lang = "") {
  const name = filename.toLowerCase();
  const language = lang.toLowerCase();
  const trimmed = code.trim();
  if (!trimmed) return null;

  if (name.endsWith(".html") || name.endsWith(".htm") || /<!doctype html>|<html[\s>]/i.test(trimmed)) {
    return prepareHtml(trimmed);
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
    return wrapHtml(trimmed);
  }

  const jsx = extractJsx(trimmed);
  if (jsx) return wrapHtml(jsx);
  return null;
}

function extractJsx(code: string) {
  const match = code.match(/return\s*\(\s*([\s\S]*?)\s*\)\s*;?\s*\}?\s*$/);
  const fragment = match?.[1]?.trim();
  if (!fragment || !fragment.startsWith("<")) return null;
  return fragment
    .replace(/\{["'`][^"'`]*["'`]\}/g, "")
    .replace(/\{[^{}]+\}/g, "")
    .replace(/\sclassName=/g, " class=");
}

function wrapHtml(body: string) {
  return prepareHtml(`<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,sans-serif;margin:24px;color:#1f1a3d}button{padding:8px 12px}</style></head><body>${body}</body></html>`);
}

function prepareHtml(html: string) {
  return html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (_full, attrs: string, body: string) => {
    const classic = attrs.replace(/\stype=(["'])module\1/i, "").replace(/\slang=(["'])(?:ts|typescript)\1/i, "");
    const js = body
      .replace(/:\s*[A-Za-z_$][\w$<>,\s[\]|&]*/g, "")
      .replace(/\bas\s+[A-Za-z_$][\w$<>,\s[\]|&]*/g, "");
    return `<script${classic}>${js}</script>`;
  });
}
