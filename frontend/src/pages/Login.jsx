import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../lib/apiClient';
import { markAuthenticated } from '../lib/authState';
import LiquidGlassPanel from '../components/LiquidGlassPanel';
import RippleButton from '../components/RippleButton';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/api/auth/login', { email, password });
      const user = res.data.user;
      markAuthenticated();
      if (user.role === 'student') navigate('/student-dashboard');
      else if (user.role === 'interviewer') navigate('/interviewer-dashboard');
      else if (user.role === 'admin') navigate('/admin');
      else navigate('/');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Login failed'));
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <LiquidGlassPanel className="p-8">
          <h2 className="text-2xl font-bold text-center text-slate-900 mb-6">Welcome Back</h2>
          {error && <div className="bg-rose-50 text-rose-700 p-3 rounded mb-4 text-sm">{error}</div>}
          <form onSubmit={handleLogin} className="space-y-4">
            <input type="email" required className="glass-input" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" />
            <input type="password" required className="glass-input" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" />
            <RippleButton type="submit" className="w-full py-2 rounded-xl bg-sky-600 text-white">Sign In</RippleButton>
          </form>
          <p className="mt-4 text-center text-sm text-slate-700">
            Don't have an account? <Link to="/register" className="text-sky-700">Register</Link>
          </p>
        </LiquidGlassPanel>
      </div>
    </div>
  );
}
