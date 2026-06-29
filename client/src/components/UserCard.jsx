import { useState } from 'react';
import api from '../api';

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
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

export default function UserCard({ user, currentUser, onChat, onConnect }) {
  const [connectionStatus, setConnectionStatus] = useState(user.connection_status || null);
  const [connectionFromUser, setConnectionFromUser] = useState(user.connection_from_user || null);
  const [connectionId, setConnectionId] = useState(user.connection_id || null);
  const [loading, setLoading] = useState(false);

  const isSameCity = user.city && currentUser?.city &&
    user.city.toLowerCase() === currentUser.city.toLowerCase();

  const handleConnect = async () => {
    setLoading(true);
    try {
      const res = await api.post('/api/connections/request', { to_user: user.id });
      setConnectionStatus('pending');
      setConnectionFromUser(currentUser.id);
      setConnectionId(res.data.id);
      onConnect?.(user.id);
    } catch (err) {
      if (err.response?.status === 409) {
        setConnectionStatus('exists');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptRequest = async () => {
    setLoading(true);
    try {
      await api.patch(`/api/connections/request/${connectionId}`, {
        status: 'accepted',
      });
      setConnectionStatus('exists');
    } catch (err) {
      console.error('Accept request error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleChat = async () => {
    if (connectionStatus !== 'exists') return;
    try {
      const res = await api.post('/api/chat/conversations', {
        type: 'dm',
        member_ids: [user.id],
      });
      onChat?.(res.data.id);
    } catch (err) {
      console.error('Chat error:', err);
    }
  };

  return (
    <div className="card p-4 flex items-start gap-4 animate-fade-in group hover:border-cinema-orange/30 transition-all duration-300">
      {/* Avatar */}
      <div
        className={`avatar w-14 h-14 text-lg flex-shrink-0 bg-gradient-to-br ${getAvatarColor(user.name)}`}
      >
        {getInitials(user.name)}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-semibold text-cinema-text group-hover:text-cinema-orange transition-colors">
            {user.name}
          </h3>
          {isSameCity && (
            <span className="tag-green text-xs">📍 Near you</span>
          )}
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mt-2">
          {user.age && (
            <span className="tag-gray">{user.age} yrs</span>
          )}
          {user.gender && (
            <span className="tag-gray">
              {user.gender === 'male' ? '♂' : user.gender === 'female' ? '♀' : '⚧'} {user.gender}
            </span>
          )}
          {user.city && (
            <span className="tag-orange">📍 {user.city}</span>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 mt-3">
          {connectionStatus === 'exists' ? (
            <span className="tag-green text-xs py-1.5">✓ Connected</span>
          ) : connectionStatus === 'pending' ? (
            connectionFromUser === user.id ? (
              <button
                onClick={handleAcceptRequest}
                disabled={loading}
                className="btn-primary text-xs px-3 py-1.5"
              >
                {loading ? '...' : '✓ Accept Request'}
              </button>
            ) : (
              <span className="tag-gray text-xs py-1.5">⏳ Request sent</span>
            )
          ) : (
            <button
              onClick={handleConnect}
              disabled={loading}
              className="btn-secondary text-xs px-3 py-1.5"
            >
              {loading ? '...' : '+ Connect'}
            </button>
          )}
          <button
            onClick={handleChat}
            disabled={connectionStatus !== 'exists'}
            title={connectionStatus !== 'exists' ? "You can only chat after they accept your connection request" : "Send message"}
            className={`btn-primary text-xs px-3 py-1.5 ${connectionStatus !== 'exists' ? 'opacity-40 cursor-not-allowed bg-none border border-cinema-border hover:opacity-40 active:scale-100' : ''}`}
          >
            💬 Chat
          </button>
        </div>
      </div>
    </div>
  );
}
