import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const KUROCO_PAGES_DIR = path.join(ROOT, '.kuroco', 'pages');
const BUILD_DIR = path.join(ROOT, 'build');
const siteDataPath = path.join(ROOT, '.kuroco', 'site-data.json');
const siteConfig = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'),
);

const envPath = path.join(ROOT, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const siteData = fs.existsSync(siteDataPath)
  ? JSON.parse(fs.readFileSync(siteDataPath, 'utf8'))
  : null;
const defaultLocale = siteData?.defaultLocale || siteConfig.defaultLocale || 'ja';
const homeMode = siteData?.homeMode || 'help';
const defaultSettings = siteData?.localesData?.[defaultLocale]?.settings;
const analyticsId = (defaultSettings?.analyticsId || '').trim();
const isNoindex = Boolean(defaultSettings?.noindex);
const locales = siteData?.locales || siteConfig.locales || [defaultLocale];
const siteUrl = String(process.env.SITE_URL || siteConfig.siteUrl || '').replace(
  /\/+$/,
  '',
);
if (!siteUrl) {
  throw new Error(
    '[copy-pages] Missing SITE_URL. Set it in Cloudflare Pages environment variables or local .env.',
  );
}
const customOgUrl = (defaultSettings?.ogImageUrl || '').trim();
const ogImageUrl = /^https?:\/\//i.test(customOgUrl)
  ? customOgUrl
  : siteUrl
    ? `${siteUrl}/img/og-image.jpg`
    : '/img/og-image.jpg';

function injectNoindex(html, noindex) {
  if (!noindex || /name=["']robots["']/i.test(html)) return html;
  const tag = '<meta name="robots" content="noindex, nofollow" />';
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${tag}\n</head>`);
  }
  return html;
}

function injectOgImage(html, imageUrl) {
  if (!imageUrl || /property=["']og:image["']/i.test(html)) return html;
  const tags = [
    `<meta property="og:image" content="${imageUrl}" />`,
    /name=["']twitter:card["']/i.test(html)
      ? ''
      : `<meta name="twitter:card" content="summary_large_image" />`,
    /name=["']twitter:image["']/i.test(html)
      ? ''
      : `<meta name="twitter:image" content="${imageUrl}" />`,
  ]
    .filter(Boolean)
    .join('\n');

  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${tags}\n</head>`);
  }
  return html;
}

function injectAnalytics(html, id) {
  if (!id || html.includes(id)) return html;

  let headSnippet = '';
  let bodySnippet = '';
  if (/^GTM-[A-Z0-9]+$/i.test(id)) {
    headSnippet = `<!-- Google Tag Manager -->\n<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${id}');</script>\n<!-- End Google Tag Manager -->`;
    bodySnippet = `<!-- Google Tag Manager (noscript) -->\n<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${id}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>\n<!-- End Google Tag Manager (noscript) -->`;
  } else if (/^G-[A-Z0-9]+$/i.test(id)) {
    headSnippet = `<!-- Google tag (gtag.js) -->\n<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>\n<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');</script>`;
  } else {
    return html;
  }

  let out = html;
  if (/<head[^>]*>/i.test(out)) {
    out = out.replace(/<head[^>]*>/i, (m) => `${m}\n${headSnippet}`);
  } else if (/<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, `${headSnippet}\n</head>`);
  }
  if (bodySnippet && /<body[^>]*>/i.test(out)) {
    out = out.replace(/<body[^>]*>/i, (m) => `${m}\n${bodySnippet}`);
  }
  return out;
}

function writePage(srcFile, dstFile) {
  fs.mkdirSync(path.dirname(dstFile), {recursive: true});
  const html = fs.readFileSync(srcFile, 'utf8');
  const withNoindex = injectNoindex(html, isNoindex);
  const withOg = injectOgImage(withNoindex, ogImageUrl);
  fs.writeFileSync(dstFile, injectAnalytics(withOg, analyticsId), 'utf8');
}

