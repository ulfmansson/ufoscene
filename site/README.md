# UFO website (`site/`)

This folder turns the demos into a public website. `build.sh` builds `ufo.wasm`, copies `web/`
(the whole app, including the first-visit setup guide, 80s & 90s radio and Last.fm "now playing")
into `site/dist/` and adds only what a published site needs: its settings, an optional support
link, and description tags for link previews. The result is a static site: everything runs in the visitor's browser, with no server
code, database or secret. Nothing in this folder publishes anything until you run a deploy
script.

All commands below start in the repository root.

## What visitors get

| | Every visitor | Only the site owner (+ up to 5 people they add) |
|---|---|---|
| The 100 demos, keys, fullscreen, `#42` links, Cast tab | ✓ | |
| **80s & 90s internet radio**, no setup at all | ✓ | |
| Music reaction from a shared **Chrome tab** or the **screen** (no install) | ✓ Chrome/Edge on a computer | |
| Music reaction from the **microphone** | ✓ any browser (HTTPS) | |
| Music reaction from **BlackHole** loopback | ✓ if installed (macOS) | |
| Song names and covers via **Last.fm** | ✓ (the site needs a Last.fm API key) | |
| The public **ufoscene.net playlists** (decades, genres, Kite, computer music): open in Spotify | ✓ anyone, via their open.spotify.com links | create them: `node site/publish-playlists.mjs`, which writes the links into `web/playlists/index.json` |
| The same playlists: *Play in Spotify* from the page | with their own Spotify app (Premium) | ✓ (Premium) |
| The same playlists on **TIDAL**: *Open in TIDAL* | ✓ anyone, via their tidal.com links | create them: `node site/publish-tidal-playlists.mjs` (TIDAL's API cannot play or skip, so there is no Play button) |
| **Spotify** (song names, artist pictures, skip, playlists from a text file) | with their *own* free Spotify developer app; the guide walks them through it | ✓ with the owner's Client ID |

## Build and look at it locally

```bash
cd site && ./build.sh
```

```bash
cargo build -p ufo-serve --release && PORT=8310 ./target/release/ufo-serve site/dist
```

Then open <http://127.0.0.1:8310/> (Spotify only accepts `127.0.0.1`, not `localhost`, in
redirect URIs). If cargo fails at link time with a stale `DEVELOPER_DIR` / `SDKROOT` (for example
from Nix), run `unset DEVELOPER_DIR SDKROOT` first.

## Files

