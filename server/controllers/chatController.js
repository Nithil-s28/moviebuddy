const pool = require('../db');

// GET /api/chat/conversations
async function getConversations(req, res) {
  try {
    const result = await pool.query(
      `SELECT c.id, c.type, c.movie_id, c.title, c.created_at,
              (
                SELECT m.content FROM messages m
                WHERE m.conversation_id = c.id
                ORDER BY m.created_at DESC LIMIT 1
              ) AS last_message,
              (
                SELECT m.created_at FROM messages m
                WHERE m.conversation_id = c.id
                ORDER BY m.created_at DESC LIMIT 1
              ) AS last_message_at
       FROM conversations c
       JOIN conversation_members cm ON cm.conversation_id = c.id
       WHERE cm.user_id = $1
       ORDER BY last_message_at DESC NULLS LAST, c.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get conversations error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// POST /api/chat/conversations
async function createConversation(req, res) {
  const { type, movie_id, title, member_ids } = req.body;
  if (!type || !['dm', 'group'].includes(type)) {
    return res.status(400).json({ error: 'type must be dm or group' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // For DM, check if one already exists between these two users
    if (type === 'dm' && member_ids && member_ids.length === 1) {
      const otherId = member_ids[0];

      // Check if an accepted connection exists between the two users
      const connectionCheck = await client.query(
        `SELECT id FROM connections
         WHERE ((from_user = $1 AND to_user = $2) OR (from_user = $2 AND to_user = $1))
           AND status = 'accepted'
         LIMIT 1`,
        [req.user.id, otherId]
      );
      if (connectionCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(403).json({ error: 'You can only message buddies who have accepted your connection request.' });
      }

      const existing = await client.query(
        `SELECT c.id FROM conversations c
         JOIN conversation_members cm1 ON cm1.conversation_id = c.id AND cm1.user_id = $1
         JOIN conversation_members cm2 ON cm2.conversation_id = c.id AND cm2.user_id = $2
         WHERE c.type = 'dm'
         LIMIT 1`,
        [req.user.id, otherId]
      );
      if (existing.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.json(existing.rows[0]);
      }
    }

    const convResult = await client.query(
      `INSERT INTO conversations (type, movie_id, title) VALUES ($1, $2, $3) RETURNING *`,
      [type, movie_id || null, title || null]
    );
    const conversation = convResult.rows[0];

    // Add creator
    const allMembers = [req.user.id, ...(member_ids || [])];
    const uniqueMembers = [...new Set(allMembers)];

    for (const uid of uniqueMembers) {
      await client.query(
        `INSERT INTO conversation_members (conversation_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [conversation.id, uid]
      );
    }

    await client.query('COMMIT');
    res.status(201).json(conversation);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Create conversation error:', err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
}

// POST /api/chat/conversations/:id/members
async function addMember(req, res) {
  const { id } = req.params;
  const { user_id } = req.body;
  try {
    await pool.query(
      `INSERT INTO conversation_members (conversation_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [id, user_id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Add member error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// GET /api/chat/conversations/:id/messages
async function getMessages(req, res) {
  const { id } = req.params;
  try {
    // Check user is member
    const member = await pool.query(
      'SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (member.rows.length === 0) {
      return res.status(403).json({ error: 'Not a member of this conversation' });
    }
    const result = await pool.query(
      `SELECT m.id, m.content, m.created_at,
              u.id AS sender_id, u.name AS sender_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at ASC
       LIMIT 50`,
      [id]
    );

    // Mark notifications for this conversation as read
    await pool.query(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE user_id = $1 AND type = 'message' AND (extra_data->>'conversation_id')::int = $2`,
      [req.user.id, parseInt(id)]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Get messages error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// GET /api/chat/conversations/:id/members
async function getMembers(req, res) {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.gender, u.city, u.last_seen
       FROM conversation_members cm
       JOIN users u ON u.id = cm.user_id
       WHERE cm.conversation_id = $1`,
      [id]
    );

    const members = result.rows.map((m) => {
      const isOnline = req.io ? (req.io.sockets.adapter.rooms.get(`user_${m.id}`)?.size > 0) : false;
      return {
        ...m,
        is_online: isOnline,
      };
    });

    res.json(members);
  } catch (err) {
    console.error('Get members error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// DELETE /api/chat/conversations/:id
async function deleteConversation(req, res) {
  const { id } = req.params;
  try {
    // Check user is member of conversation
    const member = await pool.query(
      'SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (member.rows.length === 0) {
      return res.status(403).json({ error: 'Not a member of this conversation' });
    }

    // Emit socket event to conversation room before deleting
    if (req.io) {
      req.io.to(`conv_${id}`).emit('conversationDeleted', { conversationId: parseInt(id) });
    }

    // Delete conversation (associated messages and members will cascade delete)
    await pool.query('DELETE FROM conversations WHERE id = $1', [id]);

    res.json({ success: true, message: 'Conversation deleted successfully' });
  } catch (err) {
    console.error('Delete conversation error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = {
  getConversations,
  createConversation,
  addMember,
  getMessages,
  getMembers,
  deleteConversation,
};
