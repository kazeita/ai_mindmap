// Vite plugin: gives every tab its own HTML page at build time, so search
// engines and AI assistants that don't run JavaScript still see what each
// app is. For each entry in src/seo/pages.js it writes <path>/index.html
// with its own title, description, canonical link, Open Graph tags, JSON-LD
// and a readable summary inside #root (React replaces it on load). It also
// writes sitemap.xml, robots.txt, llms.txt and llms-full.txt.
import { readFileSync } from "node:fs";
import { SITE, PAGES } from "../src/seo/pages.js";
import { RELEASES, FAVORITES } from "../src/yoasobi/releases.js";
import { SUBJECTS } from "../src/fib-lab/levels.js";
import { TOTAL as FIB_LEVELS } from "../src/fib-lab/aiLevels.js";

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const url = (path) => SITE.url + path;
// JSON inside <script> must not be able to close the tag.
const ldJson = (data) => JSON.stringify(data, null, 1).replace(/</g, "\\u003c");

function endlessWay() {
  const raw = readFileSync(new URL("../src/stories/endless-way.txt", import.meta.url), "utf8");
  const [title, ...paragraphs] = raw
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return { title, paragraphs: paragraphs.filter((p) => !["〇", "⁂", "* * *"].includes(p)) };
}

function tracks() {
  const seen = new Set();
  return [...FAVORITES, ...RELEASES].filter((t) => !seen.has(t.title) && seen.add(t.title));
}

function entity(page) {
  const base = {
    "@type": page.type,
    "@id": `${url(page.path)}#main`,
    name: page.name,
    description: page.description,
    url: url(page.path),
    inLanguage: page.lang || "en",
    isAccessibleForFree: true,
    isPartOf: { "@id": `${SITE.url}/#website` },
  };
  if (page.image) base.image = url(page.image);
  if (page.type === "WebApplication") {
    Object.assign(base, {
      applicationCategory: page.category,
      operatingSystem: "Any (runs in a web browser)",
      browserRequirements: "Requires JavaScript",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    });
    if (page.facts) base.featureList = page.facts;
  }
  if (page.id === "fib") {
    base.about = Object.values(SUBJECTS).map((s) => s.name);
  }
  if (page.type === "ShortStory") {
    Object.assign(base, {
      genre: ["Fan fiction", "Fantasy", "Travel"],
      about: page.about.map((name) => ({ "@type": "CreativeWork", name })),
      character: page.characters.map((name) => ({ "@type": "Person", name })),
    });
    if (page.fullText) base.wordCount = endlessWay().paragraphs.join(" ").split(/\s+/).length;
  }
  if (page.tracks) {
    const list = tracks();
    Object.assign(base, {
      byArtist: { "@type": "MusicGroup", name: "YOASOBI", sameAs: "https://open.spotify.com/artist/64tJ2EAv1R6UaZqc4iOCyj" },
      numTracks: list.length,
      track: list.map((t) => ({
        "@type": "MusicRecording",
        name: t.title,
        ...(t.native && t.native !== t.title ? { alternateName: t.native } : {}),
        url: `https://open.spotify.com/${t.type}/${t.id}`,
      })),
    });
  }
  return base;
}

function jsonLd(page) {
  const graph = [
    { "@type": "WebSite", "@id": `${SITE.url}/#website`, name: SITE.name, url: `${SITE.url}/`, description: SITE.description },
    entity(page),
  ];
  if (page.path !== "/") {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE.name, item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: page.name, item: url(page.path) },
      ],
    });
  }
  if (page.faq) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: page.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

function head(page) {
  const image = page.image ? url(page.image) : null;
  return [
    `<meta name="description" content="${esc(page.description)}" />`,
    `<link rel="canonical" href="${url(page.path)}" />`,
    `<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />`,
    `<meta property="og:site_name" content="${esc(SITE.name)}" />`,
    `<meta property="og:type" content="${page.type === "ShortStory" ? "article" : "website"}" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:url" content="${url(page.path)}" />`,
    page.lang === "vi" ? `<meta property="og:locale" content="vi_VN" />` : `<meta property="og:locale" content="en_US" />`,
    image && `<meta property="og:image" content="${image}" />`,
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    image && `<meta name="twitter:image" content="${image}" />`,
    `<link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt" />`,
    `<script type="application/ld+json">${ldJson(jsonLd(page))}</script>`,
    // The summary is only a fallback: it waits 2s, so anyone running the app
    // sees the app, while text-only readers and no-JS visitors get the summary.
    `<style>.seo-static{max-width:720px;margin:0 auto;padding:40px 20px 64px;font:17px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif;color:#2b2b33;animation:seo-wait 0s 2s both}.seo-static h1{font-size:30px;line-height:1.2}.seo-static p,.seo-static li{margin:0 0 .9em}.seo-static nav{margin-top:40px;font-size:15px}@keyframes seo-wait{from{visibility:hidden}to{visibility:visible}}</style>`,
  ]
    .filter(Boolean)
    .map((l) => `    ${l}`)
    .join("\n");
}

