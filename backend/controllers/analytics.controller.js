const MenuAnalytics = require('../models/MenuAnalytics');
const Analytics = require('../models/Analytics');
const ScanAnalytics = require('../models/ScanAnalytics');
const { getIO } = require('../services/websocket.service');

const getDevice = (req) =>
  req.headers['user-agent']?.includes('Mobile') ? 'mobile' : (req.headers['user-agent']?.includes('Tablet') ? 'tablet' : 'desktop');

exports.trackEvent = async (req, res) => {
  try {
    const { restaurantId, menuItemId, menuId, event, sessionId, metadata } = req.body;
    const device = getDevice(req);
    const language = req.headers['accept-language']?.split(',')[0];
    const eventType = event === 'view' ? 'item_view' : event === 'click' ? 'item_click' : event || 'item_view';
    await MenuAnalytics.create({
      restaurantId,
      menuItemId,
      menuId,
      event: event || 'view',
      sessionId,
      device,
      language,
      metadata,
    });
    await Analytics.create({
      restaurantId,
      eventType,
      data: { menuItemId, menuId, ...metadata },
      userAgent: req.headers['user-agent'],
      device,
      language,
      sessionId,
    });

    // Real-time analytics stream
    const io = getIO();
    if (io) {
      io.of('/ws/analytics').to(`restaurant:${restaurantId}`).emit('analytics_event', {
        eventType,
        restaurantId,
        data: { menuItemId, menuId, ...metadata },
        device,
        language,
        timestamp: new Date().toISOString(),
      });
    }
    res.status(201).json({ success: true, message: 'Event recorded' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.menuItemPopularity = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const since = req.query.since ? new Date(req.query.since) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const agg = await MenuAnalytics.aggregate([
      { $match: { restaurantId: restaurantId, createdAt: { $gte: since }, menuItemId: { $exists: true, $ne: null } } },
      { $group: { _id: '$menuItemId', views: { $sum: 1 }, clicks: { $sum: { $cond: [{ $eq: ['$event', 'click'] }, 1, 0] } } } },
      { $sort: { views: -1 } },
      { $limit: 100 },
      { $lookup: { from: 'menuitems', localField: '_id', foreignField: '_id', as: 'item' } },
      { $unwind: '$item' },
      { $project: { menuItemId: '$_id', name: '$item.name', views: 1, clicks: 1 } },
    ]);
    res.json({ success: true, popularity: agg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.scanAnalytics = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const since = req.query.since ? new Date(req.query.since) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const scans = await ScanAnalytics.find({ restaurantId, scannedAt: { $gte: since } });
    const byDevice = {};
    const byDay = {};
    scans.forEach(s => {
      byDevice[s.device || 'unknown'] = (byDevice[s.device || 'unknown'] || 0) + 1;
      const d = s.scannedAt.toISOString().slice(0, 10);
      byDay[d] = (byDay[d] || 0) + 1;
    });
    res.json({
      success: true,
      analytics: { totalScans: scans.length, byDevice, byDay },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.engagementMetrics = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const since = req.query.since ? new Date(req.query.since) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [views, clicks, shares, favorites] = await Promise.all([
      MenuAnalytics.countDocuments({ restaurantId, event: 'view', createdAt: { $gte: since } }),
      MenuAnalytics.countDocuments({ restaurantId, event: 'click', createdAt: { $gte: since } }),
      MenuAnalytics.countDocuments({ restaurantId, event: 'share', createdAt: { $gte: since } }),
      MenuAnalytics.countDocuments({ restaurantId, event: 'favorite', createdAt: { $gte: since } }),
    ]);
    const scans = await ScanAnalytics.countDocuments({ restaurantId, scannedAt: { $gte: since } });
    res.json({
      success: true,
      metrics: { views, clicks, shares, favorites, scans, period: since },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/** Unified analytics: list events by eventType (optional) */
exports.listAnalytics = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const { eventType, since, limit = 100 } = req.query;
    const filter = { restaurantId };
    if (eventType) filter.eventType = eventType;
    if (since) filter.timestamp = { $gte: new Date(since) };
    const events = await Analytics.find(filter).sort({ timestamp: -1 }).limit(Number(limit)).lean();
    res.json({ success: true, analytics: events });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
