"""Regenerate the original 1× pixel-art layers with Pillow."""
from pathlib import Path
from random import Random
from math import sin, cos

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "assets/images/landscapes"
OUT.mkdir(parents=True, exist_ok=True)
WIDTH, HEIGHT = 384, 190


def color(hex_code):
    return tuple(bytes.fromhex(hex_code))


def wave(x, mean, a, b, offset=0):
    return round(mean + a * sin(x / 39 + offset) + b * cos(x / 16 + offset)
                 + 2 * sin(x / 5 + offset))


terrain = Image.new("RGBA", (WIDTH, HEIGHT))
draw = ImageDraw.Draw(terrain)
rng = Random(213)

# Distant ridges, then four bands of folded pasture.
for index, (mean, a, b, tint) in enumerate([
    (89, 11, 6, "6584a5"), (103, 10, 7, "4c698b"),
    (115, 9, 5, "385b72"), (129, 10, 6, "537956"),
    (144, 9, 5, "6e8e4e"), (162, 11, 7, "406649"),
    (181, 9, 8, "2b5447"),
]):
    line = [(x, wave(x, mean, a, b, index * 1.1)) for x in range(WIDTH)]
    draw.polygon([*line, (WIDTH, HEIGHT), (0, HEIGHT)], fill="#" + tint)
    for x, y in line[::2]:
        if rng.random() < .72:
            size = rng.randint(2, 9)
            draw.rectangle((x, y + 1, x + size, y + rng.randint(1, 3)),
                           fill=["#879dba", "#607d98", "#4c6a79", "#69895d",
                                 "#8ba25b", "#52794a", "#38664e"][index])

