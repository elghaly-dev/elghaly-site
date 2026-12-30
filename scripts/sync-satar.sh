#!/usr/bin/env bash
# Copy 999's built site into satar/ for https://elghaly.dev/satar/.
# One script, no hand copy.
#
# Usage:
#   scripts/sync-satar.sh <999-checkout>
#   scripts/sync-satar.sh --dist <999-build-dir> --commit <40-hex-sha>
#
# Options:
#   --dest <dir>   where to write (default: <this repo>/satar)
#
# What it does:
#   1. Builds the 999 checkout with its own scripts/build-site.sh, or uses a
#      build directory that was already produced by that script.
#   2. Replaces the destination with that build, excluding CNAME and _headers
#      so the main elghaly.dev domain and its headers stay unchanged.
#   3. Applies the subpath rewrites:
#        canonical / og:url / og:image  https://999.elghaly.dev/ -> https://elghaly.dev/satar/
#        404.html links                 href="/" -> href="./"
#   4. Writes satar/SOURCE: the 999 commit SHA and a sha256 manifest hash of
#      every other file under satar/. scripts/check_satar_source.py recomputes
#      that hash and fails if a copied file was edited by hand.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/satar"
SRC=""
DIST=""
COMMIT=""

usage() {
  sed -n '2,22p' "$0" | sed 's/^# \{0,1\}//'
  exit 2
}

while [ $# -gt 0 ]; do
  case "$1" in
    --dist) DIST="${2:-}"; shift 2 ;;
    --commit) COMMIT="${2:-}"; shift 2 ;;
    --dest) DEST="${2:-}"; shift 2 ;;
    -h|--help) usage ;;
    --*) echo "unknown option: $1" >&2; usage ;;
    *)
      if [ -n "$SRC" ]; then echo "unexpected argument: $1" >&2; usage; fi
      SRC="$1"; shift ;;
  esac
done

if [ -n "$SRC" ] && [ -n "$DIST" ]; then
  echo "give either a 999 checkout or --dist, not both" >&2
  exit 2
fi
if [ -z "$SRC" ] && [ -z "$DIST" ]; then
  usage
fi

if [ -n "$SRC" ]; then
  SRC="$(cd "$SRC" && pwd)"
  if [ ! -f "$SRC/scripts/build-site.sh" ]; then
    echo "not a 999 checkout (missing scripts/build-site.sh): $SRC" >&2
    exit 2
  fi
  if [ -n "$(git -C "$SRC" status --porcelain --untracked-files=no)" ]; then
    echo "999 checkout has uncommitted changes; refusing to record its commit" >&2
    exit 2
  fi
  COMMIT="$(git -C "$SRC" rev-parse HEAD)"
  ( cd "$SRC" && bash scripts/build-site.sh )
  DIST="$SRC/dist"
else
  DIST="$(cd "$DIST" && pwd)"
  if [ -z "$COMMIT" ]; then
    echo "--dist needs --commit <999 sha>" >&2
    exit 2
  fi
fi

case "$COMMIT" in
  *[!0-9a-f]*|"") echo "commit is not a hex SHA" >&2; exit 2 ;;
esac
if [ "${#COMMIT}" -ne 40 ]; then
  echo "commit must be the full 40-character SHA" >&2
  exit 2
fi

for need in index.html 404.html; do
  if [ ! -f "$DIST/$need" ]; then
    echo "build dir is missing $need: $DIST" >&2
    exit 2
  fi
done

python3 - "$DIST" "$DEST" "$COMMIT" << 'PY'
import hashlib
import pathlib
import shutil
import sys

dist = pathlib.Path(sys.argv[1])
dest = pathlib.Path(sys.argv[2])
commit = sys.argv[3]

EXCLUDE = {"CNAME", "_headers"}

if dest.exists():
    shutil.rmtree(dest)
dest.mkdir(parents=True)

copied = 0
for src in sorted(dist.rglob("*")):
    rel = src.relative_to(dist)
    if rel.parts[0] in EXCLUDE:
        continue
    if src.is_symlink():
        raise SystemExit("refusing symlink in build: %s" % rel.as_posix())
    target = dest / rel
    if src.is_dir():
        target.mkdir(parents=True, exist_ok=True)
        continue
    if not src.is_file():
        raise SystemExit("not a regular file: %s" % rel.as_posix())
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, target)
    copied += 1

index = dest / "index.html"
text = index.read_text(encoding="utf-8")
replacements = [
    ('<meta property="og:url" content="https://999.elghaly.dev/">',
     '<meta property="og:url" content="https://elghaly.dev/satar/">'),
    ('<link rel="canonical" href="https://999.elghaly.dev/">',
     '<link rel="canonical" href="https://elghaly.dev/satar/">'),
    ('<meta property="og:image" content="https://999.elghaly.dev/icons/icon-512.png">',
     '<meta property="og:image" content="https://elghaly.dev/satar/icons/icon-512.png">'),
]
for old, new in replacements:
    n = text.count(old)
    if n != 1:
        raise SystemExit("index.html: expected 1 occurrence of %s, found %d" % (old, n))
    text = text.replace(old, new)
if "https://999.elghaly.dev/" in text:
    raise SystemExit("index.html still points at https://999.elghaly.dev/")
index.write_text(text, encoding="utf-8")

page404 = dest / "404.html"
text404 = page404.read_text(encoding="utf-8")
n = text404.count('href="/"')
if n != 2:
    raise SystemExit('404.html: expected 2 href="/" links, found %d' % n)
page404.write_text(text404.replace('href="/"', 'href="./"'), encoding="utf-8")

lines = []
for path in sorted(dest.rglob("*")):
    if not path.is_file():
        continue
    rel = path.relative_to(dest).as_posix()
    if rel == "SOURCE":
        continue
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    lines.append("%s  %s\n" % (digest, rel))
manifest_hash = hashlib.sha256("".join(lines).encode("utf-8")).hexdigest()
source = "999-commit %s\nmanifest-sha256 %s\nfiles %d\n" % (commit, manifest_hash, len(lines))
(dest / "SOURCE").write_text(source, encoding="utf-8")
print("synced %d files into %s" % (copied, dest))
print("999-commit %s" % commit)
print("manifest-sha256 %s" % manifest_hash)
print("files %d" % len(lines))
PY
