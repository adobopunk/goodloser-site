// English posts: /{slug}/ (the file name is the slug).
export default {
    layout: 'post.njk',
    lang: 'en',
    permalink: (data) => (data.draft ? false : `/${data.page.fileSlug}/`)
};