# The river begins behind the far hills and widens toward the foreground.
shore = []
for y in range(120, HEIGHT):
    depth = y - 120
    center = round(270 + 32 * sin(depth / 17) - depth * 1.63)
    width = round(3 + 0.0084 * depth ** 2)
    left, right = center - width, center + width
    shore.append((y, left, right))
    draw.line((left - 3, y, right + 3, y), fill="#a2a478")
    draw.line((left - 1, y, right + 1, y), fill="#336273")
    draw.line((left, y, right, y), fill="#467e99" if y % 5 < 3 else "#4c88a0")
    for _ in range(2 if depth < 35 else 4):
        x = rng.randint(left, right)
        length = rng.randint(2, max(2, depth // 4))
        draw.line((x, y, min(right, x + length), y),
                  fill=rng.choice(["#568fa6", "#679fb1", "#83aeb5", "#a0c1ba"]))

# Broad patches of long grass follow the banks and break up the terrain.
for _ in range(2800):
    x, y = rng.randrange(WIDTH), rng.randrange(115, HEIGHT)
    ground = terrain.getpixel((x, y))[:3]
    if ground not in [color(tint) for tint in ("537956", "6e8e4e", "406649", "2b5447")]:
        continue
    tint = (rng.choice(["#64834d", "#82a051", "#96ac5e", "#a6aa64"])
            if y < 159 else rng.choice(["#568352", "#466f4a", "#739451", "#23483e"]))
    draw.rectangle((x, y, x + rng.randint(1, 5), y + (rng.random() < .12)), fill=tint)


def pine(x, y, height, distant=False):
    dark, mid, light = ("#375b55", "#537658", "#638464") if distant else (
        "#1c3e3a", "#2d5a48", "#548355")
    draw.rectangle((x - 1, y - height // 3, x + 1, y + 1), fill="#36443b")
    for index in range(3):
        top = y - height + index * height // 6
        bottom = top + height // 2
        breadth = max(2, height * (index + 2) // 12)
        for row in range(top, bottom + 1):
            wing = (row - top) * breadth // max(1, bottom - top)
            draw.line((x - wing, row, x + wing, row), fill=dark)
            draw.line((x - wing, row, x, row), fill=mid)
            if row < bottom - 1 and wing > 1:
                draw.point((x - wing + 1, row), fill=light)


for y, left, right in shore[::2]:
    for x in (left - rng.randint(10, 45), right + rng.randint(9, 35)):
        if rng.random() < .78:
            pine(x, y, rng.randint(4, 8) + (y - 118) // 4, y < 159)

for x, y, h in [(371, 186, 58), (351, 189, 43), (377, 190, 43), (332, 190, 29),
                (13, 188, 31), (31, 191, 25), (55, 190, 18)]:
    pine(x, y, h)

for _ in range(165):
    x, y = rng.randrange(WIDTH), rng.randrange(175, HEIGHT)
    _, left, right = shore[y - 120]
    if left - 4 < x < right + 4:
        continue
    height = rng.randint(2, 7)
    draw.line((x, y, x - 1, y - height), fill=rng.choice(["#688f5e", "#8ba557", "#355944"]))
    if rng.random() < .28:
        draw.rectangle((x - 2, y - height - 1, x, y - height), fill=rng.choice(
            ["#f1c97e", "#dc9ba4", "#c18191", "#d0b965"]))

# The same geography across conditions, with snow accumulating on land.
terrain.save(OUT / "terrain.png")
for filename, multiplier, lift in [
    ("overcast", (.76, .86, 1.02), (12, 14, 17)),
    ("rain", (.62, .83, 1.02), (7, 9, 14)),
    ("storm", (.53, .58, .86), (7, 9, 15)),
    ("night", (.42, .53, .82), (6, 8, 15)),
    ("snow", (.78, .93, 1.02), (35, 40, 46)),
]:
    layer = terrain.copy()
    pixels = layer.load()
    for y in range(HEIGHT):
        for x in range(WIDTH):
            r, g, b, a = pixels[x, y]
            if not a:
                continue
            if filename == "snow" and g > r and g > b and y > 114:
                frost = (r + 2 * g + b) // 4
                pixels[x, y] = (min(245, frost + 88), min(249, frost + 99),
                                min(254, frost + 115), a)
            else:
                pixels[x, y] = (*[min(255, int(c * m + v))
                                  for c, m, v in zip((r, g, b), multiplier, lift)], a)
    layer.save(OUT / f"terrain-{filename}.png")

# Low-resolution puff silhouettes with a warm rim and cool flat bases.
clouds = Image.new("RGBA", (WIDTH, 103))
draw = ImageDraw.Draw(clouds)
for x, y, size in [(9, 24, 76), (94, 40, 64), (161, 17, 91), (267, 55, 105),
                   (317, 19, 74), (13, 65, 110), (189, 71, 66)]:
    height = size // 5
    points = [(x, y + height), (x, y + height - 3), (x + 7, y + height - 3),
              (x + 7, y + height - 7), (x + size // 4, y + height - 7),
              (x + size // 4, y + 5), (x + size // 3, y + 5),
              (x + size // 3, y), (x + size // 2, y), (x + size // 2, y + 3),
              (x + size * 2 // 3, y + 3), (x + size * 2 // 3, y + 8),
              (x + size - 12, y + 8), (x + size - 12, y + height - 4),
              (x + size, y + height - 4), (x + size, y + height)]
    draw.polygon(points, fill="#f3e7c6")
    draw.polygon([(x + 5, y + height), (x + 12, y + height - 3),
                  (x + size // 3, y + height - 3), (x + size // 3, y + height - 6),
                  (x + size // 2, y + height - 6), (x + size // 2, y + height - 3),
                  (x + size - 9, y + height - 3), (x + size, y + height)],
                 fill="#a2c0c9")
clouds.save(OUT / "clouds.png")

for kind, flecks, size in [("rain", 52, (96, 95)), ("snow", 29, (108, 91)),
                            ("stars", 23, (125, 86))]:
    layer = Image.new("RGBA", size)
    draw = ImageDraw.Draw(layer)
    for _ in range(flecks):
        x, y = rng.randrange(5, size[0] - 4), rng.randrange(1, size[1] - 7)
        if kind == "rain":
            draw.line((x, y, x - 2, y + rng.randint(3, 6)), fill="#b3d8e8a8")
        elif kind == "snow":
            draw.rectangle((x, y, x + 1, y + 1), fill="#ffffebdd")
        elif rng.random() < .25:
            draw.line((x - 2, y + 2, x + 2, y + 2), fill="#ffe490")
            draw.line((x, y, x, y + 4), fill="#ffe490")
        else:
            draw.point((x, y), fill=rng.choice(["#fff7ca", "#aebcd8", "#f7e49e"]))
    layer.save(OUT / f"{kind}.png")
