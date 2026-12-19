#!/usr/bin/env python3
"""Bundle new-breath into ONE self-contained HTML fragment for quick previews
(for example a hosted page where only a single file can be uploaded).

Usage: python3 tools/bundle_preview.py OUTPUT.html
The real app is the multi-file version in this folder; this is only a preview copy
(no service worker, no manifest)."""
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
html = (root / "index.html").read_text(encoding="utf-8")

# Inline stylesheets
def inline_css(m):
    return "<style>\n" + (root / m.group(1)).read_text(encoding="utf-8") + "\n</style>"
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', inline_css, html)

# Inline scripts (drop the service-worker block, it needs real hosting)
def inline_js(m):
    code = (root / m.group(1)).read_text(encoding="utf-8")
    code = re.sub(r"/\* sw:start \*/.*?/\* sw:end \*/", "", code, flags=re.S)
    return "<script>\n" + code + "\n</script>"
html = re.sub(r'<script src="([^"]+)"></script>', inline_js, html)

# Keep only the body content, drop head-only links
body = re.search(r"<body>(.*)</body>", html, re.S).group(1)
styles = "".join(re.findall(r"<style>.*?</style>", html, re.S))
body = re.sub(r"<style>.*?</style>", "", body, flags=re.S)

# The hosting page already pads the top safe area
styles = styles.replace("padding-top: env(safe-area-inset-top, 0px);", "padding-top: 0;")
styles = styles.replace("calc(var(--s4) + env(safe-area-inset-top, 0px))", "var(--s4)")

head = (
    "<title>نفس جديد</title>\n"
    '<meta name="claude:search" content="تطبيق عربي هادئ للإقلاع عن السجائر. شاشة بداية وتعريف من ثلاث شرائح، '
    'ثم خمسة أقسام: الرئيسية والتقدم والتعلم واليوميات والإعدادات، مع وضع فاتح وداكن. '
    'هذه معاينة للمرحلة الأولى من مشروع نفس جديد، وبعض الأقسام قيد التجهيز.">\n'
)
boot = "<script>document.documentElement.setAttribute('dir','rtl');document.documentElement.setAttribute('lang','ar');</script>\n"
Path(sys.argv[1]).write_text(head + styles + "\n" + boot + body, encoding="utf-8")
print("wrote", sys.argv[1])
