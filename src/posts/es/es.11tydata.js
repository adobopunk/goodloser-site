// Spanish posts: /es/{slug}/ (the file name is the slug).
export default {
    layout: 'post.njk',
    lang: 'es',
    permalink: (data) => (data.draft ? false : `/es/${data.page.fileSlug}/`)
};
