# DuelPoin security notes

DuelPoin is a static site. Anything the browser calls is visible to anyone by design, so third-party services are locked to
duelpoin.com instead (section "Manual steps"). Server code (`/api`) only accepts small, valid GET requests at a limited rate.

## L1 audit (2026-11-09)

Searched the working tree and the full git history (`git log -p --all`) for keys, tokens, passwords, private keys and common
secret prefixes (AKIA, sk_live, ghp_, xox, JWT headers).

- **Secrets found: none.** The only matches were ordinary words in code (`token` variables, "no email, no server, token not verified").
- **Config values that are public by design:** the Formspree form id, the AdSense publisher id (also published in `/ads.txt`),
  the Umami website id (once set). None of these can be hidden, so they are restricted to the domain instead.
- **Google sign-in** (`src/logic/authLogic.js`) loads `accounts.google.com/gsi/client`, but `googleClientId` is empty, so it is
  switched off. A Google client id is public by design as well; if it is ever set, restrict "Authorized JavaScript origins" to
  `https://duelpoin.com`.
- **An email address in history.** Early commits (before the contact form) contain `duelpoin@gmail.com`. It is not on the current
  site. It remains readable in old commits while the repository is public, so make the repository private (see Manual steps).
  Rewriting history is not needed for that.

## Endpoints and third-party calls

| Endpoint | Public by design? | How it is protected |
|---|---|---|
| `https://formspree.io/f/xeaeapjd` (POST, feedback + contact) | Yes, the form id is in the page | Restrict to duelpoin.com in Formspree, honeypot field, spam filter (manual steps) |
| `https://cloud.umami.is/script.js` and its event API | Yes | Set the Umami site domain to duelpoin.com, ignores other origins (manual steps); off until an id is set |
| `pagead2.googlesyndication.com` (AdSense) | Yes | Publisher id is tied to approved sites; `/ads.txt` lists the publisher |
| `/_vercel/insights/script.js` (Vercel Web Analytics) | Yes | Served by Vercel, first-party path |
| `accounts.google.com/gsi/client` | Only if configured (currently off) | Not loaded without a client id |
| `GET /api/og?d=` (result image for link previews) | Yes, crawlers must reach it | GET only, strict input checks, 400 with no details, no CORS, cached a year, rate limit (below) |
| `GET /m?d=` (served by `api/m.js`) | Yes, it is the shared-result page | Same checks; a bad `d` just gets the normal page with the default tags; names are HTML-escaped in the meta tags |

There are no other `fetch` / XHR / WebSocket calls in `src/`.

## L2: the Vercel functions (`api/og.js`, `api/m.js`)

- **GET only.** Anything else is `405` with `Allow: GET`.
- **Strict input.** `d` must be base64url, at most 1400 characters (about 1 KB decoded), valid JSON in the match schema: a known sport,
  1 or 2 names per side of at most 30 characters, at most 9 games, every score an integer 0-200. Anything else is `400 Bad Request`
  (og) or the normal page with default tags (`/m`). No stack traces, no echo of the input.
- **No CORS headers.** These are not public APIs.
- **Escaping.** Names go into the page's meta tags only after HTML escaping (tested with `<script>` and `"><img onerror>` names).
- **Caching.** `/api/og` is `public, immutable, max-age=31536000`; `/m` is cached at the edge for an hour, so repeat requests do not run the function.
- **Nothing else is deployed.** `api/` holds only `og.js`, `m.js` and the helper files starting with `_` (never routes). There are no test or debug routes.
- **Dependencies.** One: `@vercel/og`, pinned to 0.8.5 in `package.json` (only the functions use it; the app itself has no build step).
- **Tests.** `npm run test:api` runs 39 checks against the real edge build (methods, bad input, escaping, PNG output for every sport).

### Rate limiting (do this once in the Vercel dashboard)

Rate limits are a Firewall rule, not something `vercel.json` can express together with rewrites and headers.

