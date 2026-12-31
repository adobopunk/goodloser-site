(function () {
    var DIM_KEY = 'gh-dim';
    var root = document.documentElement;

    function syncButtons(dim) {
        document.querySelectorAll('[data-dim-toggle]').forEach(function (btn) {
            var label = /^es/i.test(root.lang)
                ? (dim ? 'Subir las luces' : 'Atenuar las luces')
                : (dim ? 'Turn the lights up' : 'Dim the lights');
            btn.setAttribute('aria-pressed', String(dim));
            btn.setAttribute('aria-label', label);
            btn.setAttribute('title', label);
        });
    }

    // Dim mode borrows the base theme's own dark-background palette
    // (.has-light-text), so every component flips with it. Remember what the
    // site's configured background resolved to so undimming restores it.
    var baseTextClass = root.dataset.baseText ||
        (root.classList.contains('has-light-text') && !root.classList.contains('is-dim') ? 'has-light-text' : 'has-dark-text');


    function applyDim(dim) {
        root.classList.toggle('is-dim', dim);
        root.classList.toggle('has-light-text', dim || baseTextClass === 'has-light-text');
        root.classList.toggle('has-dark-text', !dim && baseTextClass === 'has-dark-text');
        syncButtons(dim);
    }


    // Manual toggle: apply and remember, overriding the system preference
    // from then on.
    function setDim(dim) {
        applyDim(dim);
        try {
            localStorage.setItem(DIM_KEY, dim ? '1' : '0');
        } catch (e) {
            // localStorage unavailable - the switch still works for this page view.
        }
    }

    function hasSavedChoice() {
        try {
            return localStorage.getItem(DIM_KEY) !== null;
        } catch (e) {
            return false;
        }
    }

    // Until the reader picks a mode themselves, keep following the system
    // setting if it changes while the page is open (e.g. sunset auto-switch).
    if (window.matchMedia) {
        var systemDark = window.matchMedia('(prefers-color-scheme: dark)');
        var onSystemChange = function (e) {
            if (!hasSavedChoice()) applyDim(e.matches);
        };
        if (systemDark.addEventListener) {
            systemDark.addEventListener('change', onSystemChange);
        } else if (systemDark.addListener) {
            systemDark.addListener(onSystemChange);
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        syncButtons(root.classList.contains('is-dim'));
        document.querySelectorAll('[data-dim-toggle]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setDim(!root.classList.contains('is-dim'));
            });
        });
    });
})();
