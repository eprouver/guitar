#!/usr/bin/env python3
"""Convert a folder of downloaded chord charts into songs/*.txt."""

from __future__ import annotations

import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SONGS = ROOT / "songs"


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "song"


def html_to_text(text: str) -> str:
    text = re.sub(r"<script[\s\S]*?</script>", " ", text, flags=re.I)
    text = re.sub(r"<style[\s\S]*?</style>", " ", text, flags=re.I)
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"</(p|div|h\d|li|tr|pre)>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text).replace("\xa0", " ")
    lines = [line.rstrip() for line in text.splitlines()]
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines) + "\n"


def title_and_artist(stem: str) -> tuple[str, str]:
    cleaned = stem.strip().strip('"')
    by_match = re.match(r'^"?(.+?)"?\s+by\s+(.+)$', cleaned, flags=re.I)
    if by_match:
        return by_match.group(1).strip(' "'), by_match.group(2).strip()
    paren = re.match(r"^(.+?)\s+\((.+)\)$", cleaned)
    if paren:
        return paren.group(1).strip(), paren.group(2).strip()
    return cleaned, ""


def write_song(stem: str, body: str) -> Path:
    title, artist = title_and_artist(stem)
    header = [f"Title: {title}"]
    if artist:
        header.append(f"Artist: {artist}")
    text = "\n".join(header) + "\n\n" + body.lstrip()
    if not text.endswith("\n"):
        text += "\n"
    path = SONGS / f"{slugify(stem)}.txt"
    path.write_text(text, encoding="utf-8")
    return path


def split_named_sections(text: str, markers: list[str]) -> list[tuple[str, str]]:
    pattern = re.compile(rf"^({'|'.join(re.escape(marker) for marker in markers)})\s*:?\s*$", re.M)
    matches = list(pattern.finditer(text))
    if not matches:
        return []
    parts: list[tuple[str, str]] = []
    first = text[: matches[0].start()].strip()
    if first:
        parts.append(("", first + "\n"))
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        parts.append((match.group(1), text[match.end() : end].strip() + "\n"))
    return parts


def import_file(path: Path) -> list[Path]:
    raw = path.read_text(encoding="utf-8", errors="replace")
    body = html_to_text(raw) if path.suffix.lower() == ".html" else raw.replace("\r\n", "\n")
    stem = path.stem

    if stem == "Bacon Pancakes  I Feel Love":
        written = []
        first, second = body.split("I Feel Love", 1)
        written.append(write_song("Bacon Pancakes", first))
        written.append(write_song("I Feel Love", second))
        return written

    if stem == "9 to 5 & Joshua":
        written = []
        first, second = re.split(r"^Joshua\s*$", body, maxsplit=1, flags=re.M)
        written.append(write_song("9 to 5", first))
        written.append(write_song("Joshua", second))
        return written

    if stem == "TLC Songs":
        written = []
        waterfalls = re.search(r"Waterfalls:\s*(.*?)(?=Unpretty:|$)", body, flags=re.S)
        unpretty = re.search(r"Unpretty:\s*(.*)$", body, flags=re.S)
        if waterfalls:
            written.append(write_song("Waterfalls", waterfalls.group(1).strip() + "\n"))
        if unpretty:
            written.append(write_song("Unpretty", unpretty.group(1).strip() + "\n"))
        return written or [write_song(stem, body)]

    return [write_song(stem, body)]


def main() -> int:
    source = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/guitar-songs/Guitar")
    if not source.exists():
        print(f"Source folder not found: {source}", file=sys.stderr)
        return 1

    SONGS.mkdir(exist_ok=True)
    written: list[Path] = []
    for path in sorted(source.iterdir()):
        if path.suffix.lower() not in {".txt", ".html"}:
            continue
        written.extend(import_file(path))

    print(f"Imported {len(written)} songs into {SONGS}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
