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
  getInventory: async () => {
    const { data } = await publicApi.get("/public/inventory");
    return data;
  },

  analyzeModel: async (formData) => {
    const { data } = await publicApi.post("/public/analyze-model", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  submitQuote: async (formData) => {
    const { data } = await publicApi.post("/public/orders", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  adminLogin: async (payload) => {
    const { data } = await publicApi.post("/admin/login", payload);
    return data;
  },

  adminMe: async () => {
    const { data } = await adminApi.get("/admin/me");
    return data;
  },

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

  getAdminInventory: async () => {
    const { data } = await adminApi.get("/admin/inventory");
    return data;
  },

  toggleMaterial: async (materialName, available) => {
    const { data } = await adminApi.patch(`/admin/inventory/materials/${encodeURIComponent(materialName)}`, {
      available,
    });
    return data;
  },

  toggleColor: async (colorName, available) => {
    const { data } = await adminApi.patch(`/admin/inventory/colors/${encodeURIComponent(colorName)}`, {
      available,
    });
    return data;
  },
};
