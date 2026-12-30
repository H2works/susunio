import {useState, type FormEvent, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import {useHistory} from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import {openAiChat} from '@site/src/components/AiChatWidget';
import rawSiteData from '@site/.kuroco/site-data.json';
import type {KurocoSiteData} from '@site/src/types/kuroco';
import styles from './styles.module.css';

const siteData = rawSiteData as unknown as KurocoSiteData;

export default function HelpHome(): ReactNode {
  const {i18n} = useDocusaurusContext();
  const history = useHistory();
  const searchBaseUrl = useBaseUrl('/search');
  const locale = i18n.currentLocale || siteData.defaultLocale;
  const isEn = locale !== 'ja';
  const localeData =
    siteData.localesData[locale] || siteData.localesData[siteData.defaultLocale];
  const fallbackData = siteData.localesData[siteData.defaultLocale];

  const settings = localeData?.settings || fallbackData?.settings;
  const categoryCards =
    (localeData?.categoryCards?.length
      ? localeData.categoryCards
      : fallbackData?.categoryCards) || [];

  const [query, setQuery] = useState('');

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    const target = trimmed
      ? `${searchBaseUrl}?q=${encodeURIComponent(trimmed)}`
      : searchBaseUrl;
    history.push(target);
  };

  return (
    <Layout
      title={settings?.helpTitle || settings?.title || 'Help Center'}
      description={settings?.heroDescription || ''}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <Heading as="h1" className={styles.heroTitle}>
            {settings?.heroTitle || settings?.title}
          </Heading>
          {settings?.heroDescription && (
            <p className={styles.heroDesc}>{settings.heroDescription}</p>
          )}
          <form onSubmit={handleSearch} className={styles.searchForm}>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                settings?.searchPlaceholder ||
                (isEn ? 'Search help articles...' : 'キーワードで検索...')
              }
              className={styles.searchInput}
            />
            <button type="submit" className={styles.searchBtn}>
              {isEn ? 'Search' : '検索'}
            </button>
          </form>
          <div className={styles.heroActions}>
            <button
              type="button"
              className={styles.aiButton}
              onClick={() => openAiChat(query)}>
              {isEn ? 'Ask AI Assistant' : 'AIアシスタントに質問する'}
            </button>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        {categoryCards.length > 0 && (
          <section className={styles.section}>
            <Heading as="h2" className={styles.sectionTitle}>
              {isEn ? 'Browse by Category' : 'カテゴリから探す'}
            </Heading>
            <div className={styles.grid}>
              {categoryCards.map((cat) => (
                <div key={cat.id} className={styles.card}>
                  <Link to={cat.firstRoute} className={styles.cardTitle}>
                    {cat.name}
                  </Link>
                  <p className={styles.cardCount}>
                    {isEn
                      ? `${cat.articleCount} article(s)`
                      : `${cat.articleCount}件の記事`}
                  </p>
                  {cat.children.length > 0 && (
                    <ul className={styles.subList}>
                      {cat.children.map((child) => (
                        <li key={child.id}>
                          {child.firstRoute ? (
                            <Link to={child.firstRoute}>
                              {child.name} ({child.count})
                            </Link>
                          ) : (
                            <span>{child.name}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </Layout>
  );
}
