import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../hooks/useAuth';
import ConversationList from '../components/ConversationList';

export default function Chat() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await api.get('/api/chat/conversations');
        setConversations(res.data);
      } catch (err) {
        console.error('Fetch conversations error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!groupTitle.trim()) return;
    setCreating(true);
    try {
      const res = await api.post('/api/chat/conversations', {
        type: 'group',
        title: groupTitle.trim(),
      });
      setShowNewGroup(false);
      setGroupTitle('');
      navigate(`/chat/${res.data.id}`);
    } catch (err) {
      console.error('Create group error:', err);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="section-heading">💬 Messages</h1>
          <p className="section-sub">Your conversations with movie buddies</p>
        </div>
        <button
          onClick={() => setShowNewGroup(!showNewGroup)}
          className="btn-secondary text-sm px-4 py-2"
        >
          + New Group
        </button>
      </div>

      {/* New group form */}
      {showNewGroup && (
        <div className="card p-4 mb-5 animate-slide-up">
          <h3 className="font-semibold text-cinema-text mb-3">Create Group Chat</h3>
          <form onSubmit={handleCreateGroup} className="flex gap-2">
            <input
              id="group-title-input"
              type="text"
              placeholder="e.g. Mortal Kombat fans 🥊"
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              className="flex-1"
            />
            <button type="submit" disabled={creating} className="btn-primary px-4 py-2 text-sm">
              {creating ? '...' : 'Create'}
            </button>
          </form>
        </div>
      )}

      {/* Conversations */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="card p-4 flex items-center gap-3">
              <div className="skeleton w-12 h-12 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-1/3 rounded" />
                <div className="skeleton h-3 w-2/3 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ConversationList conversations={conversations} currentUserId={user?.id} />
      )}
    </div>
  );
}
