"""
POLYFORM Admin Dashboard API Tests
Tests admin login, orders list, inventory management, and CSV export functionality
"""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")


@pytest.fixture(scope="session")
def api_base_url():
    if not BASE_URL:
        pytest.skip("REACT_APP_BACKEND_URL is not set")
    return BASE_URL.rstrip("/") + "/api"


@pytest.fixture(scope="session")
def admin_token(api_base_url):
    """Get authentication token for admin user"""
    payload = {
        "email": "admin@polyform.qa",
        "password": "admin123"
    }
    response = requests.post(f"{api_base_url}/admin/login", json=payload, timeout=20)
    if response.status_code == 200:
        return response.json().get("accessToken")
    pytest.skip("Admin authentication failed - skipping authenticated tests")


@pytest.fixture(scope="session")
def auth_headers(admin_token):
    """Return headers with auth token"""
    return {"Authorization": f"Bearer {admin_token}"}


# ==========================
# Health Check Tests
# ==========================

class TestHealthEndpoints:
    """Basic health and root API tests"""
    
    def test_health_endpoint(self, api_base_url):
        response = requests.get(f"{api_base_url}/health", timeout=20)
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "polyform-api"
    
    def test_api_root(self, api_base_url):
        response = requests.get(f"{api_base_url}/", timeout=20)
        assert response.status_code == 200
        data = response.json()
        assert data["message"] == "POLYFORM API is running"


# ==========================
# Admin Login Tests
# ==========================

class TestAdminLogin:
    """Admin authentication endpoint tests"""
    
    def test_admin_login_success(self, api_base_url):
        """Test successful admin login with valid credentials"""
        payload = {
            "email": "admin@polyform.qa",
            "password": "admin123"
        }
        response = requests.post(f"{api_base_url}/admin/login", json=payload, timeout=20)
        assert response.status_code == 200
        
        data = response.json()
        assert "accessToken" in data
        assert isinstance(data["accessToken"], str)
        assert len(data["accessToken"]) > 0
        assert "user" in data
        assert data["user"]["email"] == "admin@polyform.qa"
    
    def test_admin_login_invalid_email(self, api_base_url):
        """Test login with wrong email"""
        payload = {
            "email": "wrong@example.com",
            "password": "admin123"
        }
        response = requests.post(f"{api_base_url}/admin/login", json=payload, timeout=20)
        assert response.status_code == 401
        
        data = response.json()
        assert "detail" in data
        assert "Invalid" in data["detail"] or "email" in data["detail"].lower()
    
    def test_admin_login_invalid_password(self, api_base_url):
        """Test login with wrong password"""
        payload = {
            "email": "admin@polyform.qa",
            "password": "wrongpassword"
        }
        response = requests.post(f"{api_base_url}/admin/login", json=payload, timeout=20)
        assert response.status_code == 401
        
        data = response.json()
        assert "detail" in data
    
    def test_admin_login_short_password_validation(self, api_base_url):
        """Test login with password less than 6 characters"""
        payload = {
            "email": "admin@polyform.qa",
            "password": "12345"
        }
        response = requests.post(f"{api_base_url}/admin/login", json=payload, timeout=20)
        assert response.status_code == 422
        
        data = response.json()
        assert "detail" in data


# ==========================
# Admin Me Endpoint Tests
# ==========================

class TestAdminMe:
    """Admin profile endpoint tests"""
    
    def test_admin_me_success(self, api_base_url, auth_headers):
        """Test getting current admin profile"""
        response = requests.get(f"{api_base_url}/admin/me", headers=auth_headers, timeout=20)
        assert response.status_code == 200
        
        data = response.json()
        assert "email" in data
        assert data["email"] == "admin@polyform.qa"
    
    def test_admin_me_no_token(self, api_base_url):
        """Test admin/me without auth token"""
        response = requests.get(f"{api_base_url}/admin/me", timeout=20)
        assert response.status_code == 401
    
    def test_admin_me_invalid_token(self, api_base_url):
        """Test admin/me with invalid token"""
        headers = {"Authorization": "Bearer invalid_token_here"}
        response = requests.get(f"{api_base_url}/admin/me", headers=headers, timeout=20)
        assert response.status_code == 401


# ==========================
# Admin Orders Tests
# ==========================

