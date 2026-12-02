"""Bake reusable Stillwater Old Dock images with Pillow."""

import argparse
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

SIZE = (1280, 640)
W, H = SIZE
ART = Path(__file__).resolve().parents[1] / "public/assets/fishing"
SOURCE = ART / "optimized"
DEST = ART / "static-dock"


def transparent():
    return Image.new("RGBA", SIZE)


def save(image, group, name, quality=85):
    folder = DEST / group
    folder.mkdir(parents=True, exist_ok=True)
    image.save(folder / f"{name}.webp", quality=quality, method=6)


def grade(stops):
    """Interpolate painted-light colors from the sky down through the water."""
    column = Image.new("RGBA", (1, H))
    pixels = column.load()
    index = 0
    for y in range(H):
        t = y / (H - 1)
        while stops[index + 1][0] < t:
            index += 1
        low, start = stops[index]
        high, end = stops[index + 1]
        amount = (t - low) / (high - low)
        pixels[0, y] = tuple(round(a + (b - a) * amount) for a, b in zip(start, end))
    return column.resize(SIZE)


def clouds(layer, asset, opacity, shade=None):
    with Image.open(SOURCE / f"weather/clouds/{asset}-painted.webp") as original:
        art = original.resize((W, round(H * .30)), Image.Resampling.LANCZOS)
    alpha = art.getchannel("A").point(lambda value: round(value * opacity))
    if shade:
        art = Image.blend(art.convert("RGB"), Image.new("RGB", art.size, shade), .43)
    art.putalpha(alpha)
    layer.alpha_composite(art, (0, -12))


def haze(layer, color, bands):
    mist = transparent()
    marks = ImageDraw.Draw(mist)
    for x, y, width, height, opacity in bands:
        marks.ellipse((x - width, y - height, x + width, y + height), fill=(*color, opacity))
    layer.alpha_composite(mist.filter(ImageFilter.GaussianBlur(19)))


def streaks(layer, kind, count, seed, color, slant=0):
    rng = random.Random(seed)
    particles = transparent()
    mark = ImageDraw.Draw(particles)
    for _ in range(count):
        x, y = rng.randrange(W), rng.randrange(H)
        scale = rng.uniform(.3, 1)
        fill = (*color, round(scale * 155))
        if kind == "snow":
            r = scale * 2
            mark.ellipse((x - r, y - r, x + r, y + r), fill=fill)
        else:
            length = scale * (65 if kind == "gust" else 36)
            mark.line((x, y, x - length * slant, y + length), fill=fill, width=1)
    layer.alpha_composite(particles.filter(ImageFilter.GaussianBlur(.55)))


def period_art():
    periods = {
        "dawn": [(0, (72, 115, 162, 95)), (.25, (243, 149, 117, 100)), (.55, (84, 70, 109, 83)), (1, (30, 63, 79, 85))],
        "morning": [(0, (95, 176, 218, 30)), (.33, (254, 210, 146, 47)), (1, (247, 213, 147, 16))],
        "afternoon": [(0, (64, 154, 205, 25)), (.48, (255, 239, 176, 19)), (1, (27, 104, 109, 22))],
        "dusk": [(0, (49, 48, 114, 99)), (.24, (227, 112, 98, 123)), (.45, (91, 55, 97, 116)), (1, (38, 38, 77, 121))],
        "early-night": [(0, (13, 25, 55, 212)), (.28, (54, 51, 104, 190)), (.54, (14, 31, 52, 213)), (1, (10, 25, 44, 222))],
        "late-night": [(0, (6, 17, 41, 231)), (.28, (24, 44, 77, 227)), (.50, (9, 25, 43, 234)), (1, (5, 19, 35, 238))],
    }
    for name, stops in periods.items():
        layer = grade(stops)
        if name.endswith("night"):
            stars = transparent()
            rng = random.Random(13)
            paint = ImageDraw.Draw(stars)
            for _ in range(125 if name == "late-night" else 76):
                x, y = rng.randrange(W), rng.randrange(round(H * .22))
                r = rng.choices([.4, .65, 1.05], [8, 4, 1])[0]
                paint.ellipse((x - r, y - r, x + r, y + r), fill=(226, 234, 253, rng.randint(85, 190)))
            layer.alpha_composite(stars)
        save(layer, "periods", name)


