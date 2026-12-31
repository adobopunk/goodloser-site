(function () {
    var WATCHED_KEY = 'gh-vp-watched';
    var PLAYERJS_SRC = '//assets.mediadelivery.net/playerjs/player-0.1.0.min.js';
    // Set at build time from the page's language (see layouts/base.njk).
    var LANG = /^es/i.test(document.documentElement.lang) ? 'es' : 'en';
    var STRINGS = {
        en: { visit: '(Visit Page)', empty: 'No videos in this category yet.' },
        es: { visit: '(Ver página)', empty: 'Todavía no hay videos en esta categoría.' }
    }[LANG];

    function loadWatched() {
        try {
            return new Set(JSON.parse(localStorage.getItem(WATCHED_KEY) || '[]'));
        } catch (e) {
            return new Set();
        }
    }

    function saveWatched(watched) {
        try {
            localStorage.setItem(WATCHED_KEY, JSON.stringify(Array.from(watched)));
        } catch (e) {
            // localStorage unavailable (private browsing etc.) - watched state just won't persist.
        }
    }

    function loadPlayerJs() {
        return new Promise(function (resolve) {
            if (window.playerjs) {
                resolve(true);
                return;
            }
            var script = document.createElement('script');
            script.src = PLAYERJS_SRC;
            script.onload = function () { resolve(true); };
            script.onerror = function () {
                console.warn('[video-playlist] Player.js failed to load - videos still play, but auto-advancing the selection on end will be unavailable.');
                resolve(false);
            };
            document.head.appendChild(script);
        });
    }

    // Homepage instance (data-autoplay-home="true"): autoplay, muted (browsers
    // require muted for autoplay anyway), captions on - for every video that
    // loads there, including thumbnail picks and auto-advance. Every other
    // instance (tag pages): never autoplay, per the original requirement.
    // Spanish pages always start with the Spanish caption track on.
    function buildEmbedSrc(baseSrc, autoplayHome) {
        if (autoplayHome) {
            return baseSrc + '?autoplay=true&loop=false&muted=true&captions=' + LANG + '&responsive=true';
        }
        return baseSrc + '?autoplay=false&loop=false&muted=false&responsive=true' +
            (LANG === 'es' ? '&captions=es' : '');
    }

    // slug -> { text, title, url }, rendered server-side into a <template> by
    // the partial (the playlist API only returns English titles and links).
    // On Spanish pages the entries are the translations, keyed "{slug}-es".
    function readExcerpts(section) {
        var map = {};
        var tpl = section.querySelector('template[data-excerpts]');
        if (!tpl) return map;
        tpl.content.querySelectorAll('[data-slug]').forEach(function (el) {
            map[el.dataset.slug] = {
                text: el.textContent.trim(),
                title: el.dataset.title || null,
                url: el.dataset.url || null
            };
        });
        return map;
    }

    // The version of a video's post to show in the current language: on
    // Spanish pages, the translation when there is one, else the English post.
    function localize(video, excerpts) {
        var entry = excerpts[LANG === 'es' ? video.slug + '-es' : video.slug] || {};
        return {
            title: entry.title || video.title,
            url: entry.url || video.url,
            text: entry.text || ''
        };
    }

    // Fit "excerpt… (Visit Page)" into two lines. CSS line-clamp would clip
    // the link off the end, so trim the text word by word (binary search)
    // until the whole paragraph, link included, fits. Half a line of slack
    // absorbs sub-pixel rounding; a third line adds a full line, so it
    // still fails the check.
    function fitExcerpt(summary, textEl, fullText) {
        var maxHeight = parseFloat(getComputedStyle(summary).lineHeight) * 2.5;
        var fits = function () { return summary.getBoundingClientRect().height <= maxHeight; };

        textEl.textContent = fullText ? fullText + ' ' : '';
        if (!fullText || fits()) return;

        var words = fullText.split(/\s+/);
        var lo = 0;
        var hi = words.length - 1;
        while (lo < hi) {
            var mid = Math.ceil((lo + hi) / 2);
            textEl.textContent = words.slice(0, mid).join(' ') + '\u2026 ';
            if (fits()) {
                lo = mid;
            } else {
                hi = mid - 1;
            }
        }
        textEl.textContent = lo ? words.slice(0, lo).join(' ').replace(/[\s,.;:!?-]+$/, '') + '\u2026 ' : '';
    }

    // Each playlist is one JSON file written at build time
    // (src/api/videos.njk) holding every video, so there is only page 1.
    function fetchPage(apiUrl, category) {
        var url = apiUrl.replace(/\/$/, '') + '/' + encodeURIComponent(category) + '.json';
        return fetch(url).then(function (res) {
            if (!res.ok) throw new Error('Playlist API returned ' + res.status);
            return res.json();
        });
    }

    function initSection(section, playerJsReady) {
        var apiUrl = section.dataset.apiUrl;
        var category = section.dataset.category;
        var autoplayHome = section.dataset.autoplayHome === 'true';

        if (!apiUrl) {
            console.warn('[video-playlist] No data-api-url on the playlist section.');
            return;
        }
        if (!category) {
            console.warn('[video-playlist] No data-category on the playlist section.');
            return;
        }

        var playerEl = section.querySelector('[data-player]');
        var metaEl = section.querySelector('[data-meta]');
        var railListEl = section.querySelector('[data-rail-list]');
        var prevBtn = section.querySelector('[data-rail-prev]');
        var nextBtn = section.querySelector('[data-rail-next]');
        var watched = loadWatched();
        var excerpts = readExcerpts(section);

        var videos = [];
        var currentPage = 1;
        var hasMore = false;
        var loading = false;
        var index = 0;

        function renderMeta(video) {
            metaEl.innerHTML = '';
            var local = localize(video, excerpts);

            var title = document.createElement('div');
            title.className = 'gh-vp-meta-title';
            var titleLink = document.createElement('a');
            titleLink.href = local.url;
            titleLink.textContent = local.title;
            title.appendChild(titleLink);

            var summary = document.createElement('p');
            summary.className = 'gh-vp-meta-excerpt';
            var summaryText = document.createElement('span');
            var visitLink = document.createElement('a');
            visitLink.className = 'gh-vp-visit-link';
            visitLink.href = local.url;
            visitLink.textContent = STRINGS.visit;
            summary.appendChild(summaryText);
            summary.appendChild(visitLink);

            metaEl.appendChild(title);
            metaEl.appendChild(summary);

            fitExcerpt(summary, summaryText, local.text);
        }

        // Re-fit the current excerpt when the width changes.
        var resizeTimer;
        window.addEventListener('resize', function () {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(function () {
                var summary = metaEl.querySelector('.gh-vp-meta-excerpt');
                if (summary && videos[index]) {
                    fitExcerpt(summary, summary.firstChild, localize(videos[index], excerpts).text);
                }
            }, 150);
        });

        function renderRail() {
            // Clearing the list collapses its scroll width and snaps it back
            // to the start - hold the position across the rebuild.
            var scrollLeft = railListEl.scrollLeft;
            var scrollTop = railListEl.scrollTop;
            railListEl.innerHTML = '';
            videos.forEach(function (v, i) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'gh-vp-thumb';
                btn.setAttribute('aria-current', String(i === index));

                var img = document.createElement('div');
                img.className = 'gh-vp-thumb-image' + (watched.has(v.slug) ? ' gh-vp-thumb-watched' : '');
                if (v.feature_image) {
                    img.style.backgroundImage = 'url(' + v.feature_image + ')';
                }

                var title = document.createElement('span');
                title.className = 'gh-vp-thumb-title';
                title.textContent = localize(v, excerpts).title;

                btn.appendChild(img);
                btn.appendChild(title);
                btn.addEventListener('click', function () {
                    index = i;
                    renderPlayer();
                    renderRail();
                });

                railListEl.appendChild(btn);
            });

            railListEl.scrollLeft = scrollLeft;
            railListEl.scrollTop = scrollTop;
            updateArrows();
        }

        // Rail arrows (hidden by CSS on touch devices): left/right on the
        // horizontal strip, up/down on the desktop column. Each click pages
        // by most of the visible rail, leaving one thumbnail of overlap.
        function updateArrows() {
            var column = railIsColumn();
            var position = column ? railListEl.scrollTop : railListEl.scrollLeft;
            var maxScroll = column
                ? railListEl.scrollHeight - railListEl.clientHeight
                : railListEl.scrollWidth - railListEl.clientWidth;
            prevBtn.disabled = position <= 1;
            nextBtn.disabled = position >= maxScroll - 1;
        }

        function pageRail(direction) {
            var column = railIsColumn();
            var thumb = railListEl.firstElementChild;
            var overlap = thumb ? (column ? thumb.offsetHeight : thumb.offsetWidth) : 0;
            var visible = column ? railListEl.clientHeight : railListEl.clientWidth;
            var step = Math.max(visible - overlap, overlap);
            railListEl.scrollBy(column
                ? {top: direction * step, behavior: 'smooth'}
                : {left: direction * step, behavior: 'smooth'});
        }

        // The rail is a horizontal strip on phones and tablets and a vertical
        // column on desktop (screen.css).
        function railIsColumn() {
            return getComputedStyle(railListEl).flexDirection === 'column';
        }

        // An auto-advance can land on a thumbnail that's scrolled out of
        // view. Scroll the rail only (not the page) so it's visible.
        function scrollRailToCurrent() {
            var current = railListEl.children[index];
            if (!current) return;
            var listRect = railListEl.getBoundingClientRect();
            var itemRect = current.getBoundingClientRect();
            if (railIsColumn()) {
                if (itemRect.top < listRect.top || itemRect.bottom > listRect.bottom) {
                    railListEl.scrollBy({top: itemRect.top - listRect.top - 5, behavior: 'smooth'});
                }
            } else if (itemRect.left < listRect.left || itemRect.right > listRect.right) {
                railListEl.scrollBy({left: itemRect.left - listRect.left - 5, behavior: 'smooth'});
            }
        }

        function advanceSelection() {
            // No autoplay per requirements - this just moves which video is
            // "current" and loads it (paused) after the previous one ends.
            if (index < videos.length - 1) {
                index += 1;
                renderPlayer();
                renderRail();
                scrollRailToCurrent();
            }
            // At the end of the currently-loaded list: do nothing further.
            // (Scrolling the rail toward its end fetches the next page.)
        }

        // Stops the screen-awake tracking for the player being replaced.
        var stopKeepAwake = null;

        function renderPlayer() {
            if (!videos.length) {
                playerEl.innerHTML = '<p class="gh-vp-empty">' + STRINGS.empty + '</p>';
                metaEl.innerHTML = '';
                return;
            }
            if (index >= videos.length) index = 0;
            var video = videos[index];

            renderMeta(video);

            playerEl.innerHTML = '';
            var iframe = document.createElement('iframe');
            iframe.src = buildEmbedSrc(video.embed_src, autoplayHome);
            iframe.loading = 'lazy';
            iframe.allow = 'accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;fullscreen;';
            iframe.allowFullscreen = true;
            playerEl.appendChild(iframe);

            if (stopKeepAwake) stopKeepAwake();
            stopKeepAwake = null;

            if (playerJsReady && window.playerjs) {
                var player = new window.playerjs.Player(iframe);
                player.on('ready', function () {
                    if (window.glKeepAwake) stopKeepAwake = window.glKeepAwake.watch(player);
                    player.on('ended', function () {
                        watched.add(video.slug);
                        saveWatched(watched);
                        renderRail(); // reflect the watched dot immediately
                        advanceSelection();
                    });
                });
            }
        }

        function loadNextPage() {
            loading = true;
            fetchPage(apiUrl, category, currentPage).then(function (result) {
                videos = videos.concat(result.items);
                hasMore = result.hasMore;
                currentPage += 1;

                if (videos.length && section.hidden) {
                    section.hidden = false;
                    renderPlayer();
                }
                renderRail();
                loading = false;
                // A wide screen may show the whole page without scrolling -
                // keep filling until the strip overflows or we run out.
                maybeLoadMore();
            }).catch(function (err) {
                // Stop paging rather than retrying on every scroll event.
                hasMore = false;
                loading = false;
                console.warn('[video-playlist] Failed to load page for category "' + category + '":', err.message);
            });
        }

        // Infinite scroll for the rail: fetch the next page once it's within
        // half its visible length of the end (across on phones and tablets,
        // down on desktop), so new thumbnails are usually in place first.
        function maybeLoadMore() {
            if (loading || !hasMore) return;
            var column = railIsColumn();
            var visible = column ? railListEl.clientHeight : railListEl.clientWidth;
            var remaining = column
                ? railListEl.scrollHeight - railListEl.scrollTop - visible
                : railListEl.scrollWidth - railListEl.scrollLeft - visible;
            if (remaining <= visible / 2) {
                loadNextPage();
            }
        }

        railListEl.addEventListener('scroll', function () {
            updateArrows();
            maybeLoadMore();
        }, {passive: true});
        window.addEventListener('resize', updateArrows);
        prevBtn.addEventListener('click', function () { pageRail(-1); });
        nextBtn.addEventListener('click', function () { pageRail(1); });
        loadNextPage(); // initial page
    }

    document.addEventListener('DOMContentLoaded', function () {
        var sections = document.querySelectorAll('.gh-vp');
        if (!sections.length) return;

        loadPlayerJs().then(function (playerJsReady) {
            sections.forEach(function (section) {
                initSection(section, playerJsReady);
            });
        });
    });
})();
