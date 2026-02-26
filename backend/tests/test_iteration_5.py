"""
Test suite for iteration 5 - Major UX overhaul testing:
1. Homepage with hero section, 3-step process icons with arrows
2. Quote form Step 1/Step 2 flow  
3. Admin login and orders table with estimate column
4. Public settings API (handlingFee, marginMultiplier - no shippingFee)
5. Gallery page accessibility
"""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")

@pytest.fixture(scope="module")
def api_session():
    """Shared requests session for all tests"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session


@pytest.fixture(scope="module")
def admin_token(api_session):
    """Get admin authentication token"""
    response = api_session.post(f"{BASE_URL}/api/admin/login", json={
        "email": "admin@polyform.qa",
        "password": "admin123"
    })
    if response.status_code == 200:
        return response.json().get("accessToken")
    pytest.skip("Admin authentication failed - skipping authenticated tests")


class TestHealthAndBasicEndpoints:
    """Basic health and endpoint checks"""
    
    def test_health_check(self, api_session):
        """Test health endpoint"""
        response = api_session.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        print("✅ Health check passed")
    
    def test_root_endpoint(self, api_session):
        """Test root API endpoint"""
        response = api_session.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print("✅ Root endpoint passed")


class TestPublicSettingsAPI:
    """Test public settings endpoint - should return handlingFee and marginMultiplier (no shippingFee)"""
    
    def test_public_settings_returns_correct_fields(self, api_session):
        """Test GET /api/public/settings returns handlingFee and marginMultiplier"""
        response = api_session.get(f"{BASE_URL}/api/public/settings")
        assert response.status_code == 200
        data = response.json()
        
        # Verify handlingFee exists and is a number
        assert "handlingFee" in data, "handlingFee should be present in response"
        assert isinstance(data["handlingFee"], (int, float)), "handlingFee should be a number"
        
        # Verify marginMultiplier exists and is a number
        assert "marginMultiplier" in data, "marginMultiplier should be present in response"
        assert isinstance(data["marginMultiplier"], (int, float)), "marginMultiplier should be a number"
        
        # Verify shippingFee is NOT present (removed from system)
        assert "shippingFee" not in data, "shippingFee should NOT be in response (removed)"
        
        print(f"✅ Public settings: handlingFee={data['handlingFee']}, marginMultiplier={data['marginMultiplier']}")


class TestPublicInventory:
    """Test public inventory endpoint"""
    
    def test_public_inventory_returns_materials(self, api_session):
        """Test GET /api/public/inventory returns materials with colors"""
        response = api_session.get(f"{BASE_URL}/api/public/inventory")
        assert response.status_code == 200
        data = response.json()
        
        assert "materials" in data, "Response should have materials list"
        materials = data["materials"]
        assert len(materials) > 0, "Should have at least one material"
        
        # Check PLA exists (should be first/default)
        pla = next((m for m in materials if m["name"] == "PLA"), None)
        assert pla is not None, "PLA material should exist"
        assert pla["available"] is True, "PLA should be available"
        assert "colors" in pla, "PLA should have colors"
        assert len(pla["colors"]) > 0, "PLA should have at least one color"
        
        print(f"✅ Public inventory: {len(materials)} materials, PLA has {len(pla['colors'])} colors")


class TestPublicGallery:
    """Test public gallery endpoint"""
    
    def test_public_gallery_endpoint(self, api_session):
        """Test GET /api/public/gallery returns gallery items"""
        response = api_session.get(f"{BASE_URL}/api/public/gallery")
        assert response.status_code == 200
        data = response.json()
        
        assert "items" in data, "Response should have items list"
        print(f"✅ Public gallery: {len(data['items'])} items")


class TestAdminAuthentication:
    """Test admin login and authentication"""
    
    def test_admin_login_with_valid_credentials(self, api_session):
        """Test admin login with correct credentials"""
        response = api_session.post(f"{BASE_URL}/api/admin/login", json={
            "email": "admin@polyform.qa",
            "password": "admin123"
        })
        assert response.status_code == 200
        data = response.json()
        
        assert "accessToken" in data, "Response should have accessToken"
        assert "user" in data, "Response should have user object"
        assert data["user"]["email"] == "admin@polyform.qa"
        
        print("✅ Admin login successful")
    
    def test_admin_login_with_invalid_credentials(self, api_session):
        """Test admin login with wrong credentials returns 401"""
        response = api_session.post(f"{BASE_URL}/api/admin/login", json={
            "email": "admin@polyform.qa",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        print("✅ Admin login correctly rejects invalid credentials")
    
    def test_admin_me_endpoint(self, api_session, admin_token):
        """Test admin me endpoint with valid token"""
        response = api_session.get(
            f"{BASE_URL}/api/admin/me",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "email" in data
        print("✅ Admin me endpoint working")


class TestAdminOrders:
    """Test admin orders endpoints including estimated price field"""
    
    def test_list_orders_returns_estimated_price(self, api_session, admin_token):
        """Test GET /api/admin/orders returns orders with estimatedPriceQAR field"""
        response = api_session.get(
            f"{BASE_URL}/api/admin/orders",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert "items" in data, "Response should have items"
        assert "total" in data, "Response should have total count"
        
        # If there are orders, verify they have estimatedPriceQAR field
        if len(data["items"]) > 0:
            order = data["items"][0]
            # estimatedPriceQAR should be in the response (may be null for some orders)
            assert "estimatedPriceQAR" in order, "Order should have estimatedPriceQAR field"
            print(f"✅ Admin orders: {data['total']} total, first order has estimatedPriceQAR={order['estimatedPriceQAR']}")
        else:
            print("✅ Admin orders endpoint working (no orders yet)")


class TestAdminGallery:
    """Test admin gallery endpoints"""
    
    def test_admin_gallery_list(self, api_session, admin_token):
        """Test GET /api/admin/gallery returns gallery items"""
        response = api_session.get(
            f"{BASE_URL}/api/admin/gallery",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert "items" in data, "Response should have items list"
        print(f"✅ Admin gallery: {len(data['items'])} items")


class TestAdminSettings:
    """Test admin settings endpoints"""
    
    def test_admin_settings_get(self, api_session, admin_token):
        """Test GET /api/admin/settings"""
        response = api_session.get(
            f"{BASE_URL}/api/admin/settings",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert "handlingFee" in data
        assert "marginMultiplier" in data
        assert "infillBaseSolidRatio" in data
        
        print(f"✅ Admin settings: handlingFee={data['handlingFee']}, marginMultiplier={data['marginMultiplier']}")


class TestAdminMaterials:
    """Test admin materials endpoints"""
    
    def test_admin_materials_list(self, api_session, admin_token):
        """Test GET /api/admin/materials returns all materials"""
        response = api_session.get(
            f"{BASE_URL}/api/admin/materials",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert "materials" in data
        assert len(data["materials"]) > 0
        
        # Verify material structure
        mat = data["materials"][0]
        required_fields = ["name", "density", "price_per_kg", "setup_fee", "available", "colors"]
        for field in required_fields:
            assert field in mat, f"Material should have {field} field"
        
        print(f"✅ Admin materials: {len(data['materials'])} materials")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
