# Kuroco Backend Setup Guide (Susunio Compatible)

This document specifies the exact **Kuroco** backend structure expected by this Docusaurus template—content definitions, search/vector templates, APIs, permissions, auto-rebuild hook, and draft preview configuration.

- You can configure it manually from the tables below, **or**
- Paste the **AI Agent Prompt** at the bottom into an LLM connected to your own Kuroco Admin MCP server to automate setup.

> **Security notice**: This guide contains zero credentials, site URLs, or personal data. Replace placeholders (`<your-domain>`, `<your-kuroco-site>`, etc.) with your own values.

---

## 1. Content Definitions (`topics_group`)

Enable multilingual support first in **Site Localize Settings** if you plan to serve multiple languages (e.g., `site_lang: "ja"`, `site_ext_lang: ["en", "ms", "zh_CN"]`).

### 1.1 FAQ / Knowledge (`FAQ・ナレッジ`)

- `content_input_type`: `2` (custom fields only)
- `no_use_ymd`: `1` (sort by `order_no` descending instead of date)
- `data_limit`: `0` (unlimited)
- `contents_type_cnt`: `1` (single category per record; supports parent/child category tree)
- `use_openai`: `1`, `embedding_model`: `text-embedding-3-small`, `return_full_article`: `1`
- `use_search_template`: `1` (use the two Smarty templates in Section 2)
- `preview_page_url`:
  ```text
  https://<your-domain>/preview/{if $smarty.request._doc_lang}?_lang={$smarty.request._doc_lang}{/if}
  ```
- `can_save_draft_groups`: `[1, 2]` (`Administrator`, `Editor`)
- `writer_groups`: `[1, 2]`

| `ext_no` | `ext_slug` | Label | `ext_type` | Type | Repeat | Group | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `description` | Summary / Description | `1` | `textarea` | 1 | — | Listing snippet & `meta description` |
| 2 | `block_editor` | Block Editor | `38` | `block_editor` | 30 | `content_blocks` | Stores block order as internal keys (`ext_3`..`ext_9`) |
| 3 | `heading` | Heading | `0` | `text` | 30 | — | Section heading (`H2`, auto-builds TOC) |
| 4 | `body` | Body | `6` | `wysiwyg` | 30 | — | Rich-text paragraphs, lists, links |
| 5 | `image` | Image | `4` | `image` | 30 | — | Image + `desc` caption / `alt` |
| 6 | `callout` | Callout / Note | `6` | `wysiwyg` | 30 | — | Highlighted notice box |
| 7 | `code` | Code | `1` | `textarea` | 30 | — | Code block with copy button |
| 8 | `table` | Table | `10` | `table` | 30 | — | Row 1 = header (`th`), subsequent rows = body (`td`) |
| 9 | `embed` | Embed (URL / HTML) | `21` | `html` | 30 | — | YouTube iframe / external widget |

> **Important**: When creating/updating records via API or Admin MCP, always populate `block_editor` (`ext_2`) with internal slot keys (`"ext_3"`..`"ext_9"`)—not slugs—and keep every field array (`ext_3`..`ext_9`) aligned at the exact same index as `block_editor`.

---

### 1.2 Site Settings (`サイト設定`)

- `content_input_type`: `2`
- `data_limit`: `1` (single global record)
- `writer_groups`: `[1]` (`Administrator` only)

