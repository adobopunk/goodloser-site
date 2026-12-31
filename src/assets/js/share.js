// Share button under each post: the phone's share sheet where there is one,
// otherwise copy the link and say so on the button itself.
(function () {
    var es = /^es/i.test(document.documentElement.lang);
    var COPIED = es ? 'Enlace copiado' : 'Link copied';

    document.addEventListener('DOMContentLoaded', function () {
        document.querySelectorAll('[data-share]').forEach(function (button) {
            var label = button.querySelector('span');
            var original = label.textContent;
            var timer;
            button.addEventListener('click', function () {
                var url = button.dataset.url || location.href;
                if (navigator.share) {
                    navigator.share({ title: document.title, url: url }).catch(function () {
                        // Closing the share sheet rejects; nothing to do.
                    });
                    return;
                }
                if (!navigator.clipboard) return;
                navigator.clipboard.writeText(url).then(function () {
                    label.textContent = COPIED;
                    clearTimeout(timer);
                    timer = setTimeout(function () { label.textContent = original; }, 2500);
                });
            });
        });
    });
})();
