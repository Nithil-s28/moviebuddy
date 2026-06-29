import { useEffect, useState } from 'react';
import api from '../api';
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

function PendingCard({ request, onAccept, onReject }) {
  const [loading, setLoading] = useState(null); // 'accept' | 'reject'

  const handle = async (action) => {
    setLoading(action);
    try {
      await api.patch(`/api/connections/request/${request.id}`, {
        status: action === 'accept' ? 'accepted' : 'rejected',
      });
      if (action === 'accept') onAccept(request.id);
      else onReject(request.id);
    } catch (err) {
      console.error('Connection action error:', err);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="card p-4 flex items-center gap-4 animate-fade-in">
      <div className={`avatar w-12 h-12 text-base flex-shrink-0 bg-gradient-to-br ${getAvatarColor(request.name)}`}>
        {getInitials(request.name)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-cinema-text">{request.name}</p>
        <div className="flex flex-wrap gap-1 mt-1">
          {request.age && <span className="tag-gray text-xs">{request.age} yrs</span>}
          {request.gender && <span className="tag-gray text-xs">{request.gender}</span>}
          {request.city && <span className="tag-orange text-xs">📍 {request.city}</span>}
        </div>
      </div>
      <div className="flex gap-2 flex-shrink-0">
        <button
          onClick={() => handle('reject')}
          disabled={loading !== null}
          className="btn-ghost text-xs px-3 py-1.5 text-red-400 hover:bg-red-500/10 hover:text-red-300"
        >
          {loading === 'reject' ? '...' : '✕'}
        </button>
        <button
          onClick={() => handle('accept')}
          disabled={loading !== null}
          className="btn-primary text-xs px-3 py-1.5"
        >
          {loading === 'accept' ? '...' : '✓ Accept'}
        </button>
      </div>
    </div>
  );
}

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    age: user?.age || '',
    gender: user?.gender || '',
    city: user?.city || '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [interests, setInterests] = useState([]);
  const [loadingInterests, setLoadingInterests] = useState(true);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loadingPending, setLoadingPending] = useState(true);
  const [connections, setConnections] = useState([]);
  const [loadingConnections, setLoadingConnections] = useState(true);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [loadingBlocked, setLoadingBlocked] = useState(true);
  const [activeTab, setActiveTab] = useState('profile');

  // Load movie interests
  useEffect(() => {
    api.get('/api/movies/my-interests')
      .then((res) => setInterests(res.data))
      .catch(console.error)
      .finally(() => setLoadingInterests(false));
  }, []);

  // Load pending connection requests
  useEffect(() => {
    api.get('/api/connections/pending')
      .then((res) => setPendingRequests(res.data))
      .catch(console.error)
      .finally(() => setLoadingPending(false));
  }, []);

  // Load accepted connections
  useEffect(() => {
    api.get('/api/connections')
      .then((res) => setConnections(res.data))
      .catch(console.error)
      .finally(() => setLoadingConnections(false));
  }, []);

  // Load blocked users
  useEffect(() => {
    api.get('/api/connections/blocked')
      .then((res) => setBlockedUsers(res.data))
      .catch(console.error)
      .finally(() => setLoadingBlocked(false));
  }, []);

  const handleBlockConnection = async (userId, userName) => {
    if (!window.confirm(`Are you sure you want to block ${userName}?`)) return;
    try {
      await api.post('/api/connections/block', { userId });
      // Remove from connections list
      setConnections((prev) => prev.filter((c) => c.user_id !== userId));
      // Refresh blocked users list
      const res = await api.get('/api/connections/blocked');
      setBlockedUsers(res.data);
    } catch (err) {
      console.error('Block connection error:', err);
    }
  };

  const handleUnblockUser = async (userId) => {
    try {
      await api.post('/api/connections/unblock', { userId });
      // Remove from blocked list
      setBlockedUsers((prev) => prev.filter((u) => u.id !== userId));
    } catch (err) {
      console.error('Unblock user error:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    setLoading(true);
    try {
      const res = await api.patch('/api/auth/profile', {
        name: form.name,
        age: form.age ? parseInt(form.age) : null,
        gender: form.gender || null,
        city: form.city || null,
      });
      updateUser(res.data);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Update failed');
    } finally {
      setLoading(false);
    }
  };

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleAccept = (requestId) => {
    setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
  };
  const handleReject = (requestId) => {
    setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  const tabs = [
    { key: 'profile', label: '👤 Profile' },
    { key: 'requests', label: `🤝 Requests${pendingRequests.length > 0 ? ` (${pendingRequests.length})` : ''}` },
    { key: 'connections', label: '👥 Friends' },
    { key: 'movies', label: '🎬 My Movies' },
    { key: 'blocked', label: '🚫 Blocked' },
  ];

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center gap-5 mb-8 animate-fade-in">
        <div className={`avatar w-20 h-20 text-2xl bg-gradient-to-br ${getAvatarColor(user?.name || '')}`}>
          {getInitials(user?.name)}
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-cinema-text">{user?.name}</h1>
          <p className="text-cinema-muted text-sm mt-0.5">{user?.email}</p>
          {user?.city && (
            <p className="text-cinema-orange text-sm mt-1">📍 {user.city}</p>
          )}
        </div>
        <button onClick={handleLogout} className="btn-ghost text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10">
          Sign out
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-cinema-border overflow-x-auto">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`px-4 py-2.5 font-medium text-sm whitespace-nowrap transition-all duration-200 border-b-2 -mb-px ${
              activeTab === key
                ? 'border-cinema-orange text-cinema-orange'
                : 'border-transparent text-cinema-muted hover:text-cinema-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div className="card p-6 animate-slide-up">
          <h2 className="section-heading text-lg mb-5">Edit Profile</h2>

          {success && (
            <div className="bg-green-500/10 border border-green-500/30 text-green-400 rounded-xl px-4 py-3 mb-4 text-sm flex items-center gap-2">
              ✓ Profile updated successfully!
            </div>
          )}
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl px-4 py-3 mb-4 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-cinema-muted text-sm mb-1.5 block">Full name</label>
              <input id="profile-name" type="text" value={form.name} onChange={set('name')} placeholder="Your name" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-cinema-muted text-sm mb-1.5 block">Age</label>
                <input id="profile-age" type="number" min={13} max={99} value={form.age} onChange={set('age')} placeholder="25" />
              </div>
              <div>
                <label className="text-cinema-muted text-sm mb-1.5 block">Gender</label>
                <select id="profile-gender" value={form.gender} onChange={set('gender')}>
                  <option value="">Select</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-cinema-muted text-sm mb-1.5 block">City</label>
              <input id="profile-city" type="text" value={form.city} onChange={set('city')} placeholder="Mumbai" />
            </div>

            <button id="profile-save" type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}

      {/* Pending Requests Tab */}
      {activeTab === 'requests' && (
        <div className="animate-fade-in">
          <h2 className="section-heading text-lg mb-1">Pending Requests</h2>
          <p className="section-sub mb-5">People who want to connect with you</p>

          {loadingPending ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="card p-4 flex items-center gap-4">
                  <div className="skeleton w-12 h-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-1/3 rounded" />
                    <div className="skeleton h-3 w-1/2 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : pendingRequests.length === 0 ? (
            <div className="card p-8 text-center">
              <span className="text-4xl block mb-3">🤝</span>
              <p className="text-cinema-muted text-sm">No pending requests</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingRequests.map((req) => (
                <PendingCard
                  key={req.id}
                  request={req}
                  onAccept={handleAccept}
                  onReject={handleReject}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Friends Tab */}
      {activeTab === 'connections' && (
        <div className="animate-fade-in">
          <h2 className="section-heading text-lg mb-1">My Connections</h2>
          <p className="section-sub mb-5">People you're connected with</p>

          {loadingConnections ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="card p-4 flex items-center gap-4">
                  <div className="skeleton w-12 h-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-1/3 rounded" />
                    <div className="skeleton h-3 w-1/2 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : connections.length === 0 ? (
            <div className="card p-8 text-center">
              <span className="text-4xl block mb-3">👥</span>
              <p className="text-cinema-muted text-sm">No connections yet</p>
              <p className="text-cinema-subtle text-xs mt-1">Find a movie buddy and connect!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {connections.map((conn) => (
                <div key={conn.id} className="card p-4 flex items-center gap-4 animate-fade-in">
                  <div className={`avatar w-12 h-12 text-base flex-shrink-0 bg-gradient-to-br ${getAvatarColor(conn.name || '')}`}>
                    {getInitials(conn.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-cinema-text">{conn.name}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {conn.age && <span className="tag-gray text-xs">{conn.age} yrs</span>}
                      {conn.gender && <span className="tag-gray text-xs">{conn.gender}</span>}
                      {conn.city && <span className="tag-orange text-xs">📍 {conn.city}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tag-green text-xs">✓ Connected</span>
                    <button
                      onClick={() => handleBlockConnection(conn.user_id, conn.name)}
                      className="btn-ghost text-xs px-3 py-1.5 text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded-xl"
                    >
                      Block
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Blocked Users Tab */}
      {activeTab === 'blocked' && (
        <div className="animate-fade-in">
          <h2 className="section-heading text-lg mb-1">🚫 Blocked Users</h2>
          <p className="section-sub mb-5">People you have blocked</p>

          {loadingBlocked ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="card p-4 flex items-center gap-4">
                  <div className="skeleton w-12 h-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-1/3 rounded" />
                    <div className="skeleton h-3 w-1/2 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : blockedUsers.length === 0 ? (
            <div className="card p-8 text-center">
              <span className="text-4xl block mb-3">🚫</span>
              <p className="text-cinema-muted text-sm">No blocked users</p>
            </div>
          ) : (
            <div className="space-y-3">
              {blockedUsers.map((blocked) => (
                <div key={blocked.id} className="card p-4 flex items-center gap-4 animate-fade-in">
                  <div className={`avatar w-12 h-12 text-base flex-shrink-0 bg-gradient-to-br ${getAvatarColor(blocked.name || '')}`}>
                    {getInitials(blocked.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-cinema-text">{blocked.name}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {blocked.age && <span className="tag-gray text-xs">{blocked.age} yrs</span>}
                      {blocked.gender && <span className="tag-gray text-xs">{blocked.gender}</span>}
                      {blocked.city && <span className="tag-orange text-xs">📍 {blocked.city}</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => handleUnblockUser(blocked.id)}
                    className="btn-primary text-xs px-3 py-1.5"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Movies Tab */}
      {activeTab === 'movies' && (
        <div className="animate-fade-in">
          <h2 className="section-heading text-lg mb-1">🎬 My Movie Interests</h2>
          <p className="section-sub mb-5">Movies you've shown interest in</p>

          {loadingInterests ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="skeleton aspect-[2/3] rounded-xl" />
              ))}
            </div>
          ) : interests.length === 0 ? (
            <div className="card p-8 text-center">
              <span className="text-4xl block mb-3">🎥</span>
              <p className="text-cinema-muted text-sm">No interests yet</p>
              <p className="text-cinema-subtle text-xs mt-1">Visit a movie page to get started!</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {interests.map((item) => (
                <div key={item.movie_id} className="card overflow-hidden group cursor-pointer" onClick={() => navigate(`/movie/${item.movie_id}`)}>
                  {item.movie_poster ? (
                    <img
                      src={item.movie_poster}
                      alt={item.movie_title}
                      className="w-full aspect-[2/3] object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="aspect-[2/3] bg-cinema-card flex items-center justify-center">
                      <span className="text-3xl">🎬</span>
                    </div>
                  )}
                  <div className="p-2">
                    <p className="text-xs text-cinema-text font-medium line-clamp-2 leading-tight">
                      {item.movie_title}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