| `ext_no` | `ext_slug` | Label | `ext_type` | Type | Repeat | Group | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `help_title` | Help Center Title | `0` | `text` | 1 | — | Title tag label for Help Center top (`value \| Site Name`) |
| 2 | `logo` | Header Logo (Light) | `4` | `image` | 1 | — | SVG / transparent PNG recommended |
| 3 | `logo_dark` | Header Logo (Dark) | `4` | `image` | 1 | — | Falls back to `logo` when blank |
| 4 | `favicon` | Favicon | `4` | `image` | 1 | — | Square `.ico` / PNG / SVG |
| 5 | `og_image` | OGP Image | `4` | `image` | 1 | — | Social preview (`1200×630px` recommended) |
| 6 | `primary_color` | Brand Color | `0` | `text` | 1 | — | 6-digit hex (e.g., `#2563eb`). Generates 7 light/dark shades |
| 7 | `hero_title` | Hero Title | `0` | `text` | 1 | — | Help Center top headline |
| 8 | `hero_description` | Hero Description | `1` | `textarea` | 1 | — | Subtitle & Help Center `meta description` |
| 9 | `search_placeholder` | Search Placeholder | `0` | `text` | 1 | — | Search box placeholder |
| 10 | `footer_copyright` | Copyright | `0` | `text` | 1 | — | Footer copyright text |
| 11 | `header_link_label` | Header Link Label | `0` | `text` | 10 | `header_links` | Extra navbar links |
| 12 | `header_link_url` | Header Link URL | `0` | `text` | 10 | — | Relative path or external URL |
| 13 | `footer_link_label` | Footer Link Label | `0` | `text` | 10 | `footer_links` | Footer links |
| 14 | `footer_link_url` | Footer Link URL | `0` | `text` | 10 | — | Relative path or external URL |
| 15 | `noindex` | `noindex` | `36` | `bool` | 1 | — | Default `false`. Adds `noindex, nofollow` site-wide |
| 16 | `analytics_id` | GA4 / GTM ID | `0` | `text` | 1 | — | Accepts `GTM-...` or `G-...` |
| 17 | `home_mode` | Home Mode | `2` | `select` | 1 | — | Required radio: `help` (default) or `lp` |
| 18 | `home_page_slug` | Home Page Slug | `0` | `text` | 1 | — | Default `lp`. Static page rendered at `/` when `home_mode=lp` |
| 19 | `supported_locales` | Supported Locales | `0` | `text` | 1 | — | Comma-separated codes (e.g., `ja, en, ms, zh_CN`). First = default |
| 20 | `root_file_name` | Root File Name | `0` | `text` | 10 | `root_files` | e.g., `googleXXXX.html`, `robots.txt`, `llms.txt` |
| 21 | `root_file_body` | Root File Body | `1` | `textarea` | 10 | — | Plain text file contents |

> **Note**: Site-wide fields (`home_mode`, `home_page_slug`, `supported_locales`, `analytics_id`, `noindex`, `root_files`) are always read from the **primary (first)** language record.

---

### 1.3 Standalone HTML Pages (`静的ページ`)

- `content_input_type`: `2`
- `data_limit`: `0`
- `slug_limit`: `required=1`
- `preview_page_url`:
  ```text
  https://<your-domain>/preview/{if $smarty.request._doc_lang}?_lang={$smarty.request._doc_lang}{/if}
  ```
- `can_save_draft_groups`: `[1]`
- `writer_groups`: `[1]` (`Administrator` only)

| `ext_no` | `ext_slug` | Label | `ext_type` | Type | Repeat | Options |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `html_body` | HTML Body | `21` | `html` | 1 | `allow_all_tags::1` (full `<!DOCTYPE html>`..`</html>`) |

---

## 2. Smarty 2 Search & Vector Templates (for FAQ / Knowledge)

### 2.1 `search_template_keyword`

