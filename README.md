# Bowai — मौसम और खेती की सलाह

Hindi-first mobile website for farmers in one pilot district. It answers two questions, each with its reason:
**what should I do on my farm this week** and **what should I sow this season**.
Spec: `MVP Handoff Farmer Weather & Crop Advice Website.pdf`.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN)
npm test           # alert rules, crop scoring, transliteration, translation files
npm run build      # production build in dist/ (~97 KB gzipped)
```

"Use my location" needs HTTPS (or localhost). To try GPS on a phone, deploy to Vercel/Netlify or use an HTTPS tunnel.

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

Also not yet built: admin page for helpers, the four server functions (the site calls Open-Meteo directly for now, through `src/lib/weather.ts` and `src/lib/climate.ts`), anonymous weekly-use analytics.

## Files the KVK / helpers review

- `src/config/app.json` — pilot district (**Vaishali, Bihar is a placeholder**), KVK phone (**empty**), helpline numbers, `cropCoverage` (states shown as a general estimate, hill height)
- `src/config/alerts.json` — every weekly-alert threshold
- `src/config/crops.json` — crop table from Appendix A (draft, not district data) and scoring constants
- `src/i18n/locales/hi.json` — all Hindi text; have a farmer read it aloud before launch

## Code map

```
src/
  App.tsx              first visit: language → location → home; return visit: home
  screens/             Language, Location, Home, Crops, Help
  components/          Header (language toggle), TabBar, ListenShare, WeatherIcon, ui
  lib/alerts.ts        weekly farm alert rules
  lib/crops.ts         crop score S = 100 × T × W × L × R
  lib/climate.ts       10-year monthly normals from the Open-Meteo archive (cached per ~10 km)
  lib/weather.ts       forecast + cache; lib/hooks.ts handles offline fallback
  lib/location.ts      search, reverse geocode, crop coverage (pilot / region / outside), ~1 km rounding
  lib/states.ts        North Indian state codes from Hindi/English state names
  lib/translit.ts      Hindi → Latin spelling, so Hindi-typed villages are found
  i18n/                translation loader + hi.json, en.json
```

Known limits of crop suggestions outside the pilot district: the crop table has plains values only (hill farms get a warning), and it lists crops from all seasons regardless of whether a state grows them (e.g. cotton can appear in Himachal valleys). A per-state list of commonly grown crops would fix that.

Open-Meteo's free archive API is rate-limited per IP (a 10-year request counts as ~80 calls). Each phone fetches its climate once and caches it; the planned `/climate` server function must cache per ~10 km cell before launch.

Privacy: no login; location stays on the phone; APIs only receive coordinates rounded to ~1 km.
Data: Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0, non-commercial); place names © OpenStreetMap contributors.
