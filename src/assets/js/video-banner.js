// Homepage banner (src/_includes/partials/video-banner.njk): the four latest
// featured videos, one at a time. The current one advances
// every 8 seconds (not with reduced motion, and never while paused); the
// segment bar shows which one is showing and how long until the next.
// Watch swaps the banner for the Bunny player with sound and its own
// controls; it closes when the video ends (Player.js "ended"), on Close, or
// on Escape, and the banner comes back on the same video.
(function () {
    var PLAYERJS_SRC = '//assets.mediadelivery.net/playerjs/player-0.1.0.min.js';
    var COUNT = 4;
    var SLIDE_SECONDS = 8;
    var LANG = /^es/i.test(document.documentElement.lang) ? 'es' : 'en';
    var STRINGS = {
        en: { pause: 'Pause slideshow', resume: 'Resume slideshow', step: 'Video {n} of {total}: {title}' },
        es: { pause: 'Pausar la presentación', resume: 'Reanudar la presentación', step: 'Video {n} de {total}: {title}' }
    }[LANG];

    function loadPlayerJs() {
        return new Promise(function (resolve) {
            if (window.playerjs) {
                resolve(true);
                return;
            }
            var script = document.createElement('script');
            script.src = PLAYERJS_SRC;
            script.onload = function () { resolve(true); };
            script.onerror = function () { resolve(false); };
            document.head.appendChild(script);
        });
    }

    // slug -> { text, title, url } from the partial's <template>. On Spanish
    // pages the entries are the translations, keyed "{slug}-es".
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

    function initBanner(section) {
        var apiUrl = section.dataset.apiUrl;
        var category = section.dataset.category;
        if (!apiUrl || !category) {
            console.warn('[video-banner] The banner needs data-api-url and data-category.');
            return;
        }

        var excerpts = readExcerpts(section);
        var bgEls = section.querySelectorAll('[data-bg]');
        var copyEl = section.querySelector('[data-copy]');
        var logoEl = section.querySelector('[data-logo]');
        var titleEl = section.querySelector('[data-title]');
        var excerptEl = section.querySelector('[data-excerpt]');
        var barTitleEl = section.querySelector('[data-bar-title]');
        var stepsEl = section.querySelector('[data-steps]');
        var playerEl = section.querySelector('[data-player]');
        var pauseBtn = section.querySelector('[data-pause]');
        var detailLinks = section.querySelectorAll('[data-details]');

        var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var videos = [];
        var index = 0;
        var paused = reduceMotion;
        var watching = false;
        var stopKeepAwake = null;
        var activeBg = 0;
        var fadeTimer = null;
        var FADE_MS = reduceMotion ? 0 : 250;

        function localize(video) {
            var entry = excerpts[LANG === 'es' ? video.slug + '-es' : video.slug] || {};
            return {
                title: entry.title || video.title,
                url: entry.url || video.url,
                text: entry.text || ''
            };
        }

        function renderSteps() {
            stepsEl.innerHTML = '';
            videos.forEach(function (video, i) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'gl-banner-step';
                btn.setAttribute('aria-label', STRINGS.step
                    .replace('{n}', i + 1)
                    .replace('{total}', videos.length)
                    .replace('{title}', localize(video).title));
                if (i === index) {
                    btn.setAttribute('aria-current', 'true');
                    var fill = document.createElement('span');
                    fill.className = 'gl-banner-step-fill';
                    fill.style.animationDuration = SLIDE_SECONDS + 's';
                    fill.addEventListener('animationend', function () { show(index + 1); });
                    btn.appendChild(fill);
                }
                btn.addEventListener('click', function () { show(i); });
                stepsEl.appendChild(btn);
            });
        }

        // The new background fades in over the old one (screen.css); the text
        // fades out, changes, and fades back in.
        function show(i, instant) {
            index = (i + videos.length) % videos.length;
            var video = videos[index];
            var src = video.banner_image || video.feature_image || '';

            var current = bgEls[activeBg];
            if (current.getAttribute('src') !== src) {
                activeBg = 1 - activeBg;
                var next = bgEls[activeBg];
                next.src = src;
                next.classList.add('is-active');
                current.classList.remove('is-active');
            }
            renderSteps();

            clearTimeout(fadeTimer);
            if (instant || !FADE_MS) {
                fillCopy(video);
                return;
            }
            copyEl.classList.add('is-fading');
            fadeTimer = setTimeout(function () {
                fillCopy(video);
                copyEl.classList.remove('is-fading');
            }, FADE_MS);
        }

        function fillCopy(video) {
            var local = localize(video);
            if (video.logo_image) {
                logoEl.src = video.logo_image;
                logoEl.hidden = false;
            } else {
                logoEl.hidden = true;
                logoEl.removeAttribute('src');
            }
            titleEl.textContent = local.title;
            barTitleEl.textContent = local.title;
            excerptEl.textContent = local.text;
            detailLinks.forEach(function (link) { link.href = local.url; });
        }

        function setPaused(value) {
            paused = value;
            section.classList.toggle('is-paused', paused);
            pauseBtn.setAttribute('aria-label', paused ? STRINGS.resume : STRINGS.pause);
            pauseBtn.setAttribute('aria-pressed', String(paused));
        }

        function watch() {
            var video = videos[index];
            watching = true;
            section.classList.add('is-watching');

            var iframe = document.createElement('iframe');
            iframe.src = video.embed_src + '?autoplay=true&loop=false&muted=false&responsive=true' +
                (LANG === 'es' ? '&captions=es' : '');
            iframe.allow = 'accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;fullscreen;';
            iframe.allowFullscreen = true;
            iframe.title = localize(video).title;
            playerEl.appendChild(iframe);
            section.querySelector('[data-close]').focus();

            playerJsReady.then(function (ready) {
                if (!ready || !window.playerjs || !iframe.isConnected) return;
                var player = new window.playerjs.Player(iframe);
                player.on('ready', function () {
                    if (window.glKeepAwake) stopKeepAwake = window.glKeepAwake.watch(player);
                    player.on('ended', closePlayer);
                });
            });
        }

        function closePlayer() {
            if (!watching) return;
            watching = false;
            if (stopKeepAwake) stopKeepAwake();
            stopKeepAwake = null;
            playerEl.innerHTML = '';
            section.classList.remove('is-watching');
            show(index, true); // restarts this video's 8 seconds
            section.querySelector('[data-watch]').focus();
        }

        section.querySelector('[data-watch]').addEventListener('click', watch);
        section.querySelector('[data-close]').addEventListener('click', closePlayer);
        section.querySelector('[data-prev]').addEventListener('click', function () { show(index - 1); });
        section.querySelector('[data-next]').addEventListener('click', function () { show(index + 1); });
        pauseBtn.addEventListener('click', function () { setPaused(!paused); });
        section.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && watching) closePlayer();
        });

        // One JSON file per playlist, written at build time (src/api/videos.njk).
        var url = apiUrl.replace(/\/$/, '') + '/' + encodeURIComponent(category) + '.json';
        fetch(url).then(function (res) {
            if (!res.ok) throw new Error('Playlist API returned ' + res.status);
            return res.json();
        }).then(function (result) {
            videos = (result.items || []).slice(0, COUNT);
            if (!videos.length) return;

            // Fetch every background now so moving between videos doesn't
            // flash an empty banner.
            videos.forEach(function (video) {
                var src = video.banner_image || video.feature_image;
                if (src) (new Image()).src = src;
            });

            section.classList.toggle('is-single', videos.length < 2);
            setPaused(paused);
            show(0, true);
            section.hidden = false;
            trackHeader(section);
        }).catch(function (err) {
            console.warn('[video-banner] Failed to load videos for "' + category + '":', err.message);
        });
    }

    // Desktop (screen.css, 1024px and up): the banner runs up under the sticky
    // header by the header's height, and the header stays transparent until
    // the banner has scrolled out from under it.
    function trackHeader(section) {
        var root = document.documentElement;
        var head = document.getElementById('gh-head');
        if (!head) return;
        root.classList.add('has-banner');

        var ticking = false;
        function update() {
            ticking = false;
            var headHeight = head.offsetHeight;
            root.style.setProperty('--gl-head-h', headHeight + 'px');
            var over = section.getBoundingClientRect().bottom > headHeight;
            root.classList.toggle('is-head-over-banner', over);
        }
        function schedule() {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(update);
        }
        window.addEventListener('scroll', schedule, {passive: true});
        window.addEventListener('resize', schedule);
        update();
    }

    var playerJsReady;

    document.addEventListener('DOMContentLoaded', function () {
        var sections = document.querySelectorAll('.gl-banner');
        if (!sections.length) return;
        playerJsReady = loadPlayerJs();
        sections.forEach(initBanner);
    });
})();