```smarty
{* Title *}
{$details.subject|escape}

{* slug *}
{$details.slug|escape}

{* Category *}
{$details.contents_type_nm|escape}

{* Description *}
{if $details.description|is_array}
  {foreach from=$details.description item=desc_item}
    {$desc_item|strip_tags|escape}
  {/foreach}
{else}
  {$details.description|strip_tags|escape}
{/if}

{* Block editor contents in order *}
{if $details.block_editor|is_array}
  {foreach from=$details.block_editor key=i item=btype}
    {if $btype eq 'ext_3' || $btype eq 'heading'}
      {$details.heading.$i|strip_tags|escape}
    {elseif $btype eq 'ext_4' || $btype eq 'body'}
      {$details.body.$i|strip_tags|escape}
    {elseif $btype eq 'ext_5' || $btype eq 'image'}
      {if $details.image.$i|is_array && $details.image.$i.desc}
        {$details.image.$i.desc|strip_tags|escape}
      {/if}
    {elseif $btype eq 'ext_6' || $btype eq 'callout'}
      {$details.callout.$i|strip_tags|escape}
    {elseif $btype eq 'ext_7' || $btype eq 'code'}
      {$details.code.$i|escape}
    {elseif $btype eq 'ext_8' || $btype eq 'table'}
      {if $details.table.$i|is_array}
        {foreach from=$details.table.$i item=trow}
          {if $trow|is_array}
            {foreach from=$trow item=tcell}
              {$tcell|strip_tags|escape}
            {/foreach}
          {/if}
        {/foreach}
      {/if}
    {elseif $btype eq 'ext_9' || $btype eq 'embed'}
      {$details.embed.$i|strip_tags|escape}
    {/if}
  {/foreach}
{/if}
```

### 2.2 `search_template_vector`

```smarty
# {$details.subject|escape}

Category: {$details.contents_type_nm|escape}
{if $details.description|is_array}
{foreach from=$details.description item=desc_item}
{if $desc_item|strip_tags|trim}
Description: {$desc_item|strip_tags|trim|escape}
{/if}
{/foreach}
{elseif $details.description|strip_tags|trim}
Description: {$details.description|strip_tags|trim|escape}
{/if}

{if $details.block_editor|is_array}
{foreach from=$details.block_editor key=i item=btype}
{if $btype eq 'ext_3' || $btype eq 'heading'}
{if $details.heading.$i|strip_tags|trim}

## {$details.heading.$i|strip_tags|trim|escape}
{/if}
{elseif $btype eq 'ext_4' || $btype eq 'body'}
{if $details.body.$i|strip_tags|trim}
{$details.body.$i|strip_tags|trim|escape}
{/if}
{elseif $btype eq 'ext_5' || $btype eq 'image'}
{if $details.image.$i|is_array && $details.image.$i.desc|strip_tags|trim}
[Image: {$details.image.$i.desc|strip_tags|trim|escape}]
{/if}
{elseif $btype eq 'ext_6' || $btype eq 'callout'}
{if $details.callout.$i|strip_tags|trim}
> {$details.callout.$i|strip_tags|trim|escape}
{/if}
{elseif $btype eq 'ext_7' || $btype eq 'code'}
{if $details.code.$i|trim}
```
{$details.code.$i|trim}
```
{/if}
{elseif $btype eq 'ext_8' || $btype eq 'table'}
{if $details.table.$i|is_array}
{assign var=is_header value=1}
{foreach from=$details.table.$i item=trow}
{if $trow|is_array}
{assign var=col_cnt value=0}
| {foreach from=$trow item=tcell}{if $col_cnt > 0} | {/if}{$tcell|replace:"<br/>":" / "|replace:"<br>":" / "|strip_tags|replace:"\r\n":" "|replace:"\n":" "|trim|escape}{assign var=col_cnt value=$col_cnt+1}{/foreach} |
{if $is_header eq 1 && $col_cnt > 0}
| {section name=sep loop=$col_cnt}{if $smarty.section.sep.index > 0} | {/if}---{/section} |
{assign var=is_header value=0}
{/if}
{/if}
{/foreach}
{/if}
{elseif $btype eq 'ext_9' || $btype eq 'embed'}
{if $details.embed.$i|strip_tags|trim}
{$details.embed.$i|strip_tags|trim|escape}
{/if}
{/if}
{/foreach}
{/if}
```

---

## 3. Public APIs (Separated into 2 APIs)

Add your public frontend origin(s) (e.g., `https://<your-domain>` and `http://localhost:3000` for dev) to **CORS `origins`** on **both API 1 and API 2**.

