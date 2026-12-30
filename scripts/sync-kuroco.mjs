import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const KUROCO_DIR = path.join(ROOT, '.kuroco');
const BLOCKS_DIR = path.join(KUROCO_DIR, 'blocks');
const MANIFEST_PATH = path.join(KUROCO_DIR, 'manifest.json');
const DOCS_DIR = path.join(ROOT, 'docs');
const STATIC_DIR = path.join(ROOT, 'static');
const I18N_DIR = path.join(ROOT, 'i18n');

const envPath = path.join(ROOT, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const siteConfig = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'),
);

const API_BASE = String(
  process.env.KUROCO_API_URL || siteConfig.kurocoApiUrl || '',
).replace(/\/+$/, '');
const SITE_URL = String(process.env.SITE_URL || siteConfig.siteUrl || '').replace(
  /\/+$/,
  '',
);
if (!API_BASE) {
  throw new Error(
    '[sync-kuroco] Missing KUROCO_API_URL. Set it in Cloudflare Pages environment variables or local .env.',
  );
}
if (!SITE_URL) {
  throw new Error(
    '[sync-kuroco] Missing SITE_URL. Set it in Cloudflare Pages environment variables or local .env.',
  );
}
const API_ID = Number(process.env.KUROCO_API_ID || siteConfig.kurocoApiId || 1);
const AI_API_ID = Number(
  process.env.KUROCO_AI_API_ID || siteConfig.kurocoAiApiId || 2,
);
const CONTACT_INQUIRY_ID = Number(
  process.env.KUROCO_CONTACT_INQUIRY_ID || siteConfig.contactInquiryId || 0,
);
const INITIAL_DEFAULT_LOCALE = siteConfig.defaultLocale || 'ja';
const FALLBACK_LOCALES = Array.isArray(siteConfig.locales)
  ? siteConfig.locales
  : [INITIAL_DEFAULT_LOCALE];

const KUROCO_TO_DOCUSAURUS_LOCALE = {
  zh_CN: 'zh-Hans',
  zh_TW: 'zh-Hant',
  zh_HK: 'zh-Hant',
  zh: 'zh-Hans',
  pt_BR: 'pt-BR',
  es_MX: 'es-MX',
  es_US: 'es-US',
};

const LOCALE_LABELS = {
  ja: '日本語',
  en: 'English',
  ms: 'Bahasa Melayu',
  ko: '한국어',
  'zh-Hans': '简体中文',
  'zh-Hant': '繁體中文',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
  pt: 'Português',
  'pt-BR': 'Português (BR)',
  it: 'Italiano',
  vi: 'Tiếng Việt',
  th: 'ไทย',
  id: 'Bahasa Indonesia',
  ru: 'Русский',
};

const NAV_LABELS = {
  ja: {search: '検索', helpHome: 'ヘルプトップ'},
  en: {search: 'Search', helpHome: 'Help Center'},
  ms: {search: 'Carian', helpHome: 'Pusat Bantuan'},
  ko: {search: '검색', helpHome: '도움말 센터'},
  'zh-Hans': {search: '搜索', helpHome: '帮助中心'},
  'zh-Hant': {search: '搜尋', helpHome: '說明中心'},
  fr: {search: 'Recherche', helpHome: 'Centre d’aide'},
  de: {search: 'Suche', helpHome: 'Hilfe-Center'},
  es: {search: 'Buscar', helpHome: 'Centro de ayuda'},
  vi: {search: 'Tìm kiếm', helpHome: 'Trung tâm trợ giúp'},
  th: {search: 'ค้นหา', helpHome: 'ศูนย์ช่วยเหลือ'},
};

function toDocusaurusLocale(kurocoCode) {
  const code = String(kurocoCode || '').trim();
  return KUROCO_TO_DOCUSAURUS_LOCALE[code] || code.replace(/_/g, '-');
}

