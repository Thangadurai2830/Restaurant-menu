const QRCode = require('../models/QRCode');
const ScanAnalytics = require('../models/ScanAnalytics');
const Analytics = require('../models/Analytics');
const { generateQRImage } = require('../services/qr.service');
const { getIO } = require('../services/websocket.service');

const getQrId = (req) => req.params.id || req.params.qrId;

function getQrStyle(qr) {
  const d = qr.design || {};
  return qr.style || {
    foreground: d.color || d.foreground || '#000000',
    background: d.background || '#ffffff',
    size: d.size || 256,
    margin: d.margin ?? 2,
  };
}

function getQrUrl(qr) {
  return qr.url || qr.targetUrl;
}

exports.createQR = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { menuId, name, style, design, tableNumber } = req.body;
    const shortCode = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const url = `${baseUrl}/menu/${restaurantId}/${menuId || ''}?q=${shortCode}`;
    const qr = await QRCode.create({
      restaurantId,
      menuId: menuId || undefined,
      tableNumber: tableNumber || undefined,
      name: name || tableNumber || 'Menu QR',
      shortCode,
      url,
      targetUrl: url,
      design: design || { color: '#000000', logo: false },
      style: style || {},
      scanCount: 0,
    });
    const qrStyle = getQrStyle(qr);
    const imageUrl = await generateQRImage(getQrUrl(qr), qrStyle, qr._id.toString());
    qr.imageUrl = imageUrl;
    await qr.save();
    res.status(201).json({ success: true, qrCode: qr });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.listQRCodes = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const qrCodes = await QRCode.find({ restaurantId, isActive: true }).populate('menuId', 'name');
    res.json({ success: true, qrCodes });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getQRCode = async (req, res) => {
  try {
    const qr = await QRCode.findById(getQrId(req)).populate('menuId');
    if (!qr) return res.status(404).json({ success: false, message: 'QR code not found' });
    res.json({ success: true, qrCode: qr });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateQRCode = async (req, res) => {
  try {
    const qr = await QRCode.findById(getQrId(req));
    if (!qr) return res.status(404).json({ success: false, message: 'QR code not found' });
    const { name, menuId, style, design, isActive, tableNumber } = req.body;
    if (name !== undefined) qr.name = name;
    if (menuId !== undefined) qr.menuId = menuId;
    if (tableNumber !== undefined) qr.tableNumber = tableNumber;
    if (style !== undefined) qr.style = style;
    if (design !== undefined) qr.design = { ...qr.design, ...design };
    if (isActive !== undefined) qr.isActive = isActive;
    if (style || design) {
      const qrStyle = getQrStyle(qr);
      qr.imageUrl = await generateQRImage(getQrUrl(qr), qrStyle, qr._id.toString());
    }
    await qr.save();
    res.json({ success: true, qrCode: qr });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/qrcodes/:id (soft delete)
exports.deleteQRCode = async (req, res) => {
  try {
    const qr = await QRCode.findByIdAndUpdate(getQrId(req), { isActive: false }, { new: true });
    if (!qr) return res.status(404).json({ success: false, message: 'QR code not found' });
    res.json({ success: true, message: 'QR code deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/qrcodes/bulk
// Body supports:
// { menuId, count, prefix, start, style, design } OR { menuId, tables: ['Table 1','Table 2'], style, design }
exports.bulkCreateQRCodes = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { menuId, count = 10, prefix = 'Table ', start = 1, tables, style, design } = req.body;
    const list = Array.isArray(tables) && tables.length
      ? tables
      : Array.from({ length: Number(count) }, (_, i) => `${prefix}${Number(start) + i}`);

    const created = [];
    for (const tableNumber of list) {
      // reuse create logic inline to avoid req/res recursion
      const shortCode = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
      const url = `${baseUrl}/menu/${restaurantId}/${menuId || ''}?q=${shortCode}`;
      const qr = await QRCode.create({
        restaurantId,
        menuId: menuId || undefined,
        tableNumber: tableNumber || undefined,
        name: tableNumber || 'Menu QR',
        shortCode,
        url,
        targetUrl: url,
        design: design || { color: '#000000', logo: false },
        style: style || {},
        scanCount: 0,
      });
      const qrStyle = getQrStyle(qr);
      qr.imageUrl = await generateQRImage(getQrUrl(qr), qrStyle, qr._id.toString());
      await qr.save();
      created.push(qr);
    }

    res.status(201).json({ success: true, qrCodes: created, created: created.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.recordScan = async (req, res) => {
  try {
    const { shortCode } = req.params;
    const qr = await QRCode.findOne({ shortCode, isActive: true });
    if (!qr) return res.status(404).json({ success: false, message: 'QR code not found' });
    const device = req.headers['user-agent']?.includes('Mobile') ? 'mobile' : (req.headers['user-agent']?.includes('Tablet') ? 'tablet' : 'desktop');
    const userAgent = req.headers['user-agent'];
    const language = req.headers['accept-language']?.split(',')[0];
    await ScanAnalytics.create({
      qrCodeId: qr._id,
      restaurantId: qr.restaurantId,
      device,
      userAgent,
      language,
      referrer: req.headers.referer,
    });
    await Analytics.create({
      restaurantId: qr.restaurantId,
      eventType: 'scan',
      data: { qrCodeId: qr._id, shortCode: qr.shortCode, tableNumber: qr.tableNumber },
      userAgent,
      device,
      language,
      referrer: req.headers.referer,
    });

    // Real-time analytics stream for scans
    const io = getIO();
    if (io) {
      io.of('/ws/analytics').to(`restaurant:${qr.restaurantId}`).emit('analytics_event', {
        eventType: 'scan',
        restaurantId: String(qr.restaurantId),
        data: { qrCodeId: String(qr._id), shortCode: qr.shortCode, tableNumber: qr.tableNumber },
        device,
        language,
        timestamp: new Date().toISOString(),
      });
    }
    qr.scanCount = (qr.scanCount || 0) + 1;
    qr.lastScanned = new Date();
    await qr.save();
    const redirectUrl = getQrUrl(qr);
    res.json({ success: true, redirectUrl, menuId: qr.menuId });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getQRAnalytics = async (req, res) => {
  try {
    const qrId = getQrId(req);
    const qr = await QRCode.findById(qrId);
    if (!qr) return res.status(404).json({ success: false, message: 'QR code not found' });
    const since = req.query.since ? new Date(req.query.since) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const scans = await ScanAnalytics.find({ qrCodeId: qrId, scannedAt: { $gte: since } }).sort({ scannedAt: -1 });
    const byDevice = {};
    const byDay = {};
    scans.forEach(s => {
      byDevice[s.device || 'unknown'] = (byDevice[s.device || 'unknown'] || 0) + 1;
      const d = s.scannedAt.toISOString().slice(0, 10);
      byDay[d] = (byDay[d] || 0) + 1;
    });
    res.json({
      success: true,
      analytics: { totalScans: scans.length, byDevice, byDay, scans: scans.slice(0, 100) },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