### 3.1 API 1 — Content, Search, Form & Preview (`/rcms-api/1/*`)

Replace `<FAQ_GROUP_ID>`, `<SETTINGS_GROUP_ID>`, `<PAGES_GROUP_ID>`, and `<INQUIRY_ID>` with your instance's numeric IDs.

| Path | Method | Module / Model / Method | `model_method_params` | Rate Limit | Cache | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `kb/list` | `GET` | `topics` / `Topics` / `list` | `{"cnt":100,"topics_group_id":[<FAQ_GROUP_ID>],"filter_request_allow_list":["contents_type","slug","order_no","search_keyword"]}` | — | Optional (CDN) | SSG sync + full-text search |
| `kb/details` | `GET` | `topics` / `Topics` / `details` | `{"topics_group_id":[<FAQ_GROUP_ID>]}` | — | Optional (CDN) | Single article detail |
| `kb/categories` | `GET` | `topics` / `TopicsCategory` / `list` | `{"topics_group_id":<FAQ_GROUP_ID>}` | — | Optional (CDN) | Category hierarchy |
| `site/settings` | `GET` | `topics` / `Topics` / `list` | `{"cnt":1,"topics_group_id":[<SETTINGS_GROUP_ID>]}` | — | Optional (CDN) | Global settings |
| `pages/list` | `GET` | `topics` / `Topics` / `list` | `{"cnt":100,"topics_group_id":[<PAGES_GROUP_ID>],"filter_request_allow_list":["slug"]}` | — | Optional (CDN) | Standalone HTML pages |
| `inquiry/contact` | `GET` | `inquiry` / `InquiryForm` / `details` | `{"id":<INQUIRY_ID>}` | — | Optional (CDN) | Dynamic form schema |
| `inquiry/contact` | `POST` | `inquiry` / `InquiryMessage` / `send` | `{"id":<INQUIRY_ID>}` | `5 req / 60s` | Off | Form submission |
| `preview` | `GET` | `topics` / `Topics` / `preview` | `{}` | `30 req / 60s` | Off | Draft preview (`preview_token` required) |
| `upload` | `POST` | `rcms_api` / `Files` / `upload` | `{}` | `10 req / 60s` | Off | **Disabled (`open_flg: 0`) by default**; enable only if needed |

### 3.2 API 2 — Dedicated AI Chat (`/rcms-api/2/*`)

| Path | Method | Module / Model / Method | `model_method_params` | Rate Limit |
| --- | --- | --- | --- | --- |
| `chat` | `POST` | `ai` / `OpenAI` / `chat_contents_search` | See JSON below | `15 req / 60s` |

Recommended `model_method_params`:

```json
{
  "model": "gpt-4o-mini",
  "topics_group_id": [<FAQ_GROUP_ID>],
  "prompt": "Answer in the same language as the user's question (or the requested _lang). Except for exact commands, config keys, code identifiers, slugs, and URLs, translate all explanatory text, examples, code comments, and sample article titles into that same language."
}
```

---

## 4. Permission Groups (2-Group Standard)

- **`Administrator` (`group_id: 1`)**: Full access across all content definitions and form settings.
- **`Editor` (`group_id: 2`)**: Everyday FAQ editing without exposing global settings:
  - Module flags: `menu=1` (dashboard view-only), `topics=15`, `files=7` (no delete), `inquiry=5` (view/status update only), `ownmember=5`, all other modules `0`, `use_admin_api_flg=0`.
  - `writer_groups`: allowed on `FAQ / Knowledge` only (NOT `Site Settings` or `Standalone HTML Pages`).
  - Inquiry form (`can_access_basic_setting`, `can_access_item_setting`, `can_access_mail_setting`): restricted to `[1]` (`Administrator`).

---

## 5. Auto-Rebuild Hook (Cloudflare Pages Deploy Hook)

