"""Generate the provisional diamond mark from local vector coordinates via Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "pilot-icons"
OUTPUT.mkdir(parents=True, exist_ok=True)

for filename, size in (
    ("icon-192.png", 192),
    ("icon-512.png", 512),
    ("maskable-512.png", 512),
    ("apple-touch-180.png", 180),
):
    # All meaningful artwork stays within the central 40% radius, so masks
    # may crop the solid full-bleed background without losing the mark.
    scale = 4 * size
    image = Image.new("RGB", (scale, scale), "#081325")
    draw = ImageDraw.Draw(image)
    def polygon(points, color):
        draw.polygon([(round(x * scale), round(y * scale)) for x, y in points], fill=color)
    polygon(((.5,.16),(.84,.5),(.5,.84),(.16,.5)), "#83bdff")
    polygon(((.5,.23),(.77,.5),(.5,.77),(.23,.5)), "#081325")
    polygon(((.65,.35),(.56,.58),(.44,.56),(.35,.65),(.44,.42)), "#83bdff")
    image.resize((size, size), Image.Resampling.LANCZOS).save(OUTPUT / filename, optimize=True)
