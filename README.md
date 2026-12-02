# Compromised

The internet's incident log. A plain-language feed of publicly reported security incidents,
for people who are not security professionals. It links to the original reporting and writes no
articles of its own.

Decisions and findings, with dates, are recorded in [docs/wiki](docs/wiki/index.md).

## How it fits together

- `api/`: Python (uv). One codebase, two processes:
  - the **API**, read-only JSON over HTTP (FastAPI), started with `python -m compromised.serve`;
  - the **worker**, which fetches the 14 sources on their own schedules, groups, classifies,
    scores and (optionally) summarises what they report, started with
    `python -m compromised.worker`.
  SQL migrations live in `api/src/compromised/storage/migrations/`.
- `web/`: the website. Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui (pnpm). Its
  server asks the API for everything; readers' browsers never talk to the API directly.
- PostgreSQL is the only database.

In production the website runs on **Vercel**; the API, the worker and PostgreSQL run on
**Railway**. The domain's DNS is on **Cloudflare**.

## Running it on your own computer

You need a Mac with [Homebrew](https://brew.sh). Everything else is installed below.

### One-time setup

```bash
brew install postgresql@17 uv node pnpm
```

```bash
brew services start postgresql@17
```

pnpm switches itself to the exact version the repository names in `package.json`.

```bash
git clone https://github.com/NikoTsiolas/Compromised.io.git
```

```bash
cd Compromised.io
```

```bash
/opt/homebrew/opt/postgresql@17/bin/createdb compromised
```

```bash
/opt/homebrew/opt/postgresql@17/bin/createdb compromised_test
```

```bash
pnpm install
```

```bash
uv sync --directory api
```

Optionally copy the settings file. Every value in it already works locally, so this step is
only needed to change something:

```bash
cp .env.example .env
```

If you prefer Docker to Homebrew for the database, `docker compose up -d` starts PostgreSQL 17
on port 5433 with both databases; the top of [docker-compose.yml](docker-compose.yml) gives the
three `DATABASE_URL` lines to put in `.env`. (That file was written without Docker available
and has not been run.)

### Every day

```bash
pnpm dev
```

This applies any pending database migrations, then starts the API on
http://127.0.0.1:8000, the worker, and the website on http://localhost:3000. Open
http://localhost:3000. The first fetch of every source happens within a minute; the page fills
as stories arrive.

Useful extras:

- `pnpm worker:once` runs a single pass over every source and exits.
- `pnpm db:reclassify` re-derives every stored event's category, organization and tabs after a
  change to the classifier rules or the alias catalog (`api/src/compromised/data/catalog.json`).
- `pnpm db:regroup` re-derives every stored incident after a migration or a change to the rules:
  flaws into patch releases, then every event's type, roles with their evidence, organisation,
  tabs and trust, then merges reports the grouping rules now tie together (each merge is
  printed; an emptied incident's address redirects to where its reports went). Run it once
  after `pnpm db:migrate` on a database filled before issue #22; a second run moves nothing.
- http://127.0.0.1:8000/docs is the API's interactive documentation (development only).
- http://localhost:3000/preview shows the page filled with clearly labelled **sample** data. It
  exists only in development; production builds do not contain it.

## Running the tests

```bash
pnpm --filter web exec playwright install chromium
```

(once, to download the browser the browser tests use), then:

```bash
pnpm test:api
```

```bash
pnpm test:e2e
```

```bash
pnpm --filter web lint && pnpm --filter web typecheck
```

- `pnpm test:api` runs the Python suites in `api/tests/`: the pipeline seam (real captured feed
  samples through parsing, grouping, classification and scoring), the fetcher seam (against a
  local HTTPS stub server, never the real sources), the API seam, and the deployment
  configuration checks. They use the `compromised_test` database.
- `pnpm test:e2e` is the browser suite (Playwright, `web/e2e/`). It seeds `compromised_test`
  itself and starts its own API and website on ports 8100 and 3100 (`E2E_API_PORT`,
  `E2E_WEB_PORT` move them), plus the same website again on 3101 with a made-up Brandfetch
  client ID for the logo tests (`E2E_LOGO_WEB_PORT`); those answer every request to Brandfetch
  themselves.
- The tests **empty** `compromised_test`. Never point `TEST_DATABASE_URL` or `E2E_DATABASE_URL` at
  real data.
- No test depends on today's date: the browser suite holds the API's clock at 28 November 2026
  (`TEST_NOW`), and the Python tests pass fixed times.

GitHub Actions (`.github/workflows/ci.yml`) runs on every push: the Python suites on PostgreSQL
17 and 18, the browser suite, lint and type checks, and a production build of the website that
fails if the sample preview is in it.

## Settings

Every setting is listed, with its default, in [.env.example](.env.example); a test fails if the
code reads one that is not listed there. The ones that matter in production:

| Setting | Where | What it does |
|---|---|---|
| `DATABASE_URL` | Railway: API and worker | The PostgreSQL connection. Set it to `${{Postgres.DATABASE_URL}}`. |
| `ENVIRONMENT` | Railway: API and worker | `production`. Turns on the production checks below and refuses sample data. |
| `WEB_ORIGINS` | Railway: API | The site's own address, e.g. `https://yourdomain.com`. A `*` is refused in production. |
| `WEB_SERVER_TOKEN` | Railway: API **and** Vercel | A long random secret shared by the website's server and the API (see "Abuse protection"). Required in production. Same value in both places. |
| `TRUSTED_PROXY_HEADER` | Railway: API | `X-Real-IP`: the header Railway's edge sets to the visitor's address. |
| `API_URL` | Vercel | The API's public address, e.g. `https://api.yourdomain.com`. |
| `ANTHROPIC_API_KEY` | Railway: worker | Turns on AI summaries (below). Empty means rules only. |
| `ENRICHMENT_DAILY_CAP` | Railway: worker | Most AI calls per day (default 500). |
| `USER_AGENT` | Railway: worker | How the worker introduces itself to every source. The default names this repository. |
| `RATE_LIMIT_PER_MINUTE`, `RATE_LIMIT_LOOKUP_PER_MINUTE`, `RATE_LIMIT_WEB_PER_MINUTE` | Railway: API | Requests per minute per visitor (120), lookups per minute per visitor (20), and the website server's own budget for page views (3000). Defaults are sensible. |
| `RATE_LIMIT_SIGN_IN_PER_HOUR` | Railway: API | Sign-in emails one visitor can ask for in an hour (10). Each address also gets at most 3 in 15 minutes and 10 a day, whoever asks. |
| `MAIL_PROVIDER` | Railway: API | `resend` to send sign-in emails. Empty in production means no email, so signing in is off and the rest of the site works as before. `sink` (development and tests only, refused in production) writes each email to a file instead of sending it. |
| `RESEND_API_KEY` | Railway: API | The Resend API key (starts with `re_`). Never in a file that is committed. |
| `MAIL_FROM` | Railway: API | The sender, on the domain you verified at Resend, e.g. `Compromised <sign-in@yourdomain.com>`. |
| `SITE_URL` | Railway: API | The site's own address, e.g. `https://yourdomain.com`, for the link in sign-in emails. Signing in stays off in production until it is set. |
| `MAIL_SINK_DIR` | development only | Where the development sink writes emails (default `api/.mail-sink`, ignored by git). |
| `PUBLISHER_IMAGES`, `PUBLISHER_IMAGES_OFF_FOR` | Railway: API | Show publishers' own pictures (`on`), or not, everywhere or for named sources. |
| `GROUPING_*` | Railway: worker | How readily several reports join one event. Defaults come from real samples. |
| `PORT`, `HOST` | (Railway sets `PORT`) | Where the API listens. Leave unset on Railway. |
| `SAMPLE_PREVIEW` | never in production | Builds the sample `/preview` page into a production build; the test suite only. |

To try signing in on your own computer, nothing needs setting: with `pnpm dev`, go to
`http://localhost:3000/sign-in`, ask for a link, and open the newest file in `api/.mail-sink/`;
the link is in it. No email is sent. (`/sign-in` and `/my-services` are bare placeholder pages
until the designed screens replace them.)

## Turning on AI summaries

Without a key the site works on its rules alone. With one, each new event gets a one-to-two
sentence plain-language summary written by Claude Haiku, labelled "AI summary" on the page. The
model sees only the headline and the short excerpt, marked as untrusted text; it never sets the
trust label or score (see [docs/wiki/llm-usage.md](docs/wiki/llm-usage.md)).

1. Sign in at https://console.anthropic.com, open **API Keys**, and create a key.
2. In Railway, open the **worker** service, then **Variables**, and add `ANTHROPIC_API_KEY` with
   the key as its value. It belongs on the worker only.
3. Optionally set `ENRICHMENT_DAILY_CAP` (default 500 calls a day). Every call counts, failed or
   not, so a fault cannot run up a bill. Past the cap, events keep their rule-based facts and are
   summarised another day.

The worker's log says `enrichment on` or `enrichment off` when it starts.

## Deploying

You create the accounts, the projects, the domain and the secrets yourself; nothing in this
repository can do that for you. Allow about an hour the first time. The labels below are the
ones Railway's and Vercel's documentation used on 28 November 2026; if a button has moved, look
for the same words nearby.

What you will end up with:

```
reader's browser ──> yourdomain.com (Vercel: the website)
                            │  server-side requests, with WEB_SERVER_TOKEN
                            ▼
                     api.yourdomain.com (Railway: the API) ──┐
                                                             ├──> PostgreSQL (Railway)
                     the worker (Railway, no public address) ┘
```

Before you start, make up the shared secret. In Terminal:

```bash
openssl rand -hex 32
```

Copy the line it prints somewhere safe for the next hour; it is your `WEB_SERVER_TOKEN`.

### 1. Railway: the database, the API and the worker

1. Sign up at https://railway.com with your GitHub account.
2. **New Project**, then **Deploy from GitHub repo**, and pick `NikoTsiolas/Compromised.io`.
   Railway creates one service from the repository. This first service becomes the API.
3. Add the database: in the project, **+ New** (or **Create**), then **Database**, then
   **PostgreSQL**. Railway's template provisions **PostgreSQL 18** (on 28 November 2026). That
   is fine: CI runs every test on 18 as well as 17, and the migrations (which use `pg_trgm` and
   full-text search, both part of PostgreSQL itself) work on both. One consequence: to take a
   backup with `pg_dump` from your Mac you need the version 18 client
   (`brew install postgresql@18`).
4. Open the repository service (click it), then **Settings**, and set:
   - **Service name**: `api` (any name; this guide uses `api`).
   - **Root Directory**: `/api`.
   - **Watch Paths**: `/api/**` (so a change to the website alone does not redeploy it).
   - **Custom Start Command**: `python -m compromised.serve`
   - **Pre-deploy Command**: `python -m compromised.storage migrate` (applies database migrations
     before each new version starts; if it fails, the old version keeps running).
   - **Healthcheck Path**: `/healthz`
   Railway builds it with Railpack, which finds `uv.lock` and installs with uv; Python 3.12 comes
   from `api/.python-version`.
5. Still in the `api` service, open **Variables** and add:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (Railway fills in the real address; if your
     database service has another name, use that name instead of `Postgres`)
   - `ENVIRONMENT` = `production`
   - `WEB_SERVER_TOKEN` = the secret you made above
   - `TRUSTED_PROXY_HEADER` = `X-Real-IP`
   - `WEB_ORIGINS` = `https://yourdomain.com` (your real domain; until the domain is set up, the
     `.vercel.app` address Vercel gives you in step 2)
6. Give the API a public address: **Settings**, **Networking**, **Generate Domain**. Note the
   `https://….up.railway.app` address; Vercel needs it in step 2.
7. Add the worker: **+ New**, **GitHub Repo**, the same repository again. Then in its
   **Settings**:
   - **Service name**: `worker`
   - **Root Directory**: `/api`
   - **Watch Paths**: `/api/**`
   - **Custom Start Command**: `python -m compromised.worker`
   - no Pre-deploy Command, no Healthcheck Path, and no public domain (it serves nothing).
   **Variables**: `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`, `ENVIRONMENT` = `production`,
   and, if you want AI summaries, `ANTHROPIC_API_KEY` (see above).
8. Deploy both (Railway shows a **Deploy** button when settings change). Check:
   - the API's **Deployments** tab shows it active, and
     `https://<the API address>/healthz` answers `{"ok":true}`;
   - `https://<the API address>/v1/status` lists every source, turning from `pending` to `ok`
     over the first hour as the worker reaches each one;
   - the worker's **Logs** show lines such as `"message": "ingested"`.

Railway reads no configuration file from this repository: its old `railway.toml` format is
deprecated (no new service may use it, and existing files stop being read on 1 January 2027),
and its replacement is applied with Railway's command-line tool, not on push. The settings
above live in the dashboard.

### 2. Vercel: the website

1. Sign up at https://vercel.com with your GitHub account. The free **Hobby** plan is for
   personal, non-commercial use, which matches this project (see "Sources and their terms").
2. **Add New…** (or **Create New**), **Project**, then **Import** next to
   `NikoTsiolas/Compromised.io`. Vercel may ask you to let it see the repository on GitHub first.
3. Before deploying, next to **Root Directory** click **Edit** and choose `web`. Vercel
   recognises Next.js. Leave the build and install commands as they are, and leave **Include
   files outside the root directory in the Build Step** on (the lockfile is at the repository
   root).
4. Open **Environment Variables** on the same screen and add, for **Production**:
   - `API_URL` = the API's Railway address from step 1.6, e.g. `https://….up.railway.app`
   - `WEB_SERVER_TOKEN` = the same secret as on Railway
   - `ENABLE_EXPERIMENTAL_COREPACK` = `1` (so Vercel uses the exact pnpm version the repository
     names)
   Never add `SAMPLE_PREVIEW`.
5. **Deploy**. When it finishes, open the `https://….vercel.app` address it shows. The feed
   should be there.
6. Node.js version: Vercel offered 26.x (its default), 24.x and 22.x on 28 November 2026; CI
   builds with Node 25. Leave the default unless a build fails, then try 24.x under **Settings**,
   **Build and Deployment**, **Node.js Version**.

### 3. Your domain (Cloudflare)

1. In Vercel: the project, **Settings**, **Domains**, **Add Existing** (or **Add Domain**), type
   `yourdomain.com`. Vercel shows the DNS record it wants: an **A** record for the bare domain
   (with an IP address it shows you), or a **CNAME** for `www`.
2. In Cloudflare: your domain, **DNS**, **Records**, **Add record**, and enter exactly what Vercel
   showed. Set **Proxy status** to **DNS only** (the grey cloud, not orange): Vercel serves the
   site and its certificate itself and advises against another proxy in front of it.
3. For the API, in Railway: the `api` service, **Settings**, **Networking**, **Custom Domain**,
   type `api.yourdomain.com`. Railway shows a **CNAME** record; add it in Cloudflare the same way,
   also **DNS only**.
4. Once both say the domain is verified, update the two addresses:
   - Railway, `api` service, **Variables**: `WEB_ORIGINS` = `https://yourdomain.com`
   - Vercel, **Settings**, **Environment Variables**: `API_URL` = `https://api.yourdomain.com`,
     then **Deployments**, the latest one, **Redeploy** (Vercel applies changed variables only
     to new deployments).

### 4. Production checklist

- [ ] Railway `api`: Root Directory `/api`, start `python -m compromised.serve`, pre-deploy
      `python -m compromised.storage migrate`, health check `/healthz`, a public domain.
- [ ] Railway `worker`: Root Directory `/api`, start `python -m compromised.worker`, no domain.
- [ ] Both: `DATABASE_URL=${{Postgres.DATABASE_URL}}` and `ENVIRONMENT=production`.
- [ ] `api`: `WEB_SERVER_TOKEN`, `TRUSTED_PROXY_HEADER=X-Real-IP`, `WEB_ORIGINS` = the site.
- [ ] Vercel: Root Directory `web`, `API_URL`, the same `WEB_SERVER_TOKEN`,
      `ENABLE_EXPERIMENTAL_COREPACK=1`, and no `SAMPLE_PREVIEW`.
- [ ] `https://yourdomain.com/preview` shows "This page could not be found".
- [ ] `https://api.yourdomain.com/docs` answers 404 (the interactive documentation is off).
- [ ] `/v1/status` shows sources turning `ok`; the header's status dot on the site is live.
- [ ] Optional: `ANTHROPIC_API_KEY` on the worker; its log says `enrichment on`.
- [ ] Accounts (optional until you want sign-in): on `api`, `MAIL_PROVIDER=resend`,
      `RESEND_API_KEY`, `MAIL_FROM` on your verified domain and `SITE_URL`; then
      `https://api.yourdomain.com/v1/auth/status` says `{"sign_in":true}`. Before that, put up
      the privacy notice (docs/wiki/accounts-and-privacy.md says what it must cover).
- [ ] Email alerts and teams (docs/api-email-and-teams.md): the **worker** sends every alert,
      digest and team email, so give the `worker` the same `MAIL_PROVIDER`, `RESEND_API_KEY`,
      `MAIL_FROM` and `SITE_URL` as the `api`. On **both**, the same `LINK_SIGNING_KEY` (32+
      random characters; set once, never change) and, for Slack / Microsoft Teams channels, the
      same `WEBHOOK_ENCRYPTION_KEY` (a Fernet key; `.env.example` shows how to make one). In
      Resend, keep open and click tracking **off** for the sending domain (our emails carry no
      tracking, and Resend's would add it). `MAIL_FROM` is now the sender of alerts too, so a
      neutral address such as `Compromised <hello@mail.yourdomain.com>` reads better than
      `sign-in@`.
- [ ] Rate limiting sees real visitors. From your own computer, run the check below against your
      own API. Some `429` lines mean Railway replaces a forged `X-Real-IP` (as it should); if
      all 130 are `200`, forged headers get through: remove `TRUSTED_PROXY_HEADER` from the
      `api` service (direct API callers then share one budget; the website is unaffected).

```bash
for i in $(seq 1 130); do curl -s -o /dev/null -w "%{http_code}\n" -H "X-Real-IP: 203.0.113.$i" https://api.yourdomain.com/v1/tabs; done | sort | uniq -c
```

- [ ] Optional, later: HSTS preload. The site already tells browsers to use HTTPS only, for two
      years, on every subdomain. Submitting the domain at https://hstspreload.org builds that
      into browsers and is hard to undo; it is your decision.

## Abuse protection, headers and logs

- **Rate limiting** (`api/src/compromised/ratelimit.py`): every visitor gets 120 API requests a
  minute and 20 lookups a minute; past that the API answers `429 Too Many Requests` with a
  `Retry-After` header. The website's server proves itself with `WEB_SERVER_TOKEN` and passes on
  each reader's address for lookups and the new-stories check, so readers are limited one by one
  rather than the website as a whole. The address comes from Vercel's `x-real-ip`, which Vercel
  overwrites so a reader cannot forge it. The limits are kept in the API's memory: right for one
  API instance, which is how it is deployed. **If you ever run more than one API instance**, each
  keeps its own count (a visitor gets the budget once per instance) and a shared store (Redis,
  or a table in PostgreSQL) would be needed.
- **Caching**: every API response says how long it may be kept (15 seconds for the feed, 5 minutes
  for reference data, an hour for the lookup's name list); lookups and errors are never kept.
- **Size**: requests over 16 KB are refused.
- **Website headers** (`web/next.config.ts`): a content security policy, HSTS, no framing, no
  referrer, and no access to camera, microphone, location and the like. The policy still allows
  inline `<script>` elements, because Next.js puts page data in inline scripts and, with partial
  prerendering, cannot mark them with a nonce; it refuses inline event handlers, plugins, other
  sites' scripts and everything not listed. The reasoning is in
  [docs/wiki/stack-and-hosting.md](docs/wiki/stack-and-hosting.md).
- **Logs**: the API and the worker write one JSON object per line (Railway's **Logs** tab shows
  them). They never contain the API key, the shared secret, database passwords, what a reader
  searched for or looked up, or a reader's address; a test checks this.

## Sources and their terms

Compromised shows headlines, links and a short excerpt only, and always links to the original.
Publishers' terms of use were not reviewed, except Ransomware.live's; only their robots.txt was
checked.

| Source | What it gives | Terms noted |
|---|---|---|
| The Record, BleepingComputer, SecurityWeek, The Hacker News, Dark Reading, Security Affairs, Krebs on Security | News reports (RSS) | Not reviewed; headlines, links and short excerpts only. |
| Cisco Talos, Unit 42, Google Threat Intelligence | Research (RSS) | Not reviewed. |
| CISA advisories | US government advisories (RSS) | US government work. |
| CISA Known Exploited Vulnerabilities | Flaws being exploited (JSON) | US government work. |
| Microsoft Security Response Center | Microsoft flaws and their severity (RSS and the Update Guide API) | Not reviewed. |
| Ransomware.live | Ransomware groups' claims, labelled as claims (RSS) | **Personal, non-commercial use only.** Compromised stays non-commercial while it uses this source. |

The site never fetches or links to ransomware leak sites. Polling intervals, endpoints and why
each source was chosen are in [docs/wiki/feed-scope-and-sources.md](docs/wiki/feed-scope-and-sources.md).

## Known limitations

- **CISA advisories refuses the worker.** From a Mac its server answered `403` to the worker's
  requests (but not to curl), which looks like a bot filter keyed on the connection's TLS
  fingerprint. Working around that would be evading the block, so it is not done. Whether
  Railway's servers are accepted is unknown until deployed; if the source shows `failing` there
  too, it should be dropped. CISA's exploited-flaws catalog, on the same host, is unaffected.
- **Two Feedburner feeds are untested from Railway.** The Hacker News and Google Threat
  Intelligence are served from `feeds.feedburner.com`, which the owner's home network could not
  reach (its DNS answered with the internet provider's own address). They are expected to work
  from Railway; check `/v1/status` after the first deploy.
- **Microsoft's severity lookup is undocumented.** It uses query options that were found to work
  in November 2026. If it keeps failing, the Microsoft source shows `failing` on the status page.
- **Rate limits are per API instance** (see above).
- The content security policy allows inline scripts (see above).
- Several reports of one story are grouped by rules, which sometimes miss (two outlets wording
  the same flaw very differently) or over-group (a CVE round-up); see the wiki's "Grouping as
  built".

## Licence

[MIT](LICENSE), except the files in `web/components/bencho-pro/`, which are adapted from
[Bencho](https://bencho.dev) Pro blocks under the Bencho Pro licence. They may be used as part of
Compromised but not copied out of it, published as components or relicensed under MIT, and
contributors who add new Pro blocks need their own Pro licence; the details and the list of
files are in [web/components/bencho-pro/README.md](web/components/bencho-pro/README.md). Bencho's
free MIT-licensed blocks carry their notice in [web/licenses/bencho-mit.txt](web/licenses/bencho-mit.txt).
