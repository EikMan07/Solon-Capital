import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { rutaInicioPorRol } from '../utils/formatters';
import SolonLogo from '../components/SolonLogo';

export default function LoginPage() {
  const { iniciarSesion, autenticado, usuario, mensajeSesion } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (autenticado && usuario) {
      navigate(rutaInicioPorRol(usuario.rol), { replace: true });
    }
  }, [autenticado, usuario, navigate]);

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
    <div className="solon-container solon-page" style={{ display: 'flex', justifyContent: 'center' }}>
      <div className="surface-1" style={{ width: '100%', maxWidth: '440px', padding: '2rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '1.5rem' }}>
          <SolonLogo variant="apilado" size={48} />
          <h1 style={{ marginTop: '1rem', marginBottom: '0.25rem', fontSize: '1.45rem' }}>Iniciar sesión</h1>
          <p className="field-help" style={{ margin: 0, textAlign: 'center' }}>
            Acceda con su correo y contraseña a su espacio financiero seguro.
          </p>
        </div>

        {mensajeSesion && (
          <div className="alert alert-warning" style={{ marginBottom: '1rem' }}>
            {mensajeSesion}
          </div>
        )}

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="field">
            <label className="field-label" htmlFor="login-email">
              Correo electrónico
            </label>
            <input
              id="login-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="login-password">
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={enviando}>
            {enviando ? 'Verificando...' : 'Ingresar a Solón Capital'}
          </button>
        </form>

        <p style={{ marginTop: '1.25rem', marginBottom: 0, textAlign: 'center', fontSize: '0.88rem', color: 'var(--mu)' }}>
          ¿Aún no tiene cuenta? <Link to="/registro">Crear cuenta gratuita</Link>
        </p>
      </div>
    </div>
  );
}