function parseSupportedLocales(rawValue) {
  const rawCodes = String(rawValue || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const sourceList = rawCodes.length > 0 ? rawCodes : FALLBACK_LOCALES;
  const seen = new Set();
  const entries = [];

  for (const code of sourceList) {
    const docLocale = toDocusaurusLocale(code);
    if (!docLocale || seen.has(docLocale)) continue;
    seen.add(docLocale);
    entries.push({
      kurocoLang: code,
      locale: docLocale,
      label: LOCALE_LABELS[docLocale] || docLocale,
    });
  }

  return entries.length > 0
    ? entries
    : [{kurocoLang: 'ja', locale: 'ja', label: '日本語'}];
}

const SYNC_TS = Date.now();

async function fetchJson(url) {
  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}_ts=${SYNC_TS}`, {
    headers: {Accept: 'application/json'},
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return res.json();
}

async function fetchAllPages(endpoint, locale) {
  const items = [];
  let pageID = 1;
  while (true) {
    const sep = endpoint.includes('?') ? '&' : '?';
    const url = `${API_BASE}/rcms-api/${API_ID}/${endpoint}${sep}_lang=${encodeURIComponent(locale)}&cnt=100&pageID=${pageID}`;
    const data = await fetchJson(url);
    if (Array.isArray(data.list)) {
      items.push(...data.list);
    }
    const totalPageCnt = Number(data.pageInfo?.totalPageCnt || 1);
    if (pageID >= totalPageCnt) break;
    pageID += 1;
  }
  return items;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, {recursive: true});
}

function cleanDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, {recursive: true, force: true});
  }
  ensureDir(dir);
}

function escapeMdxText(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function yamlString(str) {
  return JSON.stringify(String(str ?? ''));
}

const BLOCK_KEY_TO_TYPE = {
  ext_3: 'heading',
  ext_4: 'body',
  ext_5: 'image',
  ext_6: 'callout',
  ext_7: 'code',
  ext_8: 'table',
  ext_9: 'embed',
  ext_col_03: 'heading',
  ext_col_04: 'body',
  ext_col_05: 'image',
  ext_col_06: 'callout',
  ext_col_07: 'code',
  ext_col_08: 'table',
  ext_col_09: 'embed',
};

function extractBlocks(item) {
  const types = Array.isArray(item.block_editor) ? item.block_editor : [];
  const blocks = [];
  for (let i = 0; i < types.length; i += 1) {
    const rawType = types[i];
    if (!rawType) continue;
    const type = BLOCK_KEY_TO_TYPE[rawType] || rawType;
    const fieldValues = item[type];
    const value = Array.isArray(fieldValues) ? fieldValues[i] : undefined;
    if (value === undefined || value === null || value === '') continue;
    if (
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).length === 0
    ) {
      continue;
    }
    blocks.push({type, value});
  }
  return blocks;
}

function extractSelectKey(val, fallback = 'help') {
  if (typeof val === 'string' && val.trim()) return val.trim();
  if (val && typeof val === 'object' && typeof val.key === 'string' && val.key.trim()) {
    return val.key.trim();
  }
  return fallback;
}

function normalizeUrl(rawUrl, locale, staticSlugs, defaultLocale) {
  const url = String(rawUrl ?? '').trim();
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('mailto:') || url.startsWith('tel:')) {
    return url;
  }
  let clean = url.startsWith('/') ? url : `/${url}`;
  // Strip explicit default locale prefix (e.g. /ja/privacy/ -> /privacy/)
  if (
    locale === defaultLocale &&
    (clean === `/${defaultLocale}` || clean.startsWith(`/${defaultLocale}/`))
  ) {
    clean = clean.slice(defaultLocale.length + 1) || '/';
  }
  const firstSegment = clean.replace(/^\/+/, '').split('/')[0];
  if (staticSlugs.has(firstSegment)) {
    return `pathname://${clean.endsWith('/') ? clean : `${clean}/`}`;
  }
  return clean;
}

function parseLinkPairs(labels, urls, locale, staticSlugs, defaultLocale) {
  const labelArr = Array.isArray(labels) ? labels : [];
  const urlArr = Array.isArray(urls) ? urls : [];
  const pairs = [];
  for (let i = 0; i < Math.max(labelArr.length, urlArr.length); i += 1) {
    const label = String(labelArr[i] ?? '').trim();
    const rawHref = String(urlArr[i] ?? '').trim();
    if (!label || !rawHref) continue;
    const href = normalizeUrl(rawHref, locale, staticSlugs, defaultLocale);
    const isExternal = /^https?:\/\//i.test(href);
    pairs.push({label, href, rawHref, isExternal});
  }
  return pairs;
}

function hexToRgb(hex) {
  const clean = String(hex ?? '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function mixHex(rgb, target, ratio) {
  const toHex = (n) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rgb.r + (target.r - rgb.r) * ratio)}${toHex(rgb.g + (target.g - rgb.g) * ratio)}${toHex(rgb.b + (target.b - rgb.b) * ratio)}`;
}

function generateBrandCss(primaryHex) {
  const rgb = hexToRgb(primaryHex) || hexToRgb('#2563eb');
  const black = {r: 0, g: 0, b: 0};
  const white = {r: 255, g: 255, b: 255};
  const base = mixHex(rgb, black, 0);
  const darkBase = mixHex(rgb, white, 0.22);
  const darkRgb = hexToRgb(darkBase);

  return `/* Auto-generated by scripts/sync-kuroco.mjs — do not edit manually */
