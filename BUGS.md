# Known bugs

Found in a code review on 2026-12-06.

**Status:** bugs 1–15 were fixed on 2026-12-06 (see `BUG-FIXES.md`). Bug 16 is left as it is.
Ordered from most to least serious. Line numbers refer to the code as of commit `9fcd4ce`.

---

## High

### 1. The Events section stays empty on devices without WebGL

**Where:** `js/main.js:1274-1352` (globe) and `js/main.js:1359-1361` (`loadEvents()`)

**What happens:** the globe code runs before `loadEvents()` and has no error handling. If the browser can't create
a WebGL context (older phones and computers, hardware acceleration turned off, some company-managed browsers,
power-saving modes), `Globe()` throws an error. The rest of `main.js` then stops, so `loadEvents()` never runs and
no events appear: the Events section shows only its title and filter buttons.

**Confirmed:** in headless Chromium, the page shows 5 event cards normally and **0** with WebGL disabled.

**Fix:** wrap the whole globe block in `try { … } catch (e) { console.error(e); }`, and/or move the
`loadEvents()` call above the globe code. Optionally hide `#globe-container` in the `catch` so no empty space is left.

### 2. Event dates are wrong for visitors west of Greenwich (USA, Canada)

**Where:** `js/main.js:210-214` (`createDateHTML`), `js/main.js:259-264` (`isUpcoming`), `js/main.js:548-551`
(`openEventModal`)

**What happens:** `new Date("2026-10-31")` is read as midnight **UTC**, while `getDate()`, `getMonth()`,
`getFullYear()` and the "today" comparison use the visitor's **local** time. For anyone in the Americas:
- every event card and modal shows the **previous day** (31 Oct shows as 30 Oct);
- an event on 1 January shows the **previous year** (and 1 March would show as February);
- on the day of an event, it is already treated as **past**: the "Upcoming" tag and the online-attendance link
  disappear, and it moves out of the "Upcoming" filter.

Several board members and members live in Houston, New York and Toronto.

**Confirmed:** with `TZ=America/New_York`, `new Date("2026-10-31").getDate()` is `30`, and the event isn't
"upcoming" on 31 October.

**Fix:** parse the date as a local date instead of UTC, in one helper used everywhere:

```js
function parseEventDate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d); // local midnight
}
```

Use it in `createDateHTML`, `isUpcoming`, `openEventModal` and the sort in `loadEvents`.

---

## Medium

### 3. The photo gallery breaks after closing the card image with Escape

**Where:** `js/main.js:611-617` (thumbnail click) and `js/main.js:1150-1152` (Escape key)

**What happens:** clicking the event's main image swaps the lightbox's photo list for just that one image, and
restores the gallery list only on the next **click** on the lightbox. Closing with **Escape** never restores it.
After that:
- clicking gallery photo 2, 3, … opens a broken image with a spinner that never stops (the list has only one
  item, so the address becomes `undefined`);
- clicking the first gallery photo shows the card image instead;
- "Load more" disappears, and the remaining photos can't be reached;
- the restore listener stays around. If the visitor then opens **another** event and clicks on its lightbox,
  the previous event's photos are restored, and the gallery shows the wrong event's photos.

**Fix:** don't replace `currentGalleryImages` for the card image. Store the restore step in a variable that
`closeLightbox()` runs (and clears), whatever way the lightbox is closed. Or give the thumbnail its own small
lightbox list without touching the gallery's list.

### 4. The contact form button shows the wrong language after sending

**Where:** `js/main.js:1222-1226`

**What happens:** after a message is sent with the site in English, the button's labels are given inline styles
(`display: none` on the Greek text, `display: inline` on the English text). Inline styles override the CSS
language switch, so if the visitor then switches to Greek, the button still says "Send".

**Fix:** remove all the `style.display` lines in the contact-form code (lines 1177-1182, 1192-1197, 1207-1212,
1222-1226). The CSS rules in `css/style.css:64-75` already show the right language for spans added with
`innerHTML`.

### 5. Events can't be opened with the keyboard

**Where:** `js/main.js:359-376` (`renderEventCard`)

**What happens:** an event opens only by clicking the "Read more" `<div>`. It isn't a link or a button and has no
`tabindex`, so keyboard and screen-reader users can't open any event. News cards don't have this problem: they
have `tabindex="0"`, `role="button"` and an Enter/Space handler. The same goes for gallery photos
(`js/main.js:669-687`, plain `<div>`s) and the lightbox, which can't be reached with Tab.

**Fix:** make "Read more" a `<button type="button" class="event-card__more">` (and reset its button styling in CSS),
or add `tabindex="0" role="button"` plus a keydown handler like the news cards have. Do the same for the
`.gallery__item` elements.

### 6. Opening two events quickly can show the wrong description

**Where:** `js/main.js:573-599` (`loadContent` inside `openEventModal`)

**What happens:** an event's `content.html` is fetched the first time the event is opened. If the visitor opens
event A, closes it, and opens event B before A's description has finished downloading (likely on a slow mobile
connection), A's description arrives later and replaces B's. B's title and photos then appear with A's text.
The news modal already guards against this (`openNewsId`, `js/main.js:954`); the event modal doesn't.

**Fix:** keep the id of the open event (e.g. `let openEventId`) and in `loadContent` only write to `modalBody` if
`openEventId === event.id` when the fetch finishes.

---

## Low

### 7. The lightbox can come up empty when reopened quickly

