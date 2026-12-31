import { readFileSync } from 'node:fs';

// Concatenates the site scripts into one file, in this order: language.js
// swaps in Spanish labels before dropdown() copies the menu, and main.js
// (which calls dropdown() and pagination()) goes last.
const FILES = [
    'imagesloaded.pkgd.min.js',
    'pagination.js',
    'dropdown.js',
    'keep-awake.js',
    'dim-lights.js',
    'language.js',
    'video-banner.js',
    'video-playlists.js',
    'contact.js',
    'share.js',
    'main.js'
];

export const data = {
    permalink: '/assets/built/main.js',
    eleventyExcludeFromCollections: true
};

export function render() {
    return FILES.map((name) =>
        '/* ---- ' + name + ' ---- */\n' + readFileSync(new URL('../js/' + name, import.meta.url), 'utf8')
    ).join('\n');
}