:root {
  --ifm-color-primary: ${base};
  --ifm-color-primary-dark: ${mixHex(rgb, black, 0.1)};
  --ifm-color-primary-darker: ${mixHex(rgb, black, 0.16)};
  --ifm-color-primary-darkest: ${mixHex(rgb, black, 0.28)};
  --ifm-color-primary-light: ${mixHex(rgb, white, 0.12)};
  --ifm-color-primary-lighter: ${mixHex(rgb, white, 0.2)};
  --ifm-color-primary-lightest: ${mixHex(rgb, white, 0.34)};
}

[data-theme='dark'] {
  --ifm-color-primary: ${darkBase};
  --ifm-color-primary-dark: ${mixHex(darkRgb, black, 0.1)};
  --ifm-color-primary-darker: ${mixHex(darkRgb, black, 0.16)};
  --ifm-color-primary-darkest: ${mixHex(darkRgb, black, 0.28)};
  --ifm-color-primary-light: ${mixHex(darkRgb, white, 0.12)};
  --ifm-color-primary-lighter: ${mixHex(darkRgb, white, 0.2)};
  --ifm-color-primary-lightest: ${mixHex(darkRgb, white, 0.34)};
}
`;
}

function parseInquiryForm(rawDetails) {
  if (!rawDetails || !rawDetails.cols || typeof rawDetails.cols !== 'object') {
    return null;
  }
  const cols = rawDetails.cols;
  const orderedKeys = Array.isArray(rawDetails.ordered_keys) && rawDetails.ordered_keys.length > 0
    ? rawDetails.ordered_keys
    : Object.keys(cols).sort(
        (a, b) => Number(cols[b]?.order_no || 0) - Number(cols[a]?.order_no || 0),
      );

  const mapSubmitKey = (key) => {
    if (key === 'from_mail') return 'email';
    return key;
  };

  const fields = [];
  for (const key of orderedKeys) {
    const col = cols[key];
    if (!col || Number(col.required) === 0) continue;

    const rawOptions = Array.isArray(col.options) ? col.options : [];
    const options = rawOptions
      .map((opt) => {
        if (typeof opt === 'string') return {key: opt, label: opt};
        const optKey = String(opt?.key ?? opt?.value ?? '');
        const optLabel = String(opt?.value ?? opt?.val ?? opt?.label ?? optKey);
        return {
          key: optKey,
          label: optLabel,
          isDefault: Boolean(opt?.default),
        };
      })
      .filter((o) => o.key !== '');

    const attr = col.attribute || {};
    fields.push({
      key,
      submitKey: mapSubmitKey(key),
      title: String(col.title || key),
      msg: String(col.msg || ''),
      type: Number(col.type || 1),
      required: Number(col.required ?? 1),
      placeholder: String(attr.placeholder || ''),
      options,
      isEmail:
        key === 'from_mail' ||
        key === 'email' ||
        attr.type === 'email',
    });
  }

  return {
    inquiryId: Number(rawDetails.inquiry_id || CONTACT_INQUIRY_ID),
    title: String(rawDetails.inquiry_name || ''),
    description: String(rawDetails.inquiry_info || ''),
    thanksText: String(rawDetails.thanks_text || ''),
    fields,
  };
}

function sortCategories(a, b) {
  const wa = a.category_weight !== '' && a.category_weight != null ? Number(a.category_weight) : 999999;
  const wb = b.category_weight !== '' && b.category_weight != null ? Number(b.category_weight) : 999999;
  if (wa !== wb) return wa - wb;
  return Number(a.topics_category_id) - Number(b.topics_category_id);
}

function sortArticles(a, b) {
  const oa = Number(a.order_no || 0);
  const ob = Number(b.order_no || 0);
  if (oa !== ob) return ob - oa;
  if (a.ymd && b.ymd && a.ymd !== b.ymd) return a.ymd < b.ymd ? 1 : -1;
  return Number(a.topics_id) - Number(b.topics_id);
}

function sanitizeSegment(str, fallback) {
  const cleaned = String(str ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

function buildCategoryTree(categories) {
  const byId = new Map();
  const childrenByParent = new Map();

  for (const cat of categories) {
    const id = String(cat.topics_category_id);
    const parentId = cat.parent_id ? String(cat.parent_id) : '';
    const slug = sanitizeSegment(cat.slug, `cat-${id}`);
    byId.set(id, {
      id,
      name: cat.category_nm || slug,
      slug,
      parentId,
      weight: cat.category_weight,
      path: slug,
    });
  }

  for (const cat of byId.values()) {
    const parentKey = cat.parentId && byId.has(cat.parentId) ? cat.parentId : '';
    if (!childrenByParent.has(parentKey)) childrenByParent.set(parentKey, []);
    childrenByParent.get(parentKey).push(cat);
  }

  const computePath = (cat, visited = new Set()) => {
    if (visited.has(cat.id)) return cat.slug;
    visited.add(cat.id);
    if (!cat.parentId || !byId.has(cat.parentId)) return cat.slug;
    return `${computePath(byId.get(cat.parentId), visited)}/${cat.slug}`;
  };

  for (const cat of byId.values()) {
    cat.path = computePath(cat);
  }

  for (const [parentKey, list] of childrenByParent.entries()) {
    list.sort((a, b) => {
      const wa = a.weight !== '' && a.weight != null ? Number(a.weight) : 999999;
      const wb = b.weight !== '' && b.weight != null ? Number(b.weight) : 999999;
      if (wa !== wb) return wa - wb;
      return Number(a.id) - Number(b.id);
    });
    childrenByParent.set(parentKey, list);
  }

  return {byId, childrenByParent, roots: childrenByParent.get('') || []};
}

function buildMdx({article, docId, routeSlug, blocks, locale, fallbackOf}) {
  const blockLocale = fallbackOf ? fallbackOf.blockLocale : locale;
  const lines = [
    '---',
    `id: ${yamlString(docId)}`,
    `title: ${yamlString(article.subject || docId)}`,
    `description: ${yamlString(article.description || '')}`,
    `slug: ${yamlString(routeSlug)}`,
    `sidebar_label: ${yamlString(article.subject || docId)}`,
    '---',
    '',
  ];

  if (fallbackOf) {
    lines.push("import Head from '@docusaurus/Head';");
    lines.push("import TranslationNotice from '@site/src/components/TranslationNotice';");
  }

  lines.push("import KurocoBlocks from '@site/src/components/KurocoBlocks';");
  lines.push(`import blocks from '@site/.kuroco/blocks/${blockLocale}/${article.topics_id}.json';`);
  lines.push('');

  if (fallbackOf) {
    lines.push('<Head>');
    lines.push('  <meta name="robots" content="noindex,follow" />');
    lines.push(`  <link rel="canonical" href=${yamlString(fallbackOf.canonicalUrl)} />`);
    lines.push('</Head>');
    lines.push('');
    lines.push(
      `<TranslationNotice locale=${yamlString(fallbackOf.locale)} originalUrl=${yamlString(fallbackOf.originalPath)} />`,
    );
    lines.push('');
  }

  let sliceStart = 0;
  let headingCount = 0;

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (block.type === 'heading') {
      if (i > sliceStart) {
        lines.push(`<KurocoBlocks blocks={blocks.slice(${sliceStart}, ${i})} />`);
        lines.push('');
      }
      const text = escapeMdxText(block.value);
      if (text) {
        lines.push(`## ${text}`);
        lines.push('');
        headingCount += 1;
      }
      sliceStart = i + 1;
    }
  }

  if (blocks.length > sliceStart) {
    lines.push(`<KurocoBlocks blocks={blocks.slice(${sliceStart}, ${blocks.length})} />`);
    lines.push('');
  }

  return lines.join('\n');
}

