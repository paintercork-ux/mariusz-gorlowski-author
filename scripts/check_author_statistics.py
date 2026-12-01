"""Verify collector coverage; read-only. Run before publishing any new author page."""
from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent
pattern=re.compile(r"^(?:pl/)?(?:writing|qr-finder|contact|curiosity|notebook|ai-guide|seven-faces-of-ai|siedem-twarzy-ai)(?:/[^/]+)*/index\.html$")
wanted=[]
for path in root.rglob("*.html"):
    rel=path.relative_to(root).as_posix()
    if rel in ("index.html","pl/index.html","privacy.html","pl/privacy.html") or pattern.fullmatch(rel):
        wanted.append(rel)
bad=[p for p in wanted if (root/p).read_text(encoding="utf-8").count('/author-statistics/collect.js?v=1')!=1]
if bad: raise SystemExit("Missing or duplicate collector: "+", ".join(bad))
print("Collector coverage:",len(wanted),"public HTML pages; private confirmation and preference pages excluded.")
