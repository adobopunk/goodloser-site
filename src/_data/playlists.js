import categories from './categories.js';

// Playlist files written to /api/videos/: the homepage banner's featured
// list plus one per category.
export default ['featured', ...categories.map((c) => c.slug)];
