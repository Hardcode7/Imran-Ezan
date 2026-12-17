import struct
import sys
from pathlib import Path


png_path, icon_path = map(Path, sys.argv[1:3])
png_data = png_path.read_bytes()
if not png_data.startswith(b"\x89PNG\r\n\x1a\n"):
    raise SystemExit(f"Not a PNG image: {png_path}")

directory_entry = struct.pack(
    "<BBBBHHII",
    0,
    0,
    0,
    0,
    1,
    32,
    len(png_data),
    22,
)
icon_path.write_bytes(struct.pack("<HHH", 0, 1, 1) + directory_entry + png_data)