1. Store your Cloudflare Pages Deploy Hook URL in an encrypted **Kuroco Site Secret** named **`CF_DEPLOY_HOOK_URL`**.
2. Create a published **Custom Function** (`static_sysnm: "cf_pages_deploy_hook"`, trigger: `github_deploy_request`, `trigger_module_ids: [-1]`):

```smarty
{secret var='deployHookUrl' key='CF_DEPLOY_HOOK_URL'}
{if $deployHookUrl}
  {assign_array var=headers values=""}
  {append var=headers value="Content-Type: application/json"}
  {capture assign=empty_json}{ldelim}{rdelim}{/capture}
  {api endpoint=$deployHookUrl method="POST" headers=$headers body=$empty_json var=response status_var=status}
  {logger msg1="cf_pages_deploy_hook" msg2=$status msg3=$response}
{else}
  {logger msg1="cf_pages_deploy_hook" msg2="missing CF_DEPLOY_HOOK_URL secret"}
{/if}
{assign var='cancel_github_deploy_request' value=true}
```

> **Note**: This trigger works even without Kuroco's GitHub integration enabled, firing automatically when an editor saves content in the admin UI. Sending `Content-Type: application/json` with `{}` avoids Cloudflare's HTML `400 Bad Request`.

---

## 6. Copy-Paste Prompt for LLM / Kuroco Admin MCP

Connect an AI agent to your **own** Kuroco environment's Admin MCP server and paste the prompt below after replacing the placeholders.

```text
Please set up a Kuroco backend compatible with the Susunio Docusaurus template
(see KUROCO_SETUP.md in the repository for exact field definitions, templates,
API endpoints, permissions, and the Deploy Hook Smarty code).

Target site info:
- Public frontend origin: https://<your-domain>
- Languages: primary "<ja|en>", additional [<optional codes e.g. "en", "ms", "zh_CN">]
- Home mode: "<help|lp>"
- Notification email for contact form: <your-email>

Tasks:
1. Enable multilingual settings if additional languages are requested.
2. Create the 3 content definitions from Section 1:
   - FAQ / Knowledge (content_input_type: 2, no_use_ymd: 1, use_openai: 1, embedding_model: text-embedding-3-small, use_search_template: 1, Smarty templates from Section 2)
   - Site Settings (content_input_type: 2, data_limit: 1)
   - Standalone HTML Pages (content_input_type: 2, slug_limit: required=1, ext_1 html_body allow_all_tags::1)
3. Set preview_page_url on FAQ / Knowledge and Standalone HTML Pages to:
   https://<your-domain>/preview/{if $smarty.request._doc_lang}?_lang={$smarty.request._doc_lang}{/if}
   and enable can_save_draft_groups.
4. Create a Contact inquiry form (name, email, company [optional], message) and note its inquiry_id.
5. Configure API 1 (all endpoints in Section 3.1, upload kept open_flg: 0) and API 2 (chat endpoint in Section 3.2 with the multilingual prompt).
   Add https://<your-domain> to CORS origins on both API 1 and API 2.
6. Create/update the Editor permission group as described in Section 4.
7. Create the custom function `cf_pages_deploy_hook` from Section 5 (trigger_sysnm: "github_deploy_request").
   Remind me to add my Cloudflare Pages Deploy Hook URL into Site Secret `CF_DEPLOY_HOOK_URL`.
8. Seed one initial Site Settings record with home_mode, home_page_slug, and supported_locales.

Important Kuroco constraints — follow strictly:
- Issue all MCP write calls ONE AT A TIME (never in parallel).
- For `block_editor` (ext_type: 38), always store internal slot keys ("ext_3".."ext_9") and preserve exact array index alignment across ext_3..ext_9.
- Never put literal `<...>` HTML tags inside `ext_help_msg` (Kuroco strips them).
- In Smarty templates, access secrets via `{secret var='x' key='NAME'}` (not `$secret.NAME`), and build empty JSON via `{capture assign=empty_json}{ldelim}{rdelim}{/capture}`.
- Never invent or commit secrets/tokens. Verify every created definition, endpoint, and permission via read-back.
```
