import { useRef, useState } from 'react';
import { Mail, Lock, Loader2, AlertCircle, Leaf, Building2, ShoppingCart, CheckSquare, DollarSign, Shield, Headphones, Wrench, ArrowRight , Home , KeyRound , Scale , PieChart } from 'lucide-react';
import { useAuth, DEMO_MODE } from '../lib/AuthContext';
import { MOCK_USERS } from '../data/mockData';
import type { UserRole } from '../types';

const ROLE_DEMOS: { role: UserRole; label: string; desc: string; icon: React.ReactNode }[] = [
  { role: 'facility_manager', label: 'Facility Manager', desc: 'Site operations & requests', icon: <Building2 size={15} /> },
  { role: 'procurement', label: 'Procurement', desc: 'Vendor & PO management', icon: <ShoppingCart size={15} /> },
  { role: 'supervisor', label: 'Supervisor', desc: 'Approvals & governance', icon: <CheckSquare size={15} /> },
  { role: 'finance', label: 'Finance', desc: 'Payments & treasury', icon: <DollarSign size={15} /> },
  { role: 'admin', label: 'System Admin', desc: 'Full system access', icon: <Shield size={15} /> },
  { role: 'ict_admin', label: 'ICT Admin', desc: 'Support & system health', icon: <Headphones size={15} /> },
  { role: 'technician', label: 'Technician', desc: 'Tasks & job completion', icon: <Wrench size={15} /> },
  { role: 'tenant', label: 'Tenant', desc: 'Report faults & track requests', icon: <Home size={15} /> },
  { role: 'landlord', label: 'Landlord', desc: 'Building financials & pack', icon: <KeyRound size={15} /> },
  { role: 'legal', label: 'Legal', desc: 'Leases & insurance register', icon: <Scale size={15} /> },
  { role: 'md', label: 'Managing Director', desc: 'Portfolio P&L & occupancy', icon: <PieChart size={15} /> },
];

