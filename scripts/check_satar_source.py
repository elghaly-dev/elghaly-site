#!/usr/bin/env python3
"""Fail if satar/ does not match the manifest recorded in satar/SOURCE.

stdlib only. No network and no token.

scripts/sync-satar.sh writes satar/SOURCE:
  999-commit <40 hex>
  manifest-sha256 <64 hex>
  files <count>

The manifest is one line per file under satar/, except SOURCE itself:
  <sha256 of file bytes>  <path relative to satar/>\n
Lines are sorted by that relative path. manifest-sha256 is the sha256 of
those lines joined together.

A hand edit, an added file, or a removed file changes the hash and fails.
This catches edits inside elghaly-site. It does not by itself prove that
satar/ still matches the current 999 main; that comparison is the 999 CI
step scripts/check-satar-drift.sh, which rebuilds 999 and compares.
"""
import hashlib
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SATAR = ROOT / "satar"
SOURCE = SATAR / "SOURCE"


def manifest_hash(root: pathlib.Path):
    lines = []
    for path in sorted(root.rglob("*")):
        if path.is_symlink():
            raise SystemExit("FAIL satar: symlink not allowed: %s" % path.relative_to(root).as_posix())
        if not path.is_file():
            continue
        rel = path.relative_to(root).as_posix()
        if rel == "SOURCE":
            continue
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        lines.append("%s  %s\n" % (digest, rel))
    blob = "".join(lines).encode("utf-8")
    return hashlib.sha256(blob).hexdigest(), len(lines)


def main() -> int:
    if not SATAR.is_dir():
        print("FAIL satar/: directory missing")
        return 1
    if not SOURCE.is_file():
        print("FAIL satar/SOURCE: missing (run scripts/sync-satar.sh)")
        return 1
    text = SOURCE.read_text(encoding="utf-8")
    commit = re.search(r"^999-commit ([0-9a-f]{40})$", text, re.M)
    recorded = re.search(r"^manifest-sha256 ([0-9a-f]{64})$", text, re.M)
    count = re.search(r"^files ([0-9]+)$", text, re.M)
    if not commit or not recorded or not count:
        print("FAIL satar/SOURCE: expected 999-commit, manifest-sha256 and files lines")
        return 1
    actual, n = manifest_hash(SATAR)
    errors = []
    if actual != recorded.group(1):
        errors.append(
            "FAIL satar/: manifest sha256 %s does not match satar/SOURCE %s"
            % (actual, recorded.group(1))
        )
    if n != int(count.group(1)):
        errors.append("FAIL satar/: file count %d does not match satar/SOURCE files %s" % (n, count.group(1)))
    if (SATAR / "CNAME").exists():
        errors.append("FAIL satar/CNAME: must not be published under satar/")
    if (SATAR / "_headers").exists():
        errors.append("FAIL satar/_headers: must not be published under satar/")
    if errors:
        for e in errors:
            print(e)
        return 1
    print("ok: satar/ matches satar/SOURCE (999-commit %s, manifest-sha256 %s, files %d)" % (commit.group(1), actual, n))
    return 0


if __name__ == "__main__":
    sys.exit(main())
