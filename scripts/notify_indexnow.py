"""Notify IndexNow only after the corresponding main-branch Pages deployment succeeds."""
import json
import os
import subprocess
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import URLError

from sitemap_urls import ORIGIN, page_path, parse_sitemap

ROOT = Path(__file__).resolve().parents[1]
KEY = "8263cacfc2ae4e11a1354968649a5833"
KEY_FILE = KEY + ".txt"
KEY_URL = ORIGIN + "/" + KEY_FILE
HOST = "mariuszgorlowski.com"
ENDPOINT = "https://api.indexnow.org/indexnow"
PAGES_WORKFLOW = "pages build and deployment"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True)


def canonical_urls(xml):
    return set(parse_sitemap(xml)[1])


def select_urls(old, new, changed_paths, initial=False):
    """New/removed sitemap URLs plus changed canonical HTML; never assets or noindex pages."""
    changed_paths = set(changed_paths)
    if initial:
        return sorted(old ^ new | new)
    return sorted((old ^ new) | {
        url for url in old | new if page_path(url) in changed_paths
    })


def payload(urls):
    urls = sorted(set(urls))
    for url in urls:
        page_path(url)
    if not urls or len(urls) > 10000:
        raise ValueError("IndexNow requires 1–10000 URLs")
    return {"host": HOST, "key": KEY, "keyLocation": KEY_URL, "urlList": urls}


def api_runs(repo, token, **params):
    url = ("https://api.github.com/repos/" + repo + "/actions/runs?"
           + urlencode({"branch": "main", "per_page": 100, **params}))
    req = Request(url, headers={"Accept": "application/vnd.github+json",
                                "Authorization": "Bearer " + token,
                                "X-GitHub-Api-Version": "2022-11-28",
                                "User-Agent": "author-indexnow"})
    with urlopen(req, timeout=20) as response:
        return json.load(response)["workflow_runs"]


def is_pages_run(run):
    return (run.get("name") == PAGES_WORKFLOW
            and run.get("event") == "dynamic"
            and run.get("head_branch") == "main")


def deployment_pair(repo, token, sha, attempts=24, delay=15):
    """Find this exact deployed commit, then the previous successful Pages deployment."""
    for attempt in range(attempts):
        runs = [r for r in api_runs(repo, token, head_sha=sha)
                if is_pages_run(r) and r.get("head_sha") == sha]
        successful = [r for r in runs if r.get("conclusion") == "success"
                      and r.get("status") == "completed"]
        if successful:
            current = max(successful, key=lambda r: r["run_number"])
            previous = [r for r in api_runs(repo, token, status="success")
                        if is_pages_run(r) and r.get("status") == "completed"
                        and r.get("conclusion") == "success"
                        and r["workflow_id"] == current["workflow_id"]
                        and r["run_number"] < current["run_number"]
                        and r["head_sha"] != sha]
            if not previous:
                raise RuntimeError("Cannot establish previous successful Pages deployment")
            before = max(previous, key=lambda r: r["run_number"])
            return current, before
        if attempt + 1 < attempts:
            time.sleep(delay)
    raise RuntimeError("No successful Pages deployment for this commit; nothing submitted")


def verify_live_key(attempts=8, delay=15):
    for attempt in range(attempts):
        try:
            req = Request(KEY_URL, headers={"Cache-Control": "no-cache",
                                           "User-Agent": "author-indexnow"})
            with urlopen(req, timeout=15) as response:
                if (response.status == 200 and response.geturl() == KEY_URL
                        and response.read(256).decode("utf-8").strip() == KEY):
                    return
        except (URLError, TimeoutError, UnicodeError):
            pass
        if attempt + 1 < attempts:
            time.sleep(delay)
    raise RuntimeError("IndexNow key is not available on the live site; nothing submitted")


def submit_urls(urls):
    req = Request(ENDPOINT, data=json.dumps(payload(urls)).encode("utf-8"),
                  headers={"Content-Type": "application/json; charset=utf-8",
                           "User-Agent": "author-indexnow"}, method="POST")
    with urlopen(req, timeout=30) as response:
        status = response.status
    if status not in (200, 202):
        raise RuntimeError("Unexpected IndexNow response: %s" % status)
    return status


def main():
    if (os.environ.get("GITHUB_REF") != "refs/heads/main"
            or os.environ.get("GITHUB_EVENT_NAME") not in ("push", "workflow_dispatch")):
        raise RuntimeError("IndexNow live submission is allowed only on main after deployment")
    sha = os.environ["GITHUB_SHA"]
    if git("rev-parse", "HEAD").strip() != sha:
        raise RuntimeError("Checkout does not match workflow commit")
    if (ROOT / KEY_FILE).read_text(encoding="utf-8").strip() != KEY:
        raise RuntimeError("Local key mismatch")
    current, previous = deployment_pair(os.environ["GITHUB_REPOSITORY"],
                                        os.environ["GH_TOKEN"], sha)
    before = previous["head_sha"]
    subprocess.check_call(["git", "merge-base", "--is-ancestor", before, sha], cwd=ROOT)
    old = canonical_urls(git("show", before + ":sitemap.xml"))
    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    _, entries = parse_sitemap(sitemap)
    if len(entries) != len(set(entries)):
        raise RuntimeError("Current sitemap contains duplicate URLs")
    new = set(entries)
    changed = git("diff", "--name-only", "--no-renames", "-z", before, sha).split("\0")
    initial = not subprocess.check_output(["git", "ls-tree", "--name-only", before,
                                           "--", KEY_FILE], cwd=ROOT, text=True).strip()
    urls = select_urls(old, new, changed, initial)
    print("Pages success: %s; previous: %s" % (current["id"], previous["id"]))
    if not urls:
        print("No changed public URLs; nothing submitted")
        return
    verify_live_key()
    print("IndexNow URLs (%d):\n%s" % (len(urls), "\n".join(urls)))
    status = submit_urls(urls)
    print("IndexNow HTTP %d: %s; this is not confirmation of indexing." %
          (status, "accepted" if status == 200 else "received; key validation pending"))


if __name__ == "__main__":
    main()
