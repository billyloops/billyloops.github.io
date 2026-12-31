#!/usr/bin/env python3
"""
Automated BillyLoops Sitewide Quality & Regression Guard (`scripts/site_health.py`).

Uses only the Python standard library to verify core quality rails across the repo:
  1. Dedicated 1200x630 OpenGraph share cards exist and stay lightweight on flagship routes.
  2. Live JSON feeds (`assets/frontier_models.json`, `assets/daily_loop.json`) end cleanly
     without mid-word truncations or misleading `"Live Demo"` badges.
  3. Under-18 classroom labs (`/verify-lab/`, `/bias-lab/`) never include `<input type="file">`.
  4. Mobile overflow containment remains intact in `/teachers/classroom.css` and `/ai-news-lab/story-openings.css`.
  5. Core sitemap pages expose unique canonical URLs and match local files.
"""
from __future__ import annotations

import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

FLAGSHIP_OG_ROUTES = {
    "real-or-ai/index.html": "assets/og/real-or-ai-og.jpg",
    "teachers/index.html": "assets/og/teachers-og.jpg",
    "play-the-news/index.html": "assets/og/play-the-news-og.jpg",
    "briefing/index.html": "assets/og/play-the-news-og.jpg",
    "games/index.html": "assets/og/games-og.jpg",
    "verify-lab/index.html": "assets/og/verify-lab-og.jpg",
    "bias-lab/index.html": "assets/og/bias-lab-og.jpg",
    "token-lab/index.html": "assets/og/token-lab-og.jpg",
    "search-lab/index.html": "assets/og/search-lab-og.jpg",
    "temp-lab/index.html": "assets/og/temp-lab-og.jpg",
    "hallucination-hunter/index.html": "assets/og/hallucination-hunter-og.jpg",
    "spot-the-scam/index.html": "assets/og/spot-the-scam-og.jpg",
    "practice/index.html": "assets/og/practice-og.jpg",
    "pulse/index.html": "assets/og/pulse-og.jpg",
}

CLASSROOM_NO_UPLOAD_PAGES = [
    "verify-lab/index.html",
    "bias-lab/index.html",
    "token-lab/index.html",
    "search-lab/index.html",
    "temp-lab/index.html",
]

SENTENCE_END = re.compile(r'[.!?]["\')\u201d\u2019]?$')


def check_og_cards(root: Path = ROOT) -> list[str]:
    issues: list[str] = []
    for page_rel, asset_rel in FLAGSHIP_OG_ROUTES.items():
        page_path = root / page_rel
        asset_path = root / asset_rel
        if not page_path.is_file():
            issues.append(f"Missing flagship page: {page_rel}")
            continue
        if not asset_path.is_file():
            issues.append(f"Missing OG image asset: {asset_rel}")
        else:
            size = asset_path.stat().st_size
            if not (20_000 <= size <= 200_000):
                issues.append(f"OG image out of 20-200 KB range: {asset_rel} ({size} bytes)")
        html = page_path.read_text(encoding="utf-8")
        expected_url = f"https://billyloops.com/{asset_rel}"
        if expected_url not in html:
            issues.append(f"{page_rel} missing og:image {expected_url}")
        if 'property="og:image:width" content="1200"' not in html or 'property="og:image:height" content="630"' not in html:
            issues.append(f"{page_rel} missing 1200x630 og:image dimensions")
    return issues


