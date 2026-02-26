import os

import pytest
import requests
import trimesh

# Public quote analysis/pricing API tests for model parsing, pricing formula, and graceful submit failure without credentials.
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")


def _api_url(path: str) -> str:
    if not BASE_URL:
        pytest.skip("REACT_APP_BACKEND_URL is not set")
    return f"{BASE_URL.rstrip('/')}/api{path}"


def _box_stl_bytes(extents=(10.0, 10.0, 10.0)):
    mesh = trimesh.creation.box(extents=extents)
    return mesh.export(file_type="stl")


def _post_analyze(stl_bytes: bytes, *, quantity=1, material="PLA", infill=20):
    files = {"file": ("model.stl", stl_bytes, "model/stl")}
    data = {
        "quantity": str(quantity),
        "material": material,
        "infillPercent": str(infill),
    }
    return requests.post(_api_url("/public/analyze-model"), files=files, data=data, timeout=60)


def test_analyze_model_returns_volume_and_dimensions_for_stl():
    response = _post_analyze(_box_stl_bytes((10.0, 20.0, 30.0)), quantity=1, material="PLA", infill=20)
    assert response.status_code == 200

    data = response.json()
    assert data["fileName"] == "model.stl"
    assert isinstance(data["computedVolume"], float)
    assert data["computedVolume"] > 0
    dims = sorted([data["computedDimensionsX"], data["computedDimensionsY"], data["computedDimensionsZ"]])
    assert dims == pytest.approx([10.0, 20.0, 30.0], abs=0.01)


def test_analyze_model_pla_pricing_formula_matches_spec():
    response = _post_analyze(_box_stl_bytes((10.0, 10.0, 10.0)), quantity=1, material="PLA", infill=100)
    assert response.status_code == 200

    data = response.json()
    volume_cm3 = data["computedVolume"]
    expected_weight_g = volume_cm3 * 1.24 * 1.0 * 1
    expected_material = (expected_weight_g / 1000.0) * 80.0
    expected_subtotal = 15.0 + 15.0 + expected_material
    expected_total = expected_subtotal * 1.5

    assert data["handlingFeeQAR"] == 15.0
    assert data["setupFeeQAR"] == 15.0
    assert data["marginMultiplier"] == 1.5
    assert data["estimatedWeightG"] == pytest.approx(expected_weight_g, abs=0.01)
    assert data["materialCostQAR"] == pytest.approx(expected_material, abs=0.01)
    assert data["estimatedPriceQAR"] == pytest.approx(expected_total, abs=0.02)


def test_analyze_model_pc_pricing_uses_advanced_setup_fee_and_rate():
    response = _post_analyze(_box_stl_bytes((10.0, 10.0, 10.0)), quantity=2, material="PC", infill=50)
    assert response.status_code == 200

    data = response.json()
    volume_cm3 = data["computedVolume"]
    expected_weight_g = volume_cm3 * 1.2 * 0.5 * 2
    expected_material = (expected_weight_g / 1000.0) * 120.0
    expected_subtotal = 15.0 + 40.0 + expected_material
    expected_total = expected_subtotal * 1.5

    assert data["handlingFeeQAR"] == 15.0
    assert data["setupFeeQAR"] == 40.0
    assert data["estimatedWeightG"] == pytest.approx(expected_weight_g, abs=0.01)
    assert data["materialCostQAR"] == pytest.approx(expected_material, abs=0.01)
    assert data["estimatedPriceQAR"] == pytest.approx(expected_total, abs=0.02)


def test_analyze_model_rejects_non_stl_3mf_files():
    files = {"file": ("bad.txt", b"not-a-mesh", "text/plain")}
    data = {"quantity": "1", "material": "PLA", "infillPercent": "20"}
    response = requests.post(_api_url("/public/analyze-model"), files=files, data=data, timeout=60)
    assert response.status_code == 400

    body = response.json()
    assert body["detail"] == "Only .STL and .3MF files are allowed"


def test_public_order_submit_fails_gracefully_without_supabase():
    stl_bytes = _box_stl_bytes((10.0, 10.0, 10.0))
    files = {"file": ("model.stl", stl_bytes, "model/stl")}
    data = {
        "quantity": "1",
        "material": "PLA",
        "infillPercent": "20",
        "color": "White",
        "customerEmail": "test@example.com",
        "customerWhatsapp": "+97455555555",
        "notes": "",
        "website": "",
    }

    response = requests.post(_api_url("/public/orders"), files=files, data=data, timeout=60)
    assert response.status_code in (503, 500)

    body = response.json()
    assert "detail" in body
