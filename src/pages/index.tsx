import type {ReactNode} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import HelpHome from '@site/src/components/HelpHome';
import rawSiteData from '@site/.kuroco/site-data.json';
import type {KurocoSiteData} from '@site/src/types/kuroco';

const siteData = rawSiteData as unknown as KurocoSiteData;

export default function Home(): ReactNode {
  const lpUrl = useBaseUrl(`/${siteData.homePageSlug || 'lp'}/`);

  if (siteData.homeMode === 'lp') {
    // In production (`npm run build`), scripts/copy-pages.mjs replaces
    // build/index.html (and build/<locale>/index.html) with the standalone LP HTML.
    // This iframe serves as a seamless preview in `npm start` dev mode.
    return (
      <iframe
        src={lpUrl}
        title="Landing Page"
        style={{
          width: '100%',
          height: '100vh',
          border: 'none',
          display: 'block',
        }}
      />
    );
  }

  return <HelpHome />;
}
