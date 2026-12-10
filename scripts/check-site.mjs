// Checks the production build in dist/ without a browser. Run after `npm run build`.
//
// 1. Every word of the first site is still here: each text phrase of legacy/index.html
//    (headings, copy, labels, chart names, dossier text) must appear in the new page.
// 2. Every link works: in-page anchors point at an id that exists, files exist, mail links
//    go to contact@starports.ai, and nothing loads from another host.
// 3. House rules: no em or en dashes, no named launch providers, American spelling.
// 4. vercel.json's Content-Security-Policy holds the hash of every inline script.
//
// Usage: node scripts/check-site.mjs
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
const base = (process.env.STARPORTS_BASE_PATH ?? '').replace(/\/$/, '');
const failures = [];
const fail = (msg) => failures.push(msg);

function localFile(url) {
  const path = url.split(/[?#]/)[0];
  if (!path.startsWith(`${base}/`)) return null;
  return join(dist, path.slice(base.length + 1) || 'index.html');
}

const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");

/** Visible text and the attributes that carry words, as a list of phrases */
function phrases(html) {
  const body = html.slice(html.indexOf('<body'));
  const cleaned = body
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<title>[\s\S]*?<\/title>/gi, ' ');
  const out = [];
  for (const m of cleaned.matchAll(/\s(aria-label|data-name|data-kicker|data-place|data-body)="([^"]*)"/g)) out.push(decode(m[2]));
  for (const m of cleaned.matchAll(/data-meta="([^"]*)"/g)) for (const pair of decode(m[1]).split('|')) out.push(...pair.split('::'));
  for (const chunk of cleaned.split(/<[^>]+>/)) {
    const t = decode(chunk).replace(/\s+/g, ' ').trim();
    if (t) out.push(t);
  }
  return out;
}

/** All the words a reader or a screen reader gets: text plus attributes plus data blocks */
function corpus(html) {
  const text = phrases(html).join(' \n ');
  const data = [...html.matchAll(/<script type="application\/(?:ld\+)?json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join(' ');
  return (text + ' ' + decode(data)).replace(/\s+/g, ' ');
}

const legacy = readFileSync(join(root, 'legacy/index.html'), 'utf8');
const page = readFileSync(join(dist, 'index.html'), 'utf8');
const have = corpus(page);

// Glyphs that were decoration, not words: bullets and arrows
const decoration = /^[●↓↑→←·\s]+$/;
// The contact form replaced the mail address on Dec 4, 2026, so the address is no longer on the page.
const retired = new Set(['contact@starports.ai']);
const oldPhrases = [...new Set(phrases(legacy).map((p) => p.replace(/[↑↓→]/g, '').replace(/[ ]/g, '').trim()))].filter(
  (p) => p && !decoration.test(p) && p !== '0' && !retired.has(p),
);
let missing = 0;
for (const p of oldPhrases) {
  if (!have.includes(p)) {
    missing++;
    fail(`Missing words from the first site: "${p}"`);
  }
}
console.log(`Words: ${oldPhrases.length - missing} of ${oldPhrases.length} phrases from the first site are on the new page`);

// Links
const ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const hrefs = [...page.matchAll(/\shref="([^"]+)"/g)].map((m) => decode(m[1]));
for (const href of hrefs) {
  if (href.startsWith('#')) {
    if (!ids.has(href.slice(1))) fail(`Broken anchor: ${href}`);
  } else if (href.startsWith('mailto:')) {
    if (!href.startsWith('mailto:contact@starports.ai')) fail(`Mail link to the wrong address: ${href}`);
  } else if (href.startsWith('/')) {
    const file = localFile(href);
    if (!file || (!existsSync(file) && !existsSync(`${file}.html`))) fail(`Broken link: ${href}`);
  } else if (/^https:\/\/starports\.ai\//.test(href)) {
    // canonical and og:url
  } else {
    fail(`Link or asset from another host: ${href}`);
  }
}
for (const m of page.matchAll(/\ssrc="([^"]+)"/g)) {
  if (!m[1].startsWith('/')) fail(`Script or image from another host: ${m[1]}`);
  else {
    const file = localFile(m[1]);
    if (!file || !existsSync(file)) fail(`Missing file: ${m[1]}`);
  }
}
console.log(`Links: ${hrefs.length} checked, ${ids.size} ids on the page`);

// House rules, on what a reader sees
const readable = corpus(page) + ' ' + corpus(readFileSync(join(dist, '404.html'), 'utf8'));
if (/[–—]/.test(readable)) fail('An em or en dash is on the page');
for (const name of [/space\s?x/i, /blue origin/i]) if (name.test(readable)) fail(`A launch provider is named: ${name}`);
for (const [uk, us] of [['harbour', 'harbor'], ['colour', 'color'], ['centre', 'center'], ['catalogue ', 'catalog '], ['organis', 'organiz'], ['metre', 'meter'], ['tonne-', 'ton-']]) {
  if (readable.toLowerCase().includes(uk)) fail(`British spelling "${uk}", use "${us}"`);
}

// CSP: every executable inline script needs its hash in vercel.json
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const csp = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
for (const file of readdirSync(dist).filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(join(dist, file), 'utf8');
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="application\/(?:ld\+)?json")[^>]*>([\s\S]*?)<\/script>/g)) {
    const hash = `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`;
    if (!csp.includes(hash)) fail(`${file}: inline script hash ${hash} is not in the Content-Security-Policy`);
  }
}

if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('All checks passed.');
