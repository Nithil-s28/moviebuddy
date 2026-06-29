const axios = require('axios');
const pool = require('../db');

const WATCHMODE_BASE = 'https://api.watchmode.com/v1';
const API_KEY = () => process.env.WATCHMODE_API_KEY;

// Helper: fetch full details for a title ID
async function fetchTitleDetails(id) {
  try {
    const { data } = await axios.get(`${WATCHMODE_BASE}/title/${id}/details/`, {
      params: { apiKey: API_KEY() },
    });
    return {
      id: String(data.id),
      title: data.title,
      year: data.year,
      poster: data.posterLarge || data.poster || null,
      backdrop: data.backdrop || null,
      plot: data.plot_overview || '',
      rating: data.user_rating || null,
      genres: data.genre_names || [],
      runtime: data.runtime_minutes || null,
      trailer: data.trailer || null,
      release_date: data.release_date || null,
    };
  } catch {
    return null;
  }
}

// GET /api/movies/now-playing
async function getNowPlaying(req, res) {
  try {
    const { data } = await axios.get(`${WATCHMODE_BASE}/list-titles/`, {
      params: {
        apiKey: API_KEY(),
        types: 'movie',
        sort_by: 'popularity_desc',
        limit: 20,
      },
    });

    const titleIds = (data.titles || []).slice(0, 20).map((t) => t.id);

    // Fetch details in batches of 5 to avoid overwhelming the API
    const results = [];
    for (let i = 0; i < titleIds.length; i += 5) {
      const batch = titleIds.slice(i, i + 5);
      const batchResults = await Promise.all(batch.map(fetchTitleDetails));
      results.push(...batchResults);
    }

    res.json(results.filter(Boolean));
  } catch (err) {
    console.error('Now-playing error:', err.message);
    res.status(500).json({ error: 'Failed to fetch movies' });
  }
}

// GET /api/movies/search?q=
async function searchMovies(req, res) {
  const { q } = req.query;
  if (!q || q.trim().length < 2) {
    return res.status(400).json({ error: 'Query must be at least 2 characters' });
  }
  try {
    const { data } = await axios.get(`${WATCHMODE_BASE}/autocomplete-search/`, {
      params: {
        apiKey: API_KEY(),
        search_value: q.trim(),
        search_type: 1, // titles only
      },
    });

    const results = (data.results || [])
      .filter((r) => r.type === 'movie')
      .slice(0, 12)
      .map((r) => ({
        id: String(r.id),
        title: r.name,
        year: r.year || null,
        poster: r.image_url || null,
        backdrop: null,
        plot: '',
        rating: null,
        genres: [],
        runtime: null,
        trailer: null,
        release_date: null,
      }));

    res.json(results);
  } catch (err) {
    console.error('Search error:', err.message);
    res.status(500).json({ error: 'Search failed' });
  }
}

// GET /api/movies/:id
async function getMovieById(req, res) {
  try {
    const { id } = req.params;
    const { data } = await axios.get(`${WATCHMODE_BASE}/title/${id}/details/`, {
      params: { apiKey: API_KEY() },
    });
    res.json({
      id: String(data.id),
      title: data.title,
      year: data.year,
      poster: data.posterLarge || data.poster || null,
      backdrop: data.backdrop || null,
      plot: data.plot_overview || '',
      rating: data.user_rating || null,
      genres: data.genre_names || [],
      runtime: data.runtime_minutes || null,
      trailer: data.trailer || null,
      release_date: data.release_date || null,
    });
  } catch (err) {
    console.error('Movie detail error:', err.message);
    res.status(500).json({ error: 'Failed to fetch movie details' });
  }
}

// GET /api/movies/:id/sources  (streaming availability)
async function getMovieSources(req, res) {
  try {
    const { id } = req.params;
    const { data } = await axios.get(`${WATCHMODE_BASE}/title/${id}/sources/`, {
      params: { apiKey: API_KEY() },
    });

    // Deduplicate by source_id, prefer subscription over rent/buy
    const seen = new Set();
    const sources = (data || [])
      .filter((s) => {
        if (seen.has(s.source_id)) return false;
        seen.add(s.source_id);
        return true;
      })
      .map((s) => ({
        source_id: s.source_id,
        name: s.name,
        type: s.type, // 'sub', 'rent', 'buy', 'free'
        web_url: s.web_url,
        ios_url: s.ios_url,
        android_url: s.android_url,
        price: s.price || null,
        format: s.format, // 'HD', 'SD', '4K'
        region: s.region,
      }));

    res.json(sources);
  } catch (err) {
    console.error('Sources error:', err.message);
    res.status(500).json({ error: 'Failed to fetch streaming sources' });
  }
}

