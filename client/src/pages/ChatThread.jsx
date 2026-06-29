import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';

function getInitials(name = '') {
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

function formatTime(dateStr) {
  return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString();
}

function formatLastSeen(dateStr) {
  if (!dateStr) return 'Offline';
  const date = new Date(dateStr);
  const now = new Date();
  
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();
  
  if (isToday) {
    return `Last online today at ${timeStr}`;
  } else if (isYesterday) {
    return `Last online yesterday at ${timeStr}`;
  } else {
    const dateOptions = { month: 'short', day: 'numeric' };
    if (date.getFullYear() !== now.getFullYear()) {
      dateOptions.year = 'numeric';
    }
    const dateStrFormatted = date.toLocaleDateString([], dateOptions);
    return `Last online ${dateStrFormatted} at ${timeStr}`;
  }
}

export default function ChatThread() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { joinRoom, leaveRoom, sendMessage, onMessage, socket } = useSocket();

  const [messages, setMessages] = useState([]);
  const [conv, setConv] = useState(null);
  const [members, setMembers] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [showMembers, setShowMembers] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const bottomRef = useRef(null);
  const convId = parseInt(id);

  // Load conversation info and message history
  useEffect(() => {
    const init = async () => {
      try {
        const [msgsRes, convsRes, membersRes] = await Promise.all([
          api.get(`/api/chat/conversations/${id}/messages`),
          api.get('/api/chat/conversations'),
          api.get(`/api/chat/conversations/${id}/members`),
        ]);
        setMessages(msgsRes.data);
        const found = convsRes.data.find((c) => c.id === convId);
        setConv(found || null);
        setMembers(membersRes.data);
      } catch (err) {
        console.error('ChatThread init error:', err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [id, convId]);

  // Socket room management
  useEffect(() => {
    joinRoom(convId);
    return () => leaveRoom(convId);
  }, [convId, joinRoom, leaveRoom]);

  // Listen for new messages
  useEffect(() => {
    const unsub = onMessage((msg) => {
      if (msg.conversation_id === convId) {
        setMessages((prev) => {
          // Prevent duplicates
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      }
    });
    return unsub;
  }, [convId, onMessage]);

  // Listen for real-time conversation deletion (e.g. if other user deletes or blocks)
  useEffect(() => {
    if (!socket) return;
    const handleDeleted = (data) => {
      if (data.conversationId === convId) {
        alert('This conversation has been deleted.');
        navigate('/chat');
      }
    };
    socket.on('conversationDeleted', handleDeleted);
    return () => {
      socket.off('conversationDeleted', handleDeleted);
    };
  }, [socket, convId, navigate]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage(convId, input.trim());
    setInput('');
  };

  const handleDeleteConversation = async () => {
    setShowMenu(false);
    if (!window.confirm('Are you sure you want to delete this conversation? This will delete all messages for all members.')) return;
    try {
      await api.delete(`/api/chat/conversations/${convId}`);
      navigate('/chat');
    } catch (err) {
      console.error('Delete conversation error:', err);
      alert(err.response?.data?.error || 'Failed to delete conversation');
    }
  };

  const handleBlockUser = async () => {
    setShowMenu(false);
    const other = members.find((m) => m.id !== user?.id);
    if (!other) return;
    if (!window.confirm(`Are you sure you want to block ${other.name}? You will no longer be connected, and this chat will be deleted.`)) return;
    try {
      await api.post('/api/connections/block', { userId: other.id });
      navigate('/chat');
    } catch (err) {
      console.error('Block user error:', err);
      alert(err.response?.data?.error || 'Failed to block user');
    }
  };

  // Group messages by date
  const grouped = messages.reduce((acc, msg) => {
    const date = formatDate(msg.created_at);
    if (!acc[date]) acc[date] = [];
    acc[date].push(msg);
    return acc;
  }, {});

  const otherMember = members.find((m) => m.id !== user?.id);
  const convTitle = conv?.title || (conv?.type === 'group' ? 'Group Chat' : otherMember?.name || 'Chat');

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 flex flex-col h-[calc(100vh-5rem)]">
      {/* Header */}
      <div className="glass rounded-2xl px-4 py-3 mb-4 flex items-center gap-3 relative">
        <button onClick={() => navigate('/chat')} className="btn-ghost p-2 -ml-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div className="relative flex-shrink-0">
          <div className={`avatar w-10 h-10 text-sm ${
            conv?.type === 'group'
              ? 'bg-gradient-to-br from-purple-500 to-indigo-600'
              : 'bg-gradient-to-br from-cinema-orange to-red-600'
          }`}>
            {conv?.type === 'group' ? '👥' : getInitials(convTitle)}
          </div>
          {conv?.type === 'dm' && otherMember?.is_online && (
            <span className="absolute bottom-0 right-0 block h-3 w-3 rounded-full bg-green-500 border-2 border-cinema-card ring-0" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-cinema-text text-sm truncate">{convTitle}</h2>
          <p className="text-cinema-muted text-xs flex items-center gap-1.5 mt-0.5">
            {conv?.type === 'group' ? (
              `${members.length} members`
            ) : otherMember ? (
              otherMember.is_online ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-green-500 inline-block animate-pulse" />
                  <span className="text-green-400 font-medium">Online</span>
                </>
              ) : (
                formatLastSeen(otherMember.last_seen)
              )
            ) : (
              'Direct Message'
            )}
          </p>
        </div>

        {/* Options Dropdown Menu */}
        <div className="relative">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="btn-ghost p-2 rounded-xl text-cinema-subtle hover:text-cinema-text"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 17v.01T12 12" />
            </svg>
          </button>

          {showMenu && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl bg-cinema-card border border-cinema-border shadow-2xl py-1 z-50 animate-slide-up">
              {conv?.type === 'group' && (
                <button
                  onClick={() => {
                    setShowMembers(!showMembers);
                    setShowMenu(false);
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-cinema-text hover:bg-cinema-bg flex items-center gap-2"
                >
                  👥 {showMembers ? 'Hide Members' : 'Show Members'}
                </button>
              )}

              {conv?.type === 'dm' && otherMember && (
                <button
                  onClick={handleBlockUser}
                  className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 flex items-center gap-2"
                >
                  🚫 Block Buddy
                </button>
              )}

              <button
                onClick={handleDeleteConversation}
                className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 flex items-center gap-2 border-t border-cinema-border"
              >
                🗑️ Delete Chat
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Members panel */}
      {showMembers && (
        <div className="card p-4 mb-4 animate-slide-up">
          <h3 className="text-sm font-semibold text-cinema-muted mb-3">Group Members</h3>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-2 bg-cinema-bg rounded-lg px-3 py-1.5">
                <div className="avatar w-6 h-6 text-xs">{getInitials(m.name)}</div>
                <span className="text-cinema-text text-sm">{m.name}</span>
                {m.id === user?.id && <span className="text-cinema-orange text-xs">(you)</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-cinema-muted animate-pulse-soft">Loading messages...</div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <span className="text-5xl">👋</span>
            <p className="text-cinema-muted">No messages yet. Say hello!</p>
          </div>
        ) : (
          Object.entries(grouped).map(([date, msgs]) => (
            <div key={date}>
              {/* Date separator */}
              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px bg-cinema-border" />
                <span className="text-cinema-subtle text-xs font-medium">{date}</span>
                <div className="flex-1 h-px bg-cinema-border" />
              </div>

              {/* Messages */}
              <div className="space-y-3">
                {msgs.map((msg) => {
                  const isMine = msg.sender_id === user?.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2 items-end animate-fade-in ${isMine ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      {!isMine && (
                        <div className="avatar w-7 h-7 text-xs flex-shrink-0 mb-1">
                          {getInitials(msg.sender_name)}
                        </div>
                      )}
                      <div className={`flex flex-col gap-1 max-w-[70%] ${isMine ? 'items-end' : 'items-start'}`}>
                        {!isMine && (
                          <span className="text-cinema-muted text-xs px-1">{msg.sender_name}</span>
                        )}
                        <div className={isMine ? 'bubble-sent' : 'bubble-received'}>
                          <p className="text-sm leading-relaxed">{msg.content}</p>
                        </div>
                        <span className="text-cinema-subtle text-xs px-1">
                          {formatTime(msg.created_at)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="mt-4 flex gap-2 items-center">
        <input
          id="chat-input"
          type="text"
          placeholder="Type a message..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 rounded-xl"
          autoComplete="off"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="btn-primary px-5 py-3 flex-shrink-0 disabled:opacity-40"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </form>
    </div>
  );
}
