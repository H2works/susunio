import {useCallback, useEffect, useMemo, useState, type ReactNode} from 'react';
import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import KurocoBlocks from '@site/src/components/KurocoBlocks';
import type {KurocoBlock, KurocoSiteData} from '@site/src/types/kuroco';
import rawSiteData from '@site/.kuroco/site-data.json';
import styles from './preview.module.css';

const siteData = rawSiteData as unknown as KurocoSiteData;

interface SidebarDocItem {
  type: 'doc';
  id: string;
  label: string;
}

interface SidebarCategoryItem {
  type: 'category';
  label: string;
  collapsible?: boolean;
  collapsed?: boolean;
  items: SidebarItem[];
}

type SidebarItem = SidebarDocItem | SidebarCategoryItem;

interface PreviewDetails {
  topics_id?: number;
  topics_group_id?: number;
  subject?: string;
  slug?: string;
  description?: string | string[];
  contents_type?: number | string;
  contents_type_nm?: string;
  contents_type_parent_nm?: string | null;
  category_parent_id?: number | string | null;
  html_body?: string | string[];
  block_editor?: string[];
  heading?: unknown[];
  body?: unknown[];
  image?: unknown[];
  callout?: unknown[];
  code?: unknown[];
  table?: unknown[];
  embed?: unknown[];
  ext_col_01?: unknown;
  ext_col_02?: string[];
  ext_col_03?: unknown[];
  ext_col_04?: unknown[];
  ext_col_05?: unknown[];
  ext_col_06?: unknown[];
  ext_col_07?: unknown[];
  ext_col_08?: unknown[];
  ext_col_09?: unknown[];
  [key: string]: unknown;
}

const BLOCK_KEY_TO_TYPE: Record<string, KurocoBlock['type']> = {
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

const TYPE_TO_ADMIN_COL: Record<KurocoBlock['type'], keyof PreviewDetails> = {
  heading: 'ext_col_03',
  body: 'ext_col_04',
  image: 'ext_col_05',
  callout: 'ext_col_06',
  code: 'ext_col_07',
  table: 'ext_col_08',
  embed: 'ext_col_09',
};

function firstString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  return '';
}

function resolveDocusaurusLocale(rawParam: string | null): string | null {
  const value = String(rawParam || '').trim();
  if (!value) return null;
  const lower = value.toLowerCase();
  for (const [docLocale, kurocoLang] of Object.entries(
    siteData.kurocoLangByLocale || {},
  )) {
    if (
      docLocale.toLowerCase() === lower ||
      String(kurocoLang).toLowerCase() === lower
    ) {
      return docLocale;
    }
  }
  return null;
}

function localePathPrefix(locale: string): string {
  return locale === siteData.defaultLocale ? '' : `/${locale}`;
}

function extractBlocks(item: PreviewDetails): KurocoBlock[] {
  const types = Array.isArray(item.block_editor)
    ? item.block_editor
    : Array.isArray(item.ext_col_02)
      ? item.ext_col_02
      : [];
  const blocks: KurocoBlock[] = [];
  for (let i = 0; i < types.length; i += 1) {
    const rawType = types[i];
    if (!rawType) continue;
    const type = (BLOCK_KEY_TO_TYPE[rawType] || rawType) as KurocoBlock['type'];
    const namedArr = item[type];
    const adminArr = item[TYPE_TO_ADMIN_COL[type]];
    const fieldValues = Array.isArray(namedArr)
      ? namedArr
      : Array.isArray(adminArr)
        ? adminArr
        : undefined;
    const value = fieldValues ? fieldValues[i] : undefined;
    if (value === undefined || value === null || value === '') continue;
    if (
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value as Record<string, unknown>).length === 0
    ) {
      continue;
    }
    blocks.push({type, value});
  }
  return blocks;
}

