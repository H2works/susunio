export interface KurocoBlock {
  type: 'heading' | 'body' | 'image' | 'callout' | 'code' | 'table' | 'embed' | string;
  value: unknown;
}

export interface KurocoImageValue {
  url?: string;
  desc?: string;
  width?: number;
  height?: number;
}

export interface KurocoLinkItem {
  label: string;
  href: string;
  rawHref: string;
  isExternal: boolean;
}

export interface KurocoRootFile {
  name: string;
  content: string;
}

export interface KurocoSiteSettings {
  title: string;
  helpTitle: string;
  logoUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  ogImageUrl: string;
  primaryColor: string;
  heroTitle: string;
  heroDescription: string;
  searchPlaceholder: string;
  footerCopyright: string;
  headerLinks: KurocoLinkItem[];
  footerLinks: KurocoLinkItem[];
  rootFiles: KurocoRootFile[];
  noindex: boolean;
  analyticsId: string;
  homeMode: 'help' | 'lp';
  homePageSlug: string;
}

export interface KurocoHeaderCategory {
  id: string;
  slug: string;
  label: string;
  sidebarId: string;
  firstDocRoute: string;
}

export interface KurocoCategoryCardChild {
  id: string;
  name: string;
  slug: string;
  count: number;
  firstRoute: string | null;
}

export interface KurocoCategoryCard {
  id: string;
  name: string;
  slug: string;
  firstRoute: string;
  articleCount: number;
  children: KurocoCategoryCardChild[];
}

export interface KurocoArticleEntry {
  id: string;
  topicsId: number;
  slug: string;
  title: string;
  description: string;
  route: string;
  categoryId: string;
  categoryName: string;
}

export interface KurocoStaticPage {
  topicsId: number;
  slug: string;
  title: string;
  url: string;
}

export interface KurocoInquiryOption {
  key: string;
  label: string;
  isDefault?: boolean;
}

export interface KurocoInquiryField {
  key: string;
  submitKey: string;
  title: string;
  msg: string;
  type: number;
  required: number; // 0: hidden, 1: optional, 2: required
  placeholder: string;
  options: KurocoInquiryOption[];
  isEmail: boolean;
}

export interface KurocoInquiryForm {
  inquiryId: number;
  title: string;
  description: string;
  thanksText: string;
  fields: KurocoInquiryField[];
}

export interface KurocoLocaleData {
  settings: KurocoSiteSettings;
  headerCategories: KurocoHeaderCategory[];
  categoryCards: KurocoCategoryCard[];
  sidebars: Record<string, unknown[]>;
  articles: KurocoArticleEntry[];
  articleRouteBySlug: Record<string, string>;
  staticPages: KurocoStaticPage[];
  contactForm: KurocoInquiryForm | null;
}

export interface KurocoSiteData {
  generatedAt: string;
  apiBase: string;
  apiId: number;
  aiApiId: number;
  defaultLocale: string;
  locales: string[];
  localeConfigs: Record<string, {label: string}>;
  kurocoLangByLocale: Record<string, string>;
  homeMode: 'help' | 'lp';
  homePageSlug: string;
  docsRouteBasePath: string;
  helpHomeRoute: string;
  localesData: Record<string, KurocoLocaleData>;
}
