#!/usr/bin/env python3
"""One-off migration: Ghost Content API JSON (in _export/) -> Markdown files.

Reads _export/posts.json and _export/pages.json (downloaded from the Ghost
Content API), writes src/posts/{en,es}/*.md and src/pages/*.md, and
downloads every image from Ghost's storage into src/images/.

- Posts tagged "donors" (members/donors only) are skipped.
- Ghost's call-to-action cards (tips, membership, signup) are removed.
- The first Bunny embed in a post becomes its `video` field.

Run from the repo root: python3 -I scripts/migrate-ghost.py
"""
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
EXPORT = os.path.join(ROOT, '_export')
SRC = os.path.join(ROOT, 'src')
IMAGE_DIR = os.path.join(SRC, 'images')
STORAGE = re.compile(r'https://storage\.ghost\.io/c/[^"\s)]+?/content/images/(?:size/[^/]+/)?([^"\s)?]+)')
SKIP_TAGS = {'donors', 'members'}
PUBLIC_TAGS = {'culture', 'interview', 'labor', 'music', 'politics', 'news', 'one-on-one'}

downloaded = {}


def local_image(url):
    """Download a Ghost-hosted image once; return its site path."""
    m = STORAGE.match(url)
    if not m:
        return url
    rel = m.group(1)
    if rel in downloaded:
        return downloaded[rel]
    original = re.sub(r'/size/[^/]+/', '/', url.split('?')[0])
    dest = os.path.join(IMAGE_DIR, rel)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if not os.path.exists(dest):
        try:
            with urllib.request.urlopen(original, timeout=60) as res, open(dest, 'wb') as fh:
                fh.write(res.read())
        except Exception as err:  # keep going, report at the end
            print('  image failed:', original, err, file=sys.stderr)
            downloaded[rel] = url
            return url
    downloaded[rel] = '/images/' + rel
    return downloaded[rel]


def localize_images(text):
    return STORAGE.sub(lambda m: local_image(m.group(0)), text)


def remove_cta_cards(body):
    # <div class="kg-card kg-cta-card ..."> ... </div> with nested divs.
    out = []
    i = 0
    pattern = re.compile(r'<div class="kg-card kg-cta-card')
    while True:
        m = pattern.search(body, i)
        if not m:
            out.append(body[i:])
            break
        out.append(body[i:m.start()])
        depth = 0
        j = m.start()
        tag = re.compile(r'<(/?)div\b[^>]*>')
        for t in tag.finditer(body, m.start()):
            depth += -1 if t.group(1) else 1
            if depth == 0:
                j = t.end()
                break
        i = j
    return ''.join(out)


def inline_md(fragment):
    """Inline HTML -> Markdown (bold, italics, links, line breaks)."""
    s = fragment
    s = re.sub(r'<span style="white-space: pre-wrap;">(.*?)</span>', r'\1', s, flags=re.S)
    s = re.sub(r'<br\s*/?>', '  \n', s)
    s = re.sub(r'<(strong|b)>(\s*)(.*?)(\s*)</\1>', lambda m: m.group(2) + ('**' + m.group(3) + '**' if m.group(3).strip() else m.group(3)) + m.group(4), s, flags=re.S)
    s = re.sub(r'<(em|i)(?: class="italic")?>(\s*)(.*?)(\s*)</\1>', lambda m: m.group(2) + ('*' + m.group(3) + '*' if m.group(3).strip() else m.group(3)) + m.group(4), s, flags=re.S)

    def link(m):
        attrs, text = m.group(1), m.group(2)
        href = re.search(r'href="([^"]*)"', attrs)
        href = html.unescape(href.group(1)) if href else ''
        href = re.sub(r'^https?://(www\.)?goodloser\.me(?=/)', '', href)
        return '[' + text + '](' + href.replace(' ', '%20').replace(')', '%29') + ')'
    s = re.sub(r'<a\b([^>]*)>(.*?)</a>', link, s, flags=re.S)
    if re.search(r'<(?!/?(?:code|sup|sub|u|s)\b)[a-z]', s):
        return None  # leftover markup: caller keeps the block as HTML
    return html.unescape(s).strip()


def html_to_markdown(body):
    body = re.sub(r'<!--kg-card-(begin|end): html-->', '', body)
    blocks = []
    pos = 0
    block_re = re.compile(r'<(p|h[1-6]|blockquote|figure|div|ul|ol|hr)\b[^>]*>', re.S)
    while pos < len(body):
        m = block_re.search(body, pos)
        if not m:
            rest = body[pos:].strip()
            if rest:
                blocks.append(rest)
            break
        gap = body[pos:m.start()].strip()
        if gap:
            blocks.append(gap)
        tag = m.group(1)
        if tag == 'hr':
            blocks.append('---')
            pos = m.end()
            continue
        # find the matching close tag (same tag, nested)
        depth = 0
        end = len(body)
        for t in re.finditer(r'<(/?)' + tag + r'\b[^>]*>', body[m.start():]):
            depth += -1 if t.group(1) else 1
            if depth == 0:
                end = m.start() + t.end()
                break
        raw = body[m.start():end]
        inner = raw[m.end() - m.start():raw.rfind('</')]
        md = None
        if tag == 'p':
            md = inline_md(inner)
        elif tag[0] == 'h':
            text = inline_md(inner)
            md = ('#' * int(tag[1]) + ' ' + text) if text is not None else None
        elif tag == 'blockquote':
            text = inline_md(re.sub(r'</?p>', '', inner))
            md = '> ' + text.replace('\n', '\n> ') if text is not None else None
        blocks.append(md if md is not None else raw.strip())
        pos = end
    return '\n\n'.join(b for b in blocks if b).strip() + '\n'