class TestAdminOrders:
    """Admin orders list and management tests"""
    
    def test_list_orders_empty(self, api_base_url, auth_headers):
        """Test listing orders (may be empty)"""
        response = requests.get(
            f"{api_base_url}/admin/orders", 
            params={"page": 1, "limit": 20},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert "items" in data
        assert "total" in data
        assert "page" in data
        assert "limit" in data
        assert isinstance(data["items"], list)
        assert data["page"] == 1
        assert data["limit"] == 20
    
    def test_list_orders_with_status_filter(self, api_base_url, auth_headers):
        """Test listing orders with status filter"""
        response = requests.get(
            f"{api_base_url}/admin/orders", 
            params={"status": "NEW", "page": 1, "limit": 20},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert "items" in data
        # All returned items should have status NEW
        for item in data["items"]:
            assert item.get("status") == "NEW"
    
    def test_list_orders_with_material_filter(self, api_base_url, auth_headers):
        """Test listing orders with material filter"""
        response = requests.get(
            f"{api_base_url}/admin/orders", 
            params={"material": "PLA", "page": 1, "limit": 20},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert "items" in data
        # All returned items should have material PLA
        for item in data["items"]:
            assert item.get("material") == "PLA"
    
    def test_list_orders_with_search(self, api_base_url, auth_headers):
        """Test listing orders with search query"""
        response = requests.get(
            f"{api_base_url}/admin/orders", 
            params={"search": "test", "page": 1, "limit": 20},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert "items" in data
    
    def test_list_orders_pagination(self, api_base_url, auth_headers):
        """Test orders pagination"""
        response = requests.get(
            f"{api_base_url}/admin/orders", 
            params={"page": 2, "limit": 5},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert data["page"] == 2
        assert data["limit"] == 5
    
    def test_list_orders_no_auth(self, api_base_url):
        """Test listing orders without authentication"""
        response = requests.get(f"{api_base_url}/admin/orders", timeout=20)
        assert response.status_code == 401
    
    def test_get_order_not_found(self, api_base_url, auth_headers):
        """Test getting non-existent order"""
        response = requests.get(
            f"{api_base_url}/admin/orders/non-existent-order-id",
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 404


# ==========================
# Admin Inventory Tests
# ==========================

class TestAdminInventory:
    """Admin inventory management tests"""
    
    def test_get_inventory(self, api_base_url, auth_headers):
        """Test getting admin inventory"""
        response = requests.get(
            f"{api_base_url}/admin/inventory",
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert "materials" in data
        assert "colors" in data
        assert isinstance(data["materials"], list)
        assert isinstance(data["colors"], list)
        
        # Check materials structure
        for material in data["materials"]:
            assert "name" in material
            assert "available" in material
        
        # Check colors structure
        for color in data["colors"]:
            assert "name" in color
            assert "available" in color
    
    def test_toggle_material_off(self, api_base_url, auth_headers):
        """Test toggling material availability OFF"""
        response = requests.patch(
            f"{api_base_url}/admin/inventory/materials/ASA",
            json={"available": False},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert data["name"] == "ASA"
        assert data["available"] == False
    
    def test_toggle_material_on(self, api_base_url, auth_headers):
        """Test toggling material availability ON"""
        response = requests.patch(
            f"{api_base_url}/admin/inventory/materials/ASA",
            json={"available": True},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert data["name"] == "ASA"
        assert data["available"] == True
    
    def test_toggle_color_off(self, api_base_url, auth_headers):
        """Test toggling color availability OFF"""
        response = requests.patch(
            f"{api_base_url}/admin/inventory/colors/Blue",
            json={"available": False},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert data["name"] == "Blue"
        assert data["available"] == False
    
    def test_toggle_color_on(self, api_base_url, auth_headers):
        """Test toggling color availability ON"""
        response = requests.patch(
            f"{api_base_url}/admin/inventory/colors/Blue",
            json={"available": True},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        data = response.json()
        assert data["name"] == "Blue"
        assert data["available"] == True
    
    def test_toggle_material_not_found(self, api_base_url, auth_headers):
        """Test toggling non-existent material"""
        response = requests.patch(
            f"{api_base_url}/admin/inventory/materials/NonExistentMaterial",
            json={"available": True},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 404
    
    def test_toggle_color_not_found(self, api_base_url, auth_headers):
        """Test toggling non-existent color"""
        response = requests.patch(
            f"{api_base_url}/admin/inventory/colors/NonExistentColor",
            json={"available": True},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 404


# ==========================
# CSV Export Tests
# ==========================

class TestCsvExport:
    """CSV export functionality tests"""
    
    def test_export_csv_basic(self, api_base_url, auth_headers):
        """Test basic CSV export"""
        response = requests.get(
            f"{api_base_url}/admin/orders-export.csv",
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        
        # Check content type
        assert "text/csv" in response.headers.get("content-type", "")
        
        # Check CSV has header row
        content = response.text
        assert "Order Code" in content
        assert "Status" in content
        assert "Email" in content
    
    def test_export_csv_with_filters(self, api_base_url, auth_headers):
        """Test CSV export with filters"""
        response = requests.get(
            f"{api_base_url}/admin/orders-export.csv",
            params={"status": "NEW", "material": "PLA"},
            headers=auth_headers, 
            timeout=20
        )
        assert response.status_code == 200
        assert "text/csv" in response.headers.get("content-type", "")
    
    def test_export_csv_no_auth(self, api_base_url):
        """Test CSV export without authentication"""
        response = requests.get(f"{api_base_url}/admin/orders-export.csv", timeout=20)
        assert response.status_code == 401


# ==========================
# Public Inventory Tests
# ==========================

class TestPublicInventory:
    """Public inventory endpoint tests"""
    
    def test_public_inventory(self, api_base_url):
        """Test getting public inventory (no auth needed)"""
        response = requests.get(f"{api_base_url}/public/inventory", timeout=20)
        assert response.status_code == 200
        
        data = response.json()
        assert "materials" in data
        assert "colors" in data
        assert isinstance(data["materials"], list)
        assert isinstance(data["colors"], list)
        
        # Verify default materials exist
        material_names = [m["name"] for m in data["materials"]]
        assert "PLA" in material_names
        
        # Verify default colors exist
        color_names = [c["name"] for c in data["colors"]]
        assert "White" in color_names