**Where:** `js/main.js:1123-1130` (`closeLightbox`)

**What happens:** closing the lightbox clears the image 300 ms later with a `setTimeout`. If a photo is opened
again within those 300 ms (e.g. close, then quickly tap the next photo), the timer clears the new image. The
lightbox then stays empty, with no image and no spinner.

**Fix:** save the timer id and `clearTimeout()` it at the start of `openLightbox()`.

### 8. The lightbox spinner never stops if a photo fails to load

**Where:** `js/main.js:1077-1104` (`loadLightboxImage`)

**What happens:** there is an `onload` handler but no `onerror` handler, so if a photo is missing or the connection
drops, the spinner keeps spinning forever.

**Fix:** add `lightboxImg.onerror` that hides the spinner (and optionally shows a short "Could not load photo"
message).

### 9. The mobile menu stays open when tapping the logo

**Where:** `js/main.js:68-74`, `index.html:19`, `css/style.css:208`

**What happens:** on phones the logo stays visible and clickable above the open menu (`z-index: 1001`). Tapping it
scrolls to the top, but the menu stays open, and page scrolling stays locked (`body.style.overflow = 'hidden'`).
Only the `.nav__link` items close the menu.

**Fix:** also close the menu when the logo is clicked, e.g. run the same close code for
`navLinks.querySelectorAll('.nav__link')` and `document.querySelector('.nav__logo')`.

### 10. The catch-all redirect hides missing files

**Where:** `netlify.toml:4-7`

**What happens:** the rule `/* → /index.html (200)` makes every missing file return the home page with status 200.
The site isn't a single-page app, so this rule isn't needed, and it turns small mistakes into confusing ones:
- if a `content.html` is missing or misspelled, the fetch "succeeds" and the **whole home page** appears inside
  the event or news modal;
- a missing photo shows as a broken image with no 404 in the browser's network log;
- mistyped addresses (e.g. `/events`) show the home page instead of a "not found" page.

Nothing is currently missing (all 304 references were checked), so this is a trap for future content.

**Fix:** remove the `[[redirects]]` block from `netlify.toml`.

### 11. globe.gl is loaded from unpkg without a version number

**Where:** `index.html:961` (`<script src="//unpkg.com/globe.gl">`)

**What happens:** the address always fetches the **newest** globe.gl. A future major version with breaking changes
would break the globe without any change on our side. Combined with bug 1, that would also hide all events. The
script also loads synchronously before `main.js`, so if unpkg is slow, all the page's interactivity
(language toggle, menu, events, news) waits for it.

**Fix:** pin the version (e.g. `https://unpkg.com/globe.gl@2.x.y/dist/globe.gl.min.js`, using the version that works
today) and add `defer` to both `<script>` tags. Fixing bug 1 also limits the damage.

### 12. The page language stays Greek when switching to English

**Where:** `index.html:2` (`<html lang="el">`), `js/main.js:22-31` (`setLanguage`)

**What happens:** `setLanguage()` never updates `<html lang>`, so in English mode screen readers read the English
text with Greek pronunciation, and browsers offer to translate "from Greek".

**Fix:** in `setLanguage()`, add `document.documentElement.lang = lang === 'en' ? 'en' : 'el';`.

### 13. Mixed Greek/Latin letters in text

These look right on screen, but they break search (Ctrl+F) and screen-reader pronunciation:

| Where | Text | Problem |
|---|---|---|
| `js/main.js:253` | `Οnline access available` | the first "O" is a Greek Omicron |
| `index.html:820` | `Νέα του ΔικτύουK` | Latin "K" and a missing space (should be `Νέα του Δικτύου Κ`) |
| `index.html:821` | `DiktyoK News` | missing space (should be `Diktyo K News`) |
| `assets/events/2026/2026-02-15-anastasia-gkortsila/event.json:4` | `Eλληνικά`, `Iστορία` | first letters are Latin "E" and "I" |

**Fix:** retype those letters in the right alphabet.

### 14. The footer year is hard-coded

**Where:** `index.html:945` (`&copy; 2026`)

**What happens:** from 1 January 2027 the footer shows the wrong year.

**Fix:** put the year in a `<span id="footerYear">` and set it in `main.js` with `new Date().getFullYear()`
(or update it by hand every January).

### 15. Year filters leave out upcoming events of that year

**Where:** `js/main.js:267-279` (`getEventYearDisplay` / `getFilteredEvents`)

**What happens:** an event that is still upcoming counts as "upcoming" instead of its year. For example, in 2027 an
event planned for later that year appears under "All" and "Upcoming" but **not** under a "2027" button. It only
moves there after it has happened. If that's intended, ignore this item.

**Fix:** in `getFilteredEvents`, compare year filters with `String(event.year)` directly.

### 16. Two buttons probably point to the wrong place (please confirm)

**Where:** `index.html:588` ("Κάνε αίτηση / Apply now") and `index.html:761` ("Βρες μέντορα / Find a mentor")

**What happens:** both buttons scroll to the general contact form. The steps above "Apply now" say "Fill out the
registration form", and the FAQ links to dedicated Google Forms for membership
(`https://forms.gle/YNcwYKvhHa4TzTHt7`) and mentoring requests (`https://forms.gle/YnKDfRbUb6g6W67u7`). The
"Become a mentor" button next to them already links to its Google Form.

**Fix:** if these Google Forms are the right ones, link the buttons to them with `target="_blank" rel="noopener"`.
