const jwt = require('jsonwebtoken');
const User = require('../models/User');

let ioInstance = null;

function attachAuth(nsp) {
  nsp.use(async (socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    const restaurantId = socket.handshake.auth?.restaurantId || socket.handshake.query?.restaurantId;
    if (restaurantId) {
      socket.restaurantId = restaurantId;
      return next();
    }
    if (!token) return next(new Error('Authentication required'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (user?.restaurantId) socket.restaurantId = user.restaurantId.toString();
      socket.userId = decoded.id;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });
}

function attachRestaurantRoomHandlers(nsp) {
  nsp.on('connection', (socket) => {
    if (socket.restaurantId) socket.join(`restaurant:${socket.restaurantId}`);
    socket.on('subscribe_restaurant', (restaurantId) => socket.join(`restaurant:${restaurantId}`));
    socket.on('unsubscribe_restaurant', (restaurantId) => socket.leave(`restaurant:${restaurantId}`));
  });
}

function initWebSocket(io) {
  ioInstance = io;

  // Default namespace (backward compatible)
  attachAuth(io);
  attachRestaurantRoomHandlers(io);

  // New namespaces (requested WS endpoints)
  const menuUpdates = io.of('/ws/menu-updates');
  attachAuth(menuUpdates);
  attachRestaurantRoomHandlers(menuUpdates);

  const analytics = io.of('/ws/analytics');
  attachAuth(analytics);
  attachRestaurantRoomHandlers(analytics);

  // Future: orders notifications
  const orders = io.of('/ws/orders');
  attachAuth(orders);
  attachRestaurantRoomHandlers(orders);
  orders.on('connection', (socket) => {
    socket.emit('orders_ready', { message: 'Orders WS connected (placeholder)' });
  });
}

function getIO() {
  return ioInstance;
}

module.exports = { initWebSocket, getIO };
