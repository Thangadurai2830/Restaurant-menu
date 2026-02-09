import { api } from "./api";

export const menuService = {
  listMenus: (restaurantId) => api.get(`/restaurants/${restaurantId}/menus`),
  listMenusScoped: () => api.get("/menus"),
  getMenu: (id) => api.get(`/menus/${id}`),
  createMenu: (payload) => api.post("/menus", payload),
  updateMenu: (id, payload) => api.put(`/menus/${id}`, payload),
  deleteMenu: (id) => api.delete(`/menus/${id}`),
  cloneMenu: (id, payload) => api.post(`/menus/${id}/clone`, payload),
  publishMenu: (id, payload) => api.post(`/menus/${id}/publish`, payload),
  versions: (id) => api.get(`/menus/${id}/versions`),
};

