import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

const publicApi = axios.create({
  baseURL: API_BASE,
});

const adminApi = axios.create({
  baseURL: API_BASE,
});

adminApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("polyform_admin_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const api = {
  // Public APIs
  getInventory: async () => {
    const { data } = await publicApi.get("/public/inventory");
    return data;
  },

  getPublicSettings: async () => {
    const { data } = await publicApi.get("/public/settings");
    return data;
  },

  analyzeModel: async (formData, onUploadProgress) => {
    const { data } = await publicApi.post("/public/analyze-model", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120000,
      onUploadProgress,
    });
    return data;
  },

  submitQuote: async (formData) => {
    const { data } = await publicApi.post("/public/orders", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  // Admin Auth
  adminLogin: async (payload) => {
    const { data } = await publicApi.post("/admin/login", payload);
    return data;
  },

  adminMe: async () => {
    const { data } = await adminApi.get("/admin/me");
    return data;
  },

  // Admin Orders
  listOrders: async (params) => {
    const { data } = await adminApi.get("/admin/orders", { params });
    return data;
  },

  getOrder: async (orderId) => {
    const { data } = await adminApi.get(`/admin/orders/${orderId}`);
    return data;
  },

  updateOrder: async (orderId, payload) => {
    const { data } = await adminApi.patch(`/admin/orders/${orderId}`, payload);
    return data;
  },

  getDownloadUrl: async (orderId) => {
    const { data } = await adminApi.get(`/admin/orders/${orderId}/download-url`);
    return data;
  },

  exportOrdersCsv: async (params) => {
    const response = await adminApi.get("/admin/orders-export.csv", {
      params,
      responseType: "blob",
    });
    return response.data;
  },

  // Admin Inventory (full)
  getAdminInventory: async () => {
    const { data } = await adminApi.get("/admin/inventory");
    return data;
  },

  // Admin Settings
  getSettings: async () => {
    const { data } = await adminApi.get("/admin/settings");
    return data;
  },

  updateSettings: async (payload) => {
    const { data } = await adminApi.patch("/admin/settings", payload);
    return data;
  },

  // Admin Materials
  listMaterials: async () => {
    const { data } = await adminApi.get("/admin/materials");
    return data;
  },

  createMaterial: async (payload) => {
    const { data } = await adminApi.post("/admin/materials", payload);
    return data;
  },

  updateMaterial: async (materialName, payload) => {
    const { data } = await adminApi.patch(`/admin/materials/${encodeURIComponent(materialName)}`, payload);
    return data;
  },

  deleteMaterial: async (materialName) => {
    const { data } = await adminApi.delete(`/admin/materials/${encodeURIComponent(materialName)}`);
    return data;
  },

  // Admin Material Colors
  addColorToMaterial: async (materialName, colorName) => {
    const { data } = await adminApi.post(`/admin/materials/${encodeURIComponent(materialName)}/colors`, {
      name: colorName,
    });
    return data;
  },

  toggleMaterialColor: async (materialName, colorName, available) => {
    const { data } = await adminApi.patch(
      `/admin/materials/${encodeURIComponent(materialName)}/colors/${encodeURIComponent(colorName)}`,
      { available }
    );
    return data;
  },

  removeColorFromMaterial: async (materialName, colorName) => {
    const { data } = await adminApi.delete(
      `/admin/materials/${encodeURIComponent(materialName)}/colors/${encodeURIComponent(colorName)}`
    );
    return data;
  },

  // Gallery
  getPublicGallery: async () => {
    const { data } = await publicApi.get("/public/gallery");
    return data;
  },

  getAdminGallery: async () => {
    const { data } = await adminApi.get("/admin/gallery");
    return data;
  },

  uploadGalleryItem: async (formData) => {
    const { data } = await adminApi.post("/admin/gallery", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  deleteGalleryItem: async (itemId) => {
    const { data } = await adminApi.delete(`/admin/gallery/${itemId}`);
    return data;
  },

  deleteOrder: async (orderId) => {
    const { data } = await adminApi.delete(`/admin/orders/${orderId}`);
    return data;
  },
};