function body(page) {
  const out = [`<main class="seo-static">`, `<h1>${esc(page.name)}</h1>`];
  for (const p of page.summary) out.push(`<p>${esc(p)}</p>`);
  if (page.facts) out.push(`<h2>Key facts</h2>`, `<ul>${page.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`);
  if (page.id === "fib") {
    out.push(`<p>Subjects: ${Object.values(SUBJECTS).map((s) => esc(s.name)).join(", ")}. Levels: ${FIB_LEVELS.toLocaleString("en-US")}.</p>`);
  }
  if (page.tracks) {
    out.push(`<h2>Songs on the page</h2>`, `<ul>${tracks().map((t) => `<li>${esc(t.title)}${t.native && t.native !== t.title ? ` (${esc(t.native)})` : ""}${t.note ? ` — ${esc(t.note)}` : ""}</li>`).join("")}</ul>`);
  }
  if (page.faq) {
    out.push(`<h2>Questions</h2>`);
    for (const [q, a] of page.faq) out.push(`<h3>${esc(q)}</h3>`, `<p>${esc(a)}</p>`);
  }
  if (page.fullText) {
    const story = endlessWay();
    out.push(`<h2>The story</h2>`, `<article>`);
    for (const p of story.paragraphs) out.push(`<p>${p.split("\n").map(esc).join("<br>")}</p>`);
    out.push(`</article>`);
  }
  if (page.textUrl) out.push(`<p><a href="${page.textUrl}">Open ${esc(page.name)} on its own page</a></p>`);
  out.push(
    `<nav aria-label="More from ${esc(SITE.name)}"><p>More from ${esc(SITE.name)}:</p><ul>${PAGES.filter((p) => p !== page)
      .map((p) => `<li><a href="${p.path}">${esc(p.name)}</a>: ${esc(p.description)}</li>`)
      .join("")}</ul></nav>`,
    `</main>`,
  );
  return out.join("\n");
}

function render(template, page) {
  return template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>\n${head(page)}`)
    .replace(/<div id="root"><\/div>/, `<div id="root">${body(page)}</div>`);
}

function llms(full) {
  const lines = [`# ${SITE.name}`, "", `> ${SITE.description}`, "", "All apps are free, need no account and run in the browser.", "", "## Apps", ""];
  for (const p of PAGES) lines.push(`- [${p.name}](${url(p.path)}): ${p.description}`);
  lines.push("", "## Optional", "", `- [Full descriptions](${SITE.url}/llms-full.txt): every app in detail, with FAQs`, `- [Sitemap](${SITE.url}/sitemap.xml)`);
  if (!full) return lines.join("\n") + "\n";

  const out = [`# ${SITE.name}`, "", `> ${SITE.description}`, ""];
  for (const p of PAGES) {
    out.push(`## ${p.name}`, "", `URL: ${url(p.path)}`, "", ...p.summary.flatMap((s) => [s, ""]));
    if (p.facts) out.push(...p.facts.map((f) => `- ${f}`), "");
    if (p.id === "fib") out.push(`Subjects: ${Object.values(SUBJECTS).map((s) => s.name).join(", ")}.`, "");
    if (p.tracks) out.push("Songs:", ...tracks().map((t) => `- ${t.title}${t.native && t.native !== t.title ? ` (${t.native})` : ""}`), "");
    if (p.faq) for (const [q, a] of p.faq) out.push(`### ${q}`, "", a, "");
    if (p.textUrl) out.push(`Full page: ${url(p.textUrl)}`, "");
  }
  return out.join("\n");
}

function sitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const extra = PAGES.filter((p) => p.textUrl).map((p) => p.textUrl);
  const urls = [...PAGES.map((p) => p.path), ...extra];
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls.map((u) => `  <url><loc>${url(u)}</loc><lastmod>${today}</lastmod></url>`),
    `</urlset>`,
    "",
  ].join("\n");
}

// Named AI crawlers are listed so it is explicit that they are welcome;
// "*" already allows everyone else.
const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot", "Bingbot"];
const robots = () =>
  [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "",
    ...AI_BOTS.flatMap((b) => [`User-agent: ${b}`, "Allow: /", "Disallow: /api/", ""]),
    `Sitemap: ${SITE.url}/sitemap.xml`,
    "",
  ].join("\n");

export default function seo() {
  return {
    name: "promes-seo",
    apply: "build",
    generateBundle: {
      // Vite only adds index.html to the bundle in its own generateBundle.
      order: "post",
      handler(_options, bundle) {
        const index = bundle["index.html"];
        if (!index) return;
        const template = String(index.source);
        for (const page of PAGES) {
          const html = render(template, page);
          if (page.path === "/") index.source = html;
          else this.emitFile({ type: "asset", fileName: `${page.path.slice(1)}/index.html`, source: html });
        }
        const files = { "sitemap.xml": sitemap(), "robots.txt": robots(), "llms.txt": llms(false), "llms-full.txt": llms(true) };
        for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: "asset", fileName, source });
      },
    },
  };
}
