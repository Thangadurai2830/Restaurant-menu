import { api } from "./api";

export const translationService = {
  listRestaurantTranslations: (restaurantId) => api.get(`/translations/${restaurantId}`),
  autoTranslate: (payload) => api.post("/translations/auto", payload),
  updateTranslation: (id, payload) => api.put(`/translations/${id}`, payload),
  exportPack: (payload) => api.post("/translations/export", payload),
  importPack: (payload) => api.post("/translations/import", payload),
  getLanguagePackPublic: (restaurantId, language) =>
    api.get(`/restaurants/${restaurantId}/language-packs/${language}`, { auth: false }),
};

