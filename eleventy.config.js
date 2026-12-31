// Eleventy build for goodloser.me. Content lives in src/posts/{en,es},
// src/pages and src/_data (all editable in Decap CMS at /admin/).
export default function (eleventyConfig) {
    eleventyConfig.addPassthroughCopy({ 'src/images': 'images' });
    eleventyConfig.addPassthroughCopy('src/assets/css');
    eleventyConfig.addPassthroughCopy('src/assets/images');
    eleventyConfig.addPassthroughCopy('src/assets/keys');
    eleventyConfig.addPassthroughCopy('src/admin/config.yml');
    eleventyConfig.addPassthroughCopy({ 'src/assets/images/icon.png': 'favicon.png' });
    eleventyConfig.addWatchTarget('src/assets/js/');

    const byDate = (a, b) => b.date - a.date;
    eleventyConfig.addCollection('postsEn', (api) =>
        api.getFilteredByGlob('src/posts/en/*.md').filter((p) => !p.data.draft).sort(byDate));
    eleventyConfig.addCollection('postsEs', (api) =>
        api.getFilteredByGlob('src/posts/es/*.md').filter((p) => !p.data.draft).sort(byDate));
    eleventyConfig.addCollection('pagesAll', (api) => api.getFilteredByGlob('src/pages/*.md'));

    // Posts in one category (English or Spanish list), newest first.
    eleventyConfig.addFilter('withTag', (posts, slug) =>
        (posts || []).filter((p) => (p.data.tags || []).includes(slug)));

    // Video playlist entries, in the shape the theme's player scripts expect.
    eleventyConfig.addFilter('videoItems', (posts) =>
        (posts || []).filter((p) => p.data.video).map((p) => ({
            slug: p.fileSlug,
            title: p.data.title,
            url: p.url,
            feature_image: p.data.feature_image || null,
            banner_image: p.data.banner_image || null,
            logo_image: p.data.logo_image || null,
            embed_src: p.data.video,
            published_at: p.date.toISOString()
        })));

    // The other-language version of a post or page, or undefined.
    //   English item -> the Spanish item whose translation_of is its slug.
    //   Spanish item -> the English item named by its translation_of.
    eleventyConfig.addFilter('translation', (item, collections) => {
        if (!item) return undefined;
        const isPage = item.inputPath.includes('/pages/');
        const pool = isPage ? collections.pagesAll : (item.data.lang === 'es' ? collections.postsEn : collections.postsEs);
        if (item.data.lang === 'es') {
            return pool.find((p) => p.data.lang !== 'es' && p.fileSlug === item.data.translation_of);
        }
        return pool.find((p) => p.data.lang === 'es' && p.data.translation_of === item.fileSlug);
    });

    eleventyConfig.addFilter('itemFor', (all, inputPath) => all.find((p) => p.inputPath === inputPath));
    eleventyConfig.addFilter('findBySlug', (posts, slug) => (posts || []).find((p) => p.fileSlug === slug));

    // First N words of a post's text, like Ghost's {{excerpt words="N"}}.
    eleventyConfig.addFilter('excerpt', (item, words = 50) => {
        if (item.data.excerpt) return item.data.excerpt;
        // From the Markdown source, so it works before the post is rendered.
        const text = String(item.rawInput || '')
            .replace(/<figure[\s\S]*?<\/figure>/g, ' ')
            .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
            .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
            .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
            .replace(/(\*\*|__|\*|_)(\S[\s\S]*?\S|\S)\1/g, '$2')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/g, ' ')
            .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
            .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
            .replace(/\s+/g, ' ')
            .trim();
        const list = text.split(' ');
        return list.length > words ? list.slice(0, words).join(' ') : text;
    });

    eleventyConfig.addFilter('isoDate', (date) => new Date(date).toISOString());
    eleventyConfig.addFilter('rssDate', (date) => new Date(date).toUTCString());
    eleventyConfig.addFilter('year', () => new Date().getFullYear());
    eleventyConfig.addFilter('category', (slug, categories) => categories.find((c) => c.slug === slug));
    eleventyConfig.addFilter('json', (value) => JSON.stringify(value));
    eleventyConfig.addFilter('xmlEscape', (value) => String(value || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));

    return {
        dir: { input: 'src', output: '_site', includes: '_includes', layouts: '_includes/layouts', data: '_data' },
        markdownTemplateEngine: false,
        htmlTemplateEngine: 'njk'
    };
}
