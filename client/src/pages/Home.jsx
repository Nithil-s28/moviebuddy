import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import MovieCard from '../components/MovieCard';
import { useAuth } from '../hooks/useAuth';

function getInitials(name = '') {
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

const AVATAR_COLORS = [
  'from-orange-500 to-red-600',
  'from-purple-500 to-indigo-600',
  'from-blue-500 to-cyan-600',
  'from-green-500 to-teal-600',
  'from-pink-500 to-rose-600',
];
function getAvatarColor(name = '') {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
}

function SkeletonCard() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton aspect-[2/3]" />
      <div className="p-3 space-y-2">
        <div className="skeleton h-4 w-3/4 rounded" />
        <div className="skeleton h-3 w-1/2 rounded" />
        <div className="skeleton h-8 rounded-lg" />
      </div>
    </div>
  );
}

export default function Home() {
  const { user } = useAuth();
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [isSearchMode, setIsSearchMode] = useState(false);
  const debounceRef = useRef(null);

  useEffect(() => {
    const fetchMovies = async () => {
      try {
        const res = await api.get('/api/movies/now-playing');
        setMovies(res.data);
      } catch (err) {
        setError('Failed to load movies. Please try again.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchMovies();
  }, []);

  const handleSearch = useCallback((q) => {
    setQuery(q);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!q.trim() || q.trim().length < 2) {
      setIsSearchMode(false);
      setSearchResults([]);
      return;
    }

    setIsSearchMode(true);
    setSearching(true);

    debounceRef.current = setTimeout(async () => {
      try {
        const res = await api.get('/api/movies/search', { params: { q: q.trim() } });
        setSearchResults(res.data);
      } catch (err) {
        console.error('Search error:', err);
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);
  }, []);

  const displayedMovies = isSearchMode ? searchResults : movies;
  const isLoading = isSearchMode ? searching : loading;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {user && (
        <div className="glass border border-cinema-border/60 rounded-3xl p-6 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl relative overflow-hidden animate-fade-in">
          {/* Decorative background glow */}
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-cinema-orange/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex items-center gap-5">
            <div className={`avatar w-16 h-16 text-xl bg-gradient-to-br ${getAvatarColor(user.name || '')}`}>
              {getInitials(user.name)}
            </div>
            <div>
              <p className="text-cinema-orange font-semibold text-xs tracking-wider uppercase mb-1">Welcome back,</p>
              <h2 className="text-2xl font-bold text-cinema-text leading-tight">{user.name}</h2>
              <div className="flex flex-wrap items-center gap-3 mt-1.5 text-sm text-cinema-muted">
                {user.city && (
                  <span className="flex items-center gap-1 bg-cinema-card/50 px-2.5 py-1 rounded-lg border border-cinema-border/40">
                    📍 {user.city}
                  </span>
                )}
                {user.age && (
                  <span className="flex items-center gap-1 bg-cinema-card/50 px-2.5 py-1 rounded-lg border border-cinema-border/40">
                    🎂 {user.age} years old
                  </span>
                )}
                {user.gender && (
                  <span className="flex items-center gap-1 bg-cinema-card/50 px-2.5 py-1 rounded-lg border border-cinema-border/40">
                    👤 {user.gender}
                  </span>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3 self-stretch md:self-auto justify-end">
            <Link to="/profile" className="btn-primary text-xs px-4 py-2.5 text-center flex-1 md:flex-none">
              Edit Profile
            </Link>
            <Link to="/chat" className="btn-secondary text-xs px-4 py-2.5 text-center flex-1 md:flex-none">
              Open Chats
            </Link>
          </div>
        </div>
      )}

      {/* Hero */}
      <div className="mb-8 animate-fade-in">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-1 h-7 bg-cinema-orange rounded-full inline-block" />
          <h1 className="text-3xl sm:text-4xl font-bold text-cinema-text">
            {isSearchMode ? 'Search Results' : 'Now Playing'}
          </h1>
        </div>
        <p className="text-cinema-muted ml-3 mt-1">
          Discover movies and find someone to watch with 🍿
        </p>
      </div>

      {/* Search bar */}
      <div className="relative mb-8 max-w-xl">
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
          <svg className="w-5 h-5 text-cinema-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <input
          id="movie-search"
          type="text"
          placeholder="Search for a movie..."
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          className="pl-12 pr-4 py-3 rounded-2xl border border-cinema-border bg-cinema-card text-cinema-text placeholder:text-cinema-muted focus:border-cinema-orange focus:ring-1 focus:ring-cinema-orange w-full transition-all duration-200"
        />
        {query && (
          <button
            onClick={() => { setQuery(''); setIsSearchMode(false); setSearchResults([]); }}
            className="absolute inset-y-0 right-4 flex items-center text-cinema-muted hover:text-cinema-text transition-colors"
          >
            ✕
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl px-4 py-3 mb-6 text-sm">
          {error}
        </div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {isLoading
          ? Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)
          : displayedMovies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
      </div>

      {!isLoading && displayedMovies.length === 0 && (
        <div className="text-center py-20">
          <span className="text-6xl block mb-4">{isSearchMode ? '🔍' : '🎬'}</span>
          <p className="text-cinema-muted text-lg">
            {isSearchMode ? `No results for "${query}"` : 'No movies found'}
          </p>
          {isSearchMode && (
            <button
              onClick={() => { setQuery(''); setIsSearchMode(false); setSearchResults([]); }}
              className="btn-ghost mt-3 text-sm"
            >
              Back to Now Playing
            </button>
          )}
        </div>
      )}
    </div>
  );
}
