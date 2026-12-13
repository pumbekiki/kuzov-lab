import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const configPath = path.join(root, 'config.js');
const htmlPath = path.join(root, 'index.html');

const configSource = fs.readFileSync(configPath, 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(configSource, sandbox, { filename: 'config.js' });

const cfg = sandbox.window.SITE_CONFIG;
if (!cfg || !cfg.seo) {
  console.error('SITE_CONFIG.seo not found in config.js');
  process.exit(1);
}

function escAttr(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const siteUrl = String(cfg.seo.siteUrl || '').replace(/\/+$/, '');
const canonical = siteUrl ? `${siteUrl}/` : '';
const ogImgRaw = String(cfg.seo.ogImage || 'assets/img/og.jpg').replace(/^\/+/, '');
const ogImage = siteUrl ? `${siteUrl}/${ogImgRaw}` : ogImgRaw;
const title = escAttr(cfg.seo.title || cfg.brand?.name || '');
const description = escAttr(cfg.seo.description || '');
const themeColor = escAttr(cfg.seo.themeColor || '#111214');

const lines = [
  '  <!-- META:START -->',
  `  <title>${title}</title>`,
  `  <meta name="description" content="${description}">`,
  `  <meta name="theme-color" content="${themeColor}">`,
  canonical ? `  <link rel="canonical" href="${escAttr(canonical)}">` : '',
  '  <meta property="og:type" content="website">',
  '  <meta property="og:locale" content="ru_RU">',
  `  <meta property="og:title" content="${title}">`,
  `  <meta property="og:description" content="${description}">`,
  canonical ? `  <meta property="og:url" content="${escAttr(canonical)}">` : '',
  `  <meta property="og:image" content="${escAttr(ogImage)}">`,
  '  <meta name="twitter:card" content="summary_large_image">',
  '  <!-- META:END -->'
].filter(Boolean).join('\n');

const html = fs.readFileSync(htmlPath, 'utf8');
const re = /<!-- META:START -->[\s\S]*?<!-- META:END -->/;
if (!re.test(html)) {
  console.error('Markers <!-- META:START --> / <!-- META:END --> not found in index.html');
  process.exit(1);
}

const nextHtml = html.replace(re, lines.trim());
fs.writeFileSync(htmlPath, nextHtml, 'utf8');
console.log('Synced static meta tags in index.html from config.js');
