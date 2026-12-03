import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { rutaInicioPorRol } from '../utils/formatters';
import AccesoMonolitoLayout from '../components/AccesoMonolitoLayout';
import { notificarEstadoBoveda } from '../components/BovedaSolonCanvas';

export default function LoginPage() {
  const { iniciarSesion, autenticado, usuario, mensajeSesion } = useAuth();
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
      setError(err?.mensaje || 'No fue posible iniciar sesión con esas credenciales.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AccesoMonolitoLayout
      modo="login"
      titulo="Iniciar sesión"
      subtitulo="Acceda con su correo y contraseña a su espacio financiero privado."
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
            Correo electrónico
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
              placeholder="Ej. nombre.ejemplo@correo.test"
              required
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="login-password">
            Contraseña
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
              placeholder="Ingrese su contraseña"
              required
            />
            <button
              type="button"
              className="password-toggle-btn"
              onClick={() => setMostrarPassword((v) => !v)}
              aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {mostrarPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={enviando}>
          {enviando ? 'Verificando acceso...' : 'Ingresar a Solón Capital'}
        </button>
      </form>

      <p style={{ marginTop: '1rem', marginBottom: 0, textAlign: 'center', fontSize: '0.85rem', color: 'var(--mu)' }}>
        ¿Aún no tiene cuenta? <Link to="/registro">Crear cuenta gratuita</Link>
      </p>
    </AccesoMonolitoLayout>
  );
}