function injectBaseHref(html: string, origin: string): string {
  if (!origin || /<base\b/i.test(html)) return html;
  const baseTag = `<base href="${origin}/" />`;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n  ${baseTag}`);
  }
  return `${baseTag}\n${html}`;
}

function docIdMatches(id: string, slug: string): boolean {
  if (!slug) return false;
  return id === slug || id.endsWith(`/${slug}`);
}

function sidebarContainsDoc(items: SidebarItem[], slug: string): boolean {
  for (const item of items) {
    if (item.type === 'doc' && docIdMatches(item.id, slug)) return true;
    if (item.type === 'category' && sidebarContainsDoc(item.items, slug)) {
      return true;
    }
  }
  return false;
}

interface SidebarSectionProps {
  items: SidebarItem[];
  activeSlug: string;
  activeTitle: string;
  targetCategoryName: string;
  draftFound: boolean;
  isEn: boolean;
  routeByDocId: Record<string, string>;
  level?: number;
}

function SidebarList({
  items,
  activeSlug,
  activeTitle,
  targetCategoryName,
  draftFound,
  isEn,
  routeByDocId,
  level = 0,
}: SidebarSectionProps): ReactNode {
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});

  return (
    <ul className={level === 0 ? styles.sidebarList : styles.sidebarSubList}>
      {items.map((item, idx) => {
        if (item.type === 'doc') {
          const isActive = docIdMatches(item.id, activeSlug);
          const route = routeByDocId[item.id];
          const label = isActive && activeTitle ? activeTitle : item.label;
          return (
            <li key={`${item.id}-${idx}`}>
              {route ? (
                <Link
                  to={route}
                  className={`${styles.sidebarLink} ${isActive ? styles.sidebarLinkActive : ''}`}>
                  <span>{label}</span>
                  {isActive && (
                    <span className={styles.sidebarDraftTag}>
                      {isEn ? 'PREVIEW' : 'プレビュー'}
                    </span>
                  )}
                </Link>
              ) : (
                <span
                  className={`${styles.sidebarLink} ${isActive ? styles.sidebarLinkActive : ''}`}>
                  <span>{label}</span>
                </span>
              )}
            </li>
          );
        }

        const key = `${level}-${idx}-${item.label}`;
        const isOpen = !collapsedMap[key];
        const showNewDraftHere =
          !draftFound &&
          Boolean(targetCategoryName) &&
          item.label === targetCategoryName;

        return (
          <li key={key}>
            <button
              type="button"
              className={styles.sidebarCategoryBtn}
              aria-expanded={isOpen}
              onClick={() =>
                setCollapsedMap((prev) => ({...prev, [key]: !prev[key]}))
              }>
              <span>{item.label}</span>
              <span
                className={`${styles.sidebarCaret} ${isOpen ? styles.sidebarCaretOpen : ''}`}
                aria-hidden="true">
                ▸
              </span>
            </button>
            {isOpen && (
              <>
                <SidebarList
                  items={item.items}
                  activeSlug={activeSlug}
                  activeTitle={activeTitle}
                  targetCategoryName={targetCategoryName}
                  draftFound={draftFound}
                  isEn={isEn}
                  routeByDocId={routeByDocId}
                  level={level + 1}
                />
                {showNewDraftHere && (
                  <ul className={styles.sidebarSubList}>
                    <li>
                      <span
                        className={`${styles.sidebarLink} ${styles.sidebarLinkActive}`}>
                        <span>{activeTitle || activeSlug}</span>
                        <span className={styles.sidebarDraftTag}>
                          {isEn ? 'NEW' : '新規'}
                        </span>
                      </span>
                    </li>
                  </ul>
                )}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function PreviewPage(): ReactNode {
  const {i18n, siteConfig} = useDocusaurusContext();
  const locale = i18n.currentLocale || siteData.defaultLocale;
  const isEn = locale !== 'ja';
  const localeData =
    siteData.localesData[locale] || siteData.localesData[siteData.defaultLocale];
  const kurocoLang = siteData.kurocoLangByLocale?.[locale] || locale;

  const customFields = (siteConfig.customFields || {}) as {
    kurocoApiUrl?: string;
    kurocoApiId?: number;
  };
  const apiBase = (customFields.kurocoApiUrl || '').replace(/\/+$/, '');
  const apiId = customFields.kurocoApiId || 1;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<PreviewDetails | null>(null);
  const [token, setToken] = useState('');
  const [origin, setOrigin] = useState('');

  const fetchPreview = useCallback(
    async (previewToken: string) => {
      if (!previewToken) {
        setError(
          isEn
            ? 'Missing preview token. Open this page using the Preview button in Kuroco.'
            : 'プレビュートークンがありません。Kuroco 管理画面の「プレビュー」ボタンから開いてください。',
        );
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const langParam = kurocoLang
          ? `&_lang=${encodeURIComponent(kurocoLang)}`
          : '';
        const url = `${apiBase}/rcms-api/${apiId}/preview?preview_token=${encodeURIComponent(previewToken)}${langParam}&_ts=${Date.now()}`;
        const res = await fetch(url, {
          headers: {Accept: 'application/json'},
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.details) {
          const msg =
            (Array.isArray(data?.errors) &&
              data.errors
                .map((e: {message?: string}) => e?.message)
                .filter(Boolean)
                .join(' / ')) ||
            (isEn
              ? 'Preview link is invalid or expired.'
              : 'プレビューリンクが無効か、有効期限が切れています。');
          throw new Error(msg);
        }
        setDetails(data.details as PreviewDetails);
      } catch (err) {
        setDetails(null);
        setError(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Failed to load preview.'
              : 'プレビューの読み込みに失敗しました。',
        );
      } finally {
        setLoading(false);
      }
    },
    [apiBase, apiId, isEn, kurocoLang],
  );

  useEffect(() => {
    setOrigin(window.location.origin);
    const params = new URLSearchParams(window.location.search);
    const requestedLocale = resolveDocusaurusLocale(
      params.get('_lang') || params.get('lang'),
    );
    if (requestedLocale && requestedLocale !== locale) {
      const targetPath = `${localePathPrefix(requestedLocale)}/preview/${window.location.search}`;
      window.location.replace(targetPath);
      return;
    }
    const t = params.get('preview_token') || '';
    setToken(t);
    void fetchPreview(t);
  }, [fetchPreview, locale]);

  const htmlBody = useMemo(() => {
    if (!details) return '';
    return firstString(details.html_body);
  }, [details]);

  const isStandaloneHtml = Boolean(htmlBody.trim());
  const iframeSrcDoc = useMemo(() => {
    if (!isStandaloneHtml) return '';
    return injectBaseHref(htmlBody, origin);
  }, [htmlBody, isStandaloneHtml, origin]);

  const articleBlocks = useMemo(() => {
    if (!details || isStandaloneHtml) return [];
    return extractBlocks(details);
  }, [details, isStandaloneHtml]);

  const articleDescription = useMemo(() => {
    if (!details) return '';
    return firstString(details.description || details.ext_col_01);
  }, [details]);

  const routeByDocId = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of localeData?.articles || []) {
      map[a.id] = a.route;
    }
    return map;
  }, [localeData]);

  const activeHeaderCategory = useMemo(() => {
    const cats = localeData?.headerCategories || [];
    if (!details || cats.length === 0) return cats[0] || null;

    const parentId =
      details.category_parent_id != null
        ? String(details.category_parent_id)
        : '';
    if (parentId) {
      const byParent = cats.find((c) => c.id === parentId);
      if (byParent) return byParent;
    }
    const catId =
      details.contents_type != null ? String(details.contents_type) : '';
    if (catId) {
      const byOwn = cats.find((c) => c.id === catId);
      if (byOwn) return byOwn;
    }
    if (details.slug) {
      for (const c of cats) {
        const items = (localeData?.sidebars?.[c.sidebarId] ||
          []) as SidebarItem[];
        if (sidebarContainsDoc(items, details.slug)) return c;
      }
    }
    return cats[0] || null;
  }, [details, localeData]);

  const sidebarItems = useMemo(() => {
    if (!activeHeaderCategory) return [];
    return (localeData?.sidebars?.[activeHeaderCategory.sidebarId] ||
      []) as SidebarItem[];
  }, [activeHeaderCategory, localeData]);

  const draftFoundInSidebar = useMemo(() => {
    if (!details?.slug) return false;
    return sidebarContainsDoc(sidebarItems, details.slug);
  }, [details, sidebarItems]);

  const tocItems = useMemo(() => {
    const items: {id: string; text: string}[] = [];
    articleBlocks.forEach((b, idx) => {
      if (b.type === 'heading') {
        const text = String(b.value ?? '').trim();
        if (text) items.push({id: `preview-sec-${idx}`, text});
      }
    });
    return items;
  }, [articleBlocks]);

  const banner = (
    <div className={styles.banner} role="status">
      <div className={styles.bannerLeft}>
        <span className={styles.badge}>
          {isEn ? 'DRAFT PREVIEW' : '下書きプレビュー'}
        </span>
        {details?.subject && <strong>{details.subject}</strong>}
        {details?.slug && (
          <span className={styles.bannerMeta}>
            slug: <code>{details.slug}</code>
          </span>
        )}
      </div>
      <div className={styles.bannerActions}>
        <button
          type="button"
          className={styles.bannerBtn}
          onClick={() => void fetchPreview(token)}>
          {isEn ? 'Reload' : '再読み込み'}
        </button>
        <a href={`${localePathPrefix(locale)}/`} className={styles.bannerBtn}>
          {isEn ? 'Home' : 'トップへ'}
        </a>
      </div>
    </div>
  );

  if (!loading && !error && details && isStandaloneHtml) {
    return (
      <>
        <Head>
          <meta name="robots" content="noindex,nofollow" />
          <title>
            {details.subject
              ? `[Preview] ${details.subject}`
              : isEn
                ? 'Draft Preview'
                : '下書きプレビュー'}
          </title>
        </Head>
        <div className={styles.fullPageWrap}>
          {banner}
          <iframe
            title={details.subject || 'LP Draft Preview'}
            srcDoc={iframeSrcDoc}
            className={styles.iframe}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          />
        </div>
      </>
    );
  }

  return (
    <Layout
      title={isEn ? 'Draft Preview' : '下書きプレビュー'}
      description={isEn ? 'Draft content preview' : '下書きコンテンツのプレビュー'}>
      <Head>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      {!loading && !error && details && (
        <>
          {banner}
          <div className={styles.docShell}>
            {sidebarItems.length > 0 && (
              <aside
                className={styles.sidebar}
                aria-label={isEn ? 'Docs sidebar' : 'ドキュメントメニュー'}>
                {activeHeaderCategory && (
                  <div className={styles.sidebarParentLabel}>
                    {activeHeaderCategory.label}
                  </div>
                )}
                <SidebarList
                  items={sidebarItems}
                  activeSlug={details.slug || ''}
                  activeTitle={details.subject || ''}
                  targetCategoryName={details.contents_type_nm || ''}
                  draftFound={draftFoundInSidebar}
                  isEn={isEn}
                  routeByDocId={routeByDocId}
                />
              </aside>
            )}

            <main className={styles.docMain}>
              <article className={styles.docInner}>
                <nav className={styles.breadcrumbs} aria-label="Breadcrumbs">
                  <Link to={siteData.helpHomeRoute || '/'}>🏠</Link>
                  {activeHeaderCategory && (
                    <>
                      <span className={styles.breadcrumbSep}>›</span>
                      <span>{activeHeaderCategory.label}</span>
                    </>
                  )}
                  {details.contents_type_nm && (
                    <>
                      <span className={styles.breadcrumbSep}>›</span>
                      <span>{details.contents_type_nm}</span>
                    </>
                  )}
                  {details.subject && (
                    <>
                      <span className={styles.breadcrumbSep}>›</span>
                      <span className={styles.breadcrumbCurrent}>
                        {details.subject}
                      </span>
                    </>
                  )}
                </nav>

                <h1 className={styles.articleTitle}>{details.subject || ''}</h1>
                {articleDescription && (
                  <p className={styles.articleDesc}>{articleDescription}</p>
                )}

                {articleBlocks.map((block, idx) =>
                  block.type === 'heading' ? (
                    <h2
                      key={idx}
                      id={`preview-sec-${idx}`}
                      style={{scrollMarginTop: '80px'}}>
                      {String(block.value ?? '').trim()}
                    </h2>
                  ) : (
                    <KurocoBlocks key={idx} blocks={[block]} />
                  ),
                )}
              </article>
            </main>

            {tocItems.length > 0 && (
              <aside
                className={styles.tocCol}
                aria-label={isEn ? 'Table of contents' : '目次'}>
                <div className={styles.tocSticky}>
                  <ul className={styles.tocList}>
                    {tocItems.map((item) => (
                      <li key={item.id}>
                        <a href={`#${item.id}`} className={styles.tocLink}>
                          {item.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </aside>
            )}
          </div>
        </>
      )}
      {loading && (
        <main className={styles.stateWrap}>
          <p className={styles.stateText}>
            {isEn ? 'Loading preview...' : 'プレビューを読み込んでいます...'}
          </p>
        </main>
      )}
      {!loading && error && (
        <main className={styles.stateWrap}>
          <h1 className={styles.stateTitle}>
            {isEn ? 'Unable to load preview' : 'プレビューを表示できません'}
          </h1>
          <p className={styles.stateText}>{error}</p>
        </main>
      )}
    </Layout>
  );
}
