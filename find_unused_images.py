"""
EVANA LUXE - find (and optionally move away) pictures that no page uses.

HOW TO USE (in VS Code: Terminal > New Terminal, so it opens in your website folder):
  1) python find_unused_images.py            -> only shows the list, changes nothing
  2) python find_unused_images.py --move     -> moves the unused pictures to a folder NEXT TO your
                                                website folder (named evana-unused-images), so GitHub
                                                does not see them. Nothing is deleted.
  3) Open your website and check it. If all is fine, delete evana-unused-images yourself,
     then Commit + Push in GitHub Desktop.
On Mac use python3 instead of python.
"""
import os, re, sys, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
PICS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".avif", ".ico", ".bmp"}
TEXT = {".html", ".htm", ".js", ".mjs", ".css", ".json", ".svg", ".webmanifest", ".xml", ".txt", ".md"}
SKIP_DIRS = {".git", "node_modules", "_unused_images", "evana-unused-images"}
# pictures the site looks for by building the name in code (slide1..4, ...)
ALWAYS_KEEP = re.compile(r"^(slides?[ _-]*\(?\d+\)?|favicon.*|apple-touch-icon.*|og-image.*|logo.*)\.", re.I)

def walk():
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for f in files:
            yield os.path.join(d, f)

def read(p):
    try:
        with open(p, encoding="utf-8", errors="ignore") as fh:
            return fh.read().lower()
    except OSError:
        return ""

pictures, texts = [], []
for p in walk():
    ext = os.path.splitext(p)[1].lower()
    if ext in PICS:
        pictures.append(p)
    if ext in TEXT and os.path.basename(p) != os.path.basename(__file__):
        texts.append(read(p))
blob = "\n".join(texts)

def is_used(path):
    name = os.path.basename(path).lower()
    if ALWAYS_KEEP.match(name):
        return True
    if name in blob:                       # full file name written in a page, script or style
        return True
    stem = os.path.splitext(name)[0]       # name written without the extension, e.g. "images/cat-gold" + ".jpg"
    return re.search(r"[/\"'(]" + re.escape(stem) + r"(\.|[\"')\s,;])", blob) is not None

used, unused = [], []
for p in pictures:
    (used if is_used(p) else unused).append(p)

def mb(n): return round(n / 1048576, 2)
def size(p): return os.path.getsize(p)
rel = lambda p: os.path.relpath(p, ROOT)

print("Pictures found:", len(pictures), "| used:", len(used), "| NOT used:", len(unused))
print("\nNOT USED (%s MB):" % mb(sum(size(p) for p in unused)))
for p in sorted(unused, key=size, reverse=True):
    print("  %7.2f MB  %s" % (mb(size(p)), rel(p)))
print("\nBIGGEST pictures that ARE used (shrinking these makes the site faster):")
for p in sorted(used, key=size, reverse=True)[:15]:
    print("  %7.2f MB  %s" % (mb(size(p)), rel(p)))

if "--move" in sys.argv:
    dest = os.path.join(os.path.dirname(ROOT), "evana-unused-images")
    for p in unused:
        target = os.path.join(dest, rel(p))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        shutil.move(p, target)
    print("\nMoved %d pictures to: %s" % (len(unused), dest))
    print("Check your website now. If everything is fine, delete that folder, then Commit + Push.")
else:
    print("\nNothing was changed. To move the unused pictures away, run:  python find_unused_images.py --move")
