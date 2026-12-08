# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Bilingual (Greek/English) static website for **Δίκτυο Κ (Diktyo K)**, a Greek non-profit connecting people from Koufalia, Thessaloniki globally. Hosted on Netlify at `diktyok.netlify.app`.

## Tech Stack

- Plain HTML / CSS / JavaScript — no build step, no frameworks
- Netlify for hosting (git-based deploys, publish dir: `.`)
- Google Fonts: Manrope (used for both `--font-display` and `--font-body`)
- globe.gl library for 3D interactive globe with WebGL
- Netlify Forms for contact form submission

## Architecture

### Bilingual System
Content is toggled via CSS, not routing. Both languages live in the same HTML using `data-lang="gr"` and `data-lang="en"` spans. The body class `lang-en` controls visibility. Language preference is persisted in `localStorage` under key `diktyok-lang`.

### File Structure
- `index.html` — Single-page app with all sections (nav, hero, about, members, scholarships, mentoring, events, news, FAQ, contact, footer)
- `css/style.css` — All styles; uses CSS custom properties (`:root` variables) for theming
- `js/main.js` — All JS: language toggle, mobile nav, scroll effects (IntersectionObserver), FAQ accordion, tabs, contact form, 3D globe, events loading (see Events Data System below), news loading (see News Data System below)
- `assets/` — Logo, seal image, bylaws PDF, events data (`assets/events/`), news data (`assets/news/`)
- `netlify.toml` — Netlify config (publish dir only; no catch-all redirect, so missing files return a real 404)

### CSS Design System
Colors are defined as custom properties in `:root`. Primary palette: blue (`#6B90C7`), accent gold (`#C4956A`), dark navy (`#1B2A4A`). The design follows a "Mediterranean Editorial" aesthetic.

### 3D Globe (globe.gl)
Located in `js/main.js` (`initGlobe()`, near the bottom). Uses `globe.gl` from unpkg, pinned to version 2.46.2 (textures from `three-globe@2.45.7`) and loaded with `async`; `main.js` starts the globe when the script has loaded. The setup is wrapped in `try/catch` so that devices without WebGL just hide the globe instead of breaking the rest of the page. Shows member locations as colored dots with animated arcs from Koufalia to 14 cities worldwide. Key settings: `showAtmosphere(false)` (required — enabling it causes flickering on deployed site), auto-rotate paused when off-screen via IntersectionObserver.

### Events Data System
Events are **not** hardcoded in `index.html`. Each event lives in its own folder under `assets/events/{year}/{event-id}/`, and event content is loaded dynamically via `fetch()` in `js/main.js`.

**Folder structure:**
```
assets/events/
├── index.json                          ← list of all event folder paths
├── 2025/
│   └── 2025-12-30-holiday-mixer/
│       ├── event.json                  ← title, date, thumb path, gallery paths
│       ├── content.html                ← event description as raw HTML
│       ├── thumb.png                   ← card/modal thumbnail (thumb.jpg or thumb.png)
│       └── images/                     ← gallery photos
└── 2026/
    └── 2026-04-03-career-day/
        ├── event.json
        └── content.html                ← thumb + images/ optional (no photos yet)
```

**Key points:**
- `assets/events/index.json` — flat array of relative paths (e.g. `"2026/2026-04-03-career-day"`) for every event. Must be updated manually whenever an event folder is added or removed.
- `event.json` — structured metadata per event: `id`, `title` {gr, en}, `date` (ISO `YYYY-MM-DD`, or `YYYY-MM` while the day is not announced yet: the card then shows "TBD" in place of the day and "Date to be announced", and the event stays upcoming until the month ends), `year` (number), `thumb` (path relative to the event folder, normally `"thumb.jpg"` or `"thumb.png"`), `cardImage` (optional photo for the event card, usually one from `gallery`, e.g. `"images/photo.jpg"`; the card falls back to `thumb`, and the modal always shows `thumb`), `contentFile` (usually `"content.html"`), `gallery` (array of paths relative to the event folder, e.g. `"images/photo.jpg"`), `location` {gr, en} (venue name shown on the card), `mapsUrl` (Google Maps link for the location), `onlineLink` (remote-attendance link, shown on the card only while the event is upcoming). `gallery`, `thumb`, `cardImage`, `location`, `mapsUrl` and `onlineLink` are optional — an event folder may exist with only `event.json` + `content.html` if no photos have been added yet. If only `mapsUrl` is set, the card shows "Koufalia, Thessaloniki" as the location text.
- `content.html` — the event's description as an HTML snippet (paragraphs, `<strong>`, `<em>`, etc.), injected via `innerHTML`. Safe since content is authored only by the team, not public input.
- JS in `js/main.js` fetches `index.json`, then each event's `event.json` (and `content.html` when the event is opened), assembles event objects, sorts by `date` (descending), and splits into upcoming/past for rendering.
- **Local dev caveat:** `fetch()` on these local JSON/HTML files fails under `file://` (CORS). Use a local server (see Development section below) when testing events locally.
- **Events vs News:** invitations to an event and "an event is coming" announcements go only in Events, never also as a News item (see `DECISIONS.md`).
- **Adding a new event:** create the folder, add `event.json` + `content.html` (+ `thumb.jpg`/`.png` and `images/` if photos are ready), then add its path to `assets/events/index.json`.
### News Data System
News items work like events: one folder per item under `assets/news/{year}/{item-id}/`, listed in `assets/news/index.json`, loaded with `fetch()` in `js/main.js`. Design decisions are recorded in `DECISIONS.md`.