def check_json_quality(root: Path = ROOT) -> list[str]:
    issues: list[str] = []
    daily_path = root / "assets/daily_loop.json"
    if daily_path.is_file():
        daily = json.loads(daily_path.read_text(encoding="utf-8"))
        hvr = daily.get("hype_vs_reality") or {}
        if hvr.get("evidence_badge") == "Live Demo":
            issues.append("daily_loop.json still uses misleading 'Live Demo' badge")
        for label, value in [
            ("hype_vs_reality.the_receipt", hvr.get("the_receipt", "")),
            ("depth_layers.power.why_care", (daily.get("depth_layers") or {}).get("power", {}).get("why_care", "")),
            ("depth_layers.builder.why_care", (daily.get("depth_layers") or {}).get("builder", {}).get("why_care", "")),
        ]:
            text = str(value or "").strip()
            if text and not SENTENCE_END.search(text):
                issues.append(f"Truncated sentence in daily_loop.json ({label}): {text[-40:]!r}")

    fm_path = root / "assets/frontier_models.json"
    if fm_path.is_file():
        fm = json.loads(fm_path.read_text(encoding="utf-8"))
        for model in fm.get("models") or []:
            name = model.get("name") or model.get("id") or "unknown"
            depth = model.get("depth")
            for tier in ("power", "builder"):
                value = depth.get(tier) if isinstance(depth, dict) else None
                if not isinstance(value, str) or not value.strip():
                    issues.append(f"Missing description in frontier_models.json ({name}.depth.{tier})")
                elif not SENTENCE_END.search(value.strip()):
                    issues.append(f"Truncated sentence in frontier_models.json ({name}.depth.{tier}): {value[-40:]!r}")
    return issues


def check_classroom_safety_and_layout(root: Path = ROOT) -> list[str]:
    issues: list[str] = []
    for rel in CLASSROOM_NO_UPLOAD_PAGES:
        p = root / rel
        if not p.is_file():
            issues.append(f"Missing classroom lab page: {rel}")
            continue
        html = p.read_text(encoding="utf-8")
        if re.search(r'<input[^>]+type=["\']file["\']', html, re.I):
            issues.append(f"Disallowed student file upload input in {rel}")

    teachers_css = (root / "teachers/classroom.css").read_text(encoding="utf-8")
    if not re.search(r"\.standards-matrix\s*\{[^}]*overflow:\s*hidden", teachers_css):
        issues.append("teachers/classroom.css missing .standards-matrix overflow containment")
    if not re.search(r"\.table-wrap\s*\{[^}]*overflow-x:\s*auto", teachers_css):
        issues.append("teachers/classroom.css missing .table-wrap horizontal scroll container")

    openings_css = (root / "ai-news-lab/story-openings.css").read_text(encoding="utf-8")
    if not re.search(r"\.so-grid\s*\{[^}]*align-items:\s*start", openings_css):
        issues.append("ai-news-lab/story-openings.css missing .so-grid align-items: start")
    return issues


def check_sitemap_files(root: Path = ROOT) -> list[str]:
    issues: list[str] = []
    sitemap_path = root / "sitemap.xml"
    tree = ET.parse(sitemap_path)
    locs = [node.text.strip() for node in tree.findall(".//{*}loc") if node.text]
    if len(locs) != len(set(locs)):
        issues.append("Duplicate <loc> entries found in sitemap.xml")
    for url in locs:
        if not url.startswith("https://billyloops.com/"):
            issues.append(f"Unexpected origin in sitemap.xml: {url}")
            continue
        rel = url.removeprefix("https://billyloops.com/").lstrip("/")
        target = root / rel / "index.html" if rel else root / "index.html"
        if not target.is_file():
            issues.append(f"Sitemap URL missing local index.html: {url}")
    return issues


def run_all_checks(root: Path = ROOT) -> dict[str, list[str]]:
    return {
        "og_cards": check_og_cards(root),
        "json_quality": check_json_quality(root),
        "classroom_safety_layout": check_classroom_safety_and_layout(root),
        "sitemap_files": check_sitemap_files(root),
    }


def main() -> int:
    results = run_all_checks(ROOT)
    total_issues = sum(len(v) for v in results.values())
    for name, issues in results.items():
        status = "PASS" if not issues else f"FAIL ({len(issues)})"
        print(f"[site_health] {name}: {status}")
        for issue in issues:
            print(f"  - {issue}")
    return 0 if total_issues == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
