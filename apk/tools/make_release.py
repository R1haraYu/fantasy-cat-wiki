# -*- coding: utf-8 -*-
"""Create the full offline site zip + latest.json for GitHub Releases."""
from __future__ import annotations

import argparse
import hashlib
import json
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from pathlib import PurePosixPath

MANIFEST = "site_manifest.json"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", required=True)
    ap.add_argument("--version", required=True)
    ap.add_argument("--repo", required=True, help="owner/repo")
    ap.add_argument("--tag", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--apk", default="")
    ap.add_argument("--apk-name", default="app-debug.apk")
    ap.add_argument("--changelog", default="")
    ap.add_argument("--min-app-version", default="1.7.3")
    ap.add_argument("--full-only", action="store_true", help="Omit incremental update fields (for app-local media)")
    ap.add_argument("--exclude", action="append", default=[])
    ap.add_argument("--exclude-glob", action="append", default=[])
    args = ap.parse_args()

    site = Path(args.site).resolve()
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    # If the release directory is inside the site root (GitHub root-site
    # layout), never include it in the package. Otherwise the zip can include
    # itself and grow forever.
    excludes = list(args.exclude)
    try:
        out_rel = out.relative_to(site).as_posix()
        if out_rel != ".":
            excludes.append(out_rel)
    except ValueError:
        pass
    manifest_path = out / MANIFEST
    if manifest_path.exists():
        manifest_path.unlink()

    # Build manifest first, then include it in the zip.
    import subprocess
    tool = Path(__file__).with_name("build_site_manifest.py")
    cmd = ["python", str(tool), "--site", str(site), "--version", args.version,
           "--out", str(manifest_path)]
    for e in excludes:
        cmd += ["--exclude", e]
    for g in args.exclude_glob:
        cmd += ["--exclude-glob", g]
    subprocess.run(cmd, check=True)
    manifest_sha = sha256_file(manifest_path)

    for old in out.glob("wiki-site-*.zip"):
        old.unlink()
    zip_path = out / f"wiki-site-{args.version}.zip"
    if zip_path.exists():
        zip_path.unlink()
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        z.write(manifest_path, MANIFEST)
        for p in sorted(site.rglob("*")):
            if not p.is_file():
                continue
            rel = p.relative_to(site).as_posix()
            if any(rel == e or rel.startswith(e.rstrip("/") + "/") for e in excludes):
                continue
            if any(PurePosixPath(rel).match(g) for g in args.exclude_glob):
                continue
            z.write(p, rel)
    package_sha = sha256_file(zip_path)

    apk_path = Path(args.apk) if args.apk else None
    apk_sha = sha256_file(apk_path) if apk_path else ""
    apk_bytes = apk_path.stat().st_size if apk_path and apk_path.is_file() else 0
    latest = {
        "version": args.version,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "manifestSha256": manifest_sha,
        "packageUrl": f"https://github.com/{args.repo}/releases/download/{args.tag}/{zip_path.name}",
        "packageBytes": zip_path.stat().st_size,
        "packageSha256": package_sha,
        "apkUrl": f"https://github.com/{args.repo}/releases/download/{args.tag}/{args.apk_name}",
        "apkSha256": apk_sha,
        "apkBytes": apk_bytes,
        "changelog": args.changelog,
        "minAppVersion": args.min_app_version,
    }
    if not args.full_only:
        latest["manifestUrl"] = f"https://github.com/{args.repo}/releases/download/{args.tag}/{MANIFEST}"
        latest["filesBaseUrl"] = f"https://raw.githubusercontent.com/{args.repo}/{args.tag}/"
    (out / "latest.json").write_text(
        json.dumps(latest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps({
        "zip": str(zip_path),
        "zipBytes": zip_path.stat().st_size,
        "packageSha256": package_sha,
        "manifestSha256": manifest_sha,
        "latest": str(out / "latest.json"),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
