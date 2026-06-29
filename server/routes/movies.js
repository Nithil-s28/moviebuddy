const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const {
  getNowPlaying,
  getMovieById,
  addInterest,
  removeInterest,
  getInterestedUsers,
  getMyInterests,
  searchMovies,
  getMovieSources,
  broadcastInterest,
} = require('../controllers/movieController');

// ⚠️  Specific routes MUST come before /:id wildcard

// GET /api/movies/now-playing
router.get('/now-playing', auth, getNowPlaying);

// GET /api/movies/search?q=
router.get('/search', auth, searchMovies);

// GET /api/movies/my-interests
router.get('/my-interests', auth, getMyInterests);

// POST /api/movies/interest
router.post('/interest', auth, addInterest);

// DELETE /api/movies/interest/:movieId
router.delete('/interest/:movieId', auth, removeInterest);

// GET /api/movies/interest/:movieId/users
router.get('/interest/:movieId/users', auth, getInterestedUsers);

// POST /api/movies/:id/broadcast
router.post('/:id/broadcast', auth, broadcastInterest);

// GET /api/movies/:id/sources  (streaming availability)
router.get('/:id/sources', auth, getMovieSources);

// GET /api/movies/:id  — wildcard LAST
router.get('/:id', auth, getMovieById);

module.exports = router;
