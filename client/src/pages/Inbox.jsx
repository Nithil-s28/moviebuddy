import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useSocket } from '../hooks/useSocket';

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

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

export default function Inbox() {
  const navigate = useNavigate();
  const { fetchUnreadCount } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loadingNotifs, setLoadingNotifs] = useState(true);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [activeTab, setActiveTab] = useState('notifications');

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.get('/api/notifications');
      setNotifications(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingNotifs(false);
    }
  }, []);

  const fetchPendingRequests = useCallback(async () => {
    try {
      const res = await api.get('/api/connections/pending');
      setPendingRequests(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    fetchPendingRequests();
  }, [fetchNotifications, fetchPendingRequests]);

  const handleMarkAsRead = async (id, extraData, type) => {
    try {
      await api.patch(`/api/notifications/${id}/read`);
      // Update local state
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      fetchUnreadCount();

      // Navigate based on type
      if (type === 'message' && extraData?.conversation_id) {
        navigate(`/chat/${extraData.conversation_id}`);
      } else if (type === 'request_accepted') {
        navigate('/chat');
      } else if (type === 'broadcast' && extraData?.movie_id) {
        navigate(`/movie/${extraData.movie_id}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/api/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      fetchUnreadCount();
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.patch('/api/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      fetchUnreadCount();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAcceptRequest = async (requestId, notifId) => {
    try {
      await api.patch(`/api/connections/request/${requestId}`, {
        status: 'accepted',
      });
      // Remove request from pending list
      setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));

      // Refresh notifications as accepting request updates the database request notification
      fetchNotifications();
      fetchUnreadCount();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRejectRequest = async (requestId) => {
    try {
      await api.patch(`/api/connections/request/${requestId}`, {
        status: 'rejected',
      });
      setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
      fetchNotifications();
      fetchUnreadCount();
    } catch (err) {
      console.error(err);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'request':
        return '🤝';
      case 'request_accepted':
        return '🎉';
      case 'broadcast':
        return '📢';
      default:
        return '💬';
    }
  };

  const unreadNotifications = notifications.filter((n) => !n.is_read);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 animate-fade-in">
        <div>
          <h1 className="section-heading text-3xl font-bold text-cinema-text">📥 Inbox</h1>
          <p className="section-sub mt-1">Manage connection requests and view message alerts</p>
        </div>
        {activeTab === 'notifications' && unreadNotifications.length > 0 && (
          <button
            onClick={handleMarkAllAsRead}
            className="btn-ghost text-xs text-cinema-orange hover:text-cinema-orange-light font-medium"
          >
            ✓ Mark all read
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-cinema-border">
        <button
          onClick={() => setActiveTab('notifications')}
          className={`px-5 py-3 font-medium text-sm capitalize transition-all duration-200 border-b-2 -mb-px ${
            activeTab === 'notifications'
              ? 'border-cinema-orange text-cinema-orange'
              : 'border-transparent text-cinema-muted hover:text-cinema-text'
          }`}
        >
          Notifications {unreadNotifications.length > 0 && `(${unreadNotifications.length})`}
        </button>
        <button
          onClick={() => setActiveTab('requests')}
          className={`px-5 py-3 font-medium text-sm capitalize transition-all duration-200 border-b-2 -mb-px ${
            activeTab === 'requests'
              ? 'border-cinema-orange text-cinema-orange'
              : 'border-transparent text-cinema-muted hover:text-cinema-text'
          }`}
        >
          Connection Requests {pendingRequests.length > 0 && `(${pendingRequests.length})`}
        </button>
      </div>

      {/* Notifications tab */}
      {activeTab === 'notifications' && (
        <div className="space-y-3 animate-fade-in">
          {loadingNotifs ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card p-4 flex items-center gap-4">
                <div className="skeleton w-10 h-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-4 w-1/3 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                </div>
              </div>
            ))
          ) : notifications.length === 0 ? (
            <div className="card p-8 text-center bg-cinema-card/50">
              <span className="text-5xl block mb-3">🔔</span>
              <p className="text-cinema-muted text-sm">Your notifications feed is empty</p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => handleMarkAsRead(n.id, n.extra_data, n.type)}
                className={`card p-4 flex items-center gap-4 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-cinema-orange/20 ${
                  !n.is_read ? 'border-l-4 border-l-cinema-orange bg-cinema-orange/5' : 'opacity-80'
                }`}
              >
                <div className="text-2xl flex-shrink-0">{getNotificationIcon(n.type)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`font-semibold text-cinema-text text-sm truncate ${!n.is_read ? 'font-bold' : ''}`}>
                      {n.title}
                    </p>
                    <span className="text-cinema-subtle text-[10px] whitespace-nowrap">{timeAgo(n.created_at)}</span>
                  </div>
                  <p className="text-cinema-muted text-xs truncate mt-0.5">{n.content}</p>
                </div>
                <button
                  onClick={(e) => handleDelete(n.id, e)}
                  title="Delete notification"
                  className="text-cinema-subtle hover:text-red-400 font-bold text-xs p-1 flex-shrink-0"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Requests tab */}
      {activeTab === 'requests' && (
        <div className="space-y-3 animate-fade-in">
          {loadingRequests ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card p-4 flex items-center gap-4">
                <div className="skeleton w-12 h-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-4 w-1/3 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                </div>
              </div>
            ))
          ) : pendingRequests.length === 0 ? (
            <div className="card p-8 text-center bg-cinema-card/50">
              <span className="text-5xl block mb-3">🤝</span>
              <p className="text-cinema-muted text-sm">No incoming connection requests</p>
            </div>
          ) : (
            pendingRequests.map((req) => (
              <div key={req.id} className="card p-4 flex items-center gap-4 animate-fade-in">
                <div className={`avatar w-12 h-12 text-base flex-shrink-0 bg-gradient-to-br ${getAvatarColor(req.name)}`}>
                  {getInitials(req.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-cinema-text">{req.name}</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {req.age && <span className="tag-gray text-xs">{req.age} yrs</span>}
                    {req.gender && <span className="tag-gray text-xs">{req.gender}</span>}
                    {req.city && <span className="tag-orange text-xs">📍 {req.city}</span>}
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleRejectRequest(req.id)}
                    className="btn-ghost text-xs px-3 py-1.5 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                  >
                    ✕
                  </button>
                  <button
                    onClick={() => handleAcceptRequest(req.id)}
                    className="btn-primary text-xs px-3 py-1.5"
                  >
                    ✓ Accept
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
