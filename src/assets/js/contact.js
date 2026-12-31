// Contact form (src/_includes/partials/contact-form.njk): Netlify Forms.
// Netlify reads the form from the built HTML at deploy time; this script
// submits it in place and shows the result under the button, so the reader
// stays on the page. Without JavaScript the form still posts normally and
// Netlify shows its own thank-you page.
(function () {
    var lang = /^es/i.test(document.documentElement.lang) ? 'es' : 'en';
    var TEXT = {
        en: {
            sending: 'Sending…',
            sent: 'Thanks. Your message is on its way, and we’ll reply by email.',
            invalid: 'Please fill in your name, a valid email and a message.',
            failed: 'Sorry, that didn’t send. Please try again in a moment,',
            orEmail: 'or email us at'
        },
        es: {
            sending: 'Enviando…',
            sent: 'Gracias, tu mensaje está en camino. Te responderemos por correo.',
            invalid: 'Escribe tu nombre, un correo válido y un mensaje.',
            failed: 'Lo sentimos, no se pudo enviar. Inténtalo de nuevo en un momento,',
            orEmail: 'o escríbenos a'
        }
    }[lang];

    document.addEventListener('DOMContentLoaded', function () {
        var form = document.querySelector('[data-contact]');
        if (!form) return;

        var status = form.querySelector('.gh-contact-status');
        var button = form.querySelector('.gh-contact-submit');
        var label = button.textContent;
        var email = (form.dataset.email || '').trim();

        function show(message, isError) {
            status.hidden = false;
            status.textContent = message;
            status.classList.toggle('is-error', Boolean(isError));
            if (isError && message === TEXT.failed && email) {
                var link = document.createElement('a');
                link.href = 'mailto:' + email;
                link.textContent = email;
                status.appendChild(document.createTextNode(' ' + TEXT.orEmail + ' '));
                status.appendChild(link);
            }
        }

        form.addEventListener('submit', function (event) {
            event.preventDefault();
            if (!form.checkValidity()) {
                show(TEXT.invalid, true);
                return;
            }
            button.disabled = true;
            button.textContent = TEXT.sending;

            fetch(form.getAttribute('action') || '/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams(new FormData(form)).toString()
            }).then(function (res) {
                if (res.ok) {
                    form.reset();
                    show(TEXT.sent, false);
                } else {
                    show(TEXT.failed, true);
                }
            }).catch(function () {
                show(TEXT.failed, true);
            }).then(function () {
                button.disabled = false;
                button.textContent = label;
            });
        });
    });
})();
