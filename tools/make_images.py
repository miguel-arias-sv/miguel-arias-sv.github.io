"""Make the web images for the portfolio page: photos, project thumbnails, maple leaf and social card.

The icons (assets/favicon.svg, assets/apple-touch-icon.png) are traced from Miguel's drawing and are not made here.

Usage (from the repository folder):  python -I tools/make_images.py
Needs Pillow. Reads images from the sibling project folders in "Repository Ideas"
(../toronto-311-equity or ../ontario-311-equity, ../rbc-model-r, ...), so it only runs on Miguel's
computer; the outputs in assets/ are committed and nothing here runs on GitHub.
Photos come from Miguel's photo folder (set PORTFOLIO_PHOTOS to change it); only cropped, resized copies with no
camera metadata are written to assets/photos/.
"""
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
REPOS = ROOT.parent
IMG = ROOT / "assets" / "img"
PHOTOS_OUT = ROOT / "assets" / "photos"
PHOTOS_IN = Path(os.environ.get("PORTFOLIO_PHOTOS", ROOT.parent.parent / "Work in Canada" / "Photos by Miguel"))
# Palette shared with BetterMarkItDown: 8d1216, ac4d36, 821119
RED = (141, 18, 22)
RUST = (172, 77, 54)
DEEP = (130, 17, 25)
INK = (33, 26, 26)
GREY = (98, 88, 86)
PAPER = (255, 255, 255)
TINT = (250, 240, 237)
THUMB = (800, 420)

# An original stylised maple leaf on a 100 x 100 grid (right half, mirrored for the left).
_RIGHT = [(50, 0), (57, 14), (65, 10), (62, 34), (74, 22), (77, 29), (91, 26), (86, 41), (93, 45), (72, 61),
          (75, 69), (53, 65), (53, 88)]
LEAF = _RIGHT + [(100 - x, y) for x, y in reversed(_RIGHT[1:])]

# Photo crops (left, top, right, bottom) in the original pixels, all 4:5, chosen so Miguel is the subject.
PHOTOS = {
    "portrait.webp": ("IMG-20240828-WA0024.jpg", (130, 0, 812, 853)),
    "agri-talk.webp": ("IMG-20240828-WA0026.jpg", (420, 0, 1102, 853)),
    "field-drones.webp": ("IMG_0596~2.jpg", (0, 507, 2750, 3944)),
    "teaching.webp": ("IMG-20240321-WA0034.jpg", (880, 0, 3299, 3024)),
}


def font(bold=False, size=40, semibold=False):
    names = (["seguisb.ttf"] if semibold else []) + (["segoeuib.ttf"] if bold else ["segoeui.ttf"]) \
        + (["DejaVuSans-Bold.ttf"] if bold else ["DejaVuSans.ttf"])
    for name in names:
        for folder in (Path("C:/Windows/Fonts"), Path("/usr/share/fonts/truetype/dejavu")):
            if (folder / name).exists():
                return ImageFont.truetype(str(folder / name), size)
    return ImageFont.load_default(size)


def first(*paths):
    for p in paths:
        if p.exists():
            return p
    raise FileNotFoundError(paths[0])


def cover(im, size):
    """Scale to fill `size`, cropping the overflow (centred)."""
    w, h = size
    s = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def contain(im, size, bg=PAPER, pad=24):
    """Scale to fit inside `size` minus padding, centred on a plain background."""
    w, h = size
    s = min((w - 2 * pad) / im.width, (h - 2 * pad) / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    out = Image.new("RGB", size, bg)
    out.paste(im, ((w - im.width) // 2, (h - im.height) // 2), im if im.mode == "RGBA" else None)
    return out


def save(im, name):
    path = IMG / name
    im.convert("RGB").save(path, "WEBP", quality=82, method=6)
    print("wrote", path.relative_to(ROOT), f"{path.stat().st_size // 1024} KB")


def leaf_svg():
    pts = " ".join(f"{x},{y}" for x, y in LEAF)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
           f'<polygon points="{pts}" fill="#8d1216"/></svg>\n')
    (ROOT / "assets" / "maple-leaf.svg").write_text(svg, encoding="utf-8")
    print("wrote assets/maple-leaf.svg")


def draw_leaf(im, box, colour, alpha):
    """Paste a translucent leaf into `im` inside box (x, y, size)."""
    x0, y0, size = box
    layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).polygon([(x0 + x * size / 100, y0 + y * size / 100) for x, y in LEAF],
                                  fill=colour + (alpha,))
    return Image.alpha_composite(im.convert("RGBA"), layer).convert("RGB")


def photos():
    PHOTOS_OUT.mkdir(parents=True, exist_ok=True)
    out = {}
    for name, (src, box) in PHOTOS.items():
        im = ImageOps.exif_transpose(Image.open(PHOTOS_IN / src)).convert("RGB").crop(box)
        im = im.resize((720, 900), Image.LANCZOS)
        path = PHOTOS_OUT / name
        im.save(path, "WEBP", quality=80, method=6)   # no exif= argument: camera metadata is dropped
        print("wrote", path.relative_to(ROOT), f"{path.stat().st_size // 1024} KB")
        out[name] = im
    return out


def numbers_tile():
    """The replication package has no picture: show its three headline numbers instead."""
    im = Image.new("RGB", THUMB, TINT)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 12, THUMB[1]), fill=RED)
    d.text((56, 42), "Replication package", font=font(size=30, semibold=True), fill=GREY)
    rows = [("78,480", "problems reproduced exactly"),
            ("56 / 56", "numerical claims re-checked"),
            ("213,840", "variants in a robustness check")]
    y = 108
    for big, small in rows:
        d.text((56, y), big, font=font(bold=True, size=62), fill=RED)
        d.text((340, y + 22), small, font=font(size=26), fill=INK)
        y += 96
    return im


