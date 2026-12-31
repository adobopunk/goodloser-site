// English/Spanish support. The page language comes from <html lang>, set
// server-side (templates mark Spanish pages via contentFor "lang").
(function () {
    var LANG_KEY = 'gh-lang';

    var root = document.documentElement;
    var lang = /^es/i.test(root.lang) ? 'es' : 'en';

    // Videos embedded in post/page content (Bunny iframes) start with the
    // captions track for the page language, like the playlist player does.
    function setEmbedCaptions() {
        document.querySelectorAll('.gh-content iframe[src*="mediadelivery.net/embed"]').forEach(function (frame) {
            try {
                var url = new URL(frame.getAttribute('src'), location.href);
                if (url.searchParams.get('captions') === lang) return;
                url.searchParams.set('captions', lang);
                frame.setAttribute('src', url.toString());
            } catch (e) {
                // Unparseable embed URL - leave it alone.
            }
        });
    }

    // Labels have their Spanish text in data-es / data-es-label; the
    // templates render the English version. This runs as soon as
    // the script does (it loads at the end of <body>), not on
    // DOMContentLoaded: dropdown() in main.js keeps a copy of the menu to
    // restore on every re-measure, and it must copy the Spanish labels.
    if (lang === 'es') {
        document.querySelectorAll('[data-es]').forEach(function (el) {
            el.textContent = el.dataset.es;
        });
        document.querySelectorAll('[data-es-href]').forEach(function (el) {
            el.href = el.dataset.esHref;
        });
        document.querySelectorAll('[data-es-label]').forEach(function (el) {
            el.setAttribute('aria-label', el.dataset.esLabel);
        });
        // The logo goes home in the reader's language.
        document.querySelectorAll('.gh-head-logo').forEach(function (el) {
            el.href = el.href.replace(/\/?$/, '/es/');
        });
    }

    document.addEventListener('DOMContentLoaded', function () {
        setEmbedCaptions();

        // Point the ES/EN switch at this page's translation when it has one;
        // otherwise it keeps its fallback (the other language's homepage).
        var other = lang === 'es' ? 'en' : 'es';
        var alternate = document.querySelector('link[rel="alternate"][hreflang="' + other + '"]');
        var toggles = document.querySelectorAll('[data-lang-toggle]');
        // A tag without a Spanish archive points its alternate at itself.
        // Same-site path, so it also works on preview and local addresses.
        var path = alternate ? new URL(alternate.href).pathname : null;
        if (path && path !== location.pathname) {
            toggles.forEach(function (toggle) { toggle.href = path; });
        }
        toggles.forEach(function (toggle) {
            toggle.addEventListener('click', function () {
                try {
                    localStorage.setItem(LANG_KEY, other);
                } catch (e) {
                    // Without storage the switch still works; it just isn't remembered.
                }
            });
        });
    });
})();
