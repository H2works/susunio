import fs from 'node:fs';
import path from 'node:path';
import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import type {NavbarItem} from '@docusaurus/theme-common';
import type {KurocoSiteData} from './src/types/kuroco';

const baseConfig = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'site.config.json'), 'utf8'),
) as {
  kurocoApiUrl: string;
  kurocoApiId: number;
  kurocoAiApiId: number;
  siteUrl: string;
  defaultLocale: string;
  locales: string[];
  fallbackTitle: string;
};

const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const siteDataPath = path.join(__dirname, '.kuroco', 'site-data.json');
const siteData: KurocoSiteData | null = fs.existsSync(siteDataPath)
  ? (JSON.parse(fs.readFileSync(siteDataPath, 'utf8')) as KurocoSiteData)
  : null;

const defaultLocale = siteData?.defaultLocale || baseConfig.defaultLocale || 'ja';
const locales = siteData?.locales || baseConfig.locales || ['ja', 'en'];
const localeData = siteData?.localesData[defaultLocale];
const settings = localeData?.settings;

const siteUrl = String(process.env.SITE_URL || baseConfig.siteUrl || '').replace(/\/+$/, '');
const apiBase = String(process.env.KUROCO_API_URL || baseConfig.kurocoApiUrl || '').replace(/\/+$/, '');
if (!siteUrl) {
  throw new Error('Missing SITE_URL. Set it in Cloudflare Pages environment variables or local .env.');
}
if (!apiBase) {
  throw new Error('Missing KUROCO_API_URL. Set it in Cloudflare Pages environment variables or local .env.');
}
const apiId = Number(process.env.KUROCO_API_ID || baseConfig.kurocoApiId || 1);
const aiApiId = Number(process.env.KUROCO_AI_API_ID || baseConfig.kurocoAiApiId || 2);

const isLpHome = siteData?.homeMode === 'lp';

const analyticsId = (settings?.analyticsId || '').trim();
const isGtmId = /^GTM-[A-Z0-9]+$/i.test(analyticsId);
const isGa4Id = /^G-[A-Z0-9]+$/i.test(analyticsId);

const headTags: Config['headTags'] = [];
if (isGtmId) {
  headTags.push({
    tagName: 'script',
    attributes: {},
    innerHTML: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${analyticsId}');`,
  });
} else if (isGa4Id) {
  headTags.push(
    {
      tagName: 'script',
      attributes: {
        async: 'true',
        src: `https://www.googletagmanager.com/gtag/js?id=${analyticsId}`,
      },
    },
    {
      tagName: 'script',
      attributes: {},
      innerHTML: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${analyticsId}');`,
    },
  );
}

const navbarItems: NavbarItem[] = [
  // In LP mode, provide an explicit link to the Help Center top before category tabs
  ...(isLpHome
    ? [
        {
          to: '/help/',
          label: 'ヘルプトップ',
          position: 'left' as const,
        } satisfies NavbarItem,
      ]
    : []),
  // Parent categories from Kuroco automatically become header items
  ...(localeData?.headerCategories || []).map(
    (cat): NavbarItem => ({
      type: 'docSidebar',
      sidebarId: cat.sidebarId,
      position: 'left',
      label: cat.label,
    }),
  ),
  {
    to: '/search',
    label: '検索',
    position: 'right',
  },
  ...(settings?.headerLinks || []).map((link): NavbarItem => {
    if (link.isExternal) {
      return {href: link.href, label: link.label, position: 'right'};
    }
    if (link.href.startsWith('pathname://')) {
      return {to: link.href, label: link.label, position: 'right', target: '_self'};
    }
    return {to: link.href, label: link.label, position: 'right'};
  }),
  {
    type: 'localeDropdown',
    position: 'right',
  },
];

const footerLinks = [
  ...(localeData?.headerCategories?.length
    ? [
        {
          title: settings?.title || baseConfig.fallbackTitle,
          items: localeData.headerCategories.map((cat) => ({
            label: cat.label,
            to: cat.firstDocRoute,
          })),
        },
      ]
    : []),
  ...(settings?.footerLinks?.length
    ? [
        {
          title: 'Links',
          items: settings.footerLinks.map((link) => {
            if (link.isExternal) {
              return {label: link.label, href: link.href};
            }
            if (link.href.startsWith('pathname://')) {
              return {label: link.label, to: link.href, target: '_self'};
            }
            return {label: link.label, to: link.href};
          }),
        },
      ]
    : []),
];

const config: Config = {
  title: settings?.title || baseConfig.fallbackTitle,
  favicon: settings?.faviconUrl || 'img/favicon.svg',

  future: {
    v4: true,
  },

  url: siteUrl,
  baseUrl: '/',
  noIndex: Boolean(settings?.noindex),
  ...(headTags.length > 0 ? {headTags} : {}),

  onBrokenLinks: 'warn',
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: 'warn',
    },
  },

  i18n: {
    defaultLocale,
    locales,
    localeConfigs: siteData?.localeConfigs || {
      ja: {label: '日本語'},
      en: {label: 'English'},
    },
  },

  customFields: {
    kurocoApiUrl: apiBase,
    kurocoApiId: apiId,
    kurocoAiApiId: aiApiId,
  },

  presets: [
    [
      'classic',
      {
        docs: {
          routeBasePath: siteData?.docsRouteBasePath || '/',
          sidebarPath: './sidebars.ts',
          showLastUpdateTime: false,
        },
        blog: false,
        sitemap: {
          ignorePatterns: [
            '/search',
            '/search/**',
            '/*/search',
            '/*/search/**',
            '/preview',
            '/preview/**',
            '/*/preview',
            '/*/preview/**',
          ],
        },
        theme: {
          customCss: ['./.kuroco/brand.css', './src/css/custom.css'],
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: settings?.ogImageUrl || 'img/og-image.jpg',
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: settings?.title || baseConfig.fallbackTitle,
      logo: {
        alt: settings?.title || baseConfig.fallbackTitle,
        src: settings?.logoUrl || 'img/logo.svg',
        srcDark: settings?.logoDarkUrl || settings?.logoUrl || 'img/logo-dark.svg',
        href: isLpHome ? 'pathname:///' : '/',
        ...(isLpHome ? {target: '_self'} : {}),
      },
      items: navbarItems,
    },
    footer: {
      style: 'dark',
      links: footerLinks,
      copyright:
        settings?.footerCopyright ||
        `Copyright © ${new Date().getFullYear()} ${settings?.title || baseConfig.fallbackTitle}.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
