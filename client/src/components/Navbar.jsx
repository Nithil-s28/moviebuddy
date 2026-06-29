import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';

function getInitials(name = '') {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const { unreadCount } = useSocket();

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  const navLinks = [
    { path: '/', label: '🎬 Movies' },
    { path: '/chat', label: '💬 Chats' },
    { path: '/inbox', label: '📥 Inbox' },
    { path: '/profile', label: '👤 Profile' },
  ];

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <nav className="sticky top-0 z-50 glass border-b border-cinema-border/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <span className="text-2xl">🎥</span>
            <span className="text-xl font-bold text-cinema-text group-hover:text-cinema-orange transition-colors">
              Cinema<span className="text-cinema-orange">Buddy</span>
            </span>
          </Link>

          {/* Nav links — desktop */}
          {user && (
            <div className="hidden sm:flex items-center gap-1">
              {navLinks.map(({ path, label }) => (
                <Link
                  key={path}
                  to={path}
                  className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive(path)
                      ? 'bg-cinema-orange/20 text-cinema-orange'
                      : 'text-cinema-muted hover:text-cinema-text hover:bg-cinema-card'
                  }`}
                >
                  {label}
                  {path === '/inbox' && unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center font-bold">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}

          {/* Right side */}
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Link to="/profile" className="relative flex items-center gap-2 group">
                  <div className="avatar w-9 h-9 text-sm">
                    {getInitials(user.name)}
                  </div>
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center font-bold">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                  <span className="hidden sm:block text-sm text-cinema-muted group-hover:text-cinema-text transition-colors">
                    {user.name?.split(' ')[0]}
                  </span>
                </Link>
                <button onClick={handleLogout} className="btn-ghost text-sm">
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="btn-ghost text-sm">Sign in</Link>
                <Link to="/register" className="btn-primary text-sm px-4 py-2">Join</Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile nav */}
        {user && (
          <div className="sm:hidden flex gap-1 pb-2">
            {navLinks.map(({ path, label }) => (
              <Link
                key={path}
                to={path}
                className={`relative flex-1 text-center px-2 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                  isActive(path)
                    ? 'bg-cinema-orange/20 text-cinema-orange'
                    : 'text-cinema-muted hover:text-cinema-text hover:bg-cinema-card'
                }`}
              >
                {label}
                {path === '/inbox' && unreadCount > 0 && (
                  <span className="absolute -top-1 right-1 w-3.5 h-3.5 rounded-full bg-red-500 text-white text-[9px] flex items-center justify-center font-bold">
                    {unreadCount}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
