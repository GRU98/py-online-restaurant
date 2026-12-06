def test_privacy_policy_ok(client):
    assert client.get("/privacy-policy").status_code == 200


def test_terms_ok(client):
    assert client.get("/terms-of-use").status_code == 200


def test_unknown_route_404(client):
    assert client.get("/definitely-not-here").status_code == 404


def test_csrf_endpoint_returns_token(client):
    resp = client.get("/api/csrf")
    assert resp.status_code == 200
    assert resp.get_json()


def test_security_headers_present(client):
    resp = client.get("/privacy-policy")
    assert resp.headers["X-Frame-Options"] == "DENY"
    assert resp.headers["X-Content-Type-Options"] == "nosniff"


def test_protected_api_requires_auth(client):
    assert client.get("/api/admin/users").status_code == 401
