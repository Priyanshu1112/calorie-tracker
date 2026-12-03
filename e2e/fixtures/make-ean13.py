#!/usr/bin/env python3
"""Regenerates ean13.png and ean13.y4m (fake-camera video for Playwright). Needs Pillow and ffmpeg.
Usage: python3 e2e/fixtures/make-ean13.py"""
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw

CODE = "4006381333931"
# EAN-13 (GS1 General Specifications): the first digit picks the parity pattern of digits 2-7.
L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"]
G = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"]
R = ["1110010", "1100110", "1101100", "1000010", "1011100", "1001110", "1010000", "1000100", "1001000", "1110100"]
PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"]

d = [int(c) for c in CODE]
bits = "101"
for i, p in enumerate(PARITY[d[0]]):
    bits += (L if p == "L" else G)[d[i + 1]]
bits += "01010"
for x in d[7:]:
    bits += R[x]
bits += "101"

W, H, MOD = 480, 270, 3
img = Image.new("RGB", (W, H), "white")
dr = ImageDraw.Draw(img)
x0 = (W - len(bits) * MOD) // 2
for i, b in enumerate(bits):
    if b == "1":
        dr.rectangle([x0 + i * MOD, 70, x0 + (i + 1) * MOD - 1, 200], fill="black")

here = Path(__file__).parent
img.save(here / "ean13.png")
subprocess.run(
    ["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-i", str(here / "ean13.png"),
     "-frames:v", "2", "-pix_fmt", "yuv420p", str(here / "ean13.y4m")],
    check=True,
)
