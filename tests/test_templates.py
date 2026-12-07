import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_assets_partial_references_existing_files():
    html = (ROOT / "templates" / "_assets.html").read_text(encoding="utf-8")
    local = re.findall(r'(?:href|src)="(/static/[^"?]+)', html)
    assert local
    for path in local:
        assert (ROOT / path.lstrip("/")).is_file(), path


def test_hero_image_exists():
    assert (ROOT / "static" / "img" / "hero-burger.jpg").is_file()


def test_not_found_uses_new_shell(client):
    resp = client.get("/definitely-not-here")
    assert resp.status_code == 404
    body = resp.get_data(as_text=True)
    assert "site-nav" in body
    assert "notfound" in body


def test_legal_pages_use_readable_layout(client):
    body = client.get("/privacy-policy").get_data(as_text=True)
    assert 'class="legal"' in body
    assert "skip-link" in body


def test_no_blue_in_palette():
    tokens = (ROOT / "static" / "css" / "tokens.css").read_text(encoding="utf-8")
    for hex_ in re.findall(r"#([0-9a-fA-F]{6})\b", tokens):
        r, g, b = (int(hex_[i : i + 2], 16) for i in (0, 2, 4))
        assert not (b > r + 10 and b > g), hex_
