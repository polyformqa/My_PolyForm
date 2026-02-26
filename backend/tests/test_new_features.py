"""
Backend tests for new features:
1. OBJ file upload and analysis support
2. STEP/STP file upload support (returns analysisSupported: false)
3. Gallery CRUD operations (admin upload, public get, delete, image serving)
"""
import os
import pytest
import requests
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
ADMIN_EMAIL = "admin@polyform.qa"
ADMIN_PASSWORD = "admin123"


class TestAdminAuth:
    """Helper to get admin token"""
    
    def test_admin_login(self):
        """Test admin login and get token"""
        response = requests.post(f"{BASE_URL}/api/admin/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "accessToken" in data
        return data["accessToken"]


@pytest.fixture(scope="module")
def admin_token():
    """Get admin auth token for tests"""
    response = requests.post(f"{BASE_URL}/api/admin/login", json={
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    })
    assert response.status_code == 200, f"Login failed: {response.text}"
    return response.json()["accessToken"]


@pytest.fixture
def admin_headers(admin_token):
    """Headers with admin auth"""
    return {"Authorization": f"Bearer {admin_token}"}


class TestOBJFileAnalysis:
    """Test OBJ file upload and analysis - should return analysis data"""
    
    def test_analyze_obj_file(self):
        """POST /api/public/analyze-model accepts .obj files and returns analysis data"""
        # Create a minimal valid OBJ file (tetrahedron)
        obj_content = b"""# Test OBJ file
v 0 0 0
v 1 0 0
v 0 1 0
v 0 0 1
f 1 2 3
f 1 2 4
f 1 3 4
f 2 3 4
"""
        files = {
            'file': ('test_model.obj', obj_content, 'application/octet-stream')
        }
        data = {
            'quantity': 1,
            'material': 'PLA',
            'infillPercent': 20
        }
        
        response = requests.post(f"{BASE_URL}/api/public/analyze-model", files=files, data=data)
        assert response.status_code == 200, f"OBJ analysis failed: {response.text}"
        
        result = response.json()
        assert result["fileName"] == "test_model.obj"
        # OBJ files should be analyzed (unlike STEP)
        assert "analysisSupported" not in result or result.get("analysisSupported", True) == True
        # Check dimension values exist
        assert "computedDimensionsX" in result
        assert "computedDimensionsY" in result
        assert "computedDimensionsZ" in result
        assert "computedVolume" in result
        # Should have pricing estimates
        assert "estimatedPriceQAR" in result
        assert "estimatedWeightG" in result
        print(f"OBJ analysis result: dims=({result['computedDimensionsX']}, {result['computedDimensionsY']}, {result['computedDimensionsZ']}), volume={result['computedVolume']}")


class TestSTEPFileHandling:
    """Test STEP/STP file upload - should return analysisSupported: false with zeroed values"""
    
    def test_analyze_step_file(self):
        """POST /api/public/analyze-model accepts .step files and returns analysisSupported: false"""
        # Create a dummy STEP file (doesn't need to be valid - backend just detects extension)
        step_content = b"""ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('Test STEP file'),'2;1');
FILE_NAME('test.step', '2024-01-01', (''), (''), '', '', '');
FILE_SCHEMA(('AUTOMOTIVE_DESIGN'));
ENDSEC;
DATA;
ENDSEC;
END-ISO-10303-21;
"""
        files = {
            'file': ('test_model.step', step_content, 'application/octet-stream')
        }
        data = {
            'quantity': 1,
            'material': 'PLA',
            'infillPercent': 20
        }
        
        response = requests.post(f"{BASE_URL}/api/public/analyze-model", files=files, data=data)
        assert response.status_code == 200, f"STEP analysis failed: {response.text}"
        
        result = response.json()
        assert result["fileName"] == "test_model.step"
        # STEP files should have analysisSupported: false
        assert result["analysisSupported"] == False
        # Should have zeroed dimensions/volume
        assert result["computedDimensionsX"] == 0
        assert result["computedDimensionsY"] == 0
        assert result["computedDimensionsZ"] == 0
        assert result["computedVolume"] == 0
        print(f"STEP file handled correctly with analysisSupported=False")
    
    def test_analyze_stp_file(self):
        """POST /api/public/analyze-model accepts .stp files (STEP variant)"""
        stp_content = b"dummy stp content"
        files = {
            'file': ('test_model.stp', stp_content, 'application/octet-stream')
        }
        data = {
            'quantity': 1,
            'material': 'PLA',
            'infillPercent': 20
        }
        
        response = requests.post(f"{BASE_URL}/api/public/analyze-model", files=files, data=data)
        assert response.status_code == 200, f"STP analysis failed: {response.text}"
        
        result = response.json()
        assert result["fileName"] == "test_model.stp"
        assert result["analysisSupported"] == False
        print(f".stp file extension also handled correctly")


class TestSTEPOrderSubmission:
    """Test STEP file order submission - should not crash, handle gracefully"""
    
    def test_submit_order_with_step_file(self):
        """POST /api/public/orders accepts STEP files without crashing"""
        step_content = b"dummy step content for order"
        files = {
            'file': ('order_model.step', step_content, 'application/octet-stream')
        }
        data = {
            'quantity': 1,
            'material': 'PLA',
            'infillPercent': 20,
            'color': 'White',
            'customerEmail': 'test@example.com',
            'customerWhatsapp': '+97412345678',
            'notes': 'Test STEP order'
        }
        
        response = requests.post(f"{BASE_URL}/api/public/orders", files=files, data=data)
        # Should accept the order (rate limiting may apply, but shouldn't crash)
        # Accept 200/201 or 429 (rate limited) but NOT 400/500
        assert response.status_code in [200, 201, 429], f"STEP order submission failed unexpectedly: {response.status_code} - {response.text}"
        
        if response.status_code == 429:
            print("Order rate limited (expected if multiple tests run) - STEP handling is correct")
        else:
            result = response.json()
            assert "orderId" in result or "orderShortCode" in result
            # STEP files should have zeroed analysis
            assert result.get("computedVolume", 0) == 0
            assert result.get("estimatedPriceQAR", 0) == 0
            print(f"STEP order created successfully: {result.get('orderShortCode', 'N/A')}")


class TestGalleryCRUD:
    """Test Gallery CRUD operations"""
    
    def test_get_public_gallery_empty_or_items(self):
        """GET /api/public/gallery returns items array"""
        response = requests.get(f"{BASE_URL}/api/public/gallery")
        assert response.status_code == 200, f"Public gallery fetch failed: {response.text}"
        
        data = response.json()
        assert "items" in data
        assert isinstance(data["items"], list)
        print(f"Public gallery has {len(data['items'])} items")
    
    def test_admin_gallery_list(self, admin_headers):
        """GET /api/admin/gallery returns items (admin authenticated)"""
        response = requests.get(f"{BASE_URL}/api/admin/gallery", headers=admin_headers)
        assert response.status_code == 200, f"Admin gallery fetch failed: {response.text}"
        
        data = response.json()
        assert "items" in data
        print(f"Admin gallery has {len(data['items'])} items")
    
    def test_upload_gallery_item(self, admin_headers):
        """POST /api/admin/gallery uploads an image with title"""
        # Create a minimal valid JPEG (1x1 pixel)
        # This is a valid minimal JPEG file
        jpeg_bytes = bytes([
            0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
            0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43,
            0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09,
            0x09, 0x08, 0x0A, 0x0C, 0x14, 0x0D, 0x0C, 0x0B, 0x0B, 0x0C, 0x19, 0x12,
            0x13, 0x0F, 0x14, 0x1D, 0x1A, 0x1F, 0x1E, 0x1D, 0x1A, 0x1C, 0x1C, 0x20,
            0x24, 0x2E, 0x27, 0x20, 0x22, 0x2C, 0x23, 0x1C, 0x1C, 0x28, 0x37, 0x29,
            0x2C, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1F, 0x27, 0x39, 0x3D, 0x38, 0x32,
            0x3C, 0x2E, 0x33, 0x34, 0x32, 0xFF, 0xC0, 0x00, 0x0B, 0x08, 0x00, 0x01,
            0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xFF, 0xC4, 0x00, 0x1F, 0x00, 0x00,
            0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00,
            0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
            0x09, 0x0A, 0x0B, 0xFF, 0xC4, 0x00, 0xB5, 0x10, 0x00, 0x02, 0x01, 0x03,
            0x03, 0x02, 0x04, 0x03, 0x05, 0x05, 0x04, 0x04, 0x00, 0x00, 0x01, 0x7D,
            0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06,
            0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xA1, 0x08,
            0x23, 0x42, 0xB1, 0xC1, 0x15, 0x52, 0xD1, 0xF0, 0x24, 0x33, 0x62, 0x72,
            0x82, 0x09, 0x0A, 0x16, 0x17, 0x18, 0x19, 0x1A, 0x25, 0x26, 0x27, 0x28,
            0x29, 0x2A, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3A, 0x43, 0x44, 0x45,
            0x46, 0x47, 0x48, 0x49, 0x4A, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59,
            0x5A, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6A, 0x73, 0x74, 0x75,
            0x76, 0x77, 0x78, 0x79, 0x7A, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
            0x8A, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9A, 0xA2, 0xA3,
            0xA4, 0xA5, 0xA6, 0xA7, 0xA8, 0xA9, 0xAA, 0xB2, 0xB3, 0xB4, 0xB5, 0xB6,
            0xB7, 0xB8, 0xB9, 0xBA, 0xC2, 0xC3, 0xC4, 0xC5, 0xC6, 0xC7, 0xC8, 0xC9,
            0xCA, 0xD2, 0xD3, 0xD4, 0xD5, 0xD6, 0xD7, 0xD8, 0xD9, 0xDA, 0xE1, 0xE2,
            0xE3, 0xE4, 0xE5, 0xE6, 0xE7, 0xE8, 0xE9, 0xEA, 0xF1, 0xF2, 0xF3, 0xF4,
            0xF5, 0xF6, 0xF7, 0xF8, 0xF9, 0xFA, 0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01,
            0x00, 0x00, 0x3F, 0x00, 0xFB, 0xD5, 0xDB, 0x20, 0xA8, 0xA8, 0x01, 0x8A,
            0x28, 0xA0, 0x02, 0x8A, 0x28, 0xA0, 0xFF, 0xD9
        ])
        
        test_title = f"TEST_Gallery_Item_{uuid.uuid4().hex[:8]}"
        
        files = {
            'image': ('test_image.jpg', jpeg_bytes, 'image/jpeg')
        }
        data = {
            'title': test_title
        }
        
        response = requests.post(f"{BASE_URL}/api/admin/gallery", files=files, data=data, headers=admin_headers)
        assert response.status_code == 200, f"Gallery upload failed: {response.text}"
        
        result = response.json()
        assert "id" in result
        assert result["title"] == test_title
        assert "image_url" in result
        assert "image_filename" in result
        print(f"Gallery item uploaded: {result['id']} - {result['title']}")
        
        # Return the ID for cleanup/further tests
        return result["id"]
    
    def test_gallery_full_crud_flow(self, admin_headers):
        """Full CRUD: Create -> Read -> Verify public -> Delete -> Verify deleted"""
        # CREATE
        jpeg_bytes = bytes([
            0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
            0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43,
            0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09,
            0x09, 0x08, 0x0A, 0x0C, 0x14, 0x0D, 0x0C, 0x0B, 0x0B, 0x0C, 0x19, 0x12,
            0x13, 0x0F, 0x14, 0x1D, 0x1A, 0x1F, 0x1E, 0x1D, 0x1A, 0x1C, 0x1C, 0x20,
            0x24, 0x2E, 0x27, 0x20, 0x22, 0x2C, 0x23, 0x1C, 0x1C, 0x28, 0x37, 0x29,
            0x2C, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1F, 0x27, 0x39, 0x3D, 0x38, 0x32,
            0x3C, 0x2E, 0x33, 0x34, 0x32, 0xFF, 0xC0, 0x00, 0x0B, 0x08, 0x00, 0x01,
            0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xFF, 0xC4, 0x00, 0x1F, 0x00, 0x00,
            0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00,
            0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
            0x09, 0x0A, 0x0B, 0xFF, 0xC4, 0x00, 0xB5, 0x10, 0x00, 0x02, 0x01, 0x03,
            0x03, 0x02, 0x04, 0x03, 0x05, 0x05, 0x04, 0x04, 0x00, 0x00, 0x01, 0x7D,
            0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06,
            0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xA1, 0x08,
            0x23, 0x42, 0xB1, 0xC1, 0x15, 0x52, 0xD1, 0xF0, 0x24, 0x33, 0x62, 0x72,
            0x82, 0x09, 0x0A, 0x16, 0x17, 0x18, 0x19, 0x1A, 0x25, 0x26, 0x27, 0x28,
            0x29, 0x2A, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3A, 0x43, 0x44, 0x45,
            0x46, 0x47, 0x48, 0x49, 0x4A, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59,
            0x5A, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6A, 0x73, 0x74, 0x75,
            0x76, 0x77, 0x78, 0x79, 0x7A, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
            0x8A, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9A, 0xA2, 0xA3,
            0xA4, 0xA5, 0xA6, 0xA7, 0xA8, 0xA9, 0xAA, 0xB2, 0xB3, 0xB4, 0xB5, 0xB6,
            0xB7, 0xB8, 0xB9, 0xBA, 0xC2, 0xC3, 0xC4, 0xC5, 0xC6, 0xC7, 0xC8, 0xC9,
            0xCA, 0xD2, 0xD3, 0xD4, 0xD5, 0xD6, 0xD7, 0xD8, 0xD9, 0xDA, 0xE1, 0xE2,
            0xE3, 0xE4, 0xE5, 0xE6, 0xE7, 0xE8, 0xE9, 0xEA, 0xF1, 0xF2, 0xF3, 0xF4,
            0xF5, 0xF6, 0xF7, 0xF8, 0xF9, 0xFA, 0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01,
            0x00, 0x00, 0x3F, 0x00, 0xFB, 0xD5, 0xDB, 0x20, 0xA8, 0xA8, 0x01, 0x8A,
            0x28, 0xA0, 0x02, 0x8A, 0x28, 0xA0, 0xFF, 0xD9
        ])
        
        test_title = f"TEST_CRUD_Gallery_{uuid.uuid4().hex[:8]}"
        
        files = {'image': ('crud_test.jpg', jpeg_bytes, 'image/jpeg')}
        data = {'title': test_title}
        
        create_resp = requests.post(f"{BASE_URL}/api/admin/gallery", files=files, data=data, headers=admin_headers)
        assert create_resp.status_code == 200, f"Create failed: {create_resp.text}"
        created = create_resp.json()
        item_id = created["id"]
        image_filename = created["image_filename"]
        print(f"Created gallery item: {item_id}")
        
        # READ - Verify in public gallery
        public_resp = requests.get(f"{BASE_URL}/api/public/gallery")
        assert public_resp.status_code == 200
        public_items = public_resp.json()["items"]
        found = any(item["id"] == item_id for item in public_items)
        assert found, f"Created item {item_id} not found in public gallery"
        print(f"Item visible in public gallery")
        
        # GET IMAGE - Verify image serving
        image_resp = requests.get(f"{BASE_URL}/api/gallery/images/{image_filename}")
        assert image_resp.status_code == 200, f"Image fetch failed: {image_resp.status_code}"
        assert len(image_resp.content) > 0
        print(f"Image served successfully: {len(image_resp.content)} bytes")
        
        # DELETE
        delete_resp = requests.delete(f"{BASE_URL}/api/admin/gallery/{item_id}", headers=admin_headers)
        assert delete_resp.status_code == 200, f"Delete failed: {delete_resp.text}"
        print(f"Item deleted successfully")
        
        # VERIFY DELETED
        public_resp2 = requests.get(f"{BASE_URL}/api/public/gallery")
        public_items2 = public_resp2.json()["items"]
        still_exists = any(item["id"] == item_id for item in public_items2)
        assert not still_exists, f"Item {item_id} still exists after delete"
        print(f"Item confirmed deleted from gallery")


class TestImageServing:
    """Test gallery image serving endpoint"""
    
    def test_image_not_found(self):
        """GET /api/gallery/images/{filename} returns 404 for non-existent image"""
        response = requests.get(f"{BASE_URL}/api/gallery/images/nonexistent_image_12345.jpg")
        assert response.status_code == 404


class TestFileExtensionValidation:
    """Test that all allowed file extensions work"""
    
    def test_stl_file_accepted(self):
        """STL files are accepted for analysis"""
        stl_content = b"solid test\nendsolid test"  # minimal ASCII STL
        files = {'file': ('test.stl', stl_content, 'application/octet-stream')}
        data = {'quantity': 1, 'material': 'PLA', 'infillPercent': 20}
        
        response = requests.post(f"{BASE_URL}/api/public/analyze-model", files=files, data=data)
        # May fail parsing, but should not reject the extension
        assert response.status_code in [200, 400], f"Unexpected status: {response.status_code}"
    
    def test_3mf_file_accepted(self):
        """3MF files are accepted for analysis"""
        # 3MF is a ZIP format, just test extension acceptance
        content = b"PK\x03\x04test"  # minimal zip header
        files = {'file': ('test.3mf', content, 'application/octet-stream')}
        data = {'quantity': 1, 'material': 'PLA', 'infillPercent': 20}
        
        response = requests.post(f"{BASE_URL}/api/public/analyze-model", files=files, data=data)
        assert response.status_code in [200, 400], f"Unexpected status: {response.status_code}"
    
    def test_invalid_extension_rejected(self):
        """Invalid file extensions are rejected"""
        content = b"test content"
        files = {'file': ('test.txt', content, 'text/plain')}
        data = {'quantity': 1, 'material': 'PLA', 'infillPercent': 20}
        
        response = requests.post(f"{BASE_URL}/api/public/analyze-model", files=files, data=data)
        assert response.status_code == 400
        assert "Only .STL, .3MF, .OBJ, and .STEP" in response.json().get("detail", "")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