1. Vercel dashboard, project **score-tracker**, then **Firewall**, then **Configure**, then **Add rule**.
2. Name: `Rate limit /api`. If: **Request Path** **starts with** `/api/`.
3. Then: **Rate Limit**, fixed window, **60 requests per 60 seconds**, key **IP address**, action **Deny** (or Challenge).
4. Save the rule, then **Review changes** and **Publish**.

The same can be added for `/m` (`Request Path equals /m`) at a higher limit such as 120 per minute.

## L4: security headers (`vercel.json`)

Sent on every response:

| Header | Value | Why |
|---|---|---|
| `Content-Security-Policy` | self by default; scripts only from self, one hashed inline script, Umami and Google ad domains; connections only to self, Formspree, Umami and Google ad domains; no plugins; no framing; forms only to self and Formspree | stops injected or third-party scripts and data leaks |
| `X-Frame-Options` | `DENY` | other sites cannot embed DuelPoin |
| `X-Content-Type-Options` | `nosniff` | no MIME guessing |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | no full URLs (which contain match data) sent to other sites |
| `Permissions-Policy` | `camera=(self), microphone=(), geolocation=()` | camera only for the photo feature |

Notes:

- The one inline script (the Vercel analytics queue) is allowed **by hash**. `tools/make-pages.py` rewrites the hash in `vercel.json` whenever the
  page text changes, and a test (`siteSim`) checks that it matches. If you edit that script, run `python tools/make-pages.py`.
- `style-src` allows `'unsafe-inline'` because the app sets inline styles.
- **AdSense:** the Google ad domains are allowed as wildcards (`*.googlesyndication.com`, `*.doubleclick.net`, `*.adtrafficquality.google`,
  `*.google.com`). Real ads could not be tested yet because no ad-unit IDs are set. **After adding the first ad-unit ID, open the site, open the
  browser console and look for "Refused to ..." messages.** If AdSense needs another Google host (or `'unsafe-eval'`), add exactly that host to
  `script-src` / `connect-src` / `frame-src` in `vercel.json`.
- **Google sign-in** is off. If it is ever switched on, add `https://accounts.google.com` to `script-src`, `frame-src` and `connect-src`.
- Vercel adds `Strict-Transport-Security` on its own for custom domains.

## L3: manual steps for Darren (these cannot be done from the code)

Third-party IDs in the page are visible by design, so each service is limited to duelpoin.com:

1. **Formspree** (formspree.io, form `xeaeapjd`): Settings, then **Restrict to domain**: `duelpoin.com`. Keep the honeypot field, and turn on **Spam filtering**
   (and reCAPTCHA if offered). This stops anyone using the form id on another site.
2. **Umami** (cloud.umami.is): when you create the website, set **Domain** to `duelpoin.com`. The script tag also carries `data-domains="duelpoin.com"`,
   so the tracker does nothing on any other host.
3. **AdSense**: Sites, make sure only `duelpoin.com` is listed. In Account, Settings, **Access and authorization**, then **Site authorization**, turn on
   **Allow only verified sites** (wording varies) so other domains cannot show ads under your publisher ID. Keep **Auto ads** off.
4. **Vercel previews**: project **Settings**, then **Deployment Protection**, set **Vercel Authentication** to **All deployments** (or at least Preview),
   so preview URLs only open for you.
5. **GitHub**: the repository `darrenotto/Score-Tracker` is public unless you changed it. Making it private (Settings, General, Danger Zone, **Change visibility**)
   hides the old commits that still contain `duelpoin@gmail.com`. Vercel keeps deploying from a private repository (the Vercel GitHub app needs access to it).
6. **Umami website ID** (M1): paste it into `src/config.js` (`UMAMI_WEBSITE_ID`), then `python tools/make-pages.py`, then push.
7. **Rate limit rule** for `/api/` (see the L2 section above).

## Checking it yourself

```bash
curl -I https://duelpoin.com/                       # the five headers above
curl -i -X POST https://duelpoin.com/api/og         # 405
curl -i "https://duelpoin.com/api/og?d=garbage"     # 400
curl -i "https://duelpoin.com/api/og?d=<a real payload>"   # 200 image/png
```

Embedding duelpoin.com in an `<iframe>` on another site is refused by the browser (`frame-ancestors 'none'`).
