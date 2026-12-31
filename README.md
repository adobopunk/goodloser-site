# Good Loser Media website

The goodloser.me site: Eleventy builds it from Markdown files, Netlify hosts
it, and Decap CMS at `/admin/` edits it. It replaced the Ghost site
(good-loser.ghost.io) and the Ghost theme `good-loser-theme`; the look,
night mode, English/Spanish switch and video players are carried over from
that theme.

## Where things are

| What | Where |
| --- | --- |
| English posts | `src/posts/en/<slug>.md` → `/<slug>/` |
| Spanish posts | `src/posts/es/<slug>.md` → `/es/<slug>/` |
| Pages (About, Contact, both languages) | `src/pages/*.md` → `/<slug>/` |
| Site settings (menu, social links, contact details, email signup) | `src/_data/site.json` |
| Categories (Culture, Music...) | `src/_data/taxonomy.json` |
| Images | `src/images/` (editor uploads go to `src/images/uploads/`) |
| Templates | `src/_includes/` |
| Styles and scripts | `src/assets/css/`, `src/assets/js/` |
| Editor settings | `src/admin/config.yml` |
| Netlify build and old-URL redirects | `netlify.toml` |

Each post's front matter: `title`, `date`, `video` (Bunny embed address),
`tags` (category slugs; the first is the one shown), `featured`,
`feature_image`, `feature_image_alt`, `banner_image`, `logo_image`,
`excerpt`, `draft`. Spanish posts add `translation_of: <english slug>`.

## English and Spanish

A Spanish post is linked to its English post by `translation_of` ("English
version" in the editor). Linked posts get hreflang links, the ES/EN switch
goes between them, and the Spanish homepage, tag pages and video players use
the Spanish title and text. Readers who picked ES, or whose browser's first
language is Spanish (until they pick), are sent to the Spanish version of
any page that has one.

Spanish versions are written by hand now (the Ghost webhook service used to
translate them).

## Video players

- **Homepage banner:** the four newest English posts with `featured: true`
  and a `video`.
- **Tag pages:** every English post in that category with a `video`.

Both read JSON that the build writes to `/api/videos/<playlist>.json`
(`src/api/videos.njk`), so they need no server.

## Email signup

Off until a newsletter service is chosen. Turn it on under Settings → Site →
Email signup in the editor (or `signup` in `src/_data/site.json`): set the
service's embed form address and switch on "Show the signup box". The form
sends `email` and a `tag` of `en` or `es`.

## Contact form

Netlify Forms handles it (form name `contact`). Submissions appear in the
Netlify dashboard under Forms; set email notifications under Site
configuration → Notifications → Form submission notifications.

## Development

```bash
npm install
npm run dev     # http://localhost:8080, rebuilds on save
npm run build   # writes _site/
```

To use the editor against local files: run `npx decap-server` in another
terminal, then open http://localhost:8080/admin/.

## Editor sign-in

Decap signs in with GitHub accounts that can write to the repo, through
Netlify's OAuth service:

1. On GitHub: Settings → Developer settings → OAuth Apps → New OAuth App.
   Homepage URL `https://www.goodloser.me`, callback URL
   `https://api.netlify.com/auth/done`. Copy the client ID and generate a
   client secret.
2. On Netlify: Site configuration → Access & security → OAuth →
   Install provider → GitHub, and paste both.

## Migration

`scripts/migrate-ghost.py` made the Markdown files from a Ghost Content API
download (December 2026). It skipped the members/donors posts and removed
Ghost's tip, membership and signup cards. It isn't needed again.
