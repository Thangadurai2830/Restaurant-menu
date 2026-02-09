const QRCodeLib = require('qrcode');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const defaultStyle = {
  foreground: '#000000',
  background: '#ffffff',
  size: 256,
  margin: 2,
};

async function generateQRImage(url, style, id) {
  const opts = { ...defaultStyle, ...(style || {}) };
  const name = id || crypto.randomBytes(8).toString('hex');
  const tempPath = path.join(process.cwd(), 'tmp', `qr-${name}.png`);
  const dir = path.dirname(tempPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  await QRCodeLib.toFile(tempPath, url, {
    width: opts.size || 256,
    margin: opts.margin ?? 2,
    color: { dark: opts.foreground || '#000000', light: opts.background || '#ffffff' },
  });
  try {
    if (process.env.CLOUDINARY_CLOUD_NAME) {
      const cloudinary = require('../config/cloudinary');
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload(tempPath, { folder: 'qr-codes' }, (err, res) => {
          if (err) reject(err);
          else resolve(res);
        });
      });
      fs.unlinkSync(tempPath);
      return result.secure_url;
    }
    const buffer = fs.readFileSync(tempPath);
    fs.unlinkSync(tempPath);
    return `data:image/png;base64,${buffer.toString('base64')}`;
  } catch (err) {
    if (fs.existsSync(tempPath)) try { fs.unlinkSync(tempPath); } catch (_) {}
    return null;
  }
}

module.exports = { generateQRImage };
