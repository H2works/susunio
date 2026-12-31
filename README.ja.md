# Susunio

[English](./README.md) | [日本語](./README.ja.md)

Kuroco をバックエンド CMS とした、Docusaurus `3.10.2`（SSG）ベースの企業向け FAQ・ヘルプセンター・ナレッジサイトテンプレートです。

- **デモサイト**: [https://susunio.pages.dev/](https://susunio.pages.dev/)（English: [https://susunio.pages.dev/en/](https://susunio.pages.dev/en/)）
- **ライセンス**: [MIT License](./LICENSE)
- **サポート方針**: 本リポジトリは **無償サポート対象外（現状渡し）** です。Kuroco の初期構築・初期記事投入・独自ドメイン接続・継続保守までまとめてお任せしたい企業様は、デモサイトより有償構築サービスをご検討ください。

## 主な特徴

- **管理画面だけで完結**: 記事（7 種ブロックエディタ）・親子カテゴリ・ロゴ・ブランドカラー・多言語・LP/法務ページ HTML・動的お問い合わせフォームを Kuroco から更新できます。
- **全文検索 + AI チャット（RAG）**: 高速なキーワード検索と、公開記事を根拠に回答する AI アシスタント（表・コードブロック・ネスト箇条書きに対応した安全な Markdown 描画付き）を標準搭載。
- **多言語対応**: サイト設定の `supported_locales` に追記するだけで言語（例：`en` / `ms` / `zh_CN` / `ko`）を追加できます。未翻訳記事には案内バナー・`noindex,follow`・`canonical` を自動付与します。
- **下書きプレビュー**: `/preview/` ページで、独立 HTML ページ（`<base href>` 付き `iframe`）と FAQ 記事（サイドバー・パンくず・目次付き）の両方を `_lang` 連動で確認できます。
- **高速・低コスト配信**: Cloudflare Pages 向けの静的サイト生成（SSG）構成です。

## ローカル開発

```bash
cp .env.sample .env
# .env に KUROCO_API_URL と SITE_URL を記入してください

npm install
npm run start
```

`prestart` / `prebuild` で `scripts/sync-kuroco.mjs` が自動実行され、Kuroco からカテゴリ・記事・サイト設定・独立 HTML ページを取得して `.kuroco/` / `docs/` / `i18n/` に生成します（いずれも `.gitignore` 対象）。

## ビルド・型チェック

```bash
npm run typecheck
npm run build
```

`postbuild` で `scripts/copy-pages.mjs` が独立 HTML ページ（LP・プライバシーポリシー・利用規約など）、ルート配置ファイル（`root_files`）、動的 `robots.txt` を `build/` 配下に出力します。

## 環境変数

`KUROCO_API_URL` と `SITE_URL` は **必須** です（未設定時はエラーでビルドが即停止します）。  
本番環境（Cloudflare Pages）では **Project Settings → Variables and Secrets** に平文の環境変数として登録してください。ローカルでは Node 標準の `process.loadEnvFile` により `.env` を自動で読み込みます（シェル／CI の環境変数が優先）。

| 変数名 | 用途 | 例 |
| --- | --- | --- |
| `KUROCO_API_URL` | Kuroco API ベース URL（末尾 `/` なし） | `https://your-site.g.kuroco.app` |
| `SITE_URL` | 公開 URL（`sitemap` / `canonical` / `robots.txt` / OGP フォールバック用） | `https://help.example.com` |
| `KUROCO_API_ID` | 通常 API ID（記事・設定・フォーム・プレビュー） | `1`（既定値） |
| `KUROCO_AI_API_ID` | AI チャット専用 API ID | `2`（既定値） |
| `KUROCO_CONTACT_INQUIRY_ID` | お問い合わせフォーム ID | `3`（既定値） |

## Cloudflare Pages デプロイ

- **Build command**: `npm run build`
- **Build output directory**: `build`
- **Node.js**: `>=20.0`
- **SWC バージョン固定**: `package.json` の `overrides` で `@swc/core` / `@swc/html` を `1.15.47` に固定済み（Cloudflare ビルド環境での `ERR_SWC_NATIVE_CACHE` 回避）

UI 変更で Pages 作成画面が見つからない場合は、以下から直接開けます：  
`https://dash.cloudflare.com/?to=/:account/workers-and-pages/create/pages`

## Kuroco 側の主な前提設定

全コンテンツ定義（`ext_slug` / `ext_type`）、検索・ベクトル用 Smarty テンプレート、API 仕様、権限設計、Deploy Hook コード、および **LLM / Kuroco Admin MCP 向け構築プロンプト** は **[KUROCO_SETUP.md](./KUROCO_SETUP.md)** にまとめています。

要点チェックリスト：

1. **API CORS**: 公開オリジン（`*.pages.dev` および独自ドメイン）を API 1・API 2 両方の `origins` に追加
2. **`block_editor`（`ext_type: 38`）**: ブロックエディタ書き込み時は内部スロットキー（`ext_3..ext_9`）を使用
3. **記事の並び順**: `FAQ・ナレッジ` 定義で `no_use_ymd: 1` を有効化し、`order_no` 降順で制御
4. **権限グループ**: `Administrator` / `Editor` などの権限グループ、`writer_groups`、フォーム設定のアクセス制限を構成
5. **自動再ビルド（Deploy Hook）**:
   - Cloudflare Pages の Deploy Hook URL を Kuroco の暗号化シークレット `CF_DEPLOY_HOOK_URL` に登録
   - トリガー `github_deploy_request` のカスタム処理を作成し、`Content-Type: application/json` と空 JSON `{}` を `POST`（`cancel_github_deploy_request=true` を設定）
6. **下書きプレビュー**:
   - API 1 に `GET /rcms-api/1/preview`（`Topics::preview`）を追加
   - 各コンテンツ定義の `preview_page_url` に以下を設定：  
     `https://<your-domain>/preview/{if $smarty.request._doc_lang}?_lang={$smarty.request._doc_lang}{/if}`

## ライセンス

[MIT](./LICENSE) © H2works
