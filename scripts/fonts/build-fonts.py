#!/usr/bin/env python3
"""Rebuild public/fonts/ from the pinned upstream releases.

The result is committed, so this only runs when a font is added or updated:

    python -m venv .venv && .venv/bin/pip install -r scripts/fonts/requirements.txt
    .venv/bin/python -I scripts/fonts/build-fonts.py

Every download is pinned by SHA-256 and lands in a new temporary directory; only the members named
below are read out of an archive, and nothing from it is executed. The app itself never downloads
anything from these addresses.

- Reading fonts are the @fontsource woff2 files, byte for byte.
- Nerd Fonts text faces are the patched fonts of the Nerd Fonts release, cut down to Latin, punctuation,
  arrows and box drawing. The icon glyphs are the same in every Nerd Font, so they ship once, from the
  "Symbols Only" font, in two files the browser fetches only when a page shows such an icon.
"""

import hashlib
import io
import shutil
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "fonts"

NERD_VERSION = "3.5.1"
NERD_RELEASE = f"https://github.com/ryanoasis/nerd-fonts/releases/download/v{NERD_VERSION}"
NERD_RAW = f"https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v{NERD_VERSION}"

# Basic Latin, Latin-1, Latin Extended-A, Romanian comma letters, spacing accents, punctuation, currency,
# letterlike marks, arrows, common maths, technical keys, box drawing, blocks and geometric shapes.
TEXT_RANGES = (
    (0x0020, 0x007E), (0x00A0, 0x017F), (0x0192, 0x0192), (0x0218, 0x021B), (0x02C6, 0x02DD),
    (0x2010, 0x2046), (0x2070, 0x2089), (0x20AB, 0x20BF), (0x2116, 0x2122), (0x2190, 0x21AD),
    (0x2200, 0x2265), (0x2318, 0x2318), (0x2325, 0x2326), (0x232B, 0x232B), (0x23CE, 0x23CE),
    (0x2500, 0x25D5), (0x2713, 0x2717), (0xFFFD, 0xFFFD),
)
# Icons outside the private use area, then every Nerd Fonts block except Font Awesome Extension
# (U+E200-E2A9): its upstream repository carries no licence file.
SYMBOL_RANGES = (
    (0x23FB, 0x23FE), (0x2630, 0x2630), (0x2665, 0x2665), (0x26A1, 0x26A1), (0x276C, 0x2771),
    (0x2B58, 0x2B58), (0xE000, 0xE0D7), (0xE300, 0xF8FF),
)
MATERIAL_RANGES = ((0xF0001, 0xF1AF0),)


def fontsource(slug, version, sha256):
    url = f"https://registry.npmjs.org/@fontsource/{slug}/-/{slug}-{version}.tgz"
    files = {
        f"package/files/{slug}-{part}-{weight}-normal.woff2": f"{part}-{weight}.woff2"
        for part in ("latin", "latin-ext")
        for weight in (400, 700)
    }
    return {"version": version, "url": url, "sha256": sha256, "copy": files, "licence": "package/LICENSE"}


def nerd(archive, prefix, sha256, licence):
    return {
        "version": f"Nerd Fonts {NERD_VERSION}",
        "url": f"{NERD_RELEASE}/{archive}.tar.xz",
        "sha256": sha256,
        "subset": [
            (f"{prefix}-Regular.ttf", "text-400.woff2", TEXT_RANGES),
            (f"{prefix}-Bold.ttf", "text-700.woff2", TEXT_RANGES),
        ],
        "licence": licence,
    }


