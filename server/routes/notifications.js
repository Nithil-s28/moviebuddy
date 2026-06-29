const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} = require('../controllers/notificationController');

// GET /api/notifications
router.get('/', auth, getNotifications);

// PATCH /api/notifications/read-all
router.patch('/read-all', auth, markAllAsRead);

// PATCH /api/notifications/:id/read
router.patch('/:id/read', auth, markAsRead);

// DELETE /api/notifications/:id
router.delete('/:id', auth, deleteNotification);

module.exports = router;
