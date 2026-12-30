# Susunio

Kuroco をバックエンド CMS とした、Docusaurus `3.10.2`（SSG）ベースの FAQ・ヘルプセンター・ナレッジサイトテンプレートです。

- **デモサイト**: https://susunio.pages.dev/
- **ライセンス**: [MIT License](./LICENSE)
- **サポート方針**: 本リポジトリは **無償サポート対象外（現状渡し）** です。Kuroco の初期構築・記事投入・独自ドメイン接続・保守までまとめてお任せしたい企業様は、デモサイトより有償構築サービスをご確認ください。

## 主な特徴

- **管理画面だけで完結**: 記事（7 種ブロックエディタ）・カテゴリ・ロゴ・ブランドカラー・多言語・LP HTML・お問い合わせフォームを Kuroco から更新
- **全文検索 + AI チャット（RAG）**: キーワード検索と、公開記事を根拠に回答する AI アシスタント（Markdown 描画対応）
- **多言語対応**: 日本語・英語に加え、`supported_locales` への追記で 3 言語目以降（マレー語・簡体字中国語など）にも対応。未翻訳記事は自動で案内バナー・`noindex,follow`・`canonical` を付与
- **下書きプレビュー**: `/preview/` で LP（iframe）と FAQ 記事（サイドバー・パンくず・目次付き）の下書きを `_lang` 連動で確認可能
- **高速・低コスト配信**: 静的サイト生成（SSG）＋ Cloudflare Pages

## ローカル開発

```bash
cp .env.sample .env
# .env にご自身の Kuroco API URL と公開 URL を記入してください

npm install
npm run start
```

`prestart` / `prebuild` で `scripts/sync-kuroco.mjs` が自動実行され、Kuroco からカテゴリ・記事・サイト設定・静的ページを同期して `.kuroco/` / `docs/` / `i18n/` を生成します（いずれも `.gitignore` 対象）。

## ビルド・型チェック

```bash
npm run typecheck
npm run build
```

`postbuild` で `scripts/copy-pages.mjs` が独立 HTML 静的ページ（LP・プライバシーポリシー等）、ルート配置ファイル（`root_files`）、`robots.txt` を `build/` 配下に出力します。

## 環境変数

`KUROCO_API_URL` と `SITE_URL` は必須です（未設定の場合はエラーで停止します）。  
本番環境（Cloudflare Pages）では **Project Settings → Variables and Secrets** に平文の環境変数として登録してください。ローカルでは `.env` を自動読み込みします。

| 変数名 | 用途 | 例 |
| --- | --- | --- |
| `KUROCO_API_URL` | Kuroco API ベース URL（末尾 `/` なし） | `https://your-site.g.kuroco.app` |
| `SITE_URL` | 公開 URL（`sitemap` / `canonical` / `robots.txt` / OGP 用） | `https://help.example.com` |
| `KUROCO_API_ID` | 通常 API ID（記事・設定・フォーム・プレビュー） | `1`（既定値） |
| `KUROCO_AI_API_ID` | AI チャット用 API ID | `2`（既定値） |
| `KUROCO_CONTACT_INQUIRY_ID` | お問い合わせフォーム ID | `3`（既定値） |

## Cloudflare Pages デプロイ

- **Build command**: `npm run build`
- **Build output directory**: `build`
- **Node.js**: `>=20.0`
- **SWC 固定**: `package.json` の `overrides` で `@swc/core` / `@swc/html` を `1.15.47` に固定済み（Cloudflare ビルド環境での `ERR_SWC_NATIVE_CACHE` 回避）

※ 作成画面が UI から見つからない場合は直接 `https://dash.cloudflare.com/?to=/:account/workers-and-pages/create/pages` を開いてください。

## Kuroco 側の主な前提設定

1. **API CORS**: 公開ドメイン（`*.pages.dev` / 独自ドメイン）を API 1・API 2 両方の `origins` に追加
2. **`block_editor`（`ext_type: 38`）**: 内部スロットキー（`ext_3..ext_9`）で登録する
3. **並び順**: `FAQ・ナレッジ` 定義で `no_use_ymd: 1` を有効化して `order_no` 降順を使用
4. **権限グループ**: 運用用に `Administrator` / `Editor` などのグループ構成・`writer_groups`・フォーム設定の閲覧制限を整理
5. **自動再ビルド（Deploy Hook）**:
   - Kuroco のシークレットに `CF_DEPLOY_HOOK_URL` を登録
   - カスタム処理でトリガー `github_deploy_request` を設定（`Content-Type: application/json` と空 JSON `{}` を `POST`、`cancel_github_deploy_request=true`）
6. **下書きプレビュー**:
   - API 1 に `GET /rcms-api/1/preview`（`Topics::preview`）を追加
   - 各コンテンツ定義の `preview_page_url` に `https://<ドメイン>/preview/{if $smarty.request._doc_lang}?_lang={$smarty.request._doc_lang}{/if}` を設定

## License

[MIT](./LICENSE) © H2works
