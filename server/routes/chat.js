const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const {
  getConversations,
  createConversation,
  addMember,
  getMessages,
  getMembers,
  deleteConversation,
} = require('../controllers/chatController');

// GET /api/chat/conversations
router.get('/conversations', auth, getConversations);

// POST /api/chat/conversations
router.post('/conversations', auth, createConversation);

// POST /api/chat/conversations/:id/members
router.post('/conversations/:id/members', auth, addMember);

// GET /api/chat/conversations/:id/messages
router.get('/conversations/:id/messages', auth, getMessages);

// GET /api/chat/conversations/:id/members
router.get('/conversations/:id/members', auth, getMembers);

// DELETE /api/chat/conversations/:id
router.delete('/conversations/:id', auth, deleteConversation);

module.exports = router;
