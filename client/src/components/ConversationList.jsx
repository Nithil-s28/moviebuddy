import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

function getInitials(name = '') {
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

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

// Fetch members for DM conversations so we can show the other person's name and online status
function useDMTitles(conversations, currentUserId) {
  const [dmInfo, setDmInfo] = useState({});

  useEffect(() => {
    const dmConvs = conversations.filter(
      (c) => c.type === 'dm' && !c.title
    );
    if (!dmConvs.length) return;

    Promise.all(
      dmConvs.map((conv) =>
        api
          .get(`/api/chat/conversations/${conv.id}/members`)
          .then((res) => {
            const other = res.data.find((m) => m.id !== currentUserId);
            return {
              id: conv.id,
              name: other?.name || 'Direct Message',
              is_online: other?.is_online || false,
              last_seen: other?.last_seen || null,
            };
          })
          .catch(() => ({
            id: conv.id,
            name: 'Direct Message',
            is_online: false,
            last_seen: null,
          }))
      )
    ).then((results) => {
      const map = {};
      results.forEach(({ id, name, is_online, last_seen }) => {
        map[id] = { name, is_online, last_seen };
      });
      setDmInfo(map);
    });
  }, [conversations, currentUserId]);

  return dmInfo;
}

export default function ConversationList({ conversations, currentUserId }) {
  const navigate = useNavigate();
  const dmInfo = useDMTitles(conversations, currentUserId);

  if (!conversations.length) {
    return (
      <div className="text-center py-12">
        <span className="text-5xl block mb-3">💬</span>
        <p className="text-cinema-muted">No conversations yet</p>
        <p className="text-cinema-subtle text-sm mt-1">
          Find a movie buddy and start chatting!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {conversations.map((conv) => {
        const info = dmInfo[conv.id] || {};
        const displayName =
          conv.type === 'group'
            ? (conv.title || 'Group Chat')
            : (info.name || conv.title || 'Direct Message');

        const isOnline = conv.type === 'dm' && info.is_online;

        return (
          <div
            key={conv.id}
            onClick={() => navigate(`/chat/${conv.id}`)}
            className="card p-4 flex items-center gap-3 cursor-pointer hover:border-cinema-orange/40 hover:-translate-y-0.5 transition-all duration-200 animate-fade-in"
          >
            {/* Avatar with relative wrapper for online badge */}
            <div className="relative flex-shrink-0">
              <div className={`avatar w-12 h-12 text-base ${
                conv.type === 'group'
                  ? 'bg-gradient-to-br from-purple-500 to-indigo-600'
                  : 'bg-gradient-to-br from-cinema-orange to-red-600'
              }`}>
                {conv.type === 'group' ? '👥' : getInitials(displayName)}
              </div>
              {isOnline && (
                <span className="absolute bottom-0 right-0 block h-3.5 w-3.5 rounded-full bg-green-500 border-2 border-cinema-card ring-0" />
              )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-cinema-text text-sm truncate">
                  {displayName}
                </span>
                {conv.last_message_at && (
                  <span className="text-xs text-cinema-subtle flex-shrink-0">
                    {timeAgo(conv.last_message_at)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                {conv.type === 'group' && (
                  <span className="tag-gray text-xs">Group</span>
                )}
                {conv.movie_id && (
                  <span className="tag-orange text-xs">🎬 Movie chat</span>
                )}
                {conv.last_message ? (
                  <p className="text-cinema-muted text-xs truncate flex-1">
                    {conv.last_message}
                  </p>
                ) : (
                  <p className="text-cinema-subtle text-xs italic">No messages yet</p>
                )}
              </div>
            </div>

            <svg className="w-4 h-4 text-cinema-subtle flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        );
      })}
    </div>
  );
}