FONTS = {
    "inter": {
        "title": "Inter", "spdx": "OFL-1.1",
        **fontsource("inter", "5.3.2", "1bfd2e0c28f3de8d2b7eb73b5e5d1aca4ac3ebccf75372a590c6b780f403b713"),
    },
    "atkinson-hyperlegible": {
        "title": "Atkinson Hyperlegible", "spdx": "OFL-1.1",
        **fontsource("atkinson-hyperlegible", "5.3.1", "657a3f5768d5ba88beac627ce71e355892a994605b9d4154aab8964728d5311a"),
    },
    "space-grotesk": {
        "title": "Space Grotesk", "spdx": "OFL-1.1",
        **fontsource("space-grotesk", "5.3.1", "cab71672fbb5e5f302ef12092f6240baa18377330d7ad7b948fc5072cc99b862"),
    },
    "jetbrains-mono": {
        "title": "JetBrains Mono (Nerd Font)", "spdx": "OFL-1.1",
        **nerd("JetBrainsMono", "JetBrainsMonoNerdFont", "04d5e8f903693f9dd13e16f867e994834e681eb3c72c0d337a770dcda09010cf", "OFL.txt"),
    },
    "fira-code": {
        "title": "Fira Code (Nerd Font)", "spdx": "OFL-1.1",
        **nerd("FiraCode", "FiraCodeNerdFont", "68e3bd6164864b8b514605bc34e3a87ac401c8c48682fcce6478c70263340207", "LICENSE"),
    },
    "hack": {
        "title": "Hack (Nerd Font)", "spdx": "MIT AND Bitstream-Vera",
        **nerd("Hack", "HackNerdFont", "cdd389472e10e2261520140ff1b382b4f8a226af5fd0b2735b975d31151d9c3c", "LICENSE.md"),
    },
    "nerd-symbols": {
        "title": "Symbols Nerd Font (icons)", "spdx": "MIT; per icon set, see LICENSE.txt",
        "version": f"Nerd Fonts {NERD_VERSION}",
        "url": f"{NERD_RELEASE}/NerdFontsSymbolsOnly.tar.xz",
        "sha256": "01172f37db8543edb102e5cb5c64101c9f4686630804d49b419aa07b23a69996",
        "subset": [
            ("SymbolsNerdFont-Regular.ttf", "icons.woff2", SYMBOL_RANGES),
            ("SymbolsNerdFont-Regular.ttf", "material.woff2", MATERIAL_RANGES),
        ],
        "licence": "LICENSE",
        "extra_licences": True,
    },
}

GITHUB = "https://raw.githubusercontent.com"
# Licence of every icon set inside the symbols font: (heading, address, sha256).
SYMBOL_LICENCES = [
    ("Nerd Fonts licence audit", f"{NERD_RAW}/license-audit.md", "c2a3f634fa1e5001912f4f19a42fa86fdef5654691b70000f936089325aa404f"),
    ("Codicons", f"{NERD_RAW}/src/glyphs/codicons/LICENSE.txt", "d6239afa918961b465b07bf7411cbe34ff6685854f58553db7966f4881a0211f"),
    ("Devicons", f"{GITHUB}/devicons/devicon/32fe1d3b3f36ad11f90ab94f7db59738139c2bf6/LICENSE", "121194741d4a915b9f5890fdd6dd95121f9b1f816517c792358d72d7c838d664"),
    ("Devicons (original set by Theodore Vorillas)", f"{GITHUB}/vorillaz/devicons/9a4bc2db2092a2754616432d2cac6ed70098fb07/LICENSE", "508a77d2e7b51d98adeed32648ad124b7b30241a8e70b2e72c99f92d8e5874d1"),
    ("Font Awesome", f"{NERD_RAW}/src/glyphs/font-awesome/LICENSE.txt", "de784a808496d49f5f80dd9d1d6e9a51cff712cfbc339e7c25155631ae3cdb5d"),
    ("Font Logos", f"{GITHUB}/Lukas-W/font-logos/d3bf5d299e54595db1b19681a0cc57ab10454857/LICENSE", "88d9b4eb60579c191ec391ca04c16130572d7eedc4a86daa58bf28c6e14c9bcd"),
    ("IEC power symbols", f"{GITHUB}/jloughry/Unicode/805536fb6f93604da985d80e0c6b099f98f8b4d9/LICENSE.txt", "11aef1cdf2d58d822e6857e2574870ccc59d4900052bf5c098e319d750e7ac3d"),
    ("Material Design Icons", f"{NERD_RAW}/src/glyphs/materialdesign/LICENSE", "3bae6305bcaa6d10219b999f65c342034c2d40b1c0e8567fa08605e73ccba829"),
    ("Apache License 2.0 (Material Design Icons)", "https://www.apache.org/licenses/LICENSE-2.0.txt", "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30"),
    ("Octicons", f"{NERD_RAW}/src/glyphs/octicons/LICENSE", "4f886642f9e8d99eeadd484acdac011c3fde8a338faf52f5ca1408c13b9a9b63"),
    ("Pomicons", f"{NERD_RAW}/src/glyphs/pomicons/LICENSE", "cb4797a9745683f287c28833db596e9d68ec43082d59359b3a49c504f0f610ce"),
    ("Powerline Extra Symbols", f"{NERD_RAW}/src/glyphs/powerline-extra/LICENSE", "544307a58e6826c24145b2af1c3578b53e2e21ae0e6c67ab4c6abd544304d26a"),
    ("Powerline Symbols", f"{NERD_RAW}/src/glyphs/powerline-symbols/LICENSE.txt", "46d5355e4734468135d8e4a30d0916292cc4df2b3ec30aa68c866f82497933be"),
    ("Seti UI", f"{GITHUB}/jesseweed/seti-ui/2d6c5e68b4ded73c92dac291845ee44e1182d511/LICENSE.md", "d4d2d888c6a0a220a7b0e2d6013cf37539b0e05ef937002b3b33bdb364575b88"),
    ("Weather Icons", f"{NERD_RAW}/src/glyphs/weather-icons/OFL.txt", "69cdedc8a4f57a30d68e4f045af8b9cce0ec3b1a6e7eec1ad41737c894f26790"),
]


