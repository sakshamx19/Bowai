# Bowai — मौसम और खेती की सलाह

Hindi-first mobile website for farmers in one pilot district. It answers two questions, each with its reason:
**what should I do on my farm this week** and **what should I sow this season**.
Spec: `MVP Handoff Farmer Weather & Crop Advice Website.pdf`.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN); also serves /api/* locally
npm test           # alert rules, crop scoring, API functions, transliteration, translations
npm run build      # production build in dist/ (~100 KB gzipped)
```

"Use my location" needs HTTPS (or localhost), so GPS on a phone works once deployed.

## Deploy on Vercel

No settings or environment variables are needed; `vercel.json` has them (Vite build, `dist/`, functions in Mumbai `bom1`).

- **From GitHub:** push this folder to a GitHub repo → vercel.com → Add New Project → import it → Deploy.
- **From the terminal:** `npx vercel` (log in, accept the defaults) for a preview, then `npx vercel --prod`.

Vercel serves `dist/` as the website and turns each file in `api/` into a function (files starting with `_` are helpers, not endpoints).

## What works (P0 status)

| # | Feature | Status |
|---|---------|--------|
| 1 | Set farm location | GPS + village search (Hindi or English), saved on the phone. **Map tap not built** — waiting on the map decision (Mappls vs satellite + Survey of India outline). |
| 2 | 7-day weather | Done: today + 7 days, "updated at", offline fallback to last saved forecast, IMD Mausamgram link |
| 3 | This week on the farm | Done: 6 rules from the spec, max 3 cards, each names the day and the reason |
| 4 | What to sow | Done: season tabs, soil + water (remembered), top 5 with label + reasons, "why not" list, disclaimer. Covers the pilot district **and** North India (J&K, Ladakh, Himachal, Punjab, Chandigarh, Haryana, Delhi, Uttarakhand, UP, Bihar, Rajasthan) as a "general estimate — not checked by your KVK"; farms ≥ 1000 m get a hill note. Other states see a "North India only for now" message. |
| 5 | Village crop diary | **Not built** — needs Supabase (database + moderation) |
| 6 | Hindi first, English toggle | Done: `src/i18n/locales/*.json`; a new language = a new JSON file, no code change |
| 7 | Listen and share | Done: phone's voice (says so if no Hindi voice), WhatsApp message |
| 8 | Help numbers | Done: tap-to-call KVK, Kisan Call Centre, Bharat-VISTAAR |

## Added after P0 (no accounts or keys needed)

| Feature | Where | Notes |
|---------|-------|-------|
| Opens without internet | `src/sw.js`, `serviceWorker()` in `vite.config.ts` | A service worker keeps the page, JS, CSS and icons on the phone; the app already saves the last forecast and climate per place. Production build only. A new deploy shows on the next visit after it is fetched. |
| When will it rain | Home, `lib/planner.ts` | Today and tomorrow in four parts (morning, afternoon, evening, night) from Open-Meteo hourly data; thresholds in `alerts.json` → `rainTiming` |
| Best day to spray | Home, under this week's actions | First calm, dry day in the next 4 days (today skipped after 4 pm); thresholds in `alerts.json` → `sprayDay`, kept stricter than the rain/wind alerts. **KVK to review.** |
| Sowing coming up | Home | Crops whose sowing month (from `crops.json`) is now or within ~2 months, with a day count; links to the Crops tab on that season. Hidden where crop suggestions are not shown. |
| Saved places | Location screen | Up to 5 places (home village, farm…) for one-tap switching; each keeps its own saved forecast for offline use |
| Search by voice | Location screen | Mic button (Chrome's speech recognition; the audio goes to Google to become text). Hidden on phones without it. |
| Add to home screen | Home card ("Not now" hides it for 2 weeks), and Help | Uses Chrome's install prompt |
| Large text | Help → App settings | Scales all text and buttons by ~19% |
| Listen and share | Home | Now also say when it will rain and the spray day |

Server functions: `/api/weather` and `/api/climate` are built. Crop scoring runs on the phone (the table is small and works offline); `/api/diary` comes with the diary. Also not yet built: admin page for helpers, anonymous weekly-use analytics.

## Files the KVK / helpers review

- `src/config/app.json` — pilot district (**Vaishali, Bihar is a placeholder**), KVK phone (**empty**), helpline numbers, `cropCoverage` (states shown as a general estimate, hill height)
- `src/config/alerts.json` — every weekly-alert threshold, plus the spray-day and rain-timing values
- `src/config/crops.json` — crop table from Appendix A (draft, not district data) and scoring constants
- `src/i18n/locales/hi.json` — all Hindi text; have a farmer read it aloud before launch

## Code map

```
api/                   Vercel functions (server)
  weather.ts           GET /api/weather?lat&lon — 7-day forecast + next 54 h of hourly rain for the ~10 km cell; CDN-cached 1 h
  climate.ts           GET /api/climate?lat&lon&frostMinC — 10-year monthly normals (~300 bytes); CDN-cached 30 days
  _util.ts             helpers (not an endpoint)
src/
  shared/openMeteo.ts  Open-Meteo URLs + mapping, used by both api/ and the browser
  App.tsx              first visit: language → location → home; return visit: home
  screens/             Language, Location, Home, Crops, Help
  components/          Header (language toggle), TabBar, ListenShare, WeatherIcon, ui
  lib/alerts.ts        weekly farm alert rules
  lib/planner.ts       when it will rain (today/tomorrow by part of day), best day to spray
  lib/install.ts       "add to home screen" prompt; lib/textSize.ts large text; lib/voice.ts voice search
  sw.js                service worker template (offline app); vite.config.ts fills in the file list
  lib/crops.ts         crop score S = 100 × T × W × L × R
  lib/climate.ts       10-year monthly normals from the Open-Meteo archive (cached per ~10 km)
  lib/weather.ts       forecast + cache; lib/hooks.ts handles offline fallback
  lib/location.ts      search, reverse geocode, crop coverage (pilot / region / outside), ~1 km rounding
  lib/states.ts        North Indian state codes from Hindi/English state names
  lib/translit.ts      Hindi → Latin spelling, so Hindi-typed villages are found
  i18n/                translation loader + hi.json, en.json
```

Known limits of crop suggestions outside the pilot district: the crop table has plains values only (hill farms get a warning), and it lists crops from all seasons regardless of whether a state grows them (e.g. cotton can appear in Himachal valleys). A per-state list of commonly grown crops would fix that.

Weather and climate go through `/api`, so every farmer in the same ~10 km cell shares one Open-Meteo call (Vercel CDN cache). If `/api` fails, the phone calls Open-Meteo directly; if the phone is offline, it shows the last saved forecast. Open-Meteo's free tier is non-commercial and rate-limited per IP (a 10-year archive request counts as ~80 calls), which the 30-day climate cache keeps well below.

Privacy: no login; location stays on the phone; weather and climate requests carry only the ~10 km cell, place lookups ~1 km.
Data: Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0, non-commercial); place names © OpenStreetMap contributors.
