"""Illustrated editorial essay cards, independent of the full reader pages."""
from html import escape


def _meta(item, lang, translations):
    return translations[item["id"]] if lang == "pl" else item


def _image(item, meta, href, eager=False):
    card = bool(item.get("card_image"))
    stem = "card_image" if card else "image"
    src = meta.get(stem) or item.get(stem)
    if not src:
        return ""
    alt = meta.get(stem + "_alt", item.get(stem + "_alt", ""))
    w = int(item[stem + "_width"])
    h = int(item[stem + "_height"])
    loading = 'fetchpriority="high"' if eager else 'loading="lazy"'
    return (f'<a class="magazine-image" href="{escape(href, quote=True)}" aria-label="{escape(meta["title"], quote=True)}">'
            f'<img src="{escape(src, quote=True)}" width="{w}" height="{h}" alt="{escape(alt, quote=True)}" decoding="async" {loading}></a>')


def _date(item, lang, date_label):
    return f'<time datetime="{item["date"]}">{date_label(item["date"], lang)}</time>'


def _feature(item, lang, translations, reader_path, date_label, home=False):
    pl = lang == "pl"
    meta = _meta(item, lang, translations)
    href = reader_path(item, lang, translations)
    latest = "Najnowszy esej" if pl else "Latest essay"
    read = "Przeczytaj cały esej" if pl else "Read the full essay"
    listing = "/pl/writing/essays/" if pl else "/writing/essays/"
    all_label = "Wszystkie eseje" if pl else "All essays"
    heading = "h2" if home else "h3"
    heading_id = ' id="latest-essay-title"' if home else ""
    read_id = '' if home else f' id="full-{escape(item["id"])}"'
    more = f'<a class="magazine-all" href="{listing}">{all_label} <span aria-hidden="true">→</span></a>' if home else ''
    return (f'<article class="magazine-feature{ " magazine-home-feature" if home else ""}">'
            f'{_image(item, meta, href, eager=True)}<div class="magazine-feature-copy">'
            f'<div class="magazine-kicker"><span>{latest}</span>{_date(item, lang, date_label)}</div>'
            f'<{heading}{heading_id}>{escape(meta["title"])}</{heading}>'
            f'<p class="magazine-lead">{escape(meta["description"])}</p>'
            f'<div class="magazine-actions"><a class="v4-read-essay"{read_id} href="{href}">{read} <span aria-hidden="true">→</span></a>{more}</div>'
            '</div></article>')


def _archive(item, lang, translations, reader_path, date_label):
    pl = lang == "pl"
    meta = _meta(item, lang, translations)
    href = reader_path(item, lang, translations)
    read = "Przeczytaj esej" if pl else "Read the essay"
    social = "Oryginalny wpis na" if pl else "Original post on"
    image = _image(item, meta, href)
    links = "".join(f'<a href="{escape(l["url"], quote=True)}" target="_blank" rel="noopener noreferrer">{social} {escape(l["label"])} <span aria-hidden="true">↗</span></a>' for l in item["links"] if l["label"].strip().casefold() != "facebook")
    return (f'<article class="magazine-entry{ " magazine-no-image" if not image else ""}">{image}'
            f'<div class="magazine-entry-copy"><div class="magazine-date">{_date(item, lang, date_label)}</div>'
            f'<h3><a href="{href}">{escape(meta["title"])}</a></h3>'
            f'<p>{escape(meta.get("card_description", meta["description"]))}</p>'
            f'<a class="magazine-read" id="full-{escape(item["id"])}" href="{href}">{read} <span aria-hidden="true">→</span></a>'
            + (f'<div class="magazine-social">{links}</div>' if links else '') + '</div></article>')


def essay_listing(items, lang, translations, reader_path, date_label):
    if not items:
        return ""
    items = sorted(items, key=lambda x: (x["date"], x["id"]), reverse=True)
    earlier = "Wcześniejsze eseje" if lang == "pl" else "Earlier essays"
    archive = ''.join(_archive(item, lang, translations, reader_path, date_label) for item in items[1:])
    return ('<div class="essay-magazine">' + _feature(items[0], lang, translations, reader_path, date_label)
            + (f'<section class="magazine-archive" aria-labelledby="magazine-archive-title"><h3 id="magazine-archive-title">{earlier}</h3><div class="magazine-grid">{archive}</div></section>' if archive else '')
            + '</div>')


def home_feature(item, lang, translations, reader_path, date_label):
    return ('<section class="home-latest container essay-magazine" aria-labelledby="latest-essay-title">'
            + _feature(item, lang, translations, reader_path, date_label, home=True) + '</section>')
