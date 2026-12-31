import taxonomy from './taxonomy.json' with { type: 'json' };

// Categories (Culture, Music...), edited under Settings > Categories in
// /admin/. Each gets /tag/{slug}/, /es/tag/{slug}/ and a video playlist.
export default taxonomy.categories;