def first_video(body):
    """Pull the first Bunny embed (Ghost HTML card) out of the body."""
    m = re.search(r'<div style="position:relative;padding-top:56\.25%;">\s*<iframe src="(https://(?:player|iframe)\.mediadelivery\.net/embed/[^"?]+)[^"]*"[^>]*></iframe>\s*</div>', body)
    if not m:
        return None, body
    return m.group(1).replace('iframe.mediadelivery.net', 'player.mediadelivery.net'), body[:m.start()] + body[m.end():]


def yaml_str(value):
    return json.dumps(value, ensure_ascii=False)


def front_matter(data):
    lines = ['---']
    for key, value in data.items():
        if value is None or value == [] or value == '':
            continue
        if isinstance(value, bool):
            lines.append(f'{key}: {"true" if value else "false"}')
        elif isinstance(value, list):
            lines.append(f'{key}:')
            lines.extend(f'  - {yaml_str(v)}' for v in value)
        else:
            lines.append(f'{key}: {yaml_str(value)}')
    lines.append('---')
    return '\n'.join(lines) + '\n\n'


def english_slug(item, english_slugs):
    """The English post a Spanish one translates: hreflang link, else slug minus -es."""
    head = item.get('codeinjection_head') or ''
    m = re.search(r'hreflang="en"\s+href="https?://[^/]+/([^/"]+)/?"', head) or \
        re.search(r'href="https?://[^/]+/([^/"]+)/?"\s+hreflang="en"', head)
    if m and m.group(1) in english_slugs:
        return m.group(1)
    if item['slug'].endswith('-es') and item['slug'][:-3] in english_slugs:
        return item['slug'][:-3]
    # Long titles: Ghost truncated the Spanish slug; match on a shared prefix.
    base = item['slug'][:-3] if item['slug'].endswith('-es') else item['slug']
    candidates = [s for s in english_slugs if s.startswith(base) or base.startswith(s)]
    return candidates[0] if len(candidates) == 1 else None


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(text)


def convert(item, kind, english_slugs):
    tags = [t['slug'] for t in item.get('tags', [])]
    spanish = 'hash-es' in tags
    body = remove_cta_cards(item.get('html') or '')
    video, body = first_video(body) if kind == 'post' else (None, body)
    body = localize_images(body)
    data = {
        'title': item['title'],
        'date': item.get('published_at'),
    }
    if kind == 'post':
        data['tags'] = [t for t in tags if t in PUBLIC_TAGS]
        data['featured'] = bool(item.get('featured')) and not spanish
        data['video'] = video
    if spanish:
        data['lang'] = 'es'
        data['translation_of'] = english_slug(item, english_slugs)
    data['excerpt'] = item.get('custom_excerpt')
    if item.get('feature_image'):
        data['feature_image'] = local_image(item['feature_image'])
        data['feature_image_alt'] = item.get('feature_image_alt')
        data['feature_image_caption'] = item.get('feature_image_caption')
    data['meta_title'] = item.get('meta_title')
    data['meta_description'] = item.get('meta_description')
    return front_matter(data) + html_to_markdown(body)


def main():
    posts = json.load(open(os.path.join(EXPORT, 'posts.json')))['posts']
    pages = json.load(open(os.path.join(EXPORT, 'pages.json')))['pages']

    kept = [p for p in posts if not SKIP_TAGS & {t['slug'] for t in p['tags']} and p['visibility'] == 'public']
    skipped = [p['slug'] for p in posts if p not in kept]
    english_posts = {p['slug'] for p in kept if 'hash-es' not in {t['slug'] for t in p['tags']}}
    english_pages = {p['slug'] for p in pages if 'hash-es' not in {t['slug'] for t in p['tags']}}

    for p in kept:
        lang = 'es' if 'hash-es' in {t['slug'] for t in p['tags']} else 'en'
        write(os.path.join(SRC, 'posts', lang, p['slug'] + '.md'), convert(p, 'post', english_posts))
    for p in pages:
        write(os.path.join(SRC, 'pages', p['slug'] + '.md'), convert(p, 'page', english_pages))

    print(f'{len(kept)} posts and {len(pages)} pages written; {len(downloaded)} images.')
    print('Skipped (members/donors):', ', '.join(skipped))


if __name__ == '__main__':
    main()
