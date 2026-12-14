/* ============================================
   Δίκτυο Κ — Main JavaScript
   ============================================ */

(function () {
    'use strict';

    // ==========================================
    // Language Toggle
    // ==========================================

    const langToggle = document.getElementById('langToggle');
    const langButtons = langToggle.querySelectorAll('[data-lang-btn]');

    // Stop embedded videos (YouTube / Google Drive) by reloading their iframes
    function stopVideos(root) {
        root.querySelectorAll('iframe').forEach(frame => {
            frame.src = frame.src;
        });
    }

    function setLanguage(lang) {
        // The other language's news videos are only hidden, so stop them before switching
        const newsContent = document.querySelector('.news-content');
        if (newsContent) stopVideos(newsContent);
        document.body.classList.toggle('lang-en', lang === 'en');
        document.documentElement.lang = lang === 'en' ? 'en' : 'el';
        langButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.langBtn === lang);
        });
        localStorage.setItem('diktyok-lang', lang);
    }

    langButtons.forEach(btn => {
        btn.addEventListener('click', () => setLanguage(btn.dataset.langBtn));
    });

    // Restore saved language
    const savedLang = localStorage.getItem('diktyok-lang');
    if (savedLang) setLanguage(savedLang);

    // ==========================================
    // Navigation — scroll effect
    // ==========================================

    const nav = document.getElementById('nav');

    function onScroll() {
        const scrolled = window.scrollY > 60;
        nav.classList.toggle('scrolled', scrolled);
        // The upcoming-event banner slides away at the same moment (see .event-banner in the CSS)
        document.body.classList.toggle('page-scrolled', scrolled);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // ==========================================
    // Mobile menu
    // ==========================================

    const hamburger = document.getElementById('hamburger');
    const navLinks = document.getElementById('navLinks');

    hamburger.addEventListener('click', () => {
        hamburger.classList.toggle('active');
        navLinks.classList.toggle('open');
        document.body.style.overflow = navLinks.classList.contains('open') ? 'hidden' : '';
    });

    function closeMenu() {
        hamburger.classList.remove('active');
        navLinks.classList.remove('open');
        document.body.style.overflow = '';
    }

    // Close menu on link click (the logo stays clickable above the open menu too)
    navLinks.querySelectorAll('.nav__link').forEach(link => {
        link.addEventListener('click', closeMenu);
    });
    document.querySelector('.nav__logo').addEventListener('click', () => {
        if (navLinks.classList.contains('open')) closeMenu();
    });

    // ==========================================
    // Scroll reveal animations
    // ==========================================

    const revealElements = document.querySelectorAll('.reveal');

    const revealObserver = new IntersectionObserver(
        (entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    revealObserver.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );

    revealElements.forEach(el => revealObserver.observe(el));

    // After "Show more": scroll gently so the first newly added card is fully in view,
    // without pushing it above the menu (keeps the earlier cards in sight where possible)
    function scrollToNewCard(card) {
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const navHeight = document.getElementById('nav').offsetHeight;
        const toShowBottom = rect.bottom - window.innerHeight + 24;   // bottom of the card on screen
        const toTopUnderNav = rect.top - navHeight - 16;              // top of the card just under the menu
        const by = Math.min(toShowBottom, toTopUnderNav);
        if (by > 0) window.scrollBy({ top: by, behavior: 'smooth' });
    }

    // ==========================================
    // Animated counters
    // ==========================================

    const counters = document.querySelectorAll('[data-count]');

    const counterObserver = new IntersectionObserver(
        (entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    animateCounter(entry.target);
                    counterObserver.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.5 }
    );

    counters.forEach(el => counterObserver.observe(el));

    function animateCounter(el) {
        const target = parseInt(el.dataset.count, 10);
        const duration = 2000;
        const start = performance.now();

        function update(now) {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            // Ease out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            el.textContent = Math.round(target * eased);
            if (progress < 1) requestAnimationFrame(update);
        }

        requestAnimationFrame(update);
    }

    // ==========================================
    // About tabs
    // ==========================================

    const tabs = document.querySelectorAll('.about__tab');
    const panels = document.querySelectorAll('.about__panel');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.tab;

            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            panels.forEach(p => {
                // Leaving a panel with a video (e.g. Videos tab) → stop it by reloading the player
                if (p.classList.contains('active') && p.id !== `panel-${target}`) {
                    p.querySelectorAll('iframe').forEach(f => { f.src = f.src; });
                }
                p.classList.remove('active');
                if (p.id === `panel-${target}`) {
                    p.classList.add('active');
                    // Re-trigger reveal animations within the panel
                    p.querySelectorAll('.reveal').forEach(el => {
                        el.classList.remove('visible');
                        setTimeout(() => el.classList.add('visible'), 50);
                    });
                }
            });
        });
    });

    // ==========================================
    // FAQ accordion
    // ==========================================

    document.querySelectorAll('.faq-item__question').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = btn.parentElement;
            const isOpen = item.classList.contains('open');

            // Close all
            document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));

            // Toggle current
            if (!isOpen) item.classList.add('open');
        });
    });

    // ==========================================
    // Events - Load and render dynamically
    // ==========================================

    // NOTE: fetch() calls to local files will fail when opening via file://
    // Use a local dev server (e.g., python -m http.server, VS Code Live Server) during development
    // This is not an issue once deployed to a real web host

    const eventsContainer = document.querySelector('.events__grid');
    const filters = document.querySelectorAll('.events__filter');
    let allEvents = [];

    // Pagination constants
    // Multiples of 3 so the card grid (3 per row) has no half-empty rows
    const INITIAL_EVENTS_COUNT = 6;
    const EVENTS_PER_LOAD = 6;

    // Pagination state
    let visibleEventsCount = INITIAL_EVENTS_COUNT;
    let currentFilter = 'all';

    // Month names for display
    const monthNames = {
        gr: ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μάι', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ'],
        en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    };

    // Helper to get current language
    function getCurrentLang() {
        return document.body.classList.contains('lang-en') ? 'en' : 'gr';
    }

    // "YYYY-MM-DD" → Date at local midnight. new Date("YYYY-MM-DD") would be UTC midnight,
    // which shows the previous day for visitors west of Greenwich (e.g. the Americas).
    // "YYYY-MM" (day not announced yet) → the last day of that month, so the event
    // stays "upcoming" until the month is over.
    function parseEventDate(str) {
        const [y, m, d] = String(str).split('-').map(Number);
        return d ? new Date(y, m - 1, d) : new Date(y, m, 0);
    }

    // True when the event date is only "YYYY-MM" (exact day not announced yet)
    function isDateTBA(event) {
        return String(event.date).split('-').length < 3;
    }

    // Helper to create date display HTML
    function createDateHTML(event) {
        const date = parseEventDate(event.date);
        const day = date.getDate();
        const monthIndex = date.getMonth();
        const year = date.getFullYear();

        // Day not known yet: show "TBD" instead of the day
        const dayHtml = isDateTBA(event)
            ? '<span class="event-card__day event-card__day--tbd">TBD</span>'
            : `<span class="event-card__day">${day}</span>`;

        return `
            <div class="event-card__date">
                ${dayHtml}
                <span class="event-card__month">
                    <span data-lang="gr">${monthNames.gr[monthIndex]}</span>
                    <span data-lang="en">${monthNames.en[monthIndex]}</span>
                </span>
                <span class="event-card__year">${year}</span>
            </div>
        `;
    }

    // Helper to create location HTML
    function createLocationHTML(event) {
        if (!event.location && !event.mapsUrl) return '';

        const locationText = event.location ? `
            <span data-lang="gr">${event.location.gr || ''}</span>
            <span data-lang="en">${event.location.en || ''}</span>
        ` : 'Koufalia, Thessaloniki';

        const mapsUrl = event.mapsUrl || 'https://maps.google.com/?q=Koufalia,+Thessaloniki,+Greece';

        return `
            <a href="${mapsUrl}" target="_blank" rel="noopener" class="event-card__location">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>
                ${locationText}
            </a>
        `;
    }

    function createDateTBAHTML(event) {
        if (!isDateTBA(event) || !isUpcoming(event)) return '';
        return `
            <span class="event-card__location event-card__date-tba">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                <span data-lang="gr">Η ημερομηνία θα ανακοινωθεί σύντομα</span>
                <span data-lang="en">Date to be announced</span>
            </span>
        `;
    }

    function createOnlineLinkHTML(event) {
        if (!event.onlineLink || isUpcoming(event) === false) return '';
        return `
            <a href="${event.onlineLink}" target="_blank" rel="noopener" class="event-card__location event-card__online-link">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                <span data-lang="gr">Παρακολουθήστε και διαδικτυακά</span>
                <span data-lang="en">Online access available</span>
            </a>
        `;
    }

    // Helper to determine if event is upcoming
    function isUpcoming(event) {
        const eventDate = parseEventDate(event.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return eventDate >= today;
    }

    // Get filtered events based on current filter
    function getFilteredEvents(filter) {
        return allEvents.filter(event => {
            if (filter === 'all') return true;
            if (filter === 'upcoming') return isUpcoming(event);
            // Year filters include that year's upcoming events too
            return String(event.year) === filter;
        });
    }

    // Update pagination button visibility
    function updatePaginationButtons() {
        const filteredEvents = getFilteredEvents(currentFilter);
        const showMoreBtn = document.getElementById('showMoreEvents');
        const showLessBtn = document.getElementById('showLessEvents');

        if (!showMoreBtn || !showLessBtn) return;

        const totalEvents = filteredEvents.length;

        // Rule: If INITIAL_EVENTS_COUNT or fewer events total, show neither button
        if (totalEvents <= INITIAL_EVENTS_COUNT) {
            showMoreBtn.style.display = 'none';
            showLessBtn.style.display = 'none';
            return;
        }

        // Rule: Show "Show More" if visible count < total
        if (visibleEventsCount < totalEvents) {
            showMoreBtn.style.display = 'flex';
        } else {
            showMoreBtn.style.display = 'none';
        }

        // Rule: Show "Show Less" if visible count > initial count
        if (visibleEventsCount > INITIAL_EVENTS_COUNT) {
            showLessBtn.style.display = 'flex';
        } else {
            showLessBtn.style.display = 'none';
        }
    }

    // Render visible events with pagination
    function renderVisibleEvents() {
        const filteredEvents = getFilteredEvents(currentFilter);
        const visibleEvents = filteredEvents.slice(0, visibleEventsCount);

        // Clear and re-render only the visible slice
        if (!eventsContainer) return;

        eventsContainer.innerHTML = '';

        visibleEvents.forEach(event => {
            const cardHtml = renderEventCard(event);
            eventsContainer.insertAdjacentHTML('beforeend', cardHtml);
        });

        // Re-apply reveal animations
        const newCards = eventsContainer.querySelectorAll('.event-card');
        newCards.forEach(card => {
            revealObserver.observe(card);
        });

        // Update button visibility
        updatePaginationButtons();
    }

    // Render a single event card: photo on top (with the date on it), details below.
    // The whole card opens the event; links inside it (location, online) work on their own.
    function renderEventCard(event) {
        const isUpcomingEvent = isUpcoming(event);
        const yearDisplay = isUpcomingEvent ? 'upcoming' : String(event.year);

        // Card photo: cardImage (a photo picked from the gallery) if set, else the thumb.
        // No photo yet → a tinted panel with the logo
        const cardImage = event.cardImage || event.thumb;
        const mediaHtml = cardImage
            ? `<img class="event-card__img" src="${encodeURI(`assets/events/${event.path}/${cardImage}`)}" alt="" loading="lazy">`
            : `<div class="event-card__img event-card__img--empty"><img src="assets/logo.png" alt=""></div>`;

        const upcomingTag = isUpcomingEvent ? `
            <span class="event-card__tag upcoming">
                <span data-lang="gr">Επερχόμενη</span>
                <span data-lang="en">Upcoming</span>
            </span>
        ` : '';

        return `
            <article class="event-card reveal" tabindex="0" role="button"
                 data-year="${yearDisplay}"
                 data-event-id="${event.id}">
                <div class="event-card__media">
                    ${mediaHtml}
                    ${createDateHTML(event)}
                    ${upcomingTag}
                </div>
                <div class="event-card__info">
                    <h3>
                        <span data-lang="gr">${event.title.gr}</span>
                        <span data-lang="en">${event.title.en}</span>
                    </h3>
                    ${createDateTBAHTML(event)}
                    ${createLocationHTML(event)}
                    ${createOnlineLinkHTML(event)}
                    <div class="event-card__more">
                        <span data-lang="gr">Διαβάστε περισσότερα</span>
                        <span data-lang="en">Read more</span>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                    </div>
                </div>
            </article>
        `;
    }

    // ==========================================
    // Upcoming event notice: banner at the top of the page + "live" dot next to "Events" in the menu
    // ==========================================

    const BANNER_DISMISSED_KEY = 'diktyok-banner-dismissed';
    const weekdayNames = {
        gr: ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'],
        en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    };

    // "Τετ 30 Δεκ" / "Wed 30 Dec"; day not announced yet → "Δεκέμβριος · ημερομηνία σύντομα"
    function bannerDateText(event, lang) {
        const date = parseEventDate(event.date);
        if (isDateTBA(event)) {
            const soon = lang === 'en' ? 'date to be announced' : 'ημερομηνία σύντομα';
            return `${monthNamesFull[lang][date.getMonth()]} · ${soon}`;
        }
        return `${weekdayNames[lang][date.getDay()]} ${date.getDate()} ${monthNames[lang][date.getMonth()]}`;
    }

    // Keeps the fixed menu just below the banner while the page is at the top
    function updateBannerOffset() {
        const banner = document.getElementById('eventBanner');
        const shown = banner && !banner.hidden;
        document.body.classList.toggle('has-banner', shown);
        document.documentElement.style.setProperty('--banner-h', shown ? `${banner.offsetHeight}px` : '0px');
    }

    function showUpcomingEventNotice() {
        // allEvents is sorted newest first, so the last upcoming one is the nearest
        const upcoming = allEvents.filter(isUpcoming);
        if (!upcoming.length) return;
        const next = upcoming[upcoming.length - 1];

        // Pulsing dot next to "Events" in the menu
        const liveDot = document.getElementById('eventsLive');
        if (liveDot) liveDot.hidden = false;

        // Banner, unless the visitor already closed it for this event
        const banner = document.getElementById('eventBanner');
        const link = document.getElementById('eventBannerLink');
        const close = document.getElementById('eventBannerClose');
        if (!banner || localStorage.getItem(BANNER_DISMISSED_KEY) === next.id) return;

        link.innerHTML = `
            <svg class="event-banner__icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
            <span class="event-banner__label">
                <span data-lang="gr">Επόμενη εκδήλωση:</span>
                <span data-lang="en">Next event:</span>
            </span>
            <strong class="event-banner__date">
                <span data-lang="gr">${bannerDateText(next, 'gr')}</span>
                <span data-lang="en">${bannerDateText(next, 'en')}</span>
            </strong>
            <span class="event-banner__title">
                <span data-lang="gr">${next.title.gr}</span>
                <span data-lang="en">${next.title.en}</span>
            </span>
            <span class="event-banner__cta">
                <span data-lang="gr">Δείτε περισσότερα</span>
                <span data-lang="en">Learn more</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </span>
        `;
        link.addEventListener('click', () => openEventModal(next.id));
        close.addEventListener('click', () => {
            banner.hidden = true;
            localStorage.setItem(BANNER_DISMISSED_KEY, next.id);
            updateBannerOffset();
        });

        banner.hidden = false;
        updateBannerOffset();
        // Height changes with screen width and language (the text may wrap)
        new ResizeObserver(updateBannerOffset).observe(banner);
    }

    // Load all events from JSON files
    async function loadEvents() {
        try {
            // Fetch the index of event paths
            const indexResponse = await fetch('assets/events/index.json');
            if (!indexResponse.ok) {
                console.error('Failed to load events index:', indexResponse.status);
                return;
            }
            const eventPaths = await indexResponse.json();

            // Fetch all event.json files in parallel
            const eventPromises = eventPaths.map(async (path) => {
                try {
                    const eventResponse = await fetch(`assets/events/${path}/event.json`);
                    if (!eventResponse.ok) {
                        console.error(`Failed to load event at ${path}:`, eventResponse.status);
                        return null;
                    }
                    const eventData = await eventResponse.json();
                    return {
                        path: path,
                        eventData: eventData
                    };
                } catch (error) {
                    console.error(`Error loading event ${path}:`, error);
                    return null;
                }
            });

            const eventResults = await Promise.all(eventPromises);

            // Filter out nulls (failed fetches) and build events array
            const events = eventResults
                .filter(result => result !== null)
                .map(result => {
                    const { path, eventData } = result;
                    return {
                        id: eventData.id,
                        path: path,
                        title: eventData.title,
                        date: eventData.date,
                        year: eventData.year,
                        thumb: eventData.thumb,
                        cardImage: eventData.cardImage,
                        gallery: eventData.gallery || [],
                        contentHtml: null, // Will be loaded on demand
                        contentFile: eventData.contentFile,
                        location: eventData.location,
                        mapsUrl: eventData.mapsUrl,
                        onlineLink: eventData.onlineLink
                    };
                });

            // Sort by date descending (most recent first)
            events.sort((a, b) => parseEventDate(b.date) - parseEventDate(a.date));

            allEvents = events;
            currentFilter = 'all';
            visibleEventsCount = INITIAL_EVENTS_COUNT;
            renderVisibleEvents();
            setupEventListeners();
            showUpcomingEventNotice();

        } catch (error) {
            console.error('Failed to load events:', error);
        }
    }

    // Set up event listeners after rendering
    function setupEventListeners() {
        // Filter functionality
        filters.forEach(filter => {
            filter.addEventListener('click', () => {
                const target = filter.dataset.filter;

                // Update active filter state
                filters.forEach(f => f.classList.remove('active'));
                filter.classList.add('active');

                // Reset pagination when filter changes
                currentFilter = target;
                visibleEventsCount = INITIAL_EVENTS_COUNT;

                // Re-render with new filter
                renderVisibleEvents();
            });
        });

        // Click anywhere on a card opens the event (links inside the card keep working)
        eventsContainer.addEventListener('click', (e) => {
            if (e.target.closest('a')) return;
            const card = e.target.closest('.event-card');
            if (card) openModal(card);
        });

        // Keyboard: Enter / Space on a focused card opens the event
        eventsContainer.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            if (!e.target.classList.contains('event-card')) return;
            e.preventDefault();
            openModal(e.target);
        });

        // Posters and square photos: show them whole (on a blurred copy of themselves)
        // instead of cropping them to the card's wide frame
        eventsContainer.addEventListener('load', (e) => {
            const img = e.target;
            if (!img.classList || !img.classList.contains('event-card__img')) return;
            if (img.naturalWidth / img.naturalHeight < 1.5) {
                const media = img.parentElement;
                media.classList.add('event-card__media--poster');
                media.style.setProperty('--poster-bg', `url("${img.src}")`);
            }
        }, true);

        // Show More button: add only the next cards (the ones already shown stay as they are),
        // then scroll down to them
        const showMoreBtn = document.getElementById('showMoreEvents');
        if (showMoreBtn) {
            showMoreBtn.addEventListener('click', () => {
                const filteredEvents = getFilteredEvents(currentFilter);
                const from = visibleEventsCount;
                visibleEventsCount = Math.min(
                    visibleEventsCount + EVENTS_PER_LOAD,
                    filteredEvents.length
                );
                const html = filteredEvents.slice(from, visibleEventsCount).map(renderEventCard).join('');
                eventsContainer.insertAdjacentHTML('beforeend', html);
                const added = Array.from(eventsContainer.querySelectorAll('.event-card')).slice(from);
                added.forEach(card => revealObserver.observe(card));
                updatePaginationButtons();
                scrollToNewCard(added[0]);
            });
        }

        // Show Less button
        const showLessBtn = document.getElementById('showLessEvents');
        if (showLessBtn) {
            showLessBtn.addEventListener('click', () => {
                visibleEventsCount = INITIAL_EVENTS_COUNT;
                renderVisibleEvents();

                // Optional: scroll to top of events section
                const eventsSection = document.getElementById('events');
                if (eventsSection) {
                    const offset = nav.offsetHeight + 20;
                    const top = eventsSection.getBoundingClientRect().top + window.scrollY - offset;
                    window.scrollTo({ top, behavior: 'smooth' });
                }
            });
        }
    }

    // Event Modal
    // ==========================================

    const eventModal = document.getElementById('eventModal');
    const modalClose = document.getElementById('modalClose');
    const modalOverlay = document.getElementById('modalOverlay');
    const modalContainer = document.querySelector('.modal__container');
    const modalDate = document.getElementById('modalDate');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');
    const modalGallery = document.getElementById('modalGallery');
    const galleryGrid = document.getElementById('galleryGrid');
    const galleryLoadMore = document.getElementById('galleryLoadMore');
    const galleryLoadMoreWrap = galleryLoadMore.parentElement;
    const GALLERY_BATCH_SIZE = 9;
    let galleryRenderedCount = 0;
    const modalHeaderImg = document.getElementById('modalHeaderImg');
    let openEventId = null;        // id of the event shown in the modal (null when closed)
    let eventModalTrigger = null;  // element to give focus back to when the modal closes

    function openModal(card) {
        openEventModal(card.dataset.eventId);
    }

    // Enter / Space on an element with role="button" (gallery photos, card image)
    function onKeyActivate(el, handler) {
        el.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            handler();
        });
    }

    // Also used by the News section to open a related event
    function openEventModal(eventId) {
        // Reset scroll position to top
        modalContainer.scrollTop = 0;

        const event = allEvents.find(e => e.id === eventId);

        if (!event) {
            console.error('Event not found:', eventId);
            return;
        }

        openEventId = event.id;

        // Create date HTML
        const date = parseEventDate(event.date);
        const day = date.getDate();
        const monthIndex = date.getMonth();
        const year = date.getFullYear();
        const lang = getCurrentLang();
        const monthName = lang === 'en' ? monthNames.en[monthIndex] : monthNames.gr[monthIndex];

        const dateHtml = `
            <span class="event-card__day">${isDateTBA(event) ? 'TBD' : day}</span>
            <span class="event-card__month">${monthName}</span>
            <span class="event-card__year">${year}</span>
        `;

        modalDate.innerHTML = dateHtml;
        modalTitle.innerHTML = lang === 'en' ? event.title.en : event.title.gr;

        // Set loading state for description
        modalBody.innerHTML = `
            <p>
                <span data-lang="gr">Φόρτωση περιγραφής...</span>
                <span data-lang="en">Loading description...</span>
            </p>
        `;

        // Load content on demand if not already cached
        async function loadContent() {
            if (event.contentHtml) {
                modalBody.innerHTML = event.contentHtml;
                return;
            }

            if (!event.contentFile) {
                modalBody.innerHTML = '';
                return;
            }

            // The visitor may have closed this event or opened another one while the file was
            // downloading; only show the content if this event is still the one in the modal.
            const stillOpen = () => openEventId === event.id;

            try {
                const contentResponse = await fetch(`assets/events/${event.path}/${event.contentFile}`);
                if (contentResponse.ok) {
                    event.contentHtml = await contentResponse.text();
                    if (stillOpen()) modalBody.innerHTML = event.contentHtml;
                } else {
                    console.error(`Failed to load content for ${event.id}:`, contentResponse.status);
                    if (stillOpen()) modalBody.innerHTML = '';
                }
            } catch (error) {
                console.error(`Error loading content for ${event.id}:`, error);
                if (stillOpen()) modalBody.innerHTML = '';
            }
        }

        loadContent();

        // Load Thumbnail
        modalHeaderImg.innerHTML = '';
        if (event.thumb) {
            const thumbImg = document.createElement('img');
            const thumbPath = `assets/events/${event.path}/${event.thumb}`;
            thumbImg.src = encodeURI(thumbPath);
            thumbImg.alt = 'Event thumbnail';
            thumbImg.style.cursor = 'pointer';
            thumbImg.tabIndex = 0;
            thumbImg.setAttribute('role', 'button');

            // Clicking the thumbnail opens it on its own in the lightbox
            // (with its own one-image list, so the gallery's list is left untouched)
            const openThumb = () => openLightbox(0, [encodeURI(thumbPath)]);
            thumbImg.addEventListener('click', openThumb);
            onKeyActivate(thumbImg, openThumb);

            modalHeaderImg.appendChild(thumbImg);
            modalHeaderImg.style.display = 'block';
        } else {
            modalHeaderImg.style.display = 'none';
        }

        // Load Gallery
        loadGalleryFromEvent(event);

        eventModal.classList.add('open');
        document.body.style.overflow = 'hidden';

        // Move keyboard focus into the modal (and give it back on close)
        eventModalTrigger = document.activeElement;
        modalClose.focus({ preventScroll: true });
    }

    // Helper to set object-position for portrait images
    function applyPortraitObjectPosition(img) {
        if (img.naturalHeight > img.naturalWidth) {
            img.style.objectPosition = 'center 20%';
        }
    }

    // Helper to handle gallery image load (fade-in + remove skeleton)
    function handleGalleryImageLoad(item, img) {
        applyPortraitObjectPosition(img);
        item.classList.remove('gallery__item--loading');
    }

    function loadGalleryFromEvent(event) {
        if (!event.gallery || event.gallery.length === 0) {
            modalGallery.style.display = 'none';
            return;
        }

        const galleryPath = `assets/events/${event.path}/`;

        galleryGrid.innerHTML = '';
        // Keep the full list so the lightbox can navigate all photos,
        // even those not yet rendered in the grid.
        currentGalleryImages = event.gallery.map(imgPath => encodeURI(`${galleryPath}${imgPath}`));
        galleryRenderedCount = 0;

        renderNextGalleryBatch();
        modalGallery.style.display = 'block';
    }

    function renderNextGalleryBatch() {
        const end = Math.min(galleryRenderedCount + GALLERY_BATCH_SIZE, currentGalleryImages.length);

        for (let index = galleryRenderedCount; index < end; index++) {
            const imgSrc = currentGalleryImages[index];

            const item = document.createElement('div');
            item.className = 'gallery__item gallery__item--loading';

            const img = document.createElement('img');
            img.src = imgSrc;
            img.className = 'gallery__img';
            img.loading = 'lazy';
            img.alt = 'Event photo';

            // Handle cached images (complete before load listener attached)
            if (img.complete) {
                handleGalleryImageLoad(item, img);
            } else {
                img.addEventListener('load', () => handleGalleryImageLoad(item, img));
            }

            item.appendChild(img);

            item.tabIndex = 0;
            item.setAttribute('role', 'button');
            const openPhoto = () => openLightbox(index, currentGalleryImages);
            item.addEventListener('click', openPhoto);
            onKeyActivate(item, openPhoto);

            galleryGrid.appendChild(item);
        }

        galleryRenderedCount = end;
        galleryLoadMoreWrap.hidden = galleryRenderedCount >= currentGalleryImages.length;
    }

    galleryLoadMore.addEventListener('click', renderNextGalleryBatch);

    function closeModal() {
        openEventId = null;
        eventModal.classList.remove('open');
        document.body.style.overflow = '';
        if (eventModalTrigger && document.contains(eventModalTrigger)) {
            eventModalTrigger.focus({ preventScroll: true });
        }
        eventModalTrigger = null;
    }

    modalClose.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', closeModal);

    function checkImageExists(url) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(true);
            img.onerror = () => resolve(false);
            img.src = url;
        });
    }

    // ==========================================
    // News - Load and render dynamically
    // ==========================================
    // Data lives in assets/news/{year}/{item-id}/ (news.json + content.html),
    // listed in assets/news/index.json. Same pattern as the Events system.

    const newsContainer = document.querySelector('.news__grid');
    const showMoreNewsBtn = document.getElementById('showMoreNews');
    const showLessNewsBtn = document.getElementById('showLessNews');
    const newsModal = document.getElementById('newsModal');
    const newsModalContainer = document.getElementById('newsModalContainer');
    const newsModalMeta = document.getElementById('newsModalMeta');
    const newsModalTitle = document.getElementById('newsModalTitle');
    const newsModalBody = document.getElementById('newsModalBody');
    const newsModalFooter = document.getElementById('newsModalFooter');

    const INITIAL_NEWS_COUNT = 3;
    const NEWS_PER_LOAD = 3;
    let allNews = [];
    let visibleNewsCount = INITIAL_NEWS_COUNT;
    let openNewsId = null;

    const monthNamesFull = {
        gr: ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος',
             'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'],
        en: ['January', 'February', 'March', 'April', 'May', 'June',
             'July', 'August', 'September', 'October', 'November', 'December']
    };

    const newsTypeLabels = {
        newsletter: { gr: 'Ενημερωτικό Δελτίο', en: 'Newsletter' },
        announcement: { gr: 'Ανακοίνωση', en: 'Announcement' }
    };

    // "2025-07" → "Ιούλιος 2025" / "July 2025"; "2025-07-15" → "15 Ιουλ 2025" / "15 Jul 2025"
    function formatNewsDate(dateStr, lang) {
        const [year, month, day] = String(dateStr).split('-').map(Number);
        if (!year || !month) return String(dateStr || '');
        if (!day) return `${monthNamesFull[lang][month - 1]} ${year}`;
        return `${day} ${monthNames[lang][month - 1]} ${year}`;
    }

    function newsDateHTML(item) {
        return `
            <span data-lang="gr">${formatNewsDate(item.date, 'gr')}</span>
            <span data-lang="en">${formatNewsDate(item.date, 'en')}</span>
        `;
    }

    function newsTypeHTML(item) {
        const label = newsTypeLabels[item.type];
        if (!label) return '';
        return `
            <span class="news-card__type news-card__type--${item.type}">
                <span data-lang="gr">${label.gr}</span>
                <span data-lang="en">${label.en}</span>
            </span>
        `;
    }

    function renderNewsCard(item) {
        const thumbHtml = item.thumb
            ? `<img class="news-card__img" src="${encodeURI(`assets/news/${item.path}/${item.thumb}`)}" alt="" loading="lazy">`
            : `<div class="news-card__img news-card__img--empty"></div>`;

        return `
            <article class="news-card reveal" data-news-id="${item.id}" tabindex="0" role="button">
                ${thumbHtml}
                <div class="news-card__content">
                    <div class="news-card__meta">
                        ${newsTypeHTML(item)}
                        <span class="news-card__date">${newsDateHTML(item)}</span>
                    </div>
                    <h3>
                        <span data-lang="gr">${item.title.gr}</span>
                        <span data-lang="en">${item.title.en}</span>
                    </h3>
                    ${item.summary ? `
                    <p>
                        <span data-lang="gr">${item.summary.gr}</span>
                        <span data-lang="en">${item.summary.en}</span>
                    </p>` : ''}
                    <div class="event-card__more">
                        <span data-lang="gr">Διαβάστε περισσότερα</span>
                        <span data-lang="en">Read more</span>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                    </div>
                </div>
            </article>
        `;
    }

    function renderVisibleNews() {
        newsContainer.innerHTML = allNews
            .slice(0, visibleNewsCount)
            .map(renderNewsCard)
            .join('');

        newsContainer.querySelectorAll('.news-card').forEach(card => revealObserver.observe(card));
        updateNewsButtons();
    }

    function updateNewsButtons() {
        const total = allNews.length;
        showMoreNewsBtn.style.display = visibleNewsCount < total ? 'flex' : 'none';
        showLessNewsBtn.style.display =
            total > INITIAL_NEWS_COUNT && visibleNewsCount > INITIAL_NEWS_COUNT ? 'flex' : 'none';
    }

    async function loadNews() {
        try {
            const indexResponse = await fetch('assets/news/index.json');
            if (!indexResponse.ok) {
                console.error('Failed to load news index:', indexResponse.status);
                return;
            }
            const newsPaths = await indexResponse.json();

            const results = await Promise.all(newsPaths.map(async (path) => {
                try {
                    const response = await fetch(`assets/news/${path}/news.json`);
                    if (!response.ok) {
                        console.error(`Failed to load news item at ${path}:`, response.status);
                        return null;
                    }
                    const data = await response.json();
                    return { ...data, path, contentHtml: null };
                } catch (error) {
                    console.error(`Error loading news item ${path}:`, error);
                    return null;
                }
            }));

            allNews = results.filter(Boolean);
            if (allNews.length === 0) return; // keep the "Coming soon" placeholder

            // Newest first. Dates are "YYYY-MM" or "YYYY-MM-DD", so string order works.
            allNews.sort((a, b) => String(b.date).localeCompare(String(a.date)));

            visibleNewsCount = INITIAL_NEWS_COUNT;
            renderVisibleNews();
        } catch (error) {
            console.error('Failed to load news:', error);
        }
    }

    // Make relative src/href in a news item's content point into its folder
    function resolveNewsPaths(root, basePath) {
        const isRelative = (url) => url && !/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(url);
        root.querySelectorAll('img[src]').forEach(img => {
            const src = img.getAttribute('src');
            if (isRelative(src)) img.setAttribute('src', encodeURI(`${basePath}/`) + src);
        });
        root.querySelectorAll('a[href]').forEach(a => {
            const href = a.getAttribute('href');
            if (isRelative(href)) a.setAttribute('href', encodeURI(`${basePath}/`) + href);
        });
    }

    function renderNewsFooter(item) {
        const related = (item.relatedEvents || [])
            .map(path => allEvents.find(e => e.path === path))
            .filter(Boolean);

        let html = '';

        if (related.length > 0) {
            html += `
                <div class="news-modal__related">
                    <h4>
                        <span data-lang="gr">${related.length > 1 ? 'Σχετικές εκδηλώσεις' : 'Σχετική εκδήλωση'}</span>
                        <span data-lang="en">${related.length > 1 ? 'Related events' : 'Related event'}</span>
                    </h4>
                    <div class="news-modal__related-list">
                        ${related.map(event => `
                            <button type="button" class="btn btn--outline btn--small" data-related-event="${event.id}">
                                <span data-lang="gr">${event.title.gr}</span>
                                <span data-lang="en">${event.title.en}</span>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        if (item.mailchimpUrl) {
            html += `
                <a href="${item.mailchimpUrl}" target="_blank" rel="noopener" class="news-modal__original">
                    <span data-lang="gr">Δείτε το πρωτότυπο ενημερωτικό δελτίο</span>
                    <span data-lang="en">View the original newsletter (in Greek)</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/></svg>
                </a>
            `;
        }

        newsModalFooter.innerHTML = html;
        newsModalFooter.style.display = html ? 'block' : 'none';
    }

    async function openNewsModal(newsId) {
        const item = allNews.find(n => n.id === newsId);
        if (!item) return;

        openNewsId = item.id;
        newsModalContainer.scrollTop = 0;
        newsModalMeta.innerHTML = `
            <span data-lang="gr">${newsTypeLabels[item.type] ? newsTypeLabels[item.type].gr + ' · ' : ''}${formatNewsDate(item.date, 'gr')}</span>
            <span data-lang="en">${newsTypeLabels[item.type] ? newsTypeLabels[item.type].en + ' · ' : ''}${formatNewsDate(item.date, 'en')}</span>
        `;
        newsModalTitle.innerHTML = `
            <span data-lang="gr">${item.title.gr}</span>
            <span data-lang="en">${item.title.en}</span>
        `;
        newsModalBody.innerHTML = `
            <p>
                <span data-lang="gr">Φόρτωση...</span>
                <span data-lang="en">Loading...</span>
            </p>
        `;
        renderNewsFooter(item);

        newsModal.classList.add('open');
        document.body.style.overflow = 'hidden';

        if (item.contentHtml === null && item.contentFile) {
            try {
                const response = await fetch(`assets/news/${item.path}/${item.contentFile}`);
                if (!response.ok) throw new Error(response.status);
                const template = document.createElement('template');
                template.innerHTML = await response.text();
                resolveNewsPaths(template.content, `assets/news/${item.path}`);
                const wrapper = document.createElement('div');
                wrapper.appendChild(template.content);
                item.contentHtml = wrapper.innerHTML;
            } catch (error) {
                console.error(`Failed to load content for ${item.id}:`, error);
                item.contentHtml = '';
            }
        }

        // Only render if this item is still the one being shown
        if (newsModal.classList.contains('open') && openNewsId === item.id) {
            newsModalBody.innerHTML = item.contentHtml || '';
        }
    }

    function closeNewsModal() {
        openNewsId = null;
        stopVideos(newsModalBody);
        newsModal.classList.remove('open');
        document.body.style.overflow = '';
    }

    function scrollToSection(target) {
        const offset = nav.offsetHeight + 20;
        const top = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
    }

    if (newsContainer && newsModal) {
        newsContainer.addEventListener('click', (e) => {
            const card = e.target.closest('.news-card');
            if (card) openNewsModal(card.dataset.newsId);
        });

        newsContainer.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            const card = e.target.closest('.news-card');
            if (card) {
                e.preventDefault();
                openNewsModal(card.dataset.newsId);
            }
        });

        // Show more: add only the next cards, then scroll down to them
        showMoreNewsBtn.addEventListener('click', () => {
            const from = visibleNewsCount;
            visibleNewsCount = Math.min(visibleNewsCount + NEWS_PER_LOAD, allNews.length);
            newsContainer.insertAdjacentHTML('beforeend',
                allNews.slice(from, visibleNewsCount).map(renderNewsCard).join(''));
            const added = Array.from(newsContainer.querySelectorAll('.news-card')).slice(from);
            added.forEach(card => revealObserver.observe(card));
            updateNewsButtons();
            scrollToNewCard(added[0]);
        });

        showLessNewsBtn.addEventListener('click', () => {
            visibleNewsCount = INITIAL_NEWS_COUNT;
            renderVisibleNews();
            scrollToSection(document.getElementById('news'));
        });

        document.getElementById('newsModalClose').addEventListener('click', closeNewsModal);
        document.getElementById('newsModalOverlay').addEventListener('click', closeNewsModal);

        // Related event → swap the news modal for that event's modal
        newsModalFooter.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-related-event]');
            if (!btn) return;
            closeNewsModal();
            openEventModal(btn.dataset.relatedEvent);
        });

        newsModalBody.addEventListener('click', (e) => {
            // Click on a video cover image → replace it with the video player
            const cover = e.target.closest('.video-cover');
            if (cover) {
                const frame = document.createElement('iframe');
                frame.src = cover.dataset.videoSrc;
                frame.title = cover.dataset.videoTitle || '';
                frame.allow = 'autoplay; fullscreen';
                frame.allowFullscreen = true;
                cover.replaceWith(frame);
                return;
            }

            // Click on a photo → open it in the lightbox with the item's other photos
            const img = e.target.closest('img');
            if (img) {
                const images = Array.from(newsModalBody.querySelectorAll('img:not(.video-cover img)'))
                    .filter(i => i.offsetParent !== null); // only the visible language
                openLightbox(Math.max(0, images.indexOf(img)), images.map(i => i.src));
                return;
            }

            // In-page links: "#id" inside the item scrolls the modal,
            // "#section" on the page closes the modal and scrolls the page
            const link = e.target.closest('a[href^="#"]');
            if (!link) return;
            e.preventDefault();
            const id = decodeURIComponent(link.getAttribute('href').slice(1));
            if (!id) return;
            const inModal = newsModalBody.querySelector(`#${CSS.escape(id)}`);
            if (inModal) {
                inModal.scrollIntoView({ behavior: 'smooth', block: 'start' });
                return;
            }
            const section = document.getElementById(id);
            if (section) {
                closeNewsModal();
                scrollToSection(section);
            }
        });

        loadNews();
    }

    // ==========================================
    // Lightbox
    // ==========================================

    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxClose = document.getElementById('lightboxClose');
    const lightboxPrev = document.getElementById('lightboxPrev');
    const lightboxNext = document.getElementById('lightboxNext');
    const lightboxSpinner = document.getElementById('lightboxSpinner');
    let currentGalleryImages = []; // photos of the event shown in the event modal
    let lightboxImages = [];       // photos the lightbox is currently stepping through
    let currentImageIndex = 0;
    let lightboxClearTimer = null;

    // Helper to preload adjacent images
    function preloadAdjacentImages() {
        if (lightboxImages.length <= 1) return;
        const prevIndex = (currentImageIndex - 1 + lightboxImages.length) % lightboxImages.length;
        const nextIndex = (currentImageIndex + 1) % lightboxImages.length;
        new Image().src = lightboxImages[prevIndex];
        new Image().src = lightboxImages[nextIndex];
    }

    // Helper to load lightbox image with spinner
    function loadLightboxImage(src) {
        // Show spinner
        lightboxSpinner.style.display = 'block';
        lightboxImg.classList.remove('lightbox__img--loaded');

        // Check if image is already cached and is the same source
        if (lightboxImg.complete && lightboxImg.src === src) {
            lightboxSpinner.style.display = 'none';
            lightboxImg.classList.add('lightbox__img--loaded');
            return;
        }

        // Remove any existing handlers to avoid duplicates
        lightboxImg.onload = null;
        lightboxImg.onerror = null;

        lightboxImg.src = src;

        const onLoad = () => {
            lightboxSpinner.style.display = 'none';
            lightboxImg.classList.add('lightbox__img--loaded');
        };

        // If the photo can't be loaded, stop the spinner instead of spinning forever
        const onError = () => {
            lightboxSpinner.style.display = 'none';
            console.error('Could not load photo:', src);
        };

        if (lightboxImg.complete && lightboxImg.naturalWidth > 0) {
            onLoad();
        } else {
            lightboxImg.onload = onLoad;
            lightboxImg.onerror = onError;
        }
    }

    // images: the list of photo URLs to step through; index: the one to show first
    function openLightbox(index, images) {
        // A close from just before must not clear the photo we are about to show
        clearTimeout(lightboxClearTimer);

        lightboxImages = images;
        currentImageIndex = index;

        // Show navigation only if there's more than one image
        const hasMultiple = lightboxImages.length > 1;
        lightboxPrev.style.display = hasMultiple ? 'flex' : 'none';
        lightboxNext.style.display = hasMultiple ? 'flex' : 'none';

        // Load the image with spinner
        loadLightboxImage(lightboxImages[currentImageIndex]);

        // Preload adjacent images
        preloadAdjacentImages();

        lightbox.classList.add('open');
    }

    function closeLightbox() {
        lightbox.classList.remove('open');
        lightboxSpinner.style.display = 'none';
        clearTimeout(lightboxClearTimer);
        lightboxClearTimer = setTimeout(() => {
            lightboxImg.onload = null;
            lightboxImg.onerror = null;
            lightboxImg.src = '';
            lightboxImg.classList.remove('lightbox__img--loaded');
        }, 300);
    }

    function showNext() {
        currentImageIndex = (currentImageIndex + 1) % lightboxImages.length;
        loadLightboxImage(lightboxImages[currentImageIndex]);
        preloadAdjacentImages();
    }

    function showPrev() {
        currentImageIndex = (currentImageIndex - 1 + lightboxImages.length) % lightboxImages.length;
        loadLightboxImage(lightboxImages[currentImageIndex]);
        preloadAdjacentImages();
    }

    lightboxClose.addEventListener('click', closeLightbox);
    lightboxPrev.addEventListener('click', (e) => { e.stopPropagation(); showPrev(); });
    lightboxNext.addEventListener('click', (e) => { e.stopPropagation(); showNext(); });
    lightbox.addEventListener('click', closeLightbox);

    // Keyboard navigation for both Modal and Lightbox
    document.addEventListener('keydown', (e) => {
        if (lightbox.classList.contains('open')) {
            if (e.key === 'Escape') closeLightbox();
            if (e.key === 'ArrowRight') showNext();
            if (e.key === 'ArrowLeft') showPrev();
        } else if (eventModal.classList.contains('open')) {
            if (e.key === 'Escape') closeModal();
        } else if (newsModal.classList.contains('open')) {
            if (e.key === 'Escape') closeNewsModal();
        }
    });

    // ==========================================
    // Footer year
    // ==========================================

    const footerYear = document.getElementById('footerYear');
    if (footerYear) footerYear.textContent = new Date().getFullYear();

    // ==========================================
    // Contact form (basic)
    // ==========================================

    const contactForm = document.getElementById('contactForm');

    contactForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const btn = contactForm.querySelector('.btn');
        const originalHTML = btn.innerHTML;
        const formData = new FormData(contactForm);

        // Disable button while submitting.
        // The labels need no inline styles: the CSS language switch shows the right span.
        btn.disabled = true;
        btn.innerHTML = '<span data-lang="gr">Αποστολή...</span><span data-lang="en">Sending...</span>';

        fetch('/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams(formData).toString()
        })
        .then(response => {
            if (response.ok) {
                btn.innerHTML = '<span data-lang="gr">Εστάλη!</span><span data-lang="en">Sent!</span>';
                btn.style.background = '#4CAF50';
                btn.style.borderColor = '#4CAF50';
                contactForm.reset();
            } else {
                throw new Error('Form submission failed');
            }
        })
        .catch(() => {
            btn.innerHTML = '<span data-lang="gr">Σφάλμα — Δοκιμάστε ξανά</span><span data-lang="en">Error — Try again</span>';
            btn.style.background = '#e74c3c';
            btn.style.borderColor = '#e74c3c';
        })
        .finally(() => {
            setTimeout(() => {
                btn.innerHTML = originalHTML;
                btn.style.background = '';
                btn.style.borderColor = '';
                btn.disabled = false;
            }, 3000);
        });
    });

    // ==========================================
    // Smooth scroll for anchor links
    // ==========================================

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', (e) => {
            e.preventDefault();
            const target = document.querySelector(anchor.getAttribute('href'));
            if (target) {
                const offset = nav.offsetHeight + 20;
                const top = target.getBoundingClientRect().top + window.scrollY - offset;
                window.scrollTo({ top, behavior: 'smooth' });
            }
        });
    });

    // ==========================================
    // Active nav link on scroll
    // ==========================================

    const sections = document.querySelectorAll('section[id]');

    function updateActiveLink() {
        const scrollPos = window.scrollY + 150;

        sections.forEach(section => {
            const top = section.offsetTop;
            const height = section.offsetHeight;
            const id = section.getAttribute('id');
            const link = document.querySelector(`.nav__link[href="#${id}"]`);

            if (link) {
                link.classList.toggle('active', scrollPos >= top && scrollPos < top + height);
            }
        });
    }

    window.addEventListener('scroll', updateActiveLink, { passive: true });

    // ==========================================
    // 3D Globe — globe.gl
    // ==========================================

    const globeContainer = document.getElementById('globe-container');

    function initGlobe() {
        if (!globeContainer || typeof Globe === 'undefined') return;

        // Without WebGL (old devices, hardware acceleration off) Globe() throws.
        // Catch it so the rest of the page (e.g. loading the events) still runs.
        try {
            // Member locations: Koufalia + cities where members live
            const locations = [
                { name: 'Koufalia', lat: 40.78, lng: 22.57, isHome: true },
                { name: 'Athens', lat: 37.98, lng: 23.73 },
                { name: 'Thessaloniki', lat: 40.63, lng: 22.94 },
                { name: 'New York', lat: 40.71, lng: -74.01 },
                { name: 'Houston', lat: 29.76, lng: -95.37 },
                { name: 'The Hague', lat: 52.08, lng: 4.30 },
                { name: 'London', lat: 51.51, lng: -0.13 },
                { name: 'Berlin', lat: 52.52, lng: 13.41 },
                { name: 'Melbourne', lat: -37.81, lng: 144.96 },
                { name: 'Dubai', lat: 25.20, lng: 55.27 },
                { name: 'Stockholm', lat: 59.33, lng: 18.07 },
                { name: 'Paris', lat: 48.86, lng: 2.35 },
                { name: 'Toronto', lat: 43.65, lng: -79.38 },
                { name: 'Brussels', lat: 50.85, lng: 4.35 },
                { name: 'Nicosia', lat: 35.17, lng: 33.36 }
            ];

            // Generate arcs from Koufalia to each city
            const koufalia = locations[0];
            const arcsData = locations.slice(1).map(loc => ({
                startLat: koufalia.lat,
                startLng: koufalia.lng,
                endLat: loc.lat,
                endLng: loc.lng
            }));

            // Determine container size
            const containerWidth = globeContainer.offsetWidth || 380;
            const globeSize = Math.min(containerWidth, 420);

            const globe = Globe()
                .globeImageUrl('https://unpkg.com/three-globe@2.45.7/example/img/earth-day.jpg')
                .bumpImageUrl('https://unpkg.com/three-globe@2.45.7/example/img/earth-topology.png')
                .backgroundColor('rgba(0,0,0,0)')
                .width(globeSize)
                .height(globeSize)
                .showAtmosphere(false)
                // Member dots
                .pointsData(locations)
                .pointLat('lat')
                .pointLng('lng')
                .pointColor(d => d.isHome ? '#C4956A' : '#6B90C7')
                .pointAltitude(0.01)
                .pointRadius(d => d.isHome ? 0.6 : 0.35)
                // Animated arcs
                .arcsData(arcsData)
                .arcColor(() => ['#9BB8DDcc', '#C4956Acc'])
                .arcStroke(1.2)
                .arcDashLength(0.4)
                .arcDashGap(0.2)
                .arcDashAnimateTime(() => 6000 + Math.random() * 4000)
                .arcAltitudeAutoScale(0.4)
                (globeContainer);

            // Auto-rotate and set initial view centered on Greece
            globe.controls().autoRotate = true;
            globe.controls().autoRotateSpeed = 0.8;
            globe.controls().enableZoom = false;
            globe.pointOfView({ lat: 38, lng: 20, altitude: 2.2 });

            // Pause rotation when not visible (performance)
            const globeObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    globe.controls().autoRotate = entry.isIntersecting;
                });
            }, { threshold: 0.1 });
            globeObserver.observe(globeContainer);

            // Handle resize
            window.addEventListener('resize', () => {
                const newWidth = globeContainer.offsetWidth || 380;
                const newSize = Math.min(newWidth, 420);
                globe.width(newSize).height(newSize);
            });
        } catch (error) {
            console.error('Could not start the 3D globe (is WebGL available?):', error);
            globeContainer.style.display = 'none';
        }
    }

    // globe.gl is loaded with "async" (index.html) so the rest of the page doesn't wait for it:
    // start the globe now if it has already arrived, otherwise as soon as it does.
    if (typeof Globe !== 'undefined') {
        initGlobe();
    } else {
        const globeScript = document.getElementById('globeScript');
        if (globeScript) globeScript.addEventListener('load', initGlobe);
    }

    // ==========================================
    // Initialize Events
    // ==========================================
    // Load events when DOM is ready
    // Note: For local development, use a local server (file:// won't work with fetch)
    if (eventsContainer) {
        loadEvents();
    }

})();
