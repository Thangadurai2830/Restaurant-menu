function notifyMenuUpdate(io, restaurantId, event, payload) {
  if (!io) return;
  io.to(`restaurant:${restaurantId}`).emit('menu_update', { event, payload, timestamp: new Date().toISOString() });
}

function notifyTranslationUpdate(io, restaurantId, language) {
  if (!io) return;
  io.to(`restaurant:${restaurantId}`).emit('translation_update', { language, timestamp: new Date().toISOString() });
}

module.exports = { notifyMenuUpdate, notifyTranslationUpdate };