def download(url, sha256):
    with urllib.request.urlopen(url, timeout=120) as response:  # noqa: S310 (fixed https addresses)
        data = response.read()
    actual = hashlib.sha256(data).hexdigest()
    if actual != sha256:
        sys.exit(f"checksum mismatch for {url}\n  expected {sha256}\n  got      {actual}")
    return data


def member(archive, name):
    entry = archive.getmember(name)
    if not entry.isfile():
        sys.exit(f"{name} is not a regular file")
    return archive.extractfile(entry).read()


def write_subset(data, target, ranges):
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]  # keeps the copyright and licence fields
    options.name_languages = ["*"]
    options.notdef_outline = True
    options.drop_tables += ["PfEd"]  # FontForge editor data
    font = TTFont(io.BytesIO(data), recalcTimestamp=False)
    cut = subset.Subsetter(options)
    cut.populate(unicodes=[cp for first, last in ranges for cp in range(first, last + 1)])
    cut.subset(font)
    subset.save_font(font, str(target), options)


def text(data):
    lines = data.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n").split("\n")
    return "\n".join(line.rstrip() for line in lines).strip() + "\n"


def build(font_id, spec, out):
    folder = out / font_id
    folder.mkdir()
    with tarfile.open(fileobj=io.BytesIO(download(spec["url"], spec["sha256"]))) as archive:
        for source, target in spec.get("copy", {}).items():
            (folder / target).write_bytes(member(archive, source))
        for source, target, ranges in spec.get("subset", []):
            write_subset(member(archive, source), folder / target, ranges)
        licence = text(member(archive, spec["licence"]))
    if spec.get("extra_licences"):
        for heading, url, sha256 in SYMBOL_LICENCES:
            licence += f"\n\n{'=' * 78}\n{heading}\n{url}\n{'=' * 78}\n\n{text(download(url, sha256))}"
    (folder / "LICENSE.txt").write_text(licence, encoding="utf-8", newline="\n")
    return sorted(folder.glob("*.woff2"))


def main():
    out = Path(tempfile.mkdtemp(prefix="pfoui-fonts-"))
    rows, listing, total = [], [], 0
    for font_id, spec in FONTS.items():
        files = build(font_id, spec, out)
        size = sum(f.stat().st_size for f in files)
        total += size
        changed = "unmodified" if "copy" in spec else "subset, woff2"
        rows.append(f"| {spec['title']} | `{font_id}/` | {spec['version']} | {spec['spdx']} | {changed} | {size / 1024:.0f} KB | <{spec['url']}> |")
        listing += [f"{hashlib.sha256(f.read_bytes()).hexdigest()}  {font_id}/{f.name}" for f in files]
        print(f"{font_id}: {size / 1024:.0f} KB")
    (out / "SOURCES.md").write_text(
        "# Bundled fonts\n\n"
        "Written by `scripts/fonts/build-fonts.py`; do not edit by hand. Each folder holds the font files and\n"
        "their licence (`LICENSE.txt`), which must stay together. All of them allow redistribution.\n\n"
        "| Font | Folder | Version | Licence | Changes | Size | Source |\n|---|---|---|---|---|---|---|\n"
        + "\n".join(rows)
        + f"\n\nTotal {total / 1024:.0f} KB.\n\nSHA-256:\n\n```\n" + "\n".join(listing) + "\n```\n",
        encoding="utf-8", newline="\n",
    )
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(out, OUT)
    shutil.rmtree(out)
    print(f"total: {total / 1024:.0f} KB in {OUT}")


if __name__ == "__main__":
    main()
