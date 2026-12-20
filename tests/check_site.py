"""Checks for the portfolio page. Standard library only.

Usage (from the repository folder):  python tests/check_site.py
Runs on every push (Windows, macOS, Linux). Exits 1 if any check fails.
"""
import re
import struct
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "index.html"
SITE = "https://miguel-arias-sv.github.io/"

# Words that must never describe Miguel on this site (his naming rules).
BANNED = [r"\bMA\b", r"Master of Arts", r"M\.A\.", r"Data Scientist", r"\bEconomist\b"]
# Anything that looks like a phone number or a home address must not be published.
PRIVATE = [r"\+?1?[\s.-]*\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}", r"\b\d{1,5}\s+\w+\s+(Street|St\.|Avenue|Ave\.|Road|Rd\.)\b"]
REQUIRED_LINKS = [
    "https://www.linkedin.com/in/miguelgarias95/",
    "https://github.com/miguel-arias-sv",
    "https://orcid.org/0000-0001-5346-0770",
    "https://www.credly.com/users/miguel-geovanny-arias-rodas/badges",
    "mailto:miguel.arias.data@gmail.com",
    "https://miguel-arias-sv.github.io/toronto-311-equity/",
    "https://github.com/christiantrudeau/coincidence-Shapley-serial",
    "https://github.com/miguel-arias-sv/cchs-rx-income-gradient",
    "https://miguel-arias-sv.github.io/rbc-model-r/",
    "https://miguel-arias-sv.github.io/micro-theory-lab/",
    "https://miguel-arias-sv.github.io/classification-lab/",
    "https://miguel-arias-sv.github.io/econometrics-lab/",
    "https://miguel-arias-sv.github.io/bert-sentiment/",
    "https://github.com/miguel-arias-sv/BetterMarkItDown",
    "https://github.com/miguel-arias-sv/cappy-buddy-ai",
]


class Page(HTMLParser):
    VOID = {"meta", "link", "img", "br", "hr", "input", "source", "wbr", "area", "base", "col", "embed", "track"}

    def __init__(self):
        super().__init__()
        self.links, self.srcs, self.meta, self.ids, self.imgs = [], [], {}, [], []
        self.stack, self.errors, self.text = [], [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "a" and "href" in a:
            self.links.append(a["href"])
        if tag == "link" and a.get("rel") == "canonical":
            pass
        elif tag in ("img", "link", "script") and (a.get("src") or a.get("href")):
            self.srcs.append(a.get("src") or a.get("href"))
        if tag == "img":
            self.imgs.append(a)
        if tag == "meta":
            key = a.get("property") or a.get("name")
            if key:
                self.meta[key] = a.get("content", "")
        if tag not in self.VOID:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if tag in self.VOID:
            return
        if not self.stack or self.stack[-1] != tag:
            self.errors.append(f"unexpected </{tag}> (open: {self.stack[-3:]})")
            if tag in self.stack:
                while self.stack and self.stack.pop() != tag:
                    pass
            return
        self.stack.pop()

    def handle_data(self, data):
        self.text.append(data)


def png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    return struct.unpack(">II", head[16:24])


def main():
    html = PAGE.read_text(encoding="utf-8")
    p = Page()
    p.feed(html)
    visible = " ".join(p.text)
    results = []

    def check(name, ok, detail=""):
        results.append((name, ok, detail))

    check("HTML tags balance", not p.errors and not p.stack, "; ".join(p.errors[:3]) or str(p.stack))
    check("ids are unique", len(p.ids) == len(set(p.ids)))
    for anchor in [h[1:] for h in p.links if h.startswith("#") and len(h) > 1]:
        check(f"anchor #{anchor} exists", anchor in p.ids)

    local = [s for s in p.links + p.srcs if not re.match(r"^(https?:|mailto:|#)", s)]
    for rel in sorted(set(local)):
        check(f"local file {rel} exists", (ROOT / rel.split("?")[0]).is_file())   # ?v=2 only renews caches
    for icon in sorted(set(re.findall(r'<use href="#([^"]+)"', html))):
        check(f"icon {icon} is defined", icon in p.ids)
    for img in p.imgs:
        check(f"image {img.get('src')} has alt text", bool(img.get("alt", "").strip()))
    for url in REQUIRED_LINKS:
        check(f"links to {url}", url in p.links)
    insecure = [h for h in p.links + p.srcs if h.startswith("http:")]
    check("no insecure http:// links", not insecure, ", ".join(insecure))
    external_assets = [s for s in p.srcs if s.startswith("http")]
    check("no assets loaded from other sites (privacy)", not external_assets, ", ".join(external_assets))

    for key in ("og:title", "og:description", "og:image", "og:url", "twitter:card", "description"):
        check(f"meta {key} present", bool(p.meta.get(key)))
    og = p.meta.get("og:image", "")
    check("og:image is an absolute URL on this site", og.startswith(SITE))
    card = ROOT / og.replace(SITE, "")
    check("og:image file exists", card.is_file())
    if card.is_file():
        check("og:image is 1200x630", png_size(card) == (1200, 630), str(png_size(card)))

    for pat in BANNED:
        hits = re.findall(pat, visible) + re.findall(pat, " ".join(p.meta.values()))
        check(f"no banned wording /{pat}/", not hits, ", ".join(hits))
    for pat in PRIVATE:
        hits = re.findall(pat, html)
        check(f"no private data /{pat[:24]}.../", not hits, ", ".join(map(str, hits)))
    check("Windsor degree named 'Graduate Studies in Economics'", "Graduate Studies in Economics" in visible)

    resume = ROOT / "files" / "Miguel-Arias-Rodas-Resume.pdf"
    check("resume PDF exists and is a PDF", resume.is_file() and resume.read_bytes()[:5] == b"%PDF-")

    failed = [r for r in results if not r[1]]
    for name, ok, detail in results:
        print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))
    print(f"\n{len(results) - len(failed)} of {len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
