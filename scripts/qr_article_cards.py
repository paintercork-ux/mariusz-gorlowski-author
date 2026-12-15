"""Editorial QR FINDER cards; publication metadata remains the source of truth."""
from html import escape

def qr_listing(items, lang, translations, date_label):
    items = sorted(items, key=lambda x: (x["date"], x["id"]), reverse=True)
    if not items:
        return ""
    pl = lang == "pl"
    prefix = "/pl" if pl else ""
    def card(item, latest=False):
        meta = translations[item["id"]] if pl else item
        title, desc = escape(meta["title"]), escape(meta["description"])
        slug = item.get("article_slug")
        href = f'{prefix}/qr-finder/articles/{slug}/' if slug else item["links"][0]["url"]
        href = escape(href, quote=True)
        external = '' if slug else ' target="_blank" rel="noopener noreferrer"'
        image = escape(item.get("article_image", "/assets/tags.webp"), quote=True)
        alt = escape(meta.get("article_image_alt", item.get("article_image_alt", meta["title"])), quote=True)
        label = ("Przeczytaj cały artykuł" if latest else "Przeczytaj artykuł") if pl else ("Read the full article" if latest else "Read the article")
        klass = "qfp-article-feature" if latest else "qfp-article-entry"
        kicker = ('<span class="qfp-kicker">' + ("Najnowszy artykuł" if pl else "Latest article") + '</span>') if latest else ''
        loading = 'fetchpriority="high"' if latest else 'loading="lazy"'
        return (f'<article class="{klass}"><a class="qfp-article-image" href="{href}"{external}>'
                f'<img src="{image}" alt="{alt}" decoding="async" {loading}/></a>'
                f'<div class="qfp-article-copy">{kicker}<time class="qfp-article-date" datetime="{item["date"]}">{date_label(item["date"], lang)}</time>'
                f'<h3><a href="{href}"{external}>{title}</a></h3><p>{desc}</p>'
                f'<a class="qfp-link v4-qr-read" href="{href}"{external}>{label} <span aria-hidden="true">{"→" if slug else "↗"}</span></a></div></article>')
    archive_title = "Wcześniejsze artykuły" if pl else "Earlier articles"
    return card(items[0], True) + (f'<section class="qfp-archive" aria-labelledby="qr-archive-title"><h3 id="qr-archive-title" class="qfp-archive-title">{archive_title}</h3><div class="qfp-article-grid">' + "".join(card(item) for item in items[1:]) + "</div></section>" if len(items) > 1 else "")
