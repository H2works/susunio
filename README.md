# Susunio

[English](./README.md) | [日本語](./README.ja.md)

A Docusaurus `3.10.2` (SSG) template for enterprise FAQ, help center, and knowledge base sites powered by **Kuroco** as the headless CMS.

- **Live Demo**: [https://susunio.pages.dev/en/](https://susunio.pages.dev/en/) (Japanese: [https://susunio.pages.dev/](https://susunio.pages.dev/))
- **License**: [MIT License](./LICENSE)
- **Support**: This repository is provided **as-is with no free support**. If you would like managed initial setup, content import, custom domain configuration, and ongoing maintenance, please inquire via the demo site.

## Features

- **Manage everything from the CMS**: Articles (7-block editor), nested categories, logos, brand colors, languages, standalone LP/legal HTML pages, and dynamic contact forms are all managed in Kuroco.
- **Full-text search + AI chat (RAG)**: Combines fast keyword search with a grounded AI assistant (including safe Markdown rendering for tables, code blocks, and nested lists).
- **Multilingual ready**: Add extra languages (e.g., `en`, `ms`, `zh_CN`, `ko`) via `supported_locales` in Site Settings. Untranslated articles automatically display a fallback notice with `noindex,follow` and `canonical`.
- **Draft previews**: Built-in `/preview/` page supports both standalone HTML pages (isolated `iframe` with `<base href>`) and FAQ articles (doc sidebar, breadcrumbs, and TOC) with `_lang`-aware locale switching.
- **Fast & low-cost hosting**: Static Site Generation (SSG) designed for Cloudflare Pages.

## Local Development

```bash
cp .env.sample .env
# Fill in KUROCO_API_URL and SITE_URL in .env

npm install
npm run start
```

`prestart` / `prebuild` automatically runs `scripts/sync-kuroco.mjs` to fetch categories, articles, site settings, and standalone pages from Kuroco into `.kuroco/`, `docs/`, and `i18n/` (all gitignored).

## Build & Typecheck

```bash
npm run typecheck
npm run build
```

`postbuild` runs `scripts/copy-pages.mjs` to copy standalone HTML pages (LP, Privacy Policy, Terms, etc.), optional root-level files (`root_files`), and a dynamic `robots.txt` into `build/`.

## Environment Variables

`KUROCO_API_URL` and `SITE_URL` are **required** (builds fail fast when unset).  
In production on Cloudflare Pages, configure them under **Project Settings → Variables and Secrets** as plain-text environment variables. Locally, `.env` is loaded automatically via Node's `process.loadEnvFile` (shell/CI environment variables take precedence).

| Variable | Description | Example |
| --- | --- | --- |
| `KUROCO_API_URL` | Kuroco API base URL (no trailing slash) | `https://your-site.g.kuroco.app` |
| `SITE_URL` | Public site URL (`sitemap`, `canonical`, `robots.txt`, OGP fallback) | `https://help.example.com` |
| `KUROCO_API_ID` | Main API ID (articles, settings, form, preview) | `1` (default) |
| `KUROCO_AI_API_ID` | Dedicated AI chat API ID | `2` (default) |
| `KUROCO_CONTACT_INQUIRY_ID` | Contact form ID | `3` (default) |

## Cloudflare Pages Deployment

- **Build command**: `npm run build`
- **Build output directory**: `build`
- **Node.js**: `>=20.0`
- **SWC version pin**: `@swc/core` and `@swc/html` are pinned to `1.15.47` via `overrides` in `package.json` to avoid `ERR_SWC_NATIVE_CACHE` on Cloudflare build containers.

If the legacy Pages creation screen is hidden in the Cloudflare dashboard UI, open it directly at:  
`https://dash.cloudflare.com/?to=/:account/workers-and-pages/create/pages`

## Required Kuroco Backend Setup

Full field definitions, Smarty search/vector templates, API specs, permissions, Deploy Hook code, and a copy-paste **LLM / Kuroco Admin MCP setup prompt** are documented in **[KUROCO_SETUP.md](./KUROCO_SETUP.md)**.

Quick checklist:

1. **API CORS**: Add your public origin (`*.pages.dev` and custom domain) to the allowed `origins` on both API 1 and API 2.
2. **`block_editor` (`ext_type: 38`)**: Use internal slot keys (`ext_3..ext_9`) when writing block-editor entries.
3. **Article ordering**: Enable `no_use_ymd: 1` on the FAQ/knowledge content definition to sort articles by `order_no` descending.
4. **Permission groups**: Configure dedicated roles (e.g., `Administrator` / `Editor`), `writer_groups`, and form-setting access restrictions.
5. **Auto-rebuild (Deploy Hook)**:
   - Store your Cloudflare Pages Deploy Hook URL in an encrypted Kuroco Site Secret named `CF_DEPLOY_HOOK_URL`.
   - Create a custom function triggered on `github_deploy_request` that sends an HTTP `POST` with `Content-Type: application/json` and an empty JSON body `{}` (and sets `cancel_github_deploy_request=true`).
6. **Draft previews**:
   - Add `GET /rcms-api/1/preview` (`Topics::preview`) on API 1.
   - Set each content definition's `preview_page_url` to:  
     `https://<your-domain>/preview/{if $smarty.request._doc_lang}?_lang={$smarty.request._doc_lang}{/if}`

## License

[MIT](./LICENSE) © H2works
