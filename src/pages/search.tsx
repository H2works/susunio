import {useCallback, useEffect, useState, type FormEvent, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Head from '@docusaurus/Head';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import {openAiChat} from '@site/src/components/AiChatWidget';
import rawSiteData from '@site/.kuroco/site-data.json';
import type {KurocoSiteData} from '@site/src/types/kuroco';
import styles from './search.module.css';

const siteData = rawSiteData as unknown as KurocoSiteData;

interface SearchResultItem {
  topics_id: number;
  slug?: string;
  subject?: string;
  description?: string;
  contents_type_nm?: string;
  contents_type_parent_nm?: string;
}

export default function SearchPage(): ReactNode {
  const {i18n} = useDocusaurusContext();
  const location = useLocation();
  const locale = i18n.currentLocale || siteData.defaultLocale;
  const kurocoLang = siteData.kurocoLangByLocale?.[locale] || locale;
  const isEn = locale !== 'ja';
  const localeData =
    siteData.localesData[locale] || siteData.localesData[siteData.defaultLocale];
  const settings = localeData?.settings;
  const routeBySlug = localeData?.articleRouteBySlug || {};

  const initialQuery = new URLSearchParams(location.search).get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [executedQuery, setExecutedQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runSearch = useCallback(
    async (keyword: string) => {
      const trimmed = keyword.trim();
      setExecutedQuery(trimmed);
      if (!trimmed) {
        setResults([]);
        setError('');
        return;
      }

      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          full_text_search: trimmed,
          full_text_search_cond: 'AND',
          _lang: kurocoLang,
          cnt: '30',
        });
        const res = await fetch(
          `${siteData.apiBase}/rcms-api/${siteData.apiId}/kb/list?${params.toString()}`,
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {list?: SearchResultItem[]};
        setResults(Array.isArray(data.list) ? data.list : []);
      } catch {
        setError(
          isEn
            ? 'Failed to fetch search results. Please try again.'
            : '検索結果の取得に失敗しました。少し時間をおいてお試しください。',
        );
      } finally {
        setLoading(false);
      }
    },
    [kurocoLang, isEn],
  );

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('q') || '';
    setQuery(q);
    if (q) {
      void runSearch(q);
    }
  }, [location.search, runSearch]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  return (
    <Layout
      title={isEn ? 'Search' : '検索'}
      description={
        isEn ? 'Search FAQ and knowledge base articles' : 'FAQ・ナレッジ記事を検索'
      }>
      <Head>
        <meta name="robots" content="noindex,follow" />
      </Head>
      <main className={styles.main}>
        <Heading as="h1" className={styles.heading}>
          {isEn ? 'Search Help Center' : 'ヘルプセンターを検索'}
        </Heading>

        <form onSubmit={handleSubmit} className={styles.searchForm}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              settings?.searchPlaceholder ||
              (isEn ? 'Search by keyword...' : 'キーワードを入力して検索...')
            }
            className={styles.input}
          />
          <button type="submit" className={styles.submitBtn} disabled={loading}>
            {isEn ? 'Search' : '検索'}
          </button>
          <button
            type="button"
            className={styles.aiBtn}
            onClick={() => openAiChat(query)}>
            {isEn ? 'Ask AI' : 'AIに質問'}
          </button>
        </form>

        {loading && (
          <p className={styles.status}>
            {isEn ? 'Searching...' : '検索しています...'}
          </p>
        )}

        {error && <p className={styles.error}>{error}</p>}

        {!loading && !error && executedQuery && (
          <section className={styles.resultsSection}>
            <p className={styles.count}>
              {isEn
                ? `${results.length} result(s) for "${executedQuery}"`
                : `「${executedQuery}」の検索結果：${results.length}件`}
            </p>

            {results.length === 0 ? (
              <div className={styles.emptyBox}>
                <p>
                  {isEn
                    ? 'No matching articles found. Try asking our AI assistant instead!'
                    : '一致する記事が見つかりませんでした。別のキーワードか、AIアシスタントをお試しください。'}
                </p>
                <button
                  type="button"
                  className={styles.aiBtn}
                  onClick={() => openAiChat(executedQuery)}>
                  {isEn ? 'Ask AI about this' : 'AIアシスタントに聞いてみる'}
                </button>
              </div>
            ) : (
              <ul className={styles.list}>
                {results.map((item) => {
                  const target = item.slug
                    ? routeBySlug[item.slug] || `/${item.slug}`
                    : '/';
                  return (
                    <li key={item.topics_id} className={styles.card}>
                      <div className={styles.meta}>
                        {item.contents_type_parent_nm && (
                          <span>{item.contents_type_parent_nm} / </span>
                        )}
                        <span>{item.contents_type_nm || ''}</span>
                      </div>
                      <Link to={target} className={styles.cardTitle}>
                        {item.subject || item.slug}
                      </Link>
                      {item.description && (
                        <p className={styles.cardDesc}>{item.description}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </main>
    </Layout>
  );
}