if (fs.existsSync(KUROCO_PAGES_DIR)) {
  for (const locale of fs.readdirSync(KUROCO_PAGES_DIR)) {
    const localeSrc = path.join(KUROCO_PAGES_DIR, locale);
    if (!fs.statSync(localeSrc).isDirectory()) continue;

    // In LP mode, overwrite build/index.html (and build/<locale>/index.html)
    // with the standalone HTML from Kuroco home_page_slug.
    if (homeMode === 'lp') {
      const homeSrc = path.join(localeSrc, '__home__', 'index.html');
      if (fs.existsSync(homeSrc)) {
        const homeDst =
          locale === defaultLocale
            ? path.join(BUILD_DIR, 'index.html')
            : path.join(BUILD_DIR, locale, 'index.html');
        writePage(homeSrc, homeDst);
        console.log(
          `[copy-pages] [home:${locale}] -> ${path.relative(ROOT, homeDst).replace(/\\/g, '/')}`,
        );
      }
    }

    for (const slug of fs.readdirSync(localeSrc)) {
      if (slug === '__home__') continue;
      const srcFile = path.join(localeSrc, slug, 'index.html');
      if (!fs.existsSync(srcFile)) continue;
      const dstFile =
        locale === defaultLocale
          ? path.join(BUILD_DIR, slug, 'index.html')
          : path.join(BUILD_DIR, locale, slug, 'index.html');
      writePage(srcFile, dstFile);
      console.log(
        `[copy-pages] ${locale}/${slug}/index.html -> ${path.relative(ROOT, dstFile).replace(/\\/g, '/')}`,
      );
    }
  }
}

// Write arbitrary root-level files (e.g. googleXXXX.html, custom robots.txt, llms.txt)
// configured in Kuroco Site Settings.
const reservedRootFiles = new Set([
  'index.html',
  '404.html',
  'sitemap.xml',
  'img',
  'assets',
  'docs',
  'help',
  'search',
  'preview',
  'contact',
  ...locales.map((l) => l.toLowerCase()),
]);
const rootFiles = Array.isArray(defaultSettings?.rootFiles)
  ? defaultSettings.rootFiles
  : [];
let hasCustomRobots = false;
fs.mkdirSync(BUILD_DIR, {recursive: true});

for (const rf of rootFiles) {
  const name = String(rf?.name || '').trim();
  if (
    !name ||
    name === '.' ||
    name === '..' ||
    name.includes('..') ||
    !/^[a-zA-Z0-9._-]+$/.test(name) ||
    reservedRootFiles.has(name.toLowerCase())
  ) {
    console.warn(`[copy-pages] Skipping unsafe/reserved root file: "${name}"`);
    continue;
  }
  const dstFile = path.join(BUILD_DIR, name);
  fs.writeFileSync(dstFile, String(rf?.content ?? ''), 'utf8');
  console.log(`[copy-pages] root file -> build/${name}`);
  if (name.toLowerCase() === 'robots.txt') {
    hasCustomRobots = true;
  }
}

// Generate build/robots.txt unless overridden via Site Settings.
// Always keep Allow: / even when noindex=true so crawlers can read the meta noindex tag.
if (!hasCustomRobots) {
  const robotsLines = isNoindex
    ? ['User-agent: *', 'Allow: /', '']
    : [
        'User-agent: *',
        'Allow: /',
        '',
        ...locales.map((loc) =>
          loc === defaultLocale
            ? `Sitemap: ${siteUrl}/sitemap.xml`
            : `Sitemap: ${siteUrl}/${loc}/sitemap.xml`,
        ),
        '',
      ];
  fs.writeFileSync(
    path.join(BUILD_DIR, 'robots.txt'),
    robotsLines.join('\n'),
    'utf8',
  );
  console.log(`[copy-pages] robots.txt -> build/robots.txt (noindex=${isNoindex})`);
}
