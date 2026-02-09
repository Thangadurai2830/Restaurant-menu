const express = require('express');
const { protect } = require('../middleware/auth.middleware');
const { restaurantAccess } = require('../middleware/role.middleware');
const { uploadSingle, uploadMultiple } = require('../middleware/upload.middleware');
const mediaController = require('../controllers/media.controller');

const router = express.Router();

router.use(protect);
router.use(restaurantAccess);

router.post('/media/upload/image', uploadSingle, mediaController.uploadImage);
router.post('/media/upload/video', uploadSingle, mediaController.uploadVideo);
router.get('/restaurants/:restaurantId/media', mediaController.listMedia);
router.delete('/media/:mediaId', mediaController.deleteMedia);
router.put('/media/reorder', mediaController.reorderMedia);

module.exports = router;
