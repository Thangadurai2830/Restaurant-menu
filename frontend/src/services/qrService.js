import { api } from "./api";

export const qrService = {
  list: () => api.get("/qrcodes"),
  create: (payload) => api.post("/qrcodes", payload),
  bulk: (payload) => api.post("/qrcodes/bulk", payload),
  get: (id) => api.get(`/qrcodes/${id}`),
  update: (id, payload) => api.put(`/qrcodes/${id}`, payload),
  remove: (id) => api.delete(`/qrcodes/${id}`),
  stats: (id) => api.get(`/qrcodes/${id}/stats`),
};

