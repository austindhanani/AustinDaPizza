"""Build the single-page file published as the hosted artifact.

Strips the document wrapper (the host adds its own) and stamps every local
script/stylesheet URL with a content hash, so browsers always fetch the
latest game code after an update instead of a stale cached copy.

Usage: python3 tools/build_artifact.py OUTPUT_HTML
"""
import hashlib
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text()

def stamp(match):
    attr, rel = match.group(1), match.group(2)
    digest = hashlib.sha256((root / rel).read_bytes()).hexdigest()[:10]
    return f'{attr}="{rel}?v={digest}"'

html = re.sub(r'(src|href)="((?:js|css)/[^"?]+)"', stamp, html)
html = re.sub(r'<!DOCTYPE html>\s*', '', html)
html = re.sub(r'</?html[^>]*>\s*', '', html)
html = re.sub(r'<meta charset[^>]*>\s*', '', html)
html = re.sub(r'<meta name="viewport"[^>]*>\s*', '', html)
html = re.sub(r'</?(head|body)>\n', '', html)
html = re.sub(r'(<link rel="stylesheet" href="css/style\.css[^"]*">)',
              r'\1\n<style>:root{color-scheme:dark} html,body{background:#07051a}</style>', html)
pathlib.Path(sys.argv[1]).write_text(html)
print('wrote', sys.argv[1])
