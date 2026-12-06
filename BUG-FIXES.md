# Bug fix report

Fixes for the bugs listed in `BUGS.md`, made on 2026-12-06 on the `dev` branch (starting from commit `9fcd4ce`).
Bugs 1–15 are fixed. Bug 16 is left as it is, as agreed.

Files changed: `js/main.js`, `index.html`, `netlify.toml`,
`assets/events/2026/2026-02-15-anastasia-gkortsila/event.json`, `CLAUDE.md` (documentation only).

---

## Changes per bug

### 1. Events disappeared on devices without WebGL
- `js/main.js`: the globe setup is now in a function `initGlobe()`, wrapped in `try/catch`. If the globe can't
  start, the error is logged and the empty globe area (`#globe-container`) is hidden. The caption under it stays.
  The rest of the page, including loading the events, keeps working.

### 2. Event dates a day early west of Greenwich
- `js/main.js`: new helper `parseEventDate("YYYY-MM-DD")`, which reads the date as **local** midnight. It is used
  for the card date, the modal date, the "upcoming" check and the sorting of events. Nothing else in the code
  used `new Date(event.date)`. (News dates were already handled as text and were not affected.)

### 3. Gallery broken after closing the card image with Escape
- `js/main.js`: the lightbox now keeps its **own** photo list (`lightboxImages`), separate from the event
  gallery's list (`currentGalleryImages`). `openLightbox(index, images)` receives the list to show:
  - card image: a list with just that image;
  - gallery photo: the event's gallery list;
  - news photo: the photos of the news item in the current language.

  The old "swap the list and restore it on the next click" code is removed, so it no longer matters how the
  lightbox is closed.

### 4. Contact form button in the wrong language after sending
- `js/main.js`: removed all the `style.display` lines from the contact-form code. The labels are shown and
  hidden by the normal CSS language switch, like everywhere else.

### 5. Events not usable with the keyboard
- `js/main.js`:
  - "Read more" on event cards now has `tabindex="0"` and `role="button"`, and opens the event with Enter or
    Space. I kept the existing `<div>` instead of changing it to a `<button>`, so it looks exactly the same and
    no CSS change was needed. The news cards already work this way.
  - Gallery photos and the card image in the event modal can also be reached with Tab and opened with
    Enter/Space. In the lightbox, ←/→/Escape already worked.
  - **Small addition:** when an event opens, keyboard focus moves to the modal's close button, and when it
    closes, focus goes back to the "Read more" that opened it. Without this, a keyboard user would have to Tab
    through the whole rest of the page to reach the modal's photos. Mouse users see no difference.

### 6. Wrong description when opening two events quickly
- `js/main.js`: the event modal remembers which event is open (`openEventId`, cleared on close). When a
  description finishes downloading, it is shown only if that event is still the one in the modal. It is still
  saved, so it appears instantly next time.

### 7. Lightbox empty when reopened quickly
- `js/main.js`: the 300 ms "clear the image" timer is saved, and cancelled when the lightbox opens again.

### 8. Spinner never stopping when a photo fails
- `js/main.js`: added an error handler to the lightbox image. It hides the spinner and logs the failed address
  in the browser console. Moving to the next photo still works.

### 9. Mobile menu staying open when tapping the logo
- `js/main.js`: the "close menu" code is now one function, `closeMenu()`. It runs for the menu links and also when
  the logo is tapped while the menu is open.

### 10. Catch-all redirect hiding missing files
- `netlify.toml`: removed the `/* → /index.html (200)` rule. Only `[build] publish = "."` is left.
- The Netlify contact form doesn't depend on this rule.
- **After deploying, check:** opening a wrong address such as `https://diktyok.netlify.app/does-not-exist` should
  show Netlify's "Page not found" instead of the home page. This couldn't be tested locally, because the local
  test server has no redirect rules.

### 11. globe.gl not pinned to a version
- `index.html`: globe.gl is now loaded from `https://unpkg.com/globe.gl@2.46.2/dist/globe.gl.min.js` (the version
  unpkg served today), with `id="globeScript"` and **`async`**.
- `js/main.js`: the two globe textures are pinned the same way (`three-globe@2.45.7`) and use `https://`.
- **Different from the suggestion in `BUGS.md`:** I used `async` instead of `defer`. Deferred scripts run in
  order, so `main.js` would still have waited for the 1.9 MB globe file. With `async`, `main.js` runs straight
  away (language, menu, events, news), and starts the globe as soon as globe.gl arrives (`initGlobe()` is called
  immediately if it is already there, otherwise on the script's `load` event).
- To update globe.gl later: change the version in `index.html` (and the texture version in `main.js` if needed),
  then check the globe still works.

### 12. Page language staying Greek
- `js/main.js`: `setLanguage()` now sets `<html lang>` to `en` or `el`.

### 13. Mixed Greek/Latin letters
- `js/main.js`: "Online access available": the Greek "Ο" is replaced with a Latin "O".
- `index.html`: `Νέα του ΔικτύουK` → `Νέα του Δικτύου Κ` (Greek Κ, with a space); `DiktyoK News` → `Diktyo K News`.
- `anastasia-gkortsila/event.json`: `Eλληνικά` → `Ελληνικά`, `Iστορία` → `Ιστορία` (Greek Ε and Ι). The capital
  Ι in "η Ιστορία" was kept, because it was a capital before.
- A scan of `index.html`, `main.js` and all event/news files finds no other mixed words.

### 14. Footer year hard-coded
- `index.html`: the year is in `<span id="footerYear">2026</span>`; `js/main.js` fills in the current year.
  The 2026 in the HTML is only a fallback.

### 15. Year filters leaving out upcoming events
- `js/main.js`: year filters now compare with the event's `year`, so a year shows **all** its events, past and
  upcoming. "Upcoming" works as before. The unused helper `getEventYearDisplay()` was removed.

### 16. Two buttons pointing to the contact form
- **Not changed**, as agreed.

---

## Documentation
- `CLAUDE.md`: updated the `netlify.toml` line (no redirect any more) and the 3D Globe paragraph (pinned
  version, `async` loading, `initGlobe()`, `try/catch`).

---

## How it was tested

40 automated checks were run in a headless Chromium, using a local server, real key presses and the browser's
own events. They cover every bug except 10 (Netlify-only), plus checks that nothing else broke:
- events load normally and with WebGL turned off (globe hidden then);
- the globe still appears with the async-loaded globe.gl;
- with the clock set to 31 Oct 2026, 10:00 in New York, the award night shows "31" and is "Upcoming";
- with the clock set to 1 March 2026, "2026" lists all 5 events of 2026 and "Upcoming" the 4 later ones;
- the card image lightbox, then Escape, then gallery photo 3 shows the right photo, with arrows and "Load more";
- closing and reopening the lightbox within 300 ms still shows the photo;
- Enter/Space open events, gallery photos and the card image, and focus moves in and back out;
- news photos still open in the lightbox, and the arrows step through them;
- the contact button shows the right language after sending in English and switching to Greek;
- the mobile menu closes when tapping the logo;
- a description held back on purpose doesn't replace the next event's description;
- a photo blocked on purpose stops the spinner, and the next photo still loads;
- no JavaScript errors on the page.

The same checks run against the old code (commit `9fcd4ce`) fail 20 times, so they really detect these bugs.
The test scripts were kept outside the repository (`/tmp/bugtest/`) and are not part of the site.

## Worth checking by hand after deploying
- The 404 behaviour from bug 10 (see above).
- The globe on a phone and on a computer (it now loads slightly after the rest of the page, which is intended).
- A contact form submission on the live site (the local test server can't accept form posts, so only the
  error path was tested locally).
