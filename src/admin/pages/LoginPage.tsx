import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api, session } from '../../api/client';
import { play } from '../../shared/sound';
import { Field } from '../ui';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session.token) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { access_token } = await api.login(email, password);
      session.set(access_token);
      localStorage.setItem('cms.owner', '1'); // el blog no cuenta tus propias visitas
      play('success');
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true });
    } catch (err) {
      play('error');
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-bg" aria-hidden="true" />
      <form className="login-card" onSubmit={submit}>
        <p className="login-kicker">Take your heart · Toma el control</p>
        <h1 className="login-title">CXRLOSMP <span>CMS</span></h1>
        <p className="login-text">Administra tu landing, tu blog y tus negocios y proyectos.</p>
        <Field label="Correo">
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Contraseña">
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn btn--primary login-btn" type="submit" disabled={busy} onMouseEnter={() => play('hover')}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
