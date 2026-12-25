"""Shared, idempotent sitemap writer for the static author website."""
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

ORIGIN = "https://mariuszgorlowski.com"
NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
TAG = lambda name: "{%s}%s" % (NS, name)


def page_path(url):
    """Only accept canonical HTML URLs belonging to this public site."""
    parts = urlsplit(url)
    if (parts.scheme != "https" or parts.netloc != "mariuszgorlowski.com"
            or parts.query or parts.fragment or not parts.path.startswith("/")
            or any(c in parts.path for c in ("%", "\\"))
            or any(p in (".", "..") for p in parts.path.split("/"))):
        raise ValueError("Invalid public sitemap URL: " + url)
    if parts.path.endswith("/"):
        return parts.path.lstrip("/") + "index.html"
    if parts.path.endswith(".html") and not parts.path.endswith("/index.html"):
        return parts.path.lstrip("/")
    raise ValueError("Expected canonical HTML page: " + url)


def parse_sitemap(xml):
    root = ET.fromstring(xml)
    if root.tag != TAG("urlset"):
        raise ValueError("Expected sitemap urlset")
    urls = []
    for entry in root:
        if entry.tag != TAG("url") or len(entry.findall(TAG("loc"))) != 1:
            raise ValueError("Invalid sitemap entry")
        url = entry.findtext(TAG("loc"))
        if not url:
            raise ValueError("Missing sitemap URL")
        page_path(url)
        urls.append(url)
    return root, urls


def merge_sitemap(path, additions=()):
    """Preserve first entries and metadata; remove duplicates even on a no-op build."""
    path = Path(path)
    original = path.read_text(encoding="utf-8")
    root, urls = parse_sitemap(original)
    seen = set()
    changed = False
    for entry, url in zip(list(root), urls):
        if url in seen:
            root.remove(entry)
            changed = True
        else:
            seen.add(url)
    for url in additions:
        page_path(url)
        if url not in seen:
            entry = ET.SubElement(root, TAG("url"))
            ET.SubElement(entry, TAG("loc")).text = url
            seen.add(url)
            changed = True
    if changed:
        ET.register_namespace("", NS)
        ET.register_namespace("image", "http://www.google.com/schemas/sitemap-image/1.1")
        root.text = "\n  "
        for entry in root:
            entry.tail = "\n  "
        if len(root):
            root[-1].tail = "\n"
        path.write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                        + ET.tostring(root, encoding="unicode") + "\n",
                        encoding="utf-8")
    return len(seen)


if __name__ == "__main__":
    import sys
    if len(sys.argv) < 2:
        raise SystemExit("Usage: sitemap_urls.py sitemap.xml [URL ...]")
    print("Sitemap: %d unique URLs" % merge_sitemap(sys.argv[1], sys.argv[2:]))
