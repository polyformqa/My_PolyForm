"""
Test suite for P0 changes:
1. Material description/best_for fields in public inventory API
2. Material description/best_for fields in admin materials CRUD
3. Create material with description/best_for
4. Update material description/best_for
"""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")


class TestPublicInventoryDescriptionFields:
    """Tests for description/best_for fields in public inventory API"""

    def test_public_inventory_returns_description_field(self):
        """GET /api/public/inventory should return description for each material"""
        response = requests.get(f"{BASE_URL}/api/public/inventory")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "materials" in data
        assert len(data["materials"]) > 0, "No materials returned"
        
        # Every material should have description field
        for mat in data["materials"]:
            assert "description" in mat, f"Material {mat['name']} missing 'description' field"
            assert isinstance(mat["description"], str), f"description should be string"

    def test_public_inventory_returns_best_for_field(self):
        """GET /api/public/inventory should return best_for for each material"""
        response = requests.get(f"{BASE_URL}/api/public/inventory")
        assert response.status_code == 200
        
        data = response.json()
        for mat in data["materials"]:
            assert "best_for" in mat, f"Material {mat['name']} missing 'best_for' field"
            assert isinstance(mat["best_for"], str), f"best_for should be string"

    def test_pla_has_expected_description(self):
        """PLA material should have proper description populated"""
        response = requests.get(f"{BASE_URL}/api/public/inventory")
        assert response.status_code == 200
        
        data = response.json()
        pla = next((m for m in data["materials"] if m["name"] == "PLA"), None)
        assert pla is not None, "PLA material not found"
        assert pla["description"], "PLA description should not be empty"
        assert pla["best_for"], "PLA best_for should not be empty"


@pytest.fixture(scope="module")
def admin_token():
    """Get admin auth token"""
    response = requests.post(f"{BASE_URL}/api/admin/login", json={
        "email": "admin@polyform.qa",
        "password": "admin123"
    })
    if response.status_code != 200:
        pytest.skip("Admin login failed - skipping admin tests")
    return response.json().get("accessToken")


class TestAdminMaterialDescriptionFields:
    """Tests for description/best_for in admin material CRUD"""

    def test_admin_materials_list_includes_description(self, admin_token):
        """GET /api/admin/materials should include description/best_for for default materials"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        response = requests.get(f"{BASE_URL}/api/admin/materials", headers=headers)
        assert response.status_code == 200
        
        data = response.json()
        assert "materials" in data
        
        # Check default materials have description/best_for fields populated
        default_material_names = ["PLA", "ASA", "PC", "PA12-CF", "TPU"]
        for mat in data["materials"]:
            if mat["name"] in default_material_names:
                assert "description" in mat, f"Default material {mat['name']} missing 'description'"
                assert "best_for" in mat, f"Default material {mat['name']} missing 'best_for'"
                # These should have non-empty values
                assert mat.get("description"), f"Default material {mat['name']} has empty description"
                assert mat.get("best_for"), f"Default material {mat['name']} has empty best_for"

    def test_create_material_with_description(self, admin_token):
        """POST /api/admin/materials should accept description/bestFor"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # First delete if exists
        requests.delete(f"{BASE_URL}/api/admin/materials/TEST_PETG", headers=headers)
        
        payload = {
            "name": "TEST_PETG",
            "density": 1.27,
            "pricePerKg": 95,
            "setupFee": 20,
            "colors": ["Clear", "Blue"],
            "description": "Test description for PETG material",
            "bestFor": "Food containers, mechanical parts"
        }
        response = requests.post(f"{BASE_URL}/api/admin/materials", json=payload, headers=headers)
        assert response.status_code == 200, f"Create failed: {response.text}"
        
        created = response.json()
        assert created["name"] == "TEST_PETG"
        assert created["description"] == "Test description for PETG material"
        assert created["best_for"] == "Food containers, mechanical parts"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/admin/materials/TEST_PETG", headers=headers)

    def test_update_material_description(self, admin_token):
        """PATCH /api/admin/materials/{name} should update description/bestFor"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # Use existing material PLA
        update_payload = {
            "description": "Updated test description",
            "bestFor": "Updated best for text"
        }
        response = requests.patch(f"{BASE_URL}/api/admin/materials/PLA", json=update_payload, headers=headers)
        assert response.status_code == 200, f"Update failed: {response.text}"
        
        updated = response.json()
        assert updated["description"] == "Updated test description"
        assert updated["best_for"] == "Updated best for text"
        
        # Restore original
        restore_payload = {
            "description": "Best for prototypes and concept models. Easy to print with clean surface finish.",
            "bestFor": "Visual prototypes, display parts, fit checks"
        }
        requests.patch(f"{BASE_URL}/api/admin/materials/PLA", json=restore_payload, headers=headers)

    def test_inventory_shows_updated_description(self, admin_token):
        """Public inventory should reflect description changes from admin"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # Update ASA description
        unique_desc = "Unique ASA test description for verification"
        update_payload = {"description": unique_desc}
        update_response = requests.patch(f"{BASE_URL}/api/admin/materials/ASA", json=update_payload, headers=headers)
        assert update_response.status_code == 200
        
        # Verify public inventory shows updated description
        public_response = requests.get(f"{BASE_URL}/api/public/inventory")
        assert public_response.status_code == 200
        
        data = public_response.json()
        asa = next((m for m in data["materials"] if m["name"] == "ASA"), None)
        assert asa is not None
        assert asa["description"] == unique_desc
        
        # Restore original
        restore_payload = {"description": "UV and weather resistant for outdoor or high-heat exposure."}
        requests.patch(f"{BASE_URL}/api/admin/materials/ASA", json=restore_payload, headers=headers)


class TestMaterialModelValidation:
    """Test Pydantic model validation for description/bestFor"""

    def test_description_max_length_validation(self, admin_token):
        """Description should have max length validation"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # 500+ char description should fail if max_length=500 is set
        long_desc = "X" * 600
        payload = {
            "name": "TEST_LONGDESC",
            "density": 1.2,
            "pricePerKg": 100,
            "setupFee": 15,
            "colors": [],
            "description": long_desc
        }
        response = requests.post(f"{BASE_URL}/api/admin/materials", json=payload, headers=headers)
        # Should fail with 422 validation error
        assert response.status_code == 422, "Expected validation error for long description"

    def test_empty_description_allowed(self, admin_token):
        """Empty description should be allowed"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # First delete if exists
        requests.delete(f"{BASE_URL}/api/admin/materials/TEST_EMPTYDESC", headers=headers)
        
        payload = {
            "name": "TEST_EMPTYDESC",
            "density": 1.2,
            "pricePerKg": 100,
            "setupFee": 15,
            "colors": [],
            "description": "",
            "bestFor": ""
        }
        response = requests.post(f"{BASE_URL}/api/admin/materials", json=payload, headers=headers)
        assert response.status_code == 200, f"Should allow empty description: {response.text}"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/admin/materials/TEST_EMPTYDESC", headers=headers)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
