"""Make the web images for the portfolio page: project thumbnails and the social preview card.

Usage (from the repository folder):  python -I tools/make_images.py
Needs Pillow. Reads images from the sibling project folders in "Repository Ideas"
(../toronto-311-equity or ../ontario-311-equity, ../rbc-model-r, ...), so it only runs on Miguel's
computer; the outputs in assets/ are committed and nothing here runs on GitHub.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
REPOS = ROOT.parent
IMG = ROOT / "assets" / "img"
BLUE = (31, 95, 153)
INK = (28, 33, 40)
GREY = (88, 96, 105)
PAPER = (255, 255, 255)
TINT = (238, 244, 250)
THUMB = (800, 420)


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


def numbers_tile():
    """The replication package has no picture: show its three headline numbers instead."""
    im = Image.new("RGB", THUMB, TINT)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 12, THUMB[1]), fill=BLUE)
    d.text((56, 42), "Replication package", font=font(size=30, semibold=True), fill=GREY)
    rows = [("78,480", "problems reproduced exactly"),
            ("56 / 56", "numerical claims re-checked"),
            ("213,840", "variants in a robustness check")]
    y = 108
    for big, small in rows:
        d.text((56, y), big, font=font(bold=True, size=62), fill=BLUE)
        d.text((340, y + 22), small, font=font(size=26), fill=INK)
        y += 96
    return im


def social_card(thumbs):
    W, H = 1200, 630
    im = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 16, H), fill=BLUE)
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
            d.ellipse((66, y + 14, 78, y + 26), fill=BLUE)
        d.text((96, y), f, font=font(size=27), fill=INK)
        y += 40 if i == 0 else 50
    d.text((64, 540), "miguel-arias-sv.github.io", font=font(bold=True, size=30), fill=BLUE)
    # project mosaic on the right
    tw, th = 300, 158
    x0, y0, gap = 840, 70, 16
    for i, t in enumerate(thumbs[:3]):
        tile = t.resize((tw, th), Image.LANCZOS)
        im.paste(tile, (x0, y0 + i * (th + gap)))
        d.rectangle((x0, y0 + i * (th + gap), x0 + tw - 1, y0 + i * (th + gap) + th - 1),
                    outline=(214, 220, 228))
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
        "bettermarkitdown.webp": cover(Image.open(REPOS / "BetterMarkItDown" / "assets" /
                                                  "banner.png").convert("RGB"), THUMB),
        "cappy-buddy.webp": contain(Image.open(REPOS / "cappy-buddy-ai" / "docs" / "moods.png")
                                    .convert("RGBA"), THUMB, bg=(246, 241, 232), pad=30),
    }
    for name, im in out.items():
        save(im, name)
    social_card([out["toronto-311.webp"], out["cchs-rx.webp"], out["shapley-serial.webp"]])


if __name__ == "__main__":
    main()