def weather_art():
    # Colored veils are translucent all the way to the water. The cloud art and
    # particles belong to the same image, so a storm adds only one canvas draw.
    looks = {
        "overcast": ((95, 111, 130), 90, "stratus", .70),
        "rain": ((49, 73, 93), 105, "rain", .75),
        "thunderstorm": ((24, 35, 61), 149, "cumulonimbus", .85),
        "wind": ((108, 145, 172), 29, "cirrus", .50),
        "fog": ((172, 185, 198), 53, None, 0),
        "heatwave": ((238, 150, 66), 54, None, 0),
        "cold-front": ((111, 149, 186), 67, "cirrus", .64),
        "hurricane": ((24, 50, 64), 161, "cumulonimbus", .95),
        "snowfall": ((157, 179, 201), 58, "overcast", .55),
        "blizzard": ((164, 183, 199), 133, "stratus", .80),
    }
    for index, (name, (color, opacity, cloud, cloud_opacity)) in enumerate(looks.items()):
        layer = grade([(0, (*color, opacity)), (.30, (*color, opacity)), (1, (*color, round(opacity * .62)))])
        if cloud:
            shade = color if name in ("rain", "thunderstorm", "hurricane") else None
            clouds(layer, cloud, cloud_opacity, shade)
        if name in ("fog", "hurricane", "blizzard"):
            haze(layer, (201, 216, 221), [(120, 276, 460, 70, 159), (675, 295, 540, 53, 171), (1080, 233, 510, 46, 117)])
        if name == "heatwave":
            haze(layer, (252, 209, 132), [(330, 320, 430, 16, 103), (910, 350, 420, 19, 96)])
        if name in ("rain", "thunderstorm", "hurricane"):
            count, slant = {"rain": (235, .18), "thunderstorm": (380, .42), "hurricane": (515, .98)}[name]
            streaks(layer, "rain", count, 25 + index, (198, 221, 234), slant)
        if name == "thunderstorm":
            bolt = transparent()
            draw = ImageDraw.Draw(bolt)
            draw.line([(868, 30), (859, 44), (864, 52), (839, 66), (846, 76), (831, 85), (825, 107), (812, 116)], fill=(234, 228, 255, 225), width=2)
            draw.line([(839, 66), (825, 71), (815, 64), (802, 69), (797, 77)], fill=(234, 228, 255, 140))
            draw.line([(831, 85), (842, 93), (841, 103), (848, 107)], fill=(234, 228, 255, 125))
            layer.alpha_composite(bolt.filter(ImageFilter.GaussianBlur(3)))
            layer.alpha_composite(bolt)
        if name in ("snowfall", "blizzard"):
            streaks(layer, "snow", 230 if name == "snowfall" else 445, 25 + index, (246, 248, 255))
        if name in ("wind", "cold-front", "blizzard"):
            streaks(layer, "gust", 37, 25 + index, (205, 230, 244), 2.5)
        save(layer, "weather", name)


def event_art(sunset_art):
    with Image.open(SOURCE / "sky/aurora-painted.webp") as source:
        width = 1150
        art = source.resize((width, round(width * source.height / source.width)), Image.Resampling.LANCZOS)
    layer = transparent()
    layer.alpha_composite(art, (70, -100))
    save(layer, "events", "aurora")

    layer = transparent()
    streaks_art = ImageDraw.Draw(layer)
    for x, y, distance in [(325, 52, 58), (524, 56, 92), (809, 91, 82), (1038, 62, 109), (713, 44, 34)]:
        for t in range(distance):
            tail = t / distance
            streaks_art.point((round(x + t), round(y + t * .43)), fill=(214, 231, 255, round(220 * tail * tail)))
    glow = layer.filter(ImageFilter.GaussianBlur(2.3))
    glow.alpha_composite(layer)
    save(glow, "events", "meteors")

    layer = transparent()
    haze(layer, (209, 225, 214), [(160, 328, 350, 20, 120), (585, 304, 420, 22, 108), (1080, 343, 300, 17, 105)])
    save(layer, "events", "lake-mist")

    if sunset_art:
        with Image.open(sunset_art) as source:
            layer = source.resize(SIZE, Image.Resampling.LANCZOS).convert("RGBA")
        save(layer, "events", "sailors-delight")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sunset-art", type=Path, help="Optional transparent ImageGen master for Sailor’s Delight")
    args = parser.parse_args()
    for season in ("spring", "summer", "autumn", "winter"):
        path = SOURCE / "locations/cedar"
        if season != "autumn":
            path /= season
        with Image.open(path / "lake-background-painted.webp") as source:
            save(source.resize(SIZE, Image.Resampling.LANCZOS), "seasons", season, quality=88)
    period_art()
    weather_art()
    event_art(args.sunset_art)


if __name__ == "__main__":
    main()