// POST /api/movies/interest
async function addInterest(req, res) {
  const { movie_id, movie_title, movie_poster } = req.body;
  if (!movie_id) return res.status(400).json({ error: 'movie_id required' });
  try {
    await pool.query(
      `INSERT INTO movie_interests (user_id, movie_id, movie_title, movie_poster)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, movie_id) DO NOTHING`,
      [req.user.id, String(movie_id), movie_title || '', movie_poster || '']
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Add interest error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// DELETE /api/movies/interest/:movieId
async function removeInterest(req, res) {
  const { movieId } = req.params;
  try {
    await pool.query(
      'DELETE FROM movie_interests WHERE user_id = $1 AND movie_id = $2',
      [req.user.id, movieId]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Remove interest error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// GET /api/movies/interest/:movieId/users
async function getInterestedUsers(req, res) {
  const { movieId } = req.params;
  const { gender, ageMin, ageMax } = req.query;
  try {
    const currentUserResult = await pool.query(
      'SELECT city FROM users WHERE id = $1',
      [req.user.id]
    );
    const currentCity = currentUserResult.rows[0]?.city || null;

    let baseQuery = `
      SELECT u.id, u.name, u.age, u.gender, u.city,
             CASE WHEN u.city = $2 THEN 0 ELSE 1 END AS city_rank,
             conn.status AS connection_status,
             conn.from_user AS connection_from_user,
             conn.id AS connection_id
      FROM users u
      JOIN movie_interests mi ON mi.user_id = u.id
      LEFT JOIN connections conn ON
        (conn.from_user = $3 AND conn.to_user = u.id) OR
        (conn.from_user = u.id AND conn.to_user = $3)
      WHERE mi.movie_id = $1 
        AND u.id != $3
        AND u.id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = $3)
        AND u.id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = $3)
    `;
    const params = [movieId, currentCity, req.user.id];
    let paramIdx = 4;

    if (gender) {
      baseQuery += ` AND LOWER(u.gender) = LOWER($${paramIdx})`;
      params.push(gender);
      paramIdx++;
    }
    if (ageMin) {
      baseQuery += ` AND u.age >= $${paramIdx}`;
      params.push(parseInt(ageMin));
      paramIdx++;
    }
    if (ageMax) {
      baseQuery += ` AND u.age <= $${paramIdx}`;
      params.push(parseInt(ageMax));
      paramIdx++;
    }

    baseQuery += ' ORDER BY city_rank ASC, u.name ASC';

    const result = await pool.query(baseQuery, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get interested users error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// GET /api/movies/my-interests
async function getMyInterests(req, res) {
  try {
    const result = await pool.query(
      'SELECT movie_id, movie_title, movie_poster FROM movie_interests WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('My interests error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

// POST /api/movies/:id/broadcast
async function broadcastInterest(req, res) {
  const { id } = req.params;
  try {
    // 1. Get movie title from database (or fetch if not cached)
    let movieTitle = 'a movie';
    const movieInterestResult = await pool.query(
      'SELECT movie_title FROM movie_interests WHERE movie_id = $1 LIMIT 1',
      [id]
    );
    if (movieInterestResult.rows.length > 0) {
      movieTitle = movieInterestResult.rows[0].movie_title;
    } else {
      // Fetch details from Watchmode if not found in db
      try {
        const { data } = await axios.get(`${WATCHMODE_BASE}/title/${id}/details/`, {
          params: { apiKey: API_KEY() },
        });
        movieTitle = data.title;
      } catch (err) {
        console.error('Watchmode fallback fetch error:', err.message);
      }
    }

    // 2. Fetch current user's city
    const userResult = await pool.query(
      'SELECT name, city FROM users WHERE id = $1',
      [req.user.id]
    );
    const currentUser = userResult.rows[0];
    const userCity = currentUser?.city || null;
    const userName = currentUser?.name || 'Someone';

    // 3. Find recipients:
    // A. Connected friends (accepted connections)
    const friendsResult = await pool.query(
      `SELECT CASE WHEN from_user = $1 THEN to_user ELSE from_user END AS user_id
       FROM connections
       WHERE (from_user = $1 OR to_user = $1) AND status = 'accepted'`,
      [req.user.id]
    );

    // B. Users in the same city (excluding self)
    let cityUsersResult = { rows: [] };
    if (userCity) {
      cityUsersResult = await pool.query(
        'SELECT id AS user_id FROM users WHERE LOWER(city) = LOWER($1) AND id != $2',
        [userCity, req.user.id]
      );
    }

    // Merge recipient IDs (deduplicated)
    const recipientIds = new Set();
    friendsResult.rows.forEach((r) => recipientIds.add(r.user_id));
    cityUsersResult.rows.forEach((r) => recipientIds.add(r.user_id));

    // 4. Create notification and emit socket event for each recipient
    const notifications = [];
    for (const rid of recipientIds) {
      const notifResult = await pool.query(
        `INSERT INTO notifications (user_id, type, title, content, extra_data)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, type, title, content, extra_data, is_read, created_at`,
        [
          rid,
          'broadcast',
          'Movie Buddy Invite 📢',
          `${userName} wants to watch "${movieTitle}". Wanna join?`,
          JSON.stringify({ movie_id: id, movie_title: movieTitle, from_user: req.user.id })
        ]
      );
      notifications.push(notifResult.rows[0]);

      // Broadcast via socket to personal room
      if (req.io) {
        req.io.to(`user_${rid}`).emit('newNotification', notifResult.rows[0]);
      }
    }

    res.json({ success: true, notifiedCount: recipientIds.size });
  } catch (err) {
    console.error('Broadcast interest error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = {
  getNowPlaying,
  searchMovies,
  getMovieById,
  getMovieSources,
  addInterest,
  removeInterest,
  getInterestedUsers,
  getMyInterests,
  broadcastInterest,
};
