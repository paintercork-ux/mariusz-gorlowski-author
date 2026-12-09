"""Offline tests; never contact IndexNow or production."""
import json
import sys
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path
from unittest.mock import patch, MagicMock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from sitemap_urls import ORIGIN, NS, merge_sitemap, parse_sitemap, page_path
import notify_indexnow as ix


def url(path):
    return ORIGIN + path


def xml(urls):
    return '<urlset xmlns="%s">%s</urlset>' % (
        NS, "".join("<url><loc>%s</loc></url>" % u for u in urls))


class MetaParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.alternates = {}
        self.noindex = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a.get("href"))
        if tag == "link" and a.get("rel") == "alternate" and a.get("hreflang"):
            self.alternates[a["hreflang"]] = a.get("href")
        if tag == "meta" and a.get("name", "").lower() in ("robots", "googlebot", "bingbot"):
            self.noindex |= "noindex" in a.get("content", "").lower()


class SitemapTests(unittest.TestCase):
    def test_dedup_and_idempotence(self):
        with tempfile.TemporaryDirectory() as directory:
            p = Path(directory) / "sitemap.xml"
            p.write_text(xml([url("/"), url("/pl/"), url("/")]), encoding="utf-8")
            self.assertEqual(merge_sitemap(p, [url("/pl/"), url("/essay/"), url("/essay/")]), 3)
            first = p.read_bytes()
            self.assertEqual(parse_sitemap(first)[1], [url("/"), url("/pl/"), url("/essay/")])
            self.assertEqual(merge_sitemap(p), 3)
            self.assertEqual(p.read_bytes(), first)

    def test_preserves_first_metadata(self):
        with tempfile.TemporaryDirectory() as directory:
            p = Path(directory) / "sitemap.xml"
            p.write_text('<urlset xmlns="%s"><url><loc>%s</loc><lastmod>2026-12-08</lastmod></url>'
                         '<url><loc>%s</loc></url></urlset>' % (NS, url("/"), url("/")))
            merge_sitemap(p)
            self.assertIn("<lastmod>2026-12-08</lastmod>", p.read_text())

    def test_rejects_noncanonical_and_foreign(self):
        for bad in ("http://mariuszgorlowski.com/", "https://example.com/",
                    url("/index.html"), url("/pl/?a=1"), url("/a/#b"),
                    url("/../x/"), url("/assets/a.png"), url("/%2e%2e/")):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                page_path(bad)

    def test_all_public_pages(self):
        _, urls = parse_sitemap((ROOT / "sitemap.xml").read_text(encoding="utf-8"))
        self.assertEqual(len(urls), len(set(urls)))
        self.assertGreaterEqual(len(urls), 52)
        pages = {}
        for u in urls:
            with self.subTest(url=u):
                page = MetaParser()
                page.feed((ROOT / page_path(u)).read_text(encoding="utf-8"))
                self.assertEqual(page.canonicals, [u])
                self.assertFalse(page.noindex)
                pages[u] = page
        for u, page in pages.items():
            for lang in ("pl", "en"):
                with self.subTest(url=u, lang=lang):
                    self.assertIn(lang, page.alternates)
                    alternate = page.alternates[lang]
                    self.assertIn(alternate, pages)
                    self.assertIn(u, pages[alternate].alternates.values())
        for excluded in ("/curiosity/", "/privacy.html", "/pl/privacy.html"):
            self.assertNotIn(url(excluded), urls)


class IndexNowTests(unittest.TestCase):
    def test_selection(self):
        old = {url("/"), url("/pl/"), url("/old/")}
        new = {url("/"), url("/pl/"), url("/new/")}
        self.assertEqual(ix.select_urls(old, new, ["pl/index.html", "styles.css", "privacy.html"]),
                         sorted([url("/old/"), url("/new/"), url("/pl/")]))
        self.assertEqual(ix.select_urls(old, old, ["sitemap.xml"]), [])
        self.assertEqual(ix.select_urls(old, new, [], True), sorted(old | new))

    def test_key_and_payload(self):
        self.assertEqual((ROOT / ix.KEY_FILE).read_text().strip(), ix.KEY)
        result = ix.payload([url("/pl/"), url("/"), url("/")])
        self.assertEqual(result["urlList"], [url("/"), url("/pl/")])
        self.assertEqual(result["host"], "mariuszgorlowski.com")
        self.assertEqual(result["keyLocation"], url("/" + ix.KEY_FILE))

    def test_submit_200_and_202(self):
        for status in (200, 202):
            with patch.object(ix, "urlopen") as opener:
                opener.return_value.__enter__.return_value.status = status
                self.assertEqual(ix.submit_urls([url("/")]), status)
                req = opener.call_args.args[0]
                self.assertEqual(req.full_url, ix.ENDPOINT)
                self.assertEqual(req.get_method(), "POST")
                self.assertEqual(json.loads(req.data), ix.payload([url("/")]))

    def test_no_submission_on_branch(self):
        with patch.dict(ix.os.environ, {"GITHUB_REF": "refs/heads/draft/test",
                                         "GITHUB_EVENT_NAME": "pull_request"}), \
             patch.object(ix, "submit_urls") as send:
            with self.assertRaises(RuntimeError):
                ix.main()
            send.assert_not_called()

    def test_live_key_required(self):
        with patch.object(ix, "urlopen") as opener:
            r = opener.return_value.__enter__.return_value
            r.status = 200
            r.geturl.return_value = ix.KEY_URL
            r.read.return_value = b"wrong key"
            with self.assertRaises(RuntimeError):
                ix.verify_live_key(attempts=1)
            r.read.return_value = ix.KEY.encode()
            ix.verify_live_key(attempts=1)

    def test_successful_deployment_only(self):
        def run(sha, number, conclusion="success", status="completed", event="dynamic"):
            return {"name": ix.PAGES_WORKFLOW, "event": event, "head_branch": "main",
                    "head_sha": sha, "id": number, "run_number": number,
                    "workflow_id": 1, "conclusion": conclusion, "status": status}
        with patch.object(ix, "api_runs", side_effect=[
                [run("new", 3, "failure")]]) as api:
            with self.assertRaises(RuntimeError):
                ix.deployment_pair("owner/repo", "token", "new", attempts=1)
        with patch.object(ix, "api_runs", side_effect=[
                [run("new", 3)], [run("new", 3), run("old", 2), run("older", 1)]]):
            current, previous = ix.deployment_pair("owner/repo", "token", "new", attempts=1)
            self.assertEqual((current["head_sha"], previous["head_sha"]), ("new", "old"))


if __name__ == "__main__":
    unittest.main()
