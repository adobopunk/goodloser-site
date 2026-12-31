// Runs last in the bundle (src/assets/built/main.js.11ty.js): language.js
// has already swapped in Spanish labels, so dropdown() copies those.

/* Mobile menu burger toggle */
(function () {
    var head = document.querySelector('.gh-head');
    var burger = head && head.querySelector('.gh-burger');
    if (!burger) return;
    burger.addEventListener('click', function () {
        head.classList.toggle('is-head-open');
    });
})();

/* Folds the main menu into a "more" dropdown when it doesn't fit. */
(function () {
    dropdown();
})();

/* Manual "Load more" (not infinite scroll) so readers can still reach the
   footer below the feed. */
(function () {
    if (document.querySelector('.gh-loadmore')) pagination(false);
})();