def social_card(portrait):
    W, H = 1200, 630
    im = Image.new("RGB", (W, H), PAPER)
    im = draw_leaf(im, (560, 300, 300), RED, 14)        # faint watermark
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 16, H), fill=RED)
    d.text((64, 70), "Miguel Arias Rodas", font=font(bold=True, size=64), fill=INK)
    lines = ["Data and policy analysis with public data,",
             "research software, and teaching AI and data"]
    for i, line in enumerate(lines):
        d.text((64, 168 + i * 46), line, font=font(size=34), fill=GREY)
    facts = ["Led the Data Office of El Salvador's Ministry",
             "of Agriculture and Livestock (2023–2026)",
             "Graduate Research Assistant, University of Windsor (2026)",
             "Google Cloud Certified Associate Cloud Engineer"]
    y = 300
    for i, f in enumerate(facts):
        bullet = i != 1
        if bullet:
            d.ellipse((66, y + 14, 78, y + 26), fill=RED)
        d.text((96, y), f, font=font(size=27), fill=INK)
        y += 40 if i == 0 else 50
    d.text((64, 540), "miguel-arias-sv.github.io", font=font(bold=True, size=30), fill=RED)
    # photo on the right, full height
    ph = portrait.resize((round(H * 0.8), H), Image.LANCZOS).crop((0, 0, 330, H))
    im.paste(ph, (W - 330, 0))
    d.rectangle((W - 336, 0, W - 331, H), fill=RED)
    path = ROOT / "assets" / "social-card.png"
    im.save(path, optimize=True)
    print("wrote", path.relative_to(ROOT), f"{path.stat().st_size // 1024} KB")


def main():
    IMG.mkdir(parents=True, exist_ok=True)
    t311 = first(REPOS / "toronto-311-equity" / "assets" / "social-card.png",
                 REPOS / "ontario-311-equity" / "assets" / "social-card.png")
    out = {
        "toronto-311.webp": cover(Image.open(t311), THUMB),
        "cchs-rx.webp": contain(Image.open(REPOS / "cchs-rx-income-gradient" / "results" /
                                           "main_models" / "fig_income_gaps.png"), THUMB, pad=14),
        "shapley-serial.webp": numbers_tile(),
        "rbc-model-r.webp": cover(Image.open(REPOS / "rbc-model-r" / "social-card.png"), THUMB),
        "micro-theory-lab.webp": cover(Image.open(REPOS / "micro-theory-lab" / "figures" /
                                                  "social-card.png"), THUMB),
        # Trimmed a little: the card has rounded white corners.
        "classification-lab.webp": cover(Image.open(REPOS / "classification-lab" / "figures" / "social-card.png")
                                         .convert("RGB").crop((20, 11, 1180, 620)), THUMB),
        "econometrics-lab.webp": cover(Image.open(REPOS / "econometrics-lab" / "figures" / "social-card.png")
                                       .convert("RGB").crop((20, 11, 1180, 620)), THUMB),
        "bert-sentiment.webp": cover(Image.open(REPOS / "bert-sentiment" / "figures" / "social-card.png")
                                     .convert("RGB").crop((20, 11, 1180, 620)), THUMB),
        "bettermarkitdown.webp": cover(Image.open(REPOS / "BetterMarkItDown" / "assets" /
                                                  "banner.png").convert("RGB"), THUMB),
        "cappy-buddy.webp": contain(Image.open(REPOS / "cappy-buddy-ai" / "docs" / "moods.png")
                                    .convert("RGBA"), THUMB, bg=(246, 241, 232), pad=30),
    }
    for name, im in out.items():
        save(im, name)
    leaf_svg()
    pics = photos()
    social_card(pics["portrait.webp"])


if __name__ == "__main__":
    main()