| Path | What |
|------|------|
| `build.sh` | wasm build, copy of every file in `web/` (except `ufo.wasm`), `site-config.json`, `src/`, description tags and structured data, `404.html` (noindex), `robots.txt`, `sitemap.xml`, `llms.txt`, `_headers`, `.nojekyll` → `dist/` |
| `src/llms.txt` | the [llms.txt](https://llmstxt.org) summary for AI assistants; `build.sh` swaps in `SITE_URL` |
| `src/site.js`, `src/site.css` | website only: the support link and the optional extra scroll line |
| (`web/guides.html`) | the step-by-step guides for every setup, copied like the rest of `web/`; `build.sh` gives it its own description tags and canonical address (`<site>/guides.html`) |
| `config.example.json` | the site's settings; copy to `config.json` |
| `src/site.js` feature box | the one-line feature request at the bottom of the panel; posts to pi.ufoscene.net `/ideas` (`ideasUrl` in config.json, `""` turns it off) |
| `src/site.js` party photos | **📸 Party photo** in the panel: a photo and a one-line greeting (140 characters), shrunk in the browser to 2048 px and posted to pi.ufoscene.net `/party-photos`, which strips EXIF/GPS, makes a thumbnail and shows it at once; the latest 12 show as a strip, loaded only when the panel opens. The admin deletes photos under `/admin#party-photos`, and approves the ones that may go into the demos: every 3 minutes, while a demo runs and *show artist pictures* is on, one approved photo (`/party-photos.json?approved=1`) gets its own picture part with `#UFOSCENE PARTY: <greeting>` as the credit (try `ufo.showPartyPhoto()` in the console). `partyPhotosUrl` in config.json changes the address, `""` turns it off |
| `src/news.txt` | newest feature first; its top line shows as "New: …" in the panel, and for a few seconds on screen while the panel is closed. Add a line on top when a feature lands |
| `infra/` | **AWS**: Pulumi TypeScript project, S3 + CloudFront + optional domain |
| `deploy.sh` | AWS: `build.sh`, `pulumi up` for a stack, CloudFront invalidation |
| `playlist-stats.mjs` | AWS: the top list of playlists started from the panel (see *Playlist top list*) |
| `view-stats.mjs` | AWS: page views per page and per day (see *Page views*) |
| `stats-query.mjs` | the log-group lookup and Logs Insights query the two stats scripts share |
| `register-domain.sh`, `domain-contact.example.json` | AWS: buy a domain in Route 53 Domains (asks first) |
| `wrangler.jsonc`, `deploy-cloudflare.sh` | alternative: Cloudflare Workers static assets |
| `netlify.toml` | alternative: Netlify |

## Settings

```bash
cd site && cp config.example.json config.json
```

`build.sh` copies `config.json` (or the empty example) to `dist/site-config.json`, so
**everything in it is public**. Keys left empty switch their feature off.

| Key | What |
|-----|------|
| `lastfmApiKey` | a Last.fm API key, so visitors only type their username. Create one at <https://www.last.fm/api/account/create>. Only the *API key* goes here, never the shared secret. Empty: the guide asks each visitor for a key of their own. |
| `spotifyClientId` | your Spotify app's Client ID, for the up to 5 people on its user list (the guide's "guest list" option). Empty: that option is hidden. |
| `tidalClientId` | your TIDAL app's Client ID, read only by `site/publish-tidal-playlists.mjs`; the page does not use it. Never put the client secret here (use `TIDAL_CLIENT_SECRET` in the environment). |
| `tidalCountry` | the TIDAL catalogue that script searches, default `SE` |
| `supportUrl` | your tip page (Ko-fi, Buy Me a Coffee, GitHub Sponsors, …). Only `http(s)` links are shown, as a small link in the settings panel, never over a running demo. |
| `supportText` | the link text, default `Support UFO ♥` |
| `scrollLine` | one line added to every scroll text. It is used only if the wasm exports `ufo_set_scroll_extra`; otherwise it is ignored. |

## The setup guide

