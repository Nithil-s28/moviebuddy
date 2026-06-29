import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import api from '../api';
import { useAuth } from '../hooks/useAuth';

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const socketRef = useRef(null);
  const activeConversationIdRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);

  // Fetch initial notifications count
  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await api.get('/api/notifications');
      const unread = res.data.filter((n) => !n.is_read).length;
      setUnreadCount(unread);
    } catch (err) {
      console.error('Fetch notification count error:', err);
    }
  }, []);

  // Connect socket
  useEffect(() => {
    const token = localStorage.getItem('cb_token');
    if (!token || !user) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnected(false);
      return;
    }

    socketRef.current = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketRef.current.on('connect', () => {
      setConnected(true);
      fetchUnreadCount();
    });

    socketRef.current.on('disconnect', () => {
      setConnected(false);
    });

    // Listen for new notifications
    socketRef.current.on('newNotification', (notif) => {
      // If user is currently inside the active chat thread for this message, ignore toast and mark as read on DB
      if (
        notif.type === 'message' &&
        notif.extra_data?.conversation_id === activeConversationIdRef.current
      ) {
        api.patch(`/api/notifications/${notif.id}/read`).catch(() => {});
        return;
      }

      // Increment unread count
      setUnreadCount((prev) => prev + 1);

      // Trigger toast alert
      const toastId = Date.now();
      setToasts((prev) => [...prev, { id: toastId, ...notif }]);

      // Auto-remove toast after 4 seconds
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toastId));
      }, 4000);
    });

    return () => {
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [user, fetchUnreadCount]);

  const joinRoom = useCallback((conversationId) => {
    activeConversationIdRef.current = conversationId;
    socketRef.current?.emit('joinRoom', conversationId);
  }, []);

  const leaveRoom = useCallback((conversationId) => {
    if (activeConversationIdRef.current === conversationId) {
      activeConversationIdRef.current = null;
    }
    socketRef.current?.emit('leaveRoom', conversationId);
  }, []);

  const sendMessage = useCallback((conversationId, content) => {
    socketRef.current?.emit('sendMessage', { conversationId, content });
  }, []);

  const onMessage = useCallback((handler) => {
    const socket = socketRef.current;
    socket?.on('newMessage', handler);
    return () => {
      socket?.off('newMessage', handler);
    };
  }, []);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const markAllAsRead = useCallback(async () => {
    try {
      await api.patch('/api/notifications/read-all');
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        connected,
        unreadCount,
        toasts,
        joinRoom,
        leaveRoom,
        sendMessage,
        onMessage,
        fetchUnreadCount,
        setUnreadCount,
        removeToast,
        markAllAsRead,
      }}
    >
      {children}

      {/* Global Slide-in Toast Overlay */}
      <div className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => {
          const icon =
            t.type === 'request' ? '🤝' :
            t.type === 'request_accepted' ? '🎉' :
            t.type === 'broadcast' ? '📢' : '💬';

          const handleToastClick = () => {
            removeToast(t.id);
            if (t.type === 'broadcast' && t.extra_data?.movie_id) {
              window.location.href = `/movie/${t.extra_data.movie_id}`;
            } else if (t.type === 'message' && t.extra_data?.conversation_id) {
              window.location.href = `/chat/${t.extra_data.conversation_id}`;
            } else if (t.type === 'request' || t.type === 'request_accepted') {
              window.location.href = '/inbox';
            }
          };

          return (
            <div
              key={t.id}
              onClick={handleToastClick}
              className="pointer-events-auto cursor-pointer animate-slide-up glass rounded-xl p-4 flex gap-3 shadow-2xl border border-cinema-orange/30 hover:border-cinema-orange/80 transition-all duration-200"
            >
              <span className="text-2xl flex-shrink-0">{icon}</span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-cinema-text text-sm">{t.title}</p>
                <p className="text-cinema-muted text-xs truncate mt-0.5">{t.content}</p>
                {t.type === 'broadcast' && (
                  <p className="text-cinema-orange text-[10px] mt-1 font-medium">Tap to see the movie →</p>
                )}
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeToast(t.id);
                }}
                className="text-cinema-subtle hover:text-cinema-text self-start text-xs font-bold px-1"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}
