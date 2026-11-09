# DuelPoin metrics (Umami)

Analytics is cookieless Umami. It is off until `UMAMI_WEBSITE_ID` is set in `src/config.js`. The tracker only runs on duelpoin.com
(`data-domains`), and the app works normally when it is blocked. No names, scores or photos are ever sent.

## Events

| Event | Fires when | Properties |
|---|---|---|
| `match_started` | a Quick Match scoreboard opens for a new match (also rematch), or the first point of a tournament / court match | sport, mode |
| `match_finished` | the result screen shows (a match is won or ended with End) | sport, mode, has_photo, duration_sec |
| `share_opened` | Share result is tapped and the preview sheet opens | sport |
| `result_shared` | a share really happened | method (`native`, `save_image`, `copy_link`, `whatsapp`), format (`post`, `story`), sport |
| `shared_link_opened` | `/m` opened from a shared link (`?ref=share` or `?ref=wa`) | src_first, src_latest |
| `shared_link_cta_clicked` | "Score your own match" pressed on `/m` | - |
| `rematch_tapped` | Rematch from the result screen, History or Rivals | sport |
| `history_opened` | History opened from home | matches_count |

Every event also carries `src_first` / `src_latest` (where the player first arrived from, from `?src=` or `?ref=`).
Cancelling the phone's share sheet does not count as `result_shared`.

## Share rate (the Tier 2 gate)

**share rate = `result_shared` ÷ `match_finished`**

In Umami (Events page, same date range):

1. Open the website, then **Events**, and set the date range.
2. Read the total count of `match_finished` and of `result_shared`.
3. Divide. Example: 12 shared / 180 finished = 6.7%.

The gate for Tier 2 (accounts, groups, Elo) is a share rate of **at least 5% over at least 100 `match_finished`**. To split by channel,
open the `result_shared` event and group by the `method` property. Do not start Tier 2 before the gate is met.

Viral loop: `shared_link_opened` ÷ `result_shared` is how many shares get opened, and `shared_link_cta_clicked` ÷
`shared_link_opened` is how many openers try the app.
