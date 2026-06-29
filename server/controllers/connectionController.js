const pool = require('../db');

// POST /api/connections/request
async function sendRequest(req, res) {
  const { to_user } = req.body;
  if (!to_user) return res.status(400).json({ error: 'to_user required' });
  if (to_user === req.user.id) {
    return res.status(400).json({ error: 'Cannot connect with yourself' });
  }
  try {
    // Check if already exists
    const existing = await pool.query(
      'SELECT id, status FROM connections WHERE (from_user = $1 AND to_user = $2) OR (from_user = $2 AND to_user = $1)',
      [req.user.id, to_user]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Connection already exists', connection: existing.rows[0] });
    }
    const result = await pool.query(
      'INSERT INTO connections (from_user, to_user, status) VALUES ($1, $2, $3) RETURNING *',
      [req.user.id, to_user, 'pending']
    );

    // Create notification for recipient
    const notifResult = await pool.query(
      `INSERT INTO notifications (user_id, type, title, content, extra_data)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, type, title, content, extra_data, is_read, created_at`,
      [
        to_user,
        'request',
        'New Connection Request',
        `${req.user.name} wants to connect with you.`,
        JSON.stringify({ connection_id: result.rows[0].id, from_user: req.user.id })
      ]
    );

    // Broadcast if Socket.io is running
    if (req.io) {
      req.io.to(`user_${to_user}`).emit('newNotification', notifResult.rows[0]);
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Send request error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// PATCH /api/connections/request/:id
async function updateRequest(req, res) {
  const { id } = req.params;
  const { status } = req.body; // 'accepted' or 'rejected'
  if (!['accepted', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Status must be accepted or rejected' });
  }
  try {
    const result = await pool.query(
      `UPDATE connections SET status = $1
       WHERE id = $2 AND to_user = $3
       RETURNING *`,
      [status, id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Connection request not found or not authorized' });
    }

    // Mark connection request notification as read
    await pool.query(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE user_id = $1 AND type = 'request' AND (extra_data->>'connection_id')::int = $2`,
      [req.user.id, parseInt(id)]
    );

    // If request is accepted, notify the original sender
    if (status === 'accepted') {
      const conn = result.rows[0];
      const notifResult = await pool.query(
        `INSERT INTO notifications (user_id, type, title, content, extra_data)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, type, title, content, extra_data, is_read, created_at`,
        [
          conn.from_user,
          'request_accepted',
          'Connection Accepted',
          `${req.user.name} accepted your connection request!`,
          JSON.stringify({ connection_id: conn.id, from_user: req.user.id })
        ]
      );

      // Broadcast if socket is running
      if (req.io) {
        req.io.to(`user_${conn.from_user}`).emit('newNotification', notifResult.rows[0]);
      }
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update request error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// GET /api/connections
async function getConnections(req, res) {
  try {
    const result = await pool.query(
      `SELECT c.id, c.status, c.created_at,
              u.id AS user_id, u.name, u.age, u.gender, u.city, u.last_seen
       FROM connections c
       JOIN users u ON (
         CASE WHEN c.from_user = $1 THEN c.to_user ELSE c.from_user END = u.id
       )
       WHERE (c.from_user = $1 OR c.to_user = $1) 
         AND c.status = 'accepted'
         AND u.id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = $1)
         AND u.id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = $1)
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get connections error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// GET /api/connections/pending
async function getPendingRequests(req, res) {
  try {
    const result = await pool.query(
      `SELECT c.id, c.status, c.created_at,
              u.id AS user_id, u.name, u.age, u.gender, u.city, u.last_seen
       FROM connections c
       JOIN users u ON c.from_user = u.id
       WHERE c.to_user = $1 
         AND c.status = 'pending'
         AND u.id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = $1)
         AND u.id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = $1)
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get pending error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// POST /api/connections/block
async function blockUser(req, res) {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId is required' });
  if (userId === req.user.id) {
    return res.status(400).json({ error: 'Cannot block yourself' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Insert block record
    await client.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [req.user.id, userId]
    );

    // 2. Delete any connection
    await client.query(
      `DELETE FROM connections
       WHERE (from_user = $1 AND to_user = $2) OR (from_user = $2 AND to_user = $1)`,
      [req.user.id, userId]
    );

    // 3. Find DM conversation if any, emit socket event before deletion
    const convResult = await client.query(
      `SELECT c.id FROM conversations c
       JOIN conversation_members cm1 ON cm1.conversation_id = c.id AND cm1.user_id = $1
       JOIN conversation_members cm2 ON cm2.conversation_id = c.id AND cm2.user_id = $2
       WHERE c.type = 'dm'
       LIMIT 1`,
      [req.user.id, userId]
    );

    if (convResult.rows.length > 0) {
      const convId = convResult.rows[0].id;
      if (req.io) {
        req.io.to(`conv_${convId}`).emit('conversationDeleted', { conversationId: convId });
      }
      // Delete the DM conversation (members and messages deleted due to cascade)
      await client.query(`DELETE FROM conversations WHERE id = $1`, [convId]);
    }

    await client.query('COMMIT');
    res.json({ success: true, message: 'User blocked and conversation deleted' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Block user error:', err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
}

// POST /api/connections/unblock
async function unblockUser(req, res) {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId is required' });
  try {
    await pool.query(
      `DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2`,
      [req.user.id, userId]
    );
    res.json({ success: true, message: 'User unblocked' });
  } catch (err) {
    console.error('Unblock user error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// GET /api/connections/blocked
async function getBlockedUsers(req, res) {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.age, u.gender, u.city
       FROM blocks b
       JOIN users u ON u.id = b.blocked_id
       WHERE b.blocker_id = $1
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get blocked users error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = {
  sendRequest,
  updateRequest,
  getConnections,
  getPendingRequests,
  blockUser,
  unblockUser,
  getBlockedUsers,
};