function removePreviousStaticFiles() {
  if (!fs.existsSync(MANIFEST_PATH)) return;
  try {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    for (const relPath of manifest.staticFiles || []) {
      const fullPath = path.join(ROOT, relPath);
      if (fs.existsSync(fullPath)) {
        fs.rmSync(fullPath, {force: true});
      }
      const parentDir = path.dirname(fullPath);
      if (
        parentDir.startsWith(STATIC_DIR) &&
        parentDir !== STATIC_DIR &&
        fs.existsSync(parentDir) &&
        fs.readdirSync(parentDir).length === 0
      ) {
        fs.rmdirSync(parentDir);
      }
    }
  } catch (err) {
    console.warn('[sync-kuroco] Could not clean previous manifest:', err.message);
  }
}

async function main() {
  console.log(`[sync-kuroco] Syncing from ${API_BASE} (API:${API_ID}, AI:${AI_API_ID})`);

  ensureDir(KUROCO_DIR);
  cleanDir(BLOCKS_DIR);
  cleanDir(path.join(KUROCO_DIR, 'pages'));
  cleanDir(DOCS_DIR);
  removePreviousStaticFiles();

  // Read default locale settings first so home_mode and supported_locales apply site-wide
  const defaultSettingsRes = await fetchJson(
    `${API_BASE}/rcms-api/${API_ID}/site/settings?_lang=${encodeURIComponent(INITIAL_DEFAULT_LOCALE)}`,
  );
  const defaultRawSettings = Array.isArray(defaultSettingsRes.list)
    ? defaultSettingsRes.list[0] || {}
    : {};

  const localeEntries = parseSupportedLocales(defaultRawSettings.supported_locales);
  const LOCALES = localeEntries.map((e) => e.locale);
  const DEFAULT_LOCALE = LOCALES[0];
  const kurocoLangByLocale = {};
  const localeConfigs = {};
  for (const entry of localeEntries) {
    kurocoLangByLocale[entry.locale] = entry.kurocoLang;
    localeConfigs[entry.locale] = {label: entry.label};
  }

  // Prepare non-default locale docs folders
  for (const locale of LOCALES) {
    if (locale !== DEFAULT_LOCALE) {
      cleanDir(path.join(I18N_DIR, locale, 'docusaurus-plugin-content-docs', 'current'));
    }
  }

  const generatedStaticFiles = [];
  const localePayloads = {};
  const defaultArticlesMeta = [];

  const homeMode = extractSelectKey(defaultRawSettings.home_mode, 'help') === 'lp' ? 'lp' : 'help';
  const homePageSlug = sanitizeSegment(defaultRawSettings.home_page_slug, 'lp');
  const docsRouteBasePath = homeMode === 'lp' ? 'docs' : '/';
  const docsUrlPrefix = homeMode === 'lp' ? '/docs' : '';
  const helpHomeRoute = homeMode === 'lp' ? '/help' : '/';

  console.log(
    `[sync-kuroco] homeMode=${homeMode}, homePageSlug=${homePageSlug}, docsRouteBasePath=${docsRouteBasePath}, locales=${LOCALES.join(',')}`,
  );

  for (const entry of localeEntries) {
    const locale = entry.locale;
    const kurocoLang = entry.kurocoLang;
    const [settingsRes, categories, articles, pages, contactFormRes] = await Promise.all([
      kurocoLang === INITIAL_DEFAULT_LOCALE
        ? Promise.resolve(defaultSettingsRes)
        : fetchJson(`${API_BASE}/rcms-api/${API_ID}/site/settings?_lang=${encodeURIComponent(kurocoLang)}`),
      fetchAllPages('kb/categories', kurocoLang),
      fetchAllPages('kb/list', kurocoLang),
      fetchAllPages('pages/list', kurocoLang),
      CONTACT_INQUIRY_ID > 0
        ? fetchJson(
            `${API_BASE}/rcms-api/${API_ID}/inquiry/contact/${CONTACT_INQUIRY_ID}?_lang=${encodeURIComponent(kurocoLang)}`,
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

    const contactForm = parseInquiryForm(contactFormRes?.details);

    const rawSettings = Array.isArray(settingsRes.list) ? settingsRes.list[0] || {} : {};
    const {byId, childrenByParent, roots} = buildCategoryTree(categories.sort(sortCategories));

    // Group articles by primary category ID
    const articlesByCat = new Map();
    const articleRouteBySlug = {};
    const articleEntries = [];

    const sortedArticles = [...articles].sort(sortArticles);
    const docsTargetRoot =
      locale === DEFAULT_LOCALE
        ? DOCS_DIR
        : path.join(I18N_DIR, locale, 'docusaurus-plugin-content-docs', 'current');

    for (const article of sortedArticles) {
      const catId = String(article.contents_type || '');
      const cat = byId.get(catId);
      const docSlugSegment = sanitizeSegment(article.slug, `article-${article.topics_id}`);
      const catPath = cat ? cat.path : 'uncategorized';
      const docId = `${catPath}/${docSlugSegment}`;
      // Frontmatter slug is relative to docs routeBasePath
      const mdxSlug = `/${catPath}/${docSlugSegment}`;
      // Public route includes /docs prefix when homeMode === 'lp'
      const route = `${docsUrlPrefix}${mdxSlug}`;

      const blocks = extractBlocks(article);
      const blockFileDir = path.join(BLOCKS_DIR, locale);
      ensureDir(blockFileDir);
      fs.writeFileSync(
        path.join(blockFileDir, `${article.topics_id}.json`),
        JSON.stringify(blocks, null, 2),
        'utf8',
      );

      const mdxPath = path.join(docsTargetRoot, ...docId.split('/')) + '.mdx';
      ensureDir(path.dirname(mdxPath));
      fs.writeFileSync(
        mdxPath,
        buildMdx({
          article,
          docId: docSlugSegment,
          routeSlug: mdxSlug,
          blocks,
          locale,
        }),
        'utf8',
      );

      if (locale === DEFAULT_LOCALE) {
        defaultArticlesMeta.push({
          article,
          docId,
          docSlugSegment,
          mdxSlug,
          route,
          blocks,
        });
      }

      if (!articlesByCat.has(catId)) articlesByCat.set(catId, []);
      articlesByCat.get(catId).push({
        id: docId,
        topicsId: article.topics_id,
        slug: article.slug || docSlugSegment,
        title: article.subject || docSlugSegment,
        description: article.description || '',
        route,
        categoryId: catId,
        categoryName: cat?.name || article.contents_type_nm || '',
      });

      articleRouteBySlug[article.slug || docSlugSegment] = route;
      articleEntries.push({
        id: docId,
        topicsId: article.topics_id,
        slug: article.slug || docSlugSegment,
        title: article.subject || docSlugSegment,
        description: article.description || '',
        route,
        categoryId: catId,
        categoryName: cat?.name || article.contents_type_nm || '',
      });
    }

    // Recursively build sidebar items, skipping empty categories
    const buildCategoryItems = (cat) => {
      const items = [];
      const ownArticles = articlesByCat.get(cat.id) || [];
      for (const a of ownArticles) {
        items.push({type: 'doc', id: a.id, label: a.title});
      }
      const children = childrenByParent.get(cat.id) || [];
      for (const child of children) {
        const childItems = buildCategoryItems(child);
        if (childItems.length > 0) {
          items.push({
            type: 'category',
            label: child.name,
            collapsible: true,
            collapsed: false,
            items: childItems,
          });
        }
      }
      return items;
    };

    const sidebars = {};
    const headerCategories = [];
    const categoryCards = [];

    for (const rootCat of roots) {
      const items = buildCategoryItems(rootCat);
      if (items.length === 0) continue;

      const sidebarId = `sidebar_${rootCat.slug}`;
      sidebars[sidebarId] = items;

      const findFirstDoc = (list) => {
        for (const entry of list) {
          if (entry.type === 'doc') return entry.id;
          if (entry.type === 'category') {
            const found = findFirstDoc(entry.items);
            if (found) return found;
          }
        }
        return null;
      };

      const firstDocId = findFirstDoc(items);
      const firstDocRoute = firstDocId
        ? articleEntries.find((a) => a.id === firstDocId)?.route || `/${firstDocId}`
        : `/${rootCat.slug}`;

      headerCategories.push({
        id: rootCat.id,
        slug: rootCat.slug,
        label: rootCat.name,
        sidebarId,
        firstDocRoute,
      });

      const subCats = (childrenByParent.get(rootCat.id) || [])
        .map((c) => {
          const childArticles = articlesByCat.get(c.id) || [];
          return {
            id: c.id,
            name: c.name,
            slug: c.slug,
            count: childArticles.length,
            firstRoute: childArticles[0]?.route || null,
          };
        })
        .filter((c) => c.count > 0);

      categoryCards.push({
        id: rootCat.id,
        name: rootCat.name,
        slug: rootCat.slug,
        firstRoute: firstDocRoute,
        articleCount: articleEntries.filter((a) => {
          const c = byId.get(a.categoryId);
          return c && (c.id === rootCat.id || c.path.startsWith(`${rootCat.path}/`));
        }).length,
        children: subCats,
      });
    }

    // Generate standalone static HTML pages (pages/list)
    const rootCatSlugs = new Set(roots.map((c) => c.slug));
    const reserved = new Set(['search', 'preview', 'help', 'docs', 'img', 'assets', ...LOCALES]);
    const staticSlugs = new Set();
    const staticPages = [];

    for (const page of pages) {
      const slug = sanitizeSegment(page.slug, '');
      if (!slug || !page.html_body) {
        console.warn(`[sync-kuroco] Skipping page topics_id=${page.topics_id} (missing slug or html_body)`);
        continue;
      }
      if (rootCatSlugs.has(slug) || reserved.has(slug)) {
        console.warn(`[sync-kuroco] Skipping page "${slug}" because it collides with a reserved/category slug`);
        continue;
      }

      const relDir =
        locale === DEFAULT_LOCALE
          ? path.join('static', slug)
          : path.join('static', locale, slug);
      const outFile = path.join(ROOT, relDir, 'index.html');
      ensureDir(path.dirname(outFile));
      fs.writeFileSync(outFile, page.html_body, 'utf8');
      generatedStaticFiles.push(path.join(relDir, 'index.html'));

      // Also save per-locale copy so postbuild can place non-default locales
      // into build/<locale>/<slug>/index.html without Docusaurus overwriting them.
      const kurocoPageFile = path.join(KUROCO_DIR, 'pages', locale, slug, 'index.html');
      ensureDir(path.dirname(kurocoPageFile));
      fs.writeFileSync(kurocoPageFile, page.html_body, 'utf8');

      // When home_mode === 'lp', mark the configured slug page as the locale's root index.html
      if (homeMode === 'lp' && slug === homePageSlug) {
        const homeFile = path.join(KUROCO_DIR, 'pages', locale, '__home__', 'index.html');
        ensureDir(path.dirname(homeFile));
        fs.writeFileSync(homeFile, page.html_body, 'utf8');
      }

      staticSlugs.add(slug);
      staticPages.push({
        topicsId: page.topics_id,
        slug,
        title: page.subject || slug,
        url: locale === DEFAULT_LOCALE ? `/${slug}/` : `/${locale}/${slug}/`,
      });
    }

    const headerLinks = parseLinkPairs(
      rawSettings.header_link_label,
      rawSettings.header_link_url,
      locale,
      staticSlugs,
      DEFAULT_LOCALE,
    );
    const footerLinks = parseLinkPairs(
      rawSettings.footer_link_label,
      rawSettings.footer_link_url,
      locale,
      staticSlugs,
      DEFAULT_LOCALE,
    );
    const rootFileNames = Array.isArray(rawSettings.root_file_name)
      ? rawSettings.root_file_name
      : rawSettings.root_file_name
        ? [rawSettings.root_file_name]
        : [];
    const rootFileBodies = Array.isArray(rawSettings.root_file_body)
      ? rawSettings.root_file_body
      : rawSettings.root_file_body != null
        ? [rawSettings.root_file_body]
        : [];
    const rootFiles = [];
    for (let idx = 0; idx < Math.max(rootFileNames.length, rootFileBodies.length); idx++) {
      const name = String(rootFileNames[idx] ?? '').trim();
      const content = String(rootFileBodies[idx] ?? '');
      if (!name) continue;
      rootFiles.push({name, content});
    }

    const categoryNameById = {};
    for (const cat of byId.values()) {
      categoryNameById[cat.id] = cat.name;
    }

    localePayloads[locale] = {
      settings: {
        title: rawSettings.subject || siteConfig.fallbackTitle,
        helpTitle: rawSettings.help_title || '',
        logoUrl: rawSettings.logo?.url || '',
        logoDarkUrl: rawSettings.logo_dark?.url || '',
        faviconUrl: rawSettings.favicon?.url || '',
        ogImageUrl: rawSettings.og_image?.url || '',
        primaryColor: rawSettings.primary_color || '#2563eb',
        heroTitle: rawSettings.hero_title || rawSettings.subject || siteConfig.fallbackTitle,
        heroDescription: rawSettings.hero_description || '',
        searchPlaceholder: rawSettings.search_placeholder || '',
        footerCopyright: rawSettings.footer_copyright || `© ${new Date().getFullYear()} ${rawSettings.subject || siteConfig.fallbackTitle}`,
        headerLinks,
        footerLinks,
        rootFiles,
        noindex: Boolean(rawSettings.noindex),
        analyticsId: rawSettings.analytics_id || '',
        homeMode,
        homePageSlug,
      },
      headerCategories,
      categoryCards,
      categoryNameById,
      sidebars,
      articles: articleEntries,
      articleRouteBySlug,
      staticPages,
      contactForm,
    };

    console.log(
      `[sync-kuroco] [${locale}] categories=${categories.length}, articles=${articles.length}, pages=${staticPages.length}`,
    );
  }

  const defaultData = localePayloads[DEFAULT_LOCALE];

  // For untranslated articles in non-default locales, generate a fallback MDX
  // with a notice banner, robots=noindex,follow, and canonical pointing to default locale.
  for (const locale of LOCALES) {
    if (locale === DEFAULT_LOCALE) continue;
    const locData = localePayloads[locale];
    if (!locData) continue;

    const translatedTopicIds = new Set(
      locData.articles.map((a) => String(a.topicsId)),
    );
    const docsTargetRoot = path.join(
      I18N_DIR,
      locale,
      'docusaurus-plugin-content-docs',
      'current',
    );
    let fallbackCount = 0;

    for (const meta of defaultArticlesMeta) {
      if (translatedTopicIds.has(String(meta.article.topics_id))) continue;
      const mdxPath = path.join(docsTargetRoot, ...meta.docId.split('/')) + '.mdx';
      ensureDir(path.dirname(mdxPath));
      fs.writeFileSync(
        mdxPath,
        buildMdx({
          article: meta.article,
          docId: meta.docSlugSegment,
          routeSlug: meta.mdxSlug,
          blocks: meta.blocks,
          locale,
          fallbackOf: {
            locale,
            blockLocale: DEFAULT_LOCALE,
            canonicalUrl: `${SITE_URL}${meta.route}`,
            originalPath: meta.route,
          },
        }),
        'utf8',
      );
      locData.articleRouteBySlug[meta.article.slug || meta.docSlugSegment] =
        meta.route;
      fallbackCount += 1;
    }

    if (fallbackCount > 0) {
      console.log(
        `[sync-kuroco] [${locale}] generated ${fallbackCount} fallback MDX file(s) with noindex+canonical`,
      );
    }
  }

  // Generate Docusaurus theme & docs-sidebar translation JSONs for non-default locales
  // so navbar titles, links, footer, and nested sidebar category names follow Kuroco _lang data.
  for (const locale of LOCALES) {
    if (locale === DEFAULT_LOCALE) continue;
    const locData = localePayloads[locale];
    if (!locData) continue;

    const themeDir = path.join(I18N_DIR, locale, 'docusaurus-theme-classic');
    ensureDir(themeDir);

    const navLabels = NAV_LABELS[locale] || NAV_LABELS.en;
    const navbarJson = {
      title: {message: locData.settings.title},
      'item.label.検索': {message: navLabels.search},
      ...(homeMode === 'lp'
        ? {'item.label.ヘルプトップ': {message: navLabels.helpHome}}
        : {}),
    };

    for (const defCat of defaultData.headerCategories) {
      const locLabel = locData.categoryNameById[defCat.id];
      if (locLabel) {
        navbarJson[`item.label.${defCat.label}`] = {message: locLabel};
      }
    }

    defaultData.settings.headerLinks.forEach((defLink, idx) => {
      const locLink = locData.settings.headerLinks[idx];
      if (locLink) {
        navbarJson[`item.label.${defLink.label}`] = {message: locLink.label};
      }
    });

    fs.writeFileSync(
      path.join(themeDir, 'navbar.json'),
      JSON.stringify(navbarJson, null, 2),
      'utf8',
    );

    const footerJson = {
      copyright: {message: locData.settings.footerCopyright},
      [`link.title.${defaultData.settings.title}`]: {
        message: locData.settings.title,
      },
    };

    for (const defCat of defaultData.headerCategories) {
      const locLabel = locData.categoryNameById[defCat.id];
      if (locLabel) {
        footerJson[`link.item.label.${defCat.label}`] = {message: locLabel};
      }
    }

    defaultData.settings.footerLinks.forEach((defLink, idx) => {
      const locLink = locData.settings.footerLinks[idx];
      if (locLink) {
        footerJson[`link.item.label.${defLink.label}`] = {
          message: locLink.label,
        };
      }
    });

    fs.writeFileSync(
      path.join(themeDir, 'footer.json'),
      JSON.stringify(footerJson, null, 2),
      'utf8',
    );

    const docsPluginDir = path.join(I18N_DIR, locale, 'docusaurus-plugin-content-docs');
    ensureDir(docsPluginDir);
    const docsJson = {};
    for (const defCat of defaultData.headerCategories) {
      const walkSidebar = (items) => {
        for (const item of items || []) {
          if (item.type === 'category') {
            const matchedId = Object.keys(defaultData.categoryNameById).find(
              (id) => defaultData.categoryNameById[id] === item.label,
            );
            const locLabel = matchedId ? locData.categoryNameById[matchedId] : null;
            if (locLabel) {
              docsJson[`sidebar.${defCat.sidebarId}.category.${item.label}`] = {
                message: locLabel,
              };
            }
            walkSidebar(item.items);
          }
        }
      };
      walkSidebar(defaultData.sidebars[defCat.sidebarId]);
    }
    fs.writeFileSync(
      path.join(docsPluginDir, 'current.json'),
      JSON.stringify(docsJson, null, 2),
      'utf8',
    );
  }

  fs.writeFileSync(
    path.join(KUROCO_DIR, 'site-data.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        apiBase: API_BASE,
        apiId: API_ID,
        aiApiId: AI_API_ID,
        defaultLocale: DEFAULT_LOCALE,
        locales: LOCALES,
        localeConfigs,
        kurocoLangByLocale,
        homeMode,
        homePageSlug,
        docsRouteBasePath,
        helpHomeRoute,
        localesData: localePayloads,
      },
      null,
      2,
    ),
    'utf8',
  );

  fs.writeFileSync(
    path.join(KUROCO_DIR, 'brand.css'),
    generateBrandCss(defaultData.settings.primaryColor),
    'utf8',
  );

  fs.writeFileSync(
    MANIFEST_PATH,
    JSON.stringify({staticFiles: generatedStaticFiles}, null, 2),
    'utf8',
  );

  console.log('[sync-kuroco] Done.');
}

main().catch((err) => {
  console.error('[sync-kuroco] ERROR:', err);
  process.exit(1);
});
