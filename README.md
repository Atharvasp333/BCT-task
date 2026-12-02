# Ads Manager Tool

A Meta Ads Manager-style tool for creating, validating, duplicating and bulk-editing campaigns, ad sets and ads. A React UI talks to a small Express server, which talks to the Meta Marketing API (Graph API). Meta is the source of truth, so there is no database.

> Screenshots (add before submitting)
>
> | Tree + edit form | Validation banner | Bulk edit preview |
> |---|---|---|
> | `docs/screenshot-tree.png` | `docs/screenshot-validation.png` | `docs/screenshot-bulk.png` |

## Tech stack

| Choice | Why |
|---|---|
| **Express proxy** (Node 18+) | The access token lives only on the server. The browser never sees it, and the server adds retries, rate-limit handling and friendly errors. |
| **axios + plain Graph API calls, no SDK** | The SDK is heavy and lags the API. A thin wrapper is easy to read, test and log (without the token). |
| **No database** | Meta is the source of truth. A local copy could only drift out of sync. A 20s in-memory tree cache is the only state. |
| **React + Vite** | Fast dev loop and a simple `/api` proxy. |
| **Zustand** | Tiny global store for tree, selection and dialogs without reducer boilerplate. |
| **Tailwind** | Consistent, accessible styling quickly, with no component library to learn. |
| **zod** | Validates request bodies at the server boundary. |
| **Shared validation module** | `rules.js` is a pure, dependency-free ES module used by the server (blocks launch) and the client (live feedback). |

## Prerequisites

1. A **Meta developer app** (any type that includes the Marketing API).
2. A **system user token** with `ads_management` and `ads_read` (plus `pages_show_list` / page access if the page is not already assigned to the system user).
3. An **ad account** the system user can manage (note its ID, `act_...`).
4. A **Facebook Page** the system user can use for ads (note its numeric ID).

## Setup

```bash
git clone <repo> && cd <repo>
cp server/.env.example server/.env      # then fill in the values (PowerShell: Copy-Item)
npm run install:all                     # root + server + client
npm run dev                             # server :4000 + client :5173
```

Open http://localhost:5173. With `USE_MOCK=true` (default) everything runs on seeded in-memory data and makes no network calls.

| Command | What it does |
|---|---|
| `npm run dev` | Starts server (nodemon) and client (Vite) together |
| `npm run build` | Production build of the client |
| `npm run smoke` | Live API smoke test. Creates PAUSED test objects, then archives them. Add `-- --combos` to also test objective/goal combinations (about 40 extra calls) |
| `npm run demo` | Seeds a PAUSED demo campaign in the live account |

To go live set `USE_MOCK=false` in `server/.env` and restart. No code changes are needed.

### Environment variables (`server/.env`)

| Variable | Required | Default | Notes |
|---|---|---|---|
| `META_ACCESS_TOKEN` | live | | System user token. Never logged or sent to the browser |
| `META_AD_ACCOUNT_ID` | live | | `act_123...` (the `act_` prefix is optional) |
| `META_PAGE_ID` | live | | Page used for ad creatives |
| `META_API_VERSION` | no | `v21.0` | Graph API version |
| `USE_MOCK` | no | `true` | `false` switches the whole backend to the real API |
| `PORT` | no | `4000` | Server port |
| `LOG_LEVEL` | no | `info` | `debug` logs outgoing Meta requests (token redacted) |
| `LIVE_SPEND_GUARD` | no | `true` | While true, live mode refuses to set any status to ACTIVE |

## Architecture

```
 Browser (React + Zustand)
        |  fetch /api/*   (Vite proxies to :4000 in dev)
        v
 Express  ---  routes (zod) -> launch guard + spend guard + idempotency
        |
        v
 services/index.js  --- USE_MOCK=true --> mockService.js  (in-memory store)
        |
        +------------- USE_MOCK=false --> metaService.js --> metaClient.js (axios)
                                                                  |  token as a query param,
                                                                  |  retries, usage headers,
                                                                  v  error normalisation
                                                         https://graph.facebook.com/v21.0
```

Both services expose the same interface (`listTree`, `create*/update*`, `uploadImage`, `duplicate`, `bulkUpdate`, `bulkStatus`, `accountInfo`). Every response is `{ ok, data?, error?: { code, message, details } }`.

## Feature walkthrough

1. **Tree.** Campaign > Ad set > Ad with collapsible rows, search, status chips, per-level select-all, and a readiness badge (Ready, N issues, Empty). Selection is limited to one level at a time because bulk edit needs a common field set. In live mode rows show Meta's review status (e.g. "In review") and a "View in Ads Manager" link.
2. **Create.** `+ New Campaign` or the `+` on a row opens the form with a breadcrumb. Everything that can be picked is a dropdown, chip or segmented control. Defaults: PAUSED, India, ages 18-65, tomorrow 9:00 AM in the account time zone. Empty campaigns and ad sets offer a guided next step and a "Quick create" default ad set.
3. **Validation and readiness.** The same rules run live in the browser (debounced) and on the server. A sticky banner says exactly why an ad cannot launch, errors appear after a field is touched, and warnings (headline over 40 characters) are amber.
4. **Duplicate.** Copy icon, then confirm with "Include children". Live mode uses `POST /{id}/copies` (deep copy, PAUSED, " - Copy" suffix). If Meta refuses to copy an ad, it is rebuilt from its fetched fields.
5. **Bulk edit with preview.** Tick the fields to change, then see an Item / Field / Old / New table. Items that would become invalid are flagged and can be excluded ("Apply to valid items only"). The result shows per-item successes and failures with a Retry button.
6. **Bulk status.** Activate, Pause, Archive and Duplicate from the bar. Activate validates first and lists blocked items with reasons. Live mode asks for confirmation on archive and activate.
7. **LIVE_SPEND_GUARD.** In live mode the server refuses every request that would set status ACTIVE (route level and again at the HTTP client) with `Activation disabled by LIVE_SPEND_GUARD`. The UI shows a tooltip on "Save & Activate" and everything is saved PAUSED.

   Turning it off (`LIVE_SPEND_GUARD=false`) lets the tool start real spend. **Do this only with explicit permission from the point of contact**, ideally for a single supervised test, and set it back afterwards.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | `mode, currency, currencyOffset, timezone, pageId, accountStatus, accountName, minDailyBudget, spendGuard` |
