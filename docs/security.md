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
| `/api/*` (added later in this PRD) | No, only used by link previews | GET only, strict input validation, rate limit (see below) |

There are no other `fetch` / XHR / WebSocket calls in `src/`.
