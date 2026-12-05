from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_endpoint() -> None:
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["service"] == "Placify AI API"
    assert data["docs"] == "/docs"


def test_health_endpoint() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "Placify AI API"
    assert "version" in data
    assert "environment" in data


def test_cors_preflight_and_origin_normalization() -> None:
    from app.core.config import Settings
    from app.main import create_app

    settings = Settings(
        cors_origins="https://placify-ai-tau.vercel.app/,http://localhost:5173",
    )
    assert settings.cors_origins == [
        "https://placify-ai-tau.vercel.app",
        "http://localhost:5173",
    ]

    # Test CORS preflight on default app for localhost origin
    preflight = client.options(
        "/api/v1/dashboard/overview",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert preflight.headers.get("access-control-allow-credentials") == "true"

    # Verify unhandled exception handler preserves CORS headers inside CORSMiddleware
    custom_app = create_app()

    @custom_app.get("/api/v1/_test_boom")
    def _boom():
        raise RuntimeError("Simulated crash")

    boom_client = TestClient(custom_app, raise_server_exceptions=False)
    res = boom_client.get(
        "/api/v1/_test_boom",
        headers={"Origin": "http://localhost:5173"},
    )
    assert res.status_code == 500
    assert res.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "Internal server error" in res.json()["detail"]
