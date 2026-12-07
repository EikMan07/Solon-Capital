import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../hooks/usePreferences';
import { rutaInicioPorRol } from '../utils/formatters';
import AccesoMonolitoLayout from '../components/AccesoMonolitoLayout';
import { notificarEstadoBoveda } from '../components/BovedaSolonCanvas';

export default function LoginPage() {
  const { iniciarSesion, autenticado, usuario, mensajeSesion } = useAuth();
  const { t } = usePreferences();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (autenticado && usuario) {
      navigate(rutaInicioPorRol(usuario.rol), { replace: true });
    }
  }, [autenticado, usuario, navigate]);

  useEffect(() => {
    notificarEstadoBoveda({ mode: 'auth', vaultLocked: false });
    return () => {
      notificarEstadoBoveda({ mode: 'default', vaultLocked: false });
    };
  }, []);

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const usuarioLogueado = await iniciarSesion({ email, password });
      navigate(rutaInicioPorRol(usuarioLogueado.rol), { replace: true });
    } catch (err) {
      setError(err?.mensaje || t('login.errorCredenciales'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AccesoMonolitoLayout
      modo="login"
      titulo={t('login.titulo')}
      subtitulo={t('login.subtitulo')}
      maxWidth="450px"
    >
      {mensajeSesion && (
        <div className="alert alert-warning" style={{ marginBottom: '0.9rem' }}>
          {mensajeSesion}
        </div>
      )}

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '0.9rem' }}>
          {error}
        </div>
      )}

      <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
        <div className="field">
          <label className="field-label" htmlFor="login-email">
            {t('login.correoLabel')}
          </label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <Mail size={16} />
            </span>
            <input
              id="login-email"
              type="email"
              className="input input-with-icon"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder={t('login.correoPlaceholder')}
              required
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="login-password">
            {t('login.passwordLabel')}
          </label>
          <div className="password-field-wrap input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <Lock size={16} />
            </span>
            <input
              id="login-password"
              type={mostrarPassword ? 'text' : 'password'}
              className="input input-with-icon"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => notificarEstadoBoveda({ mode: 'auth', vaultLocked: true })}
              onBlur={() => notificarEstadoBoveda({ mode: 'auth', vaultLocked: false })}
              autoComplete="current-password"
              placeholder={t('login.passwordPlaceholder')}
              required
            />
            <button
              type="button"
              className="password-toggle-btn"
              onClick={() => setMostrarPassword((v) => !v)}
              aria-label={mostrarPassword ? t('login.ocultarPassword') : t('login.mostrarPassword')}
            >
              {mostrarPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={enviando}>
          {enviando ? t('login.verificando') : t('login.btnIngresar')}
        </button>
      </form>

      <p style={{ marginTop: '1rem', marginBottom: 0, textAlign: 'center', fontSize: '0.85rem', color: 'var(--mu)' }}>
        {t('login.sinCuentaPregunta')} <Link to="/registro">{t('login.crearCuentaLink')}</Link>
      </p>
    </AccesoMonolitoLayout>
  );
}
