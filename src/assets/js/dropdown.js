// The theme's own copy of shared-theme-assets' dropdown(), identical except
// for the breakpoint: the header uses the phone-style menu up to 1023px
// (screen.css, "Tablets get the phone header"), so the "..." overflow menu
// must not kick in until 1024px. gulpfile.js leaves the shared copy out of
// main.min.js.
function dropdown() {
    const mediaQuery = window.matchMedia('(max-width: 1023px)');

    const head = document.querySelector('.gh-head');
    const menu = head.querySelector('.gh-head-menu');
    const nav = menu?.querySelector('.nav');
    if (!nav) return;

    const logo = document.querySelector('.gh-head-logo');
    const navHTML = nav.innerHTML;

    if (mediaQuery.matches) {
        const items = nav.querySelectorAll('li');
        items.forEach(function (item, index) {
            item.style.transitionDelay = `${0.03 * (index + 1)}s`;
        });
    }

    const makeDropdown = function () {
        if (mediaQuery.matches) return;
        const submenuItems = [];

        // Everything fits: no "..." menu. Otherwise keep room for its button
        // (the base theme always reserved that room, so a menu that fit
        // exactly still lost its last item).
        const needsDropdown = nav.offsetWidth > menu.offsetWidth;

        while (needsDropdown && (nav.offsetWidth + 64) > menu.offsetWidth) {
            if (nav.lastElementChild) {
                submenuItems.unshift(nav.lastElementChild);
                nav.lastElementChild.remove();
            } else {
                break;
            }
        }

        if (!submenuItems.length) {
            head.classList.add('is-dropdown-loaded');
            return;
        }

        const toggle = document.createElement('button');
        toggle.setAttribute('class', 'nav-more-toggle gh-icon-btn');
        toggle.setAttribute('aria-label', 'More');
        toggle.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="currentColor"><path d="M21.333 16c0-1.473 1.194-2.667 2.667-2.667v0c1.473 0 2.667 1.194 2.667 2.667v0c0 1.473-1.194 2.667-2.667 2.667v0c-1.473 0-2.667-1.194-2.667-2.667v0zM13.333 16c0-1.473 1.194-2.667 2.667-2.667v0c1.473 0 2.667 1.194 2.667 2.667v0c0 1.473-1.194 2.667-2.667 2.667v0c-1.473 0-2.667-1.194-2.667-2.667v0zM5.333 16c0-1.473 1.194-2.667 2.667-2.667v0c1.473 0 2.667 1.194 2.667 2.667v0c0 1.473-1.194 2.667-2.667 2.667v0c-1.473 0-2.667-1.194-2.667-2.667v0z"></path></svg>';

        const wrapper = document.createElement('div');
        wrapper.setAttribute('class', 'gh-dropdown');

        if (submenuItems.length >= 10) {
            head.classList.add('is-dropdown-mega');
            wrapper.style.gridTemplateRows = `repeat(${Math.ceil(submenuItems.length / 2)}, 1fr)`;
        } else {
            head.classList.remove('is-dropdown-mega');
        }

        submenuItems.forEach(function (child) {
            wrapper.appendChild(child);
        });

        toggle.appendChild(wrapper);
        nav.appendChild(toggle);

        head.classList.add('is-dropdown-loaded');

    }

    // One listener for the life of the page: the toggle is rebuilt whenever
    // the menu is re-measured.
    window.addEventListener('click', function (e) {
        const toggle = nav.querySelector('.nav-more-toggle');
        if (head.classList.contains('is-dropdown-open')) {
            head.classList.remove('is-dropdown-open');
        } else if (toggle && toggle.contains(e.target)) {
            head.classList.add('is-dropdown-open');
        }
    });

    imagesLoaded(logo, function () {
        makeDropdown();
    });

    window.addEventListener('load', function () {
        if (!logo) {
            makeDropdown();
        }
    });

    // Re-measure whenever the room for the menu changes - not just on window
    // resizes. A page tall enough for a scrollbar, or a web font arriving
    // late, changes the menu's width without a resize event, which used to
    // leave items (like Contact) tucked into the "..." menu on some pages
    // and not others.
    let measuredWidth = 0;
    const remeasure = function () {
        const width = menu.offsetWidth;
        if (width === measuredWidth) return;
        measuredWidth = width;
        nav.innerHTML = navHTML;
        makeDropdown();
    };

    window.addEventListener('resize', function () {
        setTimeout(remeasure, 1);
    });

    if (window.ResizeObserver) {
        new ResizeObserver(function () {
            window.requestAnimationFrame(remeasure);
        }).observe(menu);
    }

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
            measuredWidth = 0;
            remeasure();
        });
    }
}
