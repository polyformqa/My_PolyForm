import os

import pytest
import requests

# POLYFORM backend public/admin API smoke tests for health, validation, and missing-credential behavior.
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")


@pytest.fixture(scope="session")
def api_base_url():
    if not BASE_URL:
        pytest.skip("REACT_APP_BACKEND_URL is not set")
    return BASE_URL.rstrip("/") + "/api"


def test_health_endpoint(api_base_url):
    response = requests.get(f"{api_base_url}/health", timeout=20)
    assert response.status_code == 200

    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "polyform-api"


def test_api_root(api_base_url):
    response = requests.get(f"{api_base_url}/", timeout=20)
    assert response.status_code == 200

    data = response.json()
    assert data["message"] == "POLYFORM API is running"


def test_public_inventory_missing_supabase_credentials_fails_safely(api_base_url):
    response = requests.get(f"{api_base_url}/public/inventory", timeout=20)
    assert response.status_code == 500

    data = response.json()
    assert "detail" in data
    assert "Missing required environment variable" in data["detail"]


def test_admin_login_missing_supabase_credentials_fails_safely(api_base_url):
    payload = {"email": "admin@example.com", "password": "password123"}
    response = requests.post(f"{api_base_url}/admin/login", json=payload, timeout=20)
    assert response.status_code == 500

    data = response.json()
    assert "detail" in data
    assert "Missing required environment variable" in data["detail"]


def test_public_order_file_required_validation(api_base_url):
    payload = {
        "quantity": "1",
        "material": "PLA",
        "infillPercent": "20",
        "color": "White",
        "customerEmail": "test@example.com",
        "customerWhatsapp": "+9740000000",
        "notes": "",
        "website": "",
    }
    response = requests.post(f"{api_base_url}/public/orders", data=payload, timeout=20)
    assert response.status_code == 422

    data = response.json()
    assert "detail" in data
    assert any(item.get("loc", [None])[-1] == "file" for item in data["detail"])
