const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const {
  sendRequest,
  updateRequest,
  getConnections,
  getPendingRequests,
  blockUser,
  unblockUser,
  getBlockedUsers,
} = require('../controllers/connectionController');

// GET /api/connections
router.get('/', auth, getConnections);

// GET /api/connections/pending
router.get('/pending', auth, getPendingRequests);

// GET /api/connections/blocked
router.get('/blocked', auth, getBlockedUsers);

// POST /api/connections/request
router.post('/request', auth, sendRequest);

// PATCH /api/connections/request/:id
router.patch('/request/:id', auth, updateRequest);

// POST /api/connections/block
router.post('/block', auth, blockUser);

// POST /api/connections/unblock
router.post('/unblock', auth, unblockUser);

module.exports = router;
