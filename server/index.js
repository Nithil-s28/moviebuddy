require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const pool = require('./db');

// Routes
const authRoutes = require('./routes/auth');
const movieRoutes = require('./routes/movies');
const connectionRoutes = require('./routes/connections');
const chatRoutes = require('./routes/chat');
const notificationRoutes = require('./routes/notifications');

let io;

const app = express();
const httpServer = http.createServer(app);

// ─── CORS ────────────────────────────────────────────────────────────────────
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  })
);

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());

// Attach io to requests
app.use((req, res, next) => {
  req.io = io;
  next();
});

// ─── REST Routes ─────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/movies', movieRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/notifications', notificationRoutes);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Profile update
app.patch('/api/auth/profile', require('./middleware/auth'), async (req, res) => {
  const { name, age, gender, city } = req.body;
  try {
    const result = await pool.query(
      `UPDATE users SET name = COALESCE($1, name), age = COALESCE($2, age),
       gender = COALESCE($3, gender), city = COALESCE($4, city)
       WHERE id = $5
       RETURNING id, name, email, age, gender, city`,
      [name || null, age || null, gender || null, city || null, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── Socket.io ───────────────────────────────────────────────────────────────
io = new Server(httpServer, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Auth middleware for socket connections
io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) return next(new Error('Authentication required'));
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = decoded;
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  console.log(`🔌 User connected: ${socket.user.name} (${socket.user.id})`);

  // Update user last seen on connection
  pool.query('UPDATE users SET last_seen = NOW() WHERE id = $1', [socket.user.id]).catch((err) => {
    console.error('Socket connection update last_seen error:', err);
  });

  // Join personal user room for targeted notifications
  socket.join(`user_${socket.user.id}`);
  console.log(`  → ${socket.user.name} joined user room user_${socket.user.id}`);

  // Join a conversation room
  socket.on('joinRoom', (conversationId) => {
    socket.join(`conv_${conversationId}`);
    console.log(`  → ${socket.user.name} joined room conv_${conversationId}`);
  });

  // Leave a room
  socket.on('leaveRoom', (conversationId) => {
    socket.leave(`conv_${conversationId}`);
  });

  // Send a message
  socket.on('sendMessage', async ({ conversationId, content }) => {
    if (!conversationId || !content?.trim()) return;

    try {
      // Verify user is member of conversation
      const member = await pool.query(
        'SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2',
        [conversationId, socket.user.id]
      );
      if (member.rows.length === 0) return;

      // Check if any member of the conversation is blocked by or blocks the sender
      const blockCheck = await pool.query(
        `SELECT 1 FROM conversation_members cm
         JOIN blocks b ON (b.blocker_id = $1 AND b.blocked_id = cm.user_id)
                       OR (b.blocker_id = cm.user_id AND b.blocked_id = $1)
         WHERE cm.conversation_id = $2`,
        [socket.user.id, conversationId]
      );
      if (blockCheck.rows.length > 0) {
        socket.emit('error', { message: 'Cannot send messages. A user in this conversation is blocked.' });
        return;
      }

      // Persist message
      const result = await pool.query(
        `INSERT INTO messages (conversation_id, sender_id, content)
         VALUES ($1, $2, $3)
         RETURNING id, conversation_id, sender_id, content, created_at`,
        [conversationId, socket.user.id, content.trim()]
      );
      const message = result.rows[0];

      // Emit to all in the room (including sender)
      io.to(`conv_${conversationId}`).emit('newMessage', {
        ...message,
        sender_name: socket.user.name,
        sender_id: socket.user.id,
      });

      // Get conversation type and title for notifications
      const convResult = await pool.query(
        'SELECT title, type FROM conversations WHERE id = $1',
        [conversationId]
      );
      const convInfo = convResult.rows[0];
      const notificationTitle = convInfo?.type === 'group'
        ? `New Group Message in ${convInfo.title || 'Group Chat'}`
        : 'New Message';

      // Fetch all members of the conversation
      const membersResult = await pool.query(
        'SELECT user_id FROM conversation_members WHERE conversation_id = $1',
        [conversationId]
      );

      // Create notification and emit for each other member
      for (const row of membersResult.rows) {
        if (row.user_id !== socket.user.id) {
          const notifResult = await pool.query(
            `INSERT INTO notifications (user_id, type, title, content, extra_data)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, type, title, content, extra_data, is_read, created_at`,
            [
              row.user_id,
              'message',
              notificationTitle,
              `${socket.user.name}: ${content.trim()}`,
              JSON.stringify({ conversation_id: conversationId, sender_id: socket.user.id })
            ]
          );

          // Emit real-time notification to user's personal room
          io.to(`user_${row.user_id}`).emit('newNotification', notifResult.rows[0]);
        }
      }
    } catch (err) {
      console.error('Send message socket error:', err);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  socket.on('disconnect', () => {
    console.log(`🔌 User disconnected: ${socket.user.name}`);
    pool.query('UPDATE users SET last_seen = NOW() WHERE id = $1', [socket.user.id]).catch((err) => {
      console.error('Socket disconnect update last_seen error:', err);
    });
  });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`🚀 CinemaBuddy server running on port ${PORT}`);
  console.log(`   Client origin: ${CLIENT_ORIGIN}`);
});
