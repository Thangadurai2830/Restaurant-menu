const multer = require('multer');

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = /image\/|video\//.test(file.mimetype);
    if (allowed) cb(null, true);
    else cb(new Error('Only images and videos are allowed'));
  },
});

exports.uploadSingle = upload.single('file');
exports.uploadMultiple = upload.array('files', 10);