| GET | `/api/tree?archived=1&fresh=1` | Campaigns with nested ad sets and ads, plus readiness. Cached 20s, `fresh=1` bypasses |
| POST / PATCH | `/api/campaigns`, `/api/campaigns/:id` | Create / update |
| POST / PATCH | `/api/adsets`, `/api/adsets/:id` | Create / update |
| POST / PATCH | `/api/ads`, `/api/ads/:id` | Create / update (creates an adcreative first) |
| POST | `/api/upload` | Image upload (multipart field `file`, image only, 5 MB) |
| POST | `/api/duplicate` | `{ type, id, deep? }` |
| POST | `/api/bulk/update` | `{ type, ids, patch }` returns per-item results |
| POST | `/api/bulk/status` | `{ type, ids, status }` returns per-item results |
| POST | `/api/validate` | `{ tree }` or `{ type, node, parent? }` |

## Meta endpoints used

| Purpose | Call |
|---|---|
| Token check | `GET /me` |
| Account info | `GET /act_{id}?fields=name,account_status,currency,timezone_name,min_daily_budget` |
| Tree | Three flat paginated reads: `GET /act_{id}/campaigns`, `/adsets`, `/ads` (with `effective_status` filter and `paging.next`), joined on the server. A single deeply nested query timed out on a 26-campaign account (about 300s), the flat reads take 1-3s |
| Create | `POST /act_{id}/campaigns`, `/adsets`, `/adcreatives`, `/ads`, `/adimages` |
| Update | `POST /{id}` |
| Duplicate | `POST /{id}/copies` |
| Bulk | `POST /` with `batch=[...]` (chunks of 50) |
| CBO check | `GET /?ids=...&fields=campaign{daily_budget,lifetime_budget}` |

## Error handling

| Meta code | Behaviour |
|---|---|
| 190 | `INVALID_TOKEN`. "Token expired or invalid". The UI shows a persistent red banner, not a toast |
| 200, 10 | `PERMISSION_DENIED`. Names the missing permission |
| 4, 17, 32, 613 | Retried with exponential backoff (max 3), then `RATE_LIMITED` |
| 100 | `INVALID_PARAMETER` with Meta's exact `error_user_msg`. Budget, goal and schedule rejections appear inline on the matching form field |
| 2635 / account disabled | `AD_ACCOUNT_DISABLED` |
| HTTP 5xx, network, 15s timeout | Retried (max 3), then `NETWORK_ERROR`. The UI shows a retry banner |
| Usage header above 80% | Server slows down and the UI toast says "Slow down: Meta rate limit near" |
| Spend guard | 403 `SPEND_GUARD` |
| Duplicate create within 5s | Replays the first result instead of creating a second object |

## Known limitations

- Objectives that need extra assets are disabled for new campaigns in live mode: **Sales** (pixel/catalog), **App promotion** (app) and **Leads** (lead form). The smoke test confirmed Meta rejects Sales and App promotion without a promoted object. Create those in Ads Manager and manage them here.
- Ads use image creatives with a link and call to action. No video, carousel or dynamic creative.
- Meta creatives are immutable, so editing an ad creates a new creative. Bulk creative edits run one ad at a time.
- The ad set budget minimum is read from the account when available; Meta's rejection message is the final word.
- A retried POST after a 5xx can in rare cases create a duplicate on Meta's side.
- The tree is capped by Meta's "reduce the amount of data" limit; the server shrinks page sizes automatically but very large accounts will load slowly.
- No user login: anyone who can reach the server can use the token's access. Put it behind authentication before hosting it.
- Archived items are hidden unless the Archived chip is on.
- Accounts on Meta's **development access** tier have a small API quota. A few smoke/demo runs in a row can throttle the account for about 30-60 minutes. The server then fails fast with the wait time Meta reports instead of retrying.
- Meta serves old Graph versions as the oldest supported one. Keep `META_API_VERSION` reasonably current.
- Engagement uses the `POST_ENGAGEMENT` goal on the page (`ON_POST`). `LINK_CLICKS` is rejected by Meta for that objective, so it is not offered.

## Ethics and compliance

- Follows the Meta Platform Terms and the Meta Advertising Standards. The tool creates ads, it does not bypass review.
- The access token stays server-side, is never sent to the browser, never logged (requests are logged with the token redacted) and `.env` is git-ignored.
- Everything is created PAUSED. `LIVE_SPEND_GUARD` blocks activation until the point of contact explicitly allows it.
- Minimal permissions: `ads_management` and `ads_read` only (plus page access for creatives).
- No scraping, no use of undocumented endpoints, no collection of end-user data. Targeting uses only country, age and gender.
- Test objects created by `npm run smoke` are archived (not deleted) when the run finishes. Demo data is clearly named "Demo".
