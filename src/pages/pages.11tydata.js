// Pages: /{slug}/, Spanish ones included (about-es -> /about-es/).
export default {
    layout: 'page.njk',
    permalink: (data) => `/${data.page.fileSlug}/`
};