The guide is part of the app (`web/guide.js`), so it is the same locally (`./run.sh`) and on the
site. It opens with <kbd>G</kbd>, from **♪ Press G to open the setup guide** at the top of the running demo (and in
the first visit's intro), or from *Setup guide* in the panel
(<kbd>P</kbd>, which also pauses the demo and the music). On a published site it uses
`lastfmApiKey` and `spotifyClientId` from the settings; locally visitors paste their own.

1. **Just play:** 80s & 90s internet radio from radio-browser.info, no setup.
   <kbd>Space</kbd>/<kbd>B</kbd> change the station.
2. **Your own music**:
   - **a Chrome tab:** for example open.spotify.com; the music then plays from the UFO tab, so
     Cast tab takes it to the TV;
   - **an app:** *Entire screen* with system audio;
   - **BlackHole;**
   - **the microphone.**

   Start then uses that choice.
3. **Song names and artist photos**:
   - **Last.fm:** sign up, connect Spotify scrobbling, keep listening public, then a username
     with a *Check* button;
   - **Spotify with your own app:** dashboard link, the exact redirect URI with a Copy button,
     the Client ID, Connect;
   - **the owner's guest list;**
   - **none.**

Choosing Last.fm disconnects Spotify. While Spotify is connected, Last.fm stays off, so the two
never fight over the demo.

## Spotify on a public site

- Spotify apps in **development mode** allow **5 users**, each added by hand under *User
  Management*. Everybody else gets 403. The app owner needs **Spotify Premium**. These are the
  rules since February 2026.
- **Extended quota** (no allowlist) is only for organisations: a registered business, a
  launched service and at least 250,000 monthly active users.
- Redirect URIs must be **HTTPS**; only loopback IPs such as `http://127.0.0.1:8100` may use
  HTTP. `localhost` is refused, and the match is exact. One app can hold several redirect URIs,
  so a local copy and the website can share one Client ID.

So the owner and up to 5 people use the owner's Client ID. Any other visitor with Premium can
create their own free developer app, register the site's `https://<site>/callback` and paste
their Client ID. They are the owner of that app, so the 5-user cap doesn't get in their way.
Everyone else uses Last.fm.

## Audio without BlackHole

- **Tab audio** (`getDisplayMedia`): Chrome and Edge on macOS, Windows, Linux and ChromeOS. The
  shared tab goes quiet and UFO plays its sound, so Cast tab still carries the music.
- **Screen + system audio:** Windows (Chrome/Edge). On macOS it needs 14.2 or newer, a current
  Chrome, and the *Screen & System Audio Recording* permission. The sound keeps playing on the
  computer, so a Cast TV gets no music.
- Safari and Firefox don't offer audio in screen sharing; there only the microphone works.
- The **microphone** works everywhere on HTTPS. It hears the room, which is good enough to drive
  the demos with music from speakers.

## Hosting options

| | **AWS S3 + CloudFront** (`infra/`) | Cloudflare Workers static assets | GitHub Pages | Netlify |
|---|---|---|---|---|
| Deploy | `deploy.sh` (Pulumi) | `deploy-cloudflare.sh` (wrangler) | push `dist/` to a Pages branch or use an Action | `netlify-cli deploy` |
| `/callback` returns the page | CloudFront Function, status 200 | `single-page-application`, status 200 | `404.html` copy, status 404 (works) | rewrite rule, status 200 |
| Custom domain + HTTPS | ACM + Route 53 (automatic with a hosted zone) | zone in the same Cloudflare account | CNAME | yes |
| Cost | cents/month; CloudFront free tier 1 TB + 10 M requests/month; hosted zone US$0.50/month | free for static assets | free for public repos | free plan: 300 credits/month |

All of them serve `.wasm` as `application/wasm`. The page works under a sub-path too (such as
`user.github.io/ufo/`): it uses relative URLs and builds the redirect URI from its own address.

## Deploy to AWS (Pulumi)

`infra/` creates:

| Resource | What |
|----------|------|
| S3 bucket | private (all Block Public Access settings), `BucketOwnerEnforced`, `forceDestroy` |
| Origin Access Control + bucket policy | only this distribution may `s3:GetObject` (condition on `AWS:SourceArn`) |
| Files | every file in `dist/` except dot-files and `_headers`, as `aws.s3.BucketObjectv2` with an explicit `contentType` and an MD5 `sourceHash` (changed files upload again), `Cache-Control: max-age=60` because the names are not hashed (`ufo:maxAge`) |
| CloudFront Function (viewer request) | `/callback` and `/callback/` → `/index.html`, so the Spotify login lands on the page with status 200; `www.<domain>` → 301 to the bare domain |
| Cache policy | TTL 0 / 60 / 300 s, gzip + Brotli, no cookies, headers or query strings in the key |
| Response headers policy | `nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, HSTS, and a `Permissions-Policy` that allows the microphone and screen capture for the page only |
| Distribution | HTTPS only (redirect), HTTP/2 + HTTP/3, IPv6, compression, root `index.html`, `PriceClass_100` (`ufo:priceClass`) |
| Optional domain | `ufo:domain` → ACM certificate in **us-east-1** for the domain and `www.` (`ufo:www`, default on); with `ufo:route53 true` (zone looked up by name) or `ufo:hostedZoneId`, also the validation records and `A`/`AAAA` aliases for both names in Route 53 |

Outputs: `url`, `spotifyRedirectUri` (exactly `https://<host>/callback`), `cloudfrontUrl`,
`distributionId`, `bucketName`, `fileCount`, `hostedZoneId`, plus `certificateValidationRecords` / `dnsToAdd`
when the domain's DNS is not in Route 53. `infra/Pulumi.dev.yaml` sets the bucket region
(`eu-north-1`) for a stack called `dev`; change it as you like.

Needs Node.js, the Pulumi CLI (logged in to a backend of your choice) and AWS credentials. Put
your own AWS profile name in place of `<your-profile>`.

```bash
cd site/infra && npm install
```

```bash
cd site/infra && AWS_PROFILE=<your-profile> pulumi stack init dev
```

```bash
cd site && ./build.sh
```

```bash
cd site/infra && AWS_PROFILE=<your-profile> pulumi preview -s dev
```

```bash
cd site && AWS_PROFILE=<your-profile> ./deploy.sh dev
```

`deploy.sh` builds the site, runs `pulumi up` (with its usual confirmation), invalidates
CloudFront's cache (`/*`) and prints the site URL and the Spotify redirect URI. Add that URI
in the Spotify dashboard under your app → *Edit settings* → *Redirect URIs*.

**Buy the domain in Route 53.** `register-domain.sh` checks that the name is free, shows the
price and the AWS account, and buys it only after you type the domain name. A registration
cannot be refunded. It turns on auto-renew and WHOIS privacy, and Route 53 creates the domain's
hosted zone. ICANN emails the registrant address, and that link must be clicked within 15 days.
The script is not part of Pulumi, so `pulumi destroy` never touches the domain.

```bash
cd site && cp domain-contact.example.json domain-contact.json
```

Fill in your details (the file is git-ignored), then:

```bash
cd site && AWS_PROFILE=<your-profile> ./register-domain.sh example.net
```

```bash
cd site && AWS_PROFILE=<your-profile> ./register-domain.sh --status <operation-id>
```

**Custom domain in one command: `--domain`.** This sets up Route 53 DNS for the domain and
deploys:

```bash
cd site && AWS_PROFILE=<your-profile> ./deploy.sh dev --domain ufoscene.net
```

- **Hosted zone:** if a public hosted zone for the domain exists in the account (for example from
  `register-domain.sh`), it is used. Otherwise Pulumi creates one (`ufo:createZone`), and
  `pulumi destroy` removes it again.
- **Registered in Route 53, same account:** Pulumi points the registration's name servers at that
  zone (`ufo:fixNameServers`), so DNS, the certificate and the `A`/`AAAA` records for the domain
  and `www` are all done in one run. This also repairs a registration whose name servers point
  somewhere else. It never buys, renews or deletes the domain.
- **Registered elsewhere:** the run creates the zone and prints its name servers under *Next*. Set
  them at your registrar, then finish:

  ```bash
  cd site && AWS_PROFILE=<your-profile> ./deploy.sh dev --name-servers-set
  ```

  The certificate validates once the name servers have propagated (usually minutes; Pulumi waits
  up to 2 hours), and the domain then points to CloudFront.

The settings `--domain` writes to the stack are listed in `infra/Pulumi.yaml`. You can also set
them by hand, as in the next paragraphs.

**Custom domain with DNS in Route 53, by hand** (bought there, or any domain with a public
hosted zone in the same account). When the registration says `SUCCESSFUL`:

```bash
cd site/infra && AWS_PROFILE=<your-profile> pulumi config set ufo:domain ufoscene.net -s dev
```

```bash
cd site/infra && AWS_PROFILE=<your-profile> pulumi config set ufo:route53 true -s dev
```

Then deploy again. The certificate validates in a few minutes, `ufoscene.net` and
`www.ufoscene.net` point to CloudFront, and `www` sends visitors on to the bare domain. To give
the zone by ID instead, set `ufo:hostedZoneId` (without `/hostedzone/`).

**Custom domain with DNS elsewhere**:

1. Set only `ufo:domain` and deploy.
2. Add the CNAMEs from the output `certificateValidationRecords` at your DNS provider.
3. When ACM (us-east-1) shows the certificate as *Issued*, set the flag below and deploy again.

```bash
cd site/infra && AWS_PROFILE=<your-profile> pulumi config set ufo:certificateReady true -s dev
```

The output `dnsToAdd` then shows the records for the domain and `www`. The bare domain needs CNAME
flattening or ALIAS at your DNS provider.

Remove everything (the domain registration itself stays):

```bash
cd site/infra && AWS_PROFILE=<your-profile> pulumi destroy -s dev
```

### Automatic deploys (GitHub Actions)

A push to `main` whose tests pass deploys ufoscene.net. The `deploy` job in
`.github/workflows/ci.yml` runs `./deploy.sh prod --yes` and then checks that the site answers.
It runs only when the repository variable `AUTO_DEPLOY` is `true`. Deploys run one at a time, and
a newer push waits for the one already running.

The job needs:

| Name | Kind | What |
|------|------|------|
| `AUTO_DEPLOY` | variable | `true` switches deploys on; anything else switches them off |
| `AWS_DEPLOY_ROLE_ARN` | variable | IAM role `ufoscene-site-deploy`. GitHub OIDC can take it, for `main` of this repo only. No AWS keys are stored |
| `PULUMI_BACKEND_URL` | variable | the S3 bucket that holds the stack's state, `s3://<bucket>?region=eu-west-1` |
| `PULUMI_CONFIG_PASSPHRASE` | secret | the passphrase of stack `prod` |
| `SITE_CONFIG_JSON` | secret | the contents of `site/config.json` (the job stops without it, so the site never loses its keys) |

`site/ci-setup.sh` sets it all up, one step at a time. You run it once, in your own terminal:

```bash
cd /Users/ulf.mansson/IdeaProjects/ufoscene && site/ci-setup.sh
```

1. It copies the state of stack `prod` from `~/.pulumi-ufoscene` to a private, versioned S3
   bucket. The files are copied as they are, so nothing is re-encrypted.
2. It moves the old folder aside to `~/.pulumi-ufoscene.moved-to-s3`. A deploy against the old
   copy would undo what CI deployed.
3. It adds GitHub as an OIDC provider in AWS and creates the role.
4. It sets the variables and secrets above.

The role may change only the state bucket and the resources stack `prod` has today. A change to
`infra/index.ts` that adds a new kind of resource is deployed by hand once, or the role is
widened by running stage 7 of `ci-setup.sh` again. If you change `site/config.json`, set the
secret again:

```bash
cd /Users/ulf.mansson/IdeaProjects/ufoscene && gh secret set SITE_CONFIG_JSON < site/config.json
```

A deploy by hand uses the same state as CI:

```bash
cd /Users/ulf.mansson/IdeaProjects/ufoscene/site && PULUMI_BACKEND_URL='s3://<bucket>?region=eu-west-1' AWS_PROFILE=qloudpulse AWS_REGION=eu-west-1 ./deploy.sh prod
```

## Google search

`build.sh` already gives every build what search engines and AI assistants look for:

- `robots.txt`: everything may be crawled (AI crawlers too), except `/callback`; points to the sitemap
- `sitemap.xml`: the page and `guides.html`, dated with the build day
- description, canonical and Open Graph tags, plus `WebApplication` structured data (JSON-LD) on the page
- `404.html` marked `noindex`; on AWS, CloudFront answers missing files with a real 404 instead of S3's 403
- `llms.txt`: a plain-text summary with the main links, for ChatGPT, Claude, Perplexity and the like

To get into Google, prove you own the domain in **Google Search Console** and submit the sitemap:

1. Open <https://search.google.com/search-console>, *Add property*, choose **Domain** and type
   `ufoscene.net`. This one property covers `www.` and every subdomain (`ukraine.`, `pi.`).
2. Google shows a TXT record `google-site-verification=…`. Put the token in the stack and deploy:

   ```bash
   cd site/infra && AWS_PROFILE=<your-profile> pulumi config set ufo:googleSiteVerification <token> -s prod
   ```

   ```bash
   cd site && AWS_PROFILE=<your-profile> ./deploy.sh prod
   ```

   The run adds the TXT record to the Route 53 zone. If the apex already has a TXT record (SPF,
   for example) that Pulumi does not manage, the run stops instead of replacing it: add the
   Google value to that record by hand.
3. Back in Search Console, *Verify* (DNS can take a few minutes).
4. *Sitemaps* → submit `https://ufoscene.net/sitemap.xml`, then *URL inspection* →
   `https://ufoscene.net/` → *Request indexing*.

The first pages usually show up within days. Bing Webmaster Tools can import the Search Console
property in one click, which also covers DuckDuckGo and the AI assistants that search Bing.

## Playlist top list

Which ufoscene.net playlists do visitors start? When someone presses **Play in Spotify** or
**Open in Spotify** in the panel (P), the page fetches `/stats/play/<playlist>/<play|open>`.
On AWS the CloudFront function answers it with an empty 204 and logs one line, such as
`ufo-play 80s open`, to CloudWatch Logs in us-east-1. No IP address, cookie or visitor ID is
logged, and the request never reaches S3. The log group is the stack output `playStatsLogGroup`,
kept for `ufo:statsRetentionDays` (default 731 days), page views (see *Page views*) included.

```bash
cd /Users/ulf.mansson/IdeaProjects/ufoscene/site && AWS_PROFILE=<your-profile> node playlist-stats.mjs prod --days 30
```

This prints the playlists ranked by starts, with Play and Open counted apart; `--json` gives the
same as JSON. Counting starts with the deploy that adds the function code, and covers only the
AWS host: the Cloudflare fallback answers the ping with the page and counts nothing, and a local
`./run.sh` (http) sends no ping. A visitor who opens the playlist straight in Spotify, without
the panel, is not counted.

## Page views

How many times was each page opened? `site/src/views.js`, which `build.sh` adds to `index.html`
(and so to `404.html`) and `guides.html`, fetches `/stats/view/<page>` once when a page opens.
The CloudFront function answers it with an empty 204 and logs one line, such as `ufo-view queen`,
to the same log group as the playlist starts. Like those, no IP address, cookie or visitor ID is
logged and nothing is stored in the browser, so the counts are views, not unique visitors.

| Page | Address |
| --- | --- |
| `home` | `/`, `/index.html` |
| `guides` | `/guides.html` |
| `kite`, `queen`, `concert`, `ukraine`, `unplugged`, `musikhjalpen` | the show's own address |
| `missing` | anything else (the 404 page) |

`/callback`, where the Spotify login returns, is not counted again. Neither are browsers driven
by automation (`navigator.webdriver`); a prerendered page counts only once it is shown.

```bash
cd /Users/ulf.mansson/IdeaProjects/ufoscene/site && AWS_PROFILE=<your-profile> node view-stats.mjs prod --days 30
```

This prints the views per page and a line per day; `--json` gives the same as JSON. As with the
playlist top list, counting starts with the deploy that adds the function code and `views.js`,
and only the AWS host counts. For what this leaves out (referrers, countries, devices), see
*Reports & analytics* for the distribution in the CloudFront console.

## Deploy to Cloudflare (alternative)

`wrangler.jsonc` serves `dist/` as static assets with `single-page-application` fallback.
`deploy-cloudflare.sh [domain]` builds the site, adds a `custom_domain` route to a generated
`wrangler.deploy.jsonc` and runs `npx wrangler@4 deploy`. The domain must be a zone in the same
Cloudflare account.

```bash
cd site && npx wrangler@4 login
```

```bash
cd site && ./deploy-cloudflare.sh --dry-run
```

```bash
cd site && ./deploy-cloudflare.sh ufoscene.net
```

## Other hosts

- Netlify: `cd site && ./build.sh && npx netlify-cli deploy --prod --dir dist` (reads `netlify.toml`).
- GitHub Pages: publish the contents of `dist/` (it contains `404.html` and `.nojekyll`). The
  redirect URI is then `https://<user>.github.io/<repo>/callback`.

## Domain notes (November 2026)

- There is **no `.ufo` top-level domain** (not in the IANA root zone).
- **`.com`**: Route 53 charges US$16 a year. Cloudflare Registrar sells at cost, about US$10–11.
- **`.music`** is a community TLD (DotMusic):
  - You declare a connection to music, the registry can audit it, and an ID check is due
    within a year.
  - Prices vary widely by registrar (roughly US$14–60 a year).
  - Neither Route 53 nor Cloudflare Registrar sells it; buy it elsewhere and use "DNS elsewhere"
    above.
- To check whether a name is registered, ask the registry's RDAP server (`404` = not registered):

  ```bash
  curl -s -o /dev/null -w "%{http_code}\n" https://rdap.verisign.com/net/v1/domain/ufoscene.net
  ```

## Sources

- Spotify: [quota modes](https://developer.spotify.com/documentation/web-api/concepts/quota-modes),
  [redirect URIs](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri),
  [February 2026 migration guide](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide)
- Chrome: [screen sharing controls](https://developer.chrome.com/docs/web-platform/screen-sharing-controls)
- Cloudflare: [single-page application routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/),
  [limits](https://developers.cloudflare.com/workers/platform/limits/#static-assets)
- Netlify: [rewrites](https://docs.netlify.com/routing/redirects/rewrites-proxies/)
- AWS: [Route 53 supported TLDs](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/registrar-tld-list.html)
- IANA: [root zone TLD list](https://data.iana.org/TLD/tlds-alpha-by-domain.txt)