export default function Login() {
  const { login: supabaseLogin, resetPassword, demoLogin } = useAuth();

  const [mode, setMode] = useState<'email' | 'demo'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const cardRef = useRef<HTMLDivElement>(null);

  const onTilt = (e: React.PointerEvent) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-py * 5).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(px * 7).toFixed(2)}deg`);
  };
  const resetTilt = () => {
    cardRef.current?.style.setProperty('--rx', '0deg');
    cardRef.current?.style.setProperty('--ry', '0deg');
  };

  const handleResetPassword = async () => {
    setError('');
    setNotice('');
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    try {
      await resetPassword(email.trim());
      setNotice('Password reset email sent. Check your inbox.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email');
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await supabaseLogin(email, password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const brandPanel = (
    <div className="order-2 md:order-none relative z-10 flex w-full md:w-auto md:max-w-xl lg:max-w-2xl flex-col justify-end md:justify-between gap-8 p-7 md:py-14 md:px-0 lg:py-16">
      <div className="hidden md:flex items-center gap-3 gh-enter">
        <img src="/glasshouse-mark.svg" alt="" className="w-10 h-10 gh-logo-halo" />
        <div>
          <div className="font-display text-white font-semibold text-[17px] leading-tight tracking-tight">Glasshouse</div>
          <div className="text-[10px] font-medium tracking-[.22em] uppercase" style={{ color: '#6EE7B7' }}>Works Management</div>
        </div>
      </div>

      <div className="gh-enter d1">
        <p className="text-[11px] font-bold tracking-[.26em] uppercase mb-4" style={{ color: '#34D399' }}>Multi-site facilities operations</p>
        <h2 className="font-display text-white font-semibold leading-[1.03] mb-5" style={{ fontSize: 'clamp(2.1rem, 4.6vw, 4.2rem)', letterSpacing: '-.015em' }}>
          Every facility,<br />
          <em className="font-light italic" style={{ color: '#A7F3D0' }}>in clear view.</em>
        </h2>
        <p className="text-sm md:text-[15px] leading-relaxed max-w-md" style={{ color: 'rgba(226,244,236,.60)' }}>
          Requests, faults, preventive maintenance, vendors and budgets for all your sites — one transparent workspace.
        </p>
        <div className="mt-7 flex flex-wrap gap-2">
          {['Faults & requests', 'Work orders', 'PPM & SLAs', 'Budgets'].map(f => (
            <span key={f} className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-full"
              style={{ color: 'rgba(226,244,236,.78)', background: 'rgba(160,255,210,.07)', border: '1px solid rgba(140,240,190,.18)', backdropFilter: 'blur(6px)' }}>
              <Leaf size={10} style={{ color: '#6EE7B7' }} />{f}
            </span>
          ))}
        </div>
      </div>

      <p className="text-xs gh-enter d3" style={{ color: 'rgba(226,244,236,.35)' }}>Glasshouse Works Management · Facilities, clearly run.</p>
    </div>
  );

  return (
    <div className="auth-login min-h-dvh flex flex-col md:flex-row md:items-stretch md:justify-center md:gap-10 lg:gap-16 xl:gap-24">
      {/* greenhouse light scene */}
      <div className="gh-scene" aria-hidden="true">
        <div className="gh-aurora a1" /><div className="gh-aurora a2" /><div className="gh-aurora a3" />
        <div className="gh-beam b1" /><div className="gh-beam b2" />
        <div className="gh-pane p1" /><div className="gh-pane p2" /><div className="gh-pane p3" /><div className="gh-pane p4" />
        <div className="gh-dust"><i /><i /><i /><i /><i /><i /></div>
        <div className="gh-grain" />
      </div>

      {brandPanel}

      <div className="login-form-panel order-1 md:order-none relative z-10 flex w-full md:w-[440px] lg:w-[480px] shrink-0 items-center justify-center px-5 py-10 sm:p-8">
        <div ref={cardRef} onPointerMove={onTilt} onPointerLeave={resetTilt}
          className="gh-card w-full max-w-md p-7 sm:p-9 gh-enter d2">

          <div className="mb-7 flex items-center gap-3">
            <img src="/glasshouse-mark.svg" alt="Glasshouse" className="h-12 w-12 rounded-2xl shadow-lg" />
            <div>
              <div className="font-display text-slate-900 font-bold text-2xl tracking-tight leading-tight">Glasshouse</div>
              <div className="text-emerald-700 text-[10px] font-bold uppercase tracking-[.22em]">Works Management</div>
            </div>
          </div>

          <h1 className="font-display text-[22px] font-semibold text-slate-900 mb-1">Welcome back</h1>
          <p className="text-slate-500 text-sm mb-6">Sign in with your Glasshouse account.</p>

          {DEMO_MODE && (
            <div className="flex gap-1 p-1 mb-6 rounded-xl" style={{ background: 'rgba(15,118,84,.07)', border: '1px solid rgba(15,118,84,.12)' }}>
              {(['email', 'demo'] as const).map(m => (
                <button key={m} type="button" onClick={() => setMode(m)}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${mode === m ? 'bg-white shadow-sm text-emerald-800' : 'text-slate-500 hover:text-slate-700'}`}>
                  {m === 'email' ? 'Sign In' : 'Demo Access'}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 mb-5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <AlertCircle size={14} className="flex-shrink-0" />
              {error}
            </div>
          )}
          {notice && <div className="p-3 mb-5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">{notice}</div>}

          {DEMO_MODE && mode === 'demo' ? (
            <div className="space-y-2">
              <p className="text-xs text-slate-500 mb-3">Pick a role to explore with sample data — no password needed.</p>
              {ROLE_DEMOS.map(d => {
                const user = MOCK_USERS.find(u => u.role === d.role);
                return (
                  <button key={d.role} type="button" disabled={!user}
                    onClick={() => user && demoLogin(user)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-left transition-all hover:translate-x-0.5 disabled:opacity-50 group"
                    style={{ background: 'rgba(255,255,255,.75)', border: '1px solid rgba(15,118,84,.14)', boxShadow: '0 1px 3px rgba(12,43,29,.05)' }}>
                    <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: 'rgba(16,185,129,.12)', color: '#0B8A60', border: '1px solid rgba(16,185,129,.2)' }}>
                      {d.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-800 leading-tight">{d.label}</span>
                      <span className="block text-[11px] text-slate-500 truncate">{d.desc}</span>
                    </span>
                    <ArrowRight size={13} className="text-slate-300 group-hover:text-emerald-600 transition-colors" />
                  </button>
                );
              })}
            </div>
          ) : (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email" required value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full pl-9 pr-4 py-2.5 text-base md:text-sm border border-emerald-900/10 rounded-xl bg-white/90 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent shadow-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="password" required value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-4 py-2.5 text-base md:text-sm border border-emerald-900/10 rounded-xl bg-white/90 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent shadow-sm"
                />
              </div>
            </div>
            <div className="flex justify-end"><button type="button" onClick={handleResetPassword} className="text-xs font-medium hover:underline" style={{ color: '#0B8A60' }}>Forgot password?</button></div>
            <button type="submit" disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 text-white text-sm font-semibold rounded-xl transition-all disabled:opacity-60 hover:brightness-105 active:scale-[.99]"
              style={{ background: 'linear-gradient(135deg, #10B981, #0B7A55)', boxShadow: '0 8px 24px -8px rgba(14,159,110,.55)' }}>
              {loading && <Loader2 size={14} className="animate-spin" />}
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
