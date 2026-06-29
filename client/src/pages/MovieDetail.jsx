import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../hooks/useAuth';
import UserCard from '../components/UserCard';
import FilterBar from '../components/FilterBar';

function RuntimeBadge({ minutes }) {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return <span className="tag-gray">{h > 0 ? `${h}h ` : ''}{m}m</span>;
}

const SOURCE_TYPE_LABELS = {
  sub: { label: 'Streaming', color: 'tag-green' },
  free: { label: 'Free', color: 'tag-green' },
  rent: { label: 'Rent', color: 'tag-orange' },
  buy: { label: 'Buy', color: 'tag-orange' },
};

function StreamingSourceCard({ source }) {
  const meta = SOURCE_TYPE_LABELS[source.type] || { label: source.type, color: 'tag-gray' };
  return (
    <a
      href={source.web_url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 card p-3 hover:border-cinema-orange/50 transition-all duration-200 group"
    >
      <div className="flex-1 min-w-0">
        <p className="text-cinema-text text-sm font-semibold group-hover:text-cinema-orange transition-colors truncate">
          {source.name}
        </p>
        <div className="flex items-center gap-2 mt-1">
          <span className={`${meta.color} text-xs`}>{meta.label}</span>
          {source.format && <span className="tag-gray text-xs">{source.format}</span>}
          {source.price && <span className="text-cinema-muted text-xs">₹{source.price}</span>}
        </div>
      </div>
      <svg className="w-4 h-4 text-cinema-subtle group-hover:text-cinema-orange transition-colors flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
      </svg>
    </a>
  );
}

export default function MovieDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [movie, setMovie] = useState(null);
  const [buddies, setBuddies] = useState([]);
  const [sources, setSources] = useState([]);
  const [loadingMovie, setLoadingMovie] = useState(true);
  const [loadingBuddies, setLoadingBuddies] = useState(true);
  const [loadingSources, setLoadingSources] = useState(false);
  const [activeFilters, setActiveFilters] = useState(new Set());
  const [activeTab, setActiveTab] = useState('info');
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastSent, setBroadcastSent] = useState(false);
  const [broadcastCount, setBroadcastCount] = useState(0);

  // Fetch movie and auto-register interest
  useEffect(() => {
    const init = async () => {
      try {
        const res = await api.get(`/api/movies/${id}`);
        setMovie(res.data);

        // Auto-insert interest
        await api.post('/api/movies/interest', {
          movie_id: String(id),
          movie_title: res.data.title,
          movie_poster: res.data.poster || '',
        });
      } catch (err) {
        console.error('Movie load error:', err);
      } finally {
        setLoadingMovie(false);
      }
    };
    init();
  }, [id]);

  // Fetch streaming sources when info tab is active
  useEffect(() => {
    if (activeTab !== 'info') return;
    setLoadingSources(true);
    api.get(`/api/movies/${id}/sources`)
      .then((res) => setSources(res.data))
      .catch((err) => console.error('Sources error:', err))
      .finally(() => setLoadingSources(false));
  }, [id, activeTab]);

  // Fetch buddies with filters
  const fetchBuddies = useCallback(async () => {
    setLoadingBuddies(true);
    try {
      const params = {};
      if (activeFilters.has('female')) params.gender = 'female';
      if (activeFilters.has('male')) params.gender = 'male';
      if (activeFilters.has('18-25')) { params.ageMin = 18; params.ageMax = 25; }
      if (activeFilters.has('26-35')) { params.ageMin = 26; params.ageMax = 35; }
      if (activeFilters.has('36+')) { params.ageMin = 36; }

      const res = await api.get(`/api/movies/interest/${id}/users`, { params });
      setBuddies(res.data);
    } catch (err) {
      console.error('Buddies fetch error:', err);
    } finally {
      setLoadingBuddies(false);
    }
  }, [id, activeFilters]);

  useEffect(() => {
    fetchBuddies();
  }, [fetchBuddies]);

  const handleChat = (conversationId) => {
    navigate(`/chat/${conversationId}`);
  };

  const handleBroadcast = async () => {
    setBroadcasting(true);
    try {
      const res = await api.post(`/api/movies/${id}/broadcast`);
      setBroadcastSent(true);
      setBroadcastCount(res.data.notifiedCount || 0);
    } catch (err) {
      console.error('Broadcast error:', err);
    } finally {
      setBroadcasting(false);
    }
  };

  if (loadingMovie) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 animate-fade-in">
        <div className="skeleton h-72 w-full rounded-2xl mb-6" />
        <div className="skeleton h-8 w-1/2 rounded mb-3" />
        <div className="skeleton h-4 w-3/4 rounded" />
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="text-center py-20">
        <p className="text-cinema-muted">Movie not found</p>
        <button onClick={() => navigate('/')} className="btn-primary mt-4">Back to Home</button>
      </div>
    );
  }

  const subSources = sources.filter((s) => s.type === 'sub' || s.type === 'free');
  const rentBuySources = sources.filter((s) => s.type === 'rent' || s.type === 'buy');

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 animate-fade-in">
      {/* Back button */}
      <button onClick={() => navigate(-1)} className="btn-ghost mb-6 flex items-center gap-2">
        ← Back
      </button>

      {/* Hero section */}
      <div className="relative rounded-3xl overflow-hidden mb-8">
        {movie.backdrop ? (
          <img src={movie.backdrop} alt="" className="w-full h-64 sm:h-80 object-cover" />
        ) : (
          <div className="w-full h-64 bg-cinema-card flex items-center justify-center">
            <span className="text-8xl">🎬</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-cinema-bg via-cinema-bg/60 to-transparent" />

        {/* Movie info overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-6 flex items-end gap-6">
          {movie.poster && (
            <img
              src={movie.poster}
              alt={movie.title}
              className="hidden sm:block w-32 rounded-xl shadow-2xl flex-shrink-0 border border-cinema-border"
            />
          )}
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">{movie.title}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {movie.year && <span className="tag-gray">{movie.year}</span>}
              <RuntimeBadge minutes={movie.runtime} />
              {movie.rating && (
                <span className="tag-orange">⭐ {movie.rating?.toFixed(1)}</span>
              )}
              {movie.genres?.slice(0, 3).map((g) => (
                <span key={g} className="tag-gray">{g}</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-cinema-border">
        {['info', 'streaming', 'buddies'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-3 font-medium text-sm capitalize transition-all duration-200 border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-cinema-orange text-cinema-orange'
                : 'border-transparent text-cinema-muted hover:text-cinema-text'
            }`}
          >
            {tab === 'buddies' && `🍿 Find Buddies (${buddies.length})`}
            {tab === 'info' && '📋 Info'}
            {tab === 'streaming' && `▶️ Watch (${sources.length})`}
          </button>
        ))}
      </div>

      {/* Info tab */}
      {activeTab === 'info' && (
        <div className="space-y-6 animate-fade-in">
          {movie.plot && (
            <div>
              <h2 className="section-heading text-lg mb-2">Overview</h2>
              <p className="text-cinema-muted leading-relaxed">{movie.plot}</p>
            </div>
          )}
          {movie.trailer && (
            <div>
              <h2 className="section-heading text-lg mb-3">Trailer</h2>
              <a
                href={movie.trailer}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary inline-flex items-center gap-2"
              >
                ▶ Watch Trailer on YouTube
              </a>
            </div>
          )}
          <div>
            <h2 className="section-heading text-lg mb-2">You're Interested! 🎉</h2>
            <p className="text-cinema-muted text-sm">
              You've been added to the buddy list for this movie. Switch to "Find Buddies" to see who else wants to watch.
            </p>
          </div>
        </div>
      )}

      {/* Streaming tab */}
      {activeTab === 'streaming' && (
        <div className="animate-fade-in space-y-6">
          {loadingSources ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton h-16 rounded-2xl" />
              ))}
            </div>
          ) : sources.length === 0 ? (
            <div className="text-center py-12">
              <span className="text-5xl block mb-3">📡</span>
              <p className="text-cinema-muted">No streaming sources found for this region</p>
            </div>
          ) : (
            <>
              {subSources.length > 0 && (
                <div>
                  <h2 className="section-heading text-base mb-3">✅ Available to Stream</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {subSources.map((s) => (
                      <StreamingSourceCard key={`${s.source_id}-${s.type}`} source={s} />
                    ))}
                  </div>
                </div>
              )}
              {rentBuySources.length > 0 && (
                <div>
                  <h2 className="section-heading text-base mb-3">🛒 Rent / Buy</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {rentBuySources.map((s) => (
                      <StreamingSourceCard key={`${s.source_id}-${s.type}`} source={s} />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Buddies tab */}
      {activeTab === 'buddies' && (
        <div className="animate-fade-in">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <div>
              <h2 className="section-heading text-lg">People interested in this movie</h2>
              <p className="section-sub">
                {buddies.length === 0 ? 'No one yet — be the first!' : `${buddies.length} movie fan${buddies.length !== 1 ? 's' : ''} found`}
              </p>
            </div>
          </div>

          <div className="mb-5">
            <FilterBar activeFilters={activeFilters} onFilterChange={setActiveFilters} />
          </div>

          {loadingBuddies ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="card p-4 flex items-center gap-4">
                  <div className="skeleton w-14 h-14 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-1/3 rounded" />
                    <div className="skeleton h-3 w-1/2 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : buddies.length === 0 && activeFilters.size > 0 ? (
            <div className="text-center py-12">
              <span className="text-5xl block mb-3">🔍</span>
              <p className="text-cinema-muted">No buddies match your filters</p>
              <button
                onClick={() => setActiveFilters(new Set())}
                className="btn-ghost mt-3 text-sm"
              >
                Clear filters
              </button>
            </div>
          ) : buddies.length === 0 ? (
            <div className="card p-8 text-center border border-cinema-border/50 bg-cinema-card/30 rounded-2xl animate-fade-in">
              <span className="text-6xl block mb-4">🍿</span>
              <h3 className="text-cinema-text font-bold text-lg mb-2">You're the first one here!</h3>
              <p className="text-cinema-muted text-sm mb-6 max-w-xs mx-auto">
                No one else has shown interest yet. Broadcast your interest to let your connections and nearby users know!
              </p>

              {broadcastSent ? (
                <div className="animate-fade-in">
                  <div className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/30 text-green-400 rounded-xl px-5 py-3 font-semibold text-sm mb-3">
                    ✅ Broadcast sent!
                  </div>
                  {broadcastCount > 0 ? (
                    <p className="text-cinema-muted text-xs mt-2">
                      🔔 Notified <span className="text-cinema-orange font-bold">{broadcastCount}</span> {broadcastCount === 1 ? 'person' : 'people'} in your network
                    </p>
                  ) : (
                    <p className="text-cinema-muted text-xs mt-2">
                      No connections or nearby users found yet — invite friends to join CinemaBuddy!
                    </p>
                  )}
                </div>
              ) : (
                <button
                  onClick={handleBroadcast}
                  disabled={broadcasting}
                  className="btn-primary px-6 py-3 text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {broadcasting ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      Sending...
                    </>
                  ) : (
                    '📢 Broadcast Interest'
                  )}
                </button>
              )}

              <p className="text-cinema-subtle text-xs mt-4">
                Notifies your friends &amp; users in your city
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Broadcast prompt at top even when buddies exist */}
              <div className="card p-4 flex items-center justify-between gap-4 border-dashed border-cinema-orange/20 bg-cinema-orange/5">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">📢</span>
                  <div>
                    <p className="text-cinema-text text-sm font-semibold">Want more buddies?</p>
                    <p className="text-cinema-muted text-xs">Broadcast to notify your connections &amp; nearby users</p>
                  </div>
                </div>
                {broadcastSent ? (
                  <span className="tag-green text-xs whitespace-nowrap">✅ Sent!</span>
                ) : (
                  <button
                    onClick={handleBroadcast}
                    disabled={broadcasting}
                    className="btn-secondary text-xs px-3 py-1.5 whitespace-nowrap"
                  >
                    {broadcasting ? '...' : '📢 Broadcast'}
                  </button>
                )}
              </div>

              {buddies.map((buddy) => (
                <UserCard
                  key={buddy.id}
                  user={buddy}
                  currentUser={user}
                  onChat={handleChat}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
