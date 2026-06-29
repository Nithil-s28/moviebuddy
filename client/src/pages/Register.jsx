import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    age: '',
    gender: '',
    city: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/api/auth/register', {
        ...form,
        age: form.age ? parseInt(form.age) : undefined,
      });
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-cinema-orange/5 blur-3xl" />
      </div>

      <div className="w-full max-w-md animate-slide-up">
        <div className="text-center mb-8">
          <span className="text-5xl">🎥</span>
          <h1 className="text-3xl font-bold mt-3 text-cinema-text">
            Cinema<span className="text-cinema-orange">Buddy</span>
          </h1>
          <p className="text-cinema-muted mt-2">Join the movie community</p>
        </div>

        <div className="glass rounded-2xl p-8">
          <h2 className="text-xl font-semibold mb-6 text-cinema-text">Create your account</h2>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl px-4 py-3 mb-4 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-cinema-muted text-sm mb-1.5 block">Full name *</label>
              <input id="reg-name" type="text" placeholder="John Doe" value={form.name} onChange={set('name')} required />
            </div>
            <div>
              <label className="text-cinema-muted text-sm mb-1.5 block">Email address *</label>
              <input id="reg-email" type="email" placeholder="you@example.com" value={form.email} onChange={set('email')} required />
            </div>
            <div>
              <label className="text-cinema-muted text-sm mb-1.5 block">Password *</label>
              <input id="reg-password" type="password" placeholder="Min. 6 characters" value={form.password} onChange={set('password')} required minLength={6} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-cinema-muted text-sm mb-1.5 block">Age</label>
                <input id="reg-age" type="number" placeholder="25" min={13} max={99} value={form.age} onChange={set('age')} />
              </div>
              <div>
                <label className="text-cinema-muted text-sm mb-1.5 block">Gender</label>
                <select id="reg-gender" value={form.gender} onChange={set('gender')}>
                  <option value="">Select</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-cinema-muted text-sm mb-1.5 block">City</label>
              <input id="reg-city" type="text" placeholder="Mumbai" value={form.city} onChange={set('city')} />
            </div>

            <button
              id="reg-submit"
              type="submit"
              disabled={loading}
              className="btn-primary w-full mt-2"
            >
              {loading ? 'Creating account...' : 'Join CinemaBuddy 🎬'}
            </button>
          </form>

          <p className="text-center text-cinema-muted text-sm mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-cinema-orange hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
