"""Checks for the portfolio page, in English and Spanish. Standard library only.

Usage (from the repository folder):  python tests/check_site.py
Runs on every push (Windows, macOS, Linux). Exits 1 if any check fails.
"""
import re
import struct
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = {"en": ROOT / "index.html", "es": ROOT / "es" / "index.html"}
SITE = "https://miguel-arias-sv.github.io/"

# Words that must never describe Miguel on this site (his naming rules).
BANNED = [r"\bMA\b", r"Master of Arts", r"M\.A\.", r"Data Scientist", r"\bEconomist\b",
          r"Maestr[ií]a en Econom[ií]a", r"M[áa]ster en Econom[ií]a", r"Cient[ií]fico de Datos", r"\b[Ee]conomista\b"]
DEGREE = {"en": "Graduate Studies in Economics", "es": "Estudios de posgrado en Economía"}
# Projects whose own site has a Spanish version: the Spanish page links to that one.
SPANISH_SITES = {SITE + "econometrics-lab/": SITE + "econometrics-lab/es/"}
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


def same_target(url):
    """The same place written from either page, so that the links of the two languages can be compared."""
    for english, spanish in SPANISH_SITES.items():
        if url == spanish:
            return english
    return SITE if url == SITE + "es/" else re.sub(r"^\.\./(?=.)", "", url)


def numbers(text):
    return sorted(re.findall(r"\d+(?:[.,]\d+)*", text))


def check_page(lang, path, check):
    html = path.read_text(encoding="utf-8")
    p = Page()
    p.feed(html)
    visible = " ".join(p.text)
    here = path.parent

    check("HTML tags balance", not p.errors and not p.stack, "; ".join(p.errors[:3]) or str(p.stack))
    check(f"page language is {lang}", f'<html lang="{lang}">' in html)
    check("ids are unique", len(p.ids) == len(set(p.ids)))
    for anchor in [h[1:] for h in p.links if h.startswith("#") and len(h) > 1]:
        check(f"anchor #{anchor} exists", anchor in p.ids)

    local = [s for s in p.links + p.srcs if not re.match(r"^(https?:|mailto:|#)", s)]
    for rel in sorted(set(local)):
        target = here / rel.split("?")[0]   # ?v=2 only renews caches
        check(f"local file {rel} exists", (target / "index.html" if rel.endswith("/") else target).is_file())
    for icon in sorted(set(re.findall(r'<use href="#([^"]+)"', html))):
        check(f"icon {icon} is defined", icon in p.ids)
    for img in p.imgs:
        check(f"image {img.get('src')} has alt text", bool(img.get("alt", "").strip()))
    for url in REQUIRED_LINKS:
        if lang == "es":
            url = SPANISH_SITES.get(url, url)
        check(f"links to {url}", url in p.links)
    insecure = [h for h in p.links + p.srcs if h.startswith("http:")]
    check("no insecure http:// links", not insecure, ", ".join(insecure))
    external_assets = [s for s in p.srcs if s.startswith("http") and not s.startswith(SITE)]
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
    check(f"Windsor degree named '{DEGREE[lang]}'", DEGREE[lang] in visible)

    own = SITE if lang == "en" else SITE + "es/"
    check("canonical and og:url are this page's address",
          f'<link rel="canonical" href="{own}">' in html and p.meta.get("og:url") == own)
    for code, address in (("en", SITE), ("es", SITE + "es/")):
        check(f"search engines are told about the {code} page",
              f'<link rel="alternate" hreflang="{code}" href="{address}">' in html)
    button = re.search(r'<a id="lang-switch"[^>]*href="([^"]+)"', html)
    other = PAGES["es" if lang == "en" else "en"]
    check("the language button opens the other page",
          bool(button) and (here / button.group(1) / "index.html").resolve() == other.resolve())
    return p, visible


def main():
    results = []
    pages = {}
    for lang, path in PAGES.items():
        def check(name, ok, detail="", lang=lang):
            results.append((f"[{lang}] {name}", ok, detail))
        pages[lang] = check_page(lang, path, check)

    # Both languages must carry the same facts: same sections, links, pictures and numbers.
    (en, en_text), (es, es_text) = pages["en"], pages["es"]
    results.append(("[en = es] same ids, in the same order", en.ids == es.ids, ""))
    for what in ("links", "srcs"):
        a, b = ([same_target(u) for u in getattr(page, what) if u not in ("es/", "../")] for page in (en, es))
        results.append((f"[en = es] same {what}", a == b, str(sorted(set(a) ^ set(b)))))
    a, b = numbers(en_text), numbers(es_text)
    odd = {n for n in a + b if a.count(n) != b.count(n)}
    results.append(("[en = es] same numbers in the text", a == b, ", ".join(sorted(odd))))

    resume = ROOT / "files" / "Miguel-Arias-Rodas-Resume.pdf"
    results.append(("resume PDF exists and is a PDF", resume.is_file() and resume.read_bytes()[:5] == b"%PDF-", ""))

    failed = [r for r in results if not r[1]]
    for name, ok, detail in results:
        print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))
    print(f"\n{len(results) - len(failed)} of {len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
