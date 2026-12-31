#!/usr/bin/env python3
"""Inline everything into one HTML file, for previewing without hosting."""
import base64, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / "index.html").read_text()
html = re.sub(r'<link rel="(manifest|apple-touch-icon)"[^>]*>\n', "", html)
html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + re.sub(r"url\((fonts/[^)]+)\)", lambda m: "url(data:font/woff2;base64," + base64.b64encode((root / m[1]).read_bytes()).decode() + ")", (root / "style.css").read_text()) + "</style>")
html = re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n" + (root / m[1]).read_text() + "</script>", html)
html = re.sub(r'<link rel="icon"[^>]*>\n', "", html)
html = html.replace("icons/logo.svg", "data:image/svg+xml;base64," + base64.b64encode((root / "icons/logo.svg").read_bytes()).decode())
pathlib.Path(sys.argv[1]).write_text(html)