```
assets/news/
├── index.json                          ← list of all news item paths (update by hand)
└── 2025/
    └── 2025-07-newsletter-1/
        ├── news.json                   ← metadata (see below)
        ├── content.html                ← full content, <div data-lang="gr"> + <div data-lang="en">
        ├── thumb.jpg                   ← card image (optional)
        └── images/                     ← photos used inside content.html (optional)
```

**`news.json` fields:** `id`, `type` (`"newsletter"` or `"announcement"`; shown as a badge), `date` (`YYYY-MM`, or `YYYY-MM-DD` if the day matters), `title` {gr, en}, `summary` {gr, en} (1–2 lines for the card), `thumb` (optional; normally `"thumb.jpg"`, or a path into `images/` if the card should reuse a content photo), `contentFile` (usually `"content.html"`), `relatedEvents` (optional array of event paths as in `assets/events/index.json`, shown as buttons that open the event modal), `mailchimpUrl` (optional link to the original newsletter).

**Key points:**
- Cards are sorted newest first and shown 3 at a time with Show more / Show less.
- Clicking a card opens `#newsModal`, which shows the full `content.html` in the current language.
- Relative `src`/`href` in `content.html` (e.g. `images/office.jpg`) are resolved against the item folder automatically.
- Links like `#some-id` scroll inside the modal if the id is in the content; otherwise, if a page section has that id (e.g. `#members`), the modal closes and the page scrolls there. Ids must be unique across both languages (e.g. suffix `-gr` / `-en`).
- Images in the content open in the lightbox; `img.news-content__banner` is styled as a masthead, `.news-content__photos` is a photo grid, and `img.news-content__float` is a smaller image on the right with the text wrapping around it (full width on phones).
- Videos: embed YouTube (`https://www.youtube-nocookie.com/embed/ID`) or Google Drive (`https://drive.google.com/file/d/ID/preview`, file must be shared publicly) as an `<iframe loading="lazy">` inside `<div class="video-wrapper">` (16:9). Videos stop when the modal closes or the language changes. To show a chosen frame instead of the player's own preview, use a cover: `<div class="video-wrapper"><button type="button" class="video-cover" data-video-src="…embed URL…" data-video-title="…" aria-label="…"><img src="images/….jpg" alt="…"><span class="video-cover__play" aria-hidden="true">…play svg…</span></button></div>`; clicking it loads the player (cover images don't open the lightbox).
- **Adding a news item:** create the folder with `news.json` + `content.html` (+ `thumb.jpg`, `images/`), then add its path to `assets/news/index.json`. Resize photos for the web (≈1600px wide) before adding them.

### Contact Form
Uses Netlify Forms (`data-netlify="true"`) with honeypot field (`bot-field`) for spam protection. Submissions go to `diktyok@gmail.com`.

## Development

No build commands needed. Open `index.html` directly in a browser or use any local server:

```bash
python3 -m http.server 8000
# or
npx serve .
```
Note: a local server is **required** (not just recommended) for the Events Data System to work, since it relies on `fetch()` calls that are blocked under `file://`.

## Deployment

Git-based Netlify deployment. Push to the connected branch triggers auto-deploy. No build command configured — Netlify serves static files directly.
