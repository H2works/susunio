import fs from 'node:fs';
import path from 'node:path';
import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';
import type {KurocoSiteData} from './src/types/kuroco';

const siteDataPath = path.join(__dirname, '.kuroco', 'site-data.json');

let sidebars: SidebarsConfig = {};

if (fs.existsSync(siteDataPath)) {
  const siteData = JSON.parse(
    fs.readFileSync(siteDataPath, 'utf8'),
  ) as KurocoSiteData;
  const localeData = siteData.localesData[siteData.defaultLocale];
  if (localeData?.sidebars) {
    sidebars = localeData.sidebars as SidebarsConfig;
  }
}

export default sidebars;
