import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { obtenerBytesUtf8, rutaInicioPorRol } from '../utils/formatters';
import SolonLogo from '../components/SolonLogo';

export default function RegistroPage() {
  const { registrarUsuario, autenticado, usuario } = useAuth();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consentimientoAceptado, setConsentimientoAceptado] = useState(false);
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

    const bytes = obtenerBytesUtf8(password);
    if (nombre.trim().length < 2) {
      setError('Ingrese su nombre completo (mínimo 2 caracteres).');
      return;
    }
    if (bytes < 8 || bytes > 72) {
      setError('La contraseña debe tener entre 8 y 72 bytes UTF-8.');
      return;
    }
    if (!consentimientoAceptado) {
      setError('Debe aceptar la Política de privacidad y Términos de uso para continuar.');
      return;
    }

    setEnviando(true);
    try {
      const nuevoUsuario = await registrarUsuario({
        nombre: nombre.trim(),
        email: email.trim(),
        password,
        consentimiento_aceptado: true,
      });
      navigate(rutaInicioPorRol(nuevoUsuario.rol), { replace: true });
    } catch (err) {
      setError(err?.mensaje || 'No fue posible completar su registro.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="solon-container solon-page" style={{ display: 'flex', justifyContent: 'center' }}>
      <div className="surface-1" style={{ width: '100%', maxWidth: '480px', padding: '2rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '1.5rem' }}>
          <SolonLogo variant="apilado" size={46} />
          <h1 style={{ marginTop: '1rem', marginBottom: '0.25rem', fontSize: '1.45rem' }}>Crear cuenta</h1>
          <p className="field-help" style={{ margin: 0, textAlign: 'center' }}>
            No solicitamos cédula de identidad ni historial crediticio externo.
          </p>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="field">
            <label className="field-label" htmlFor="reg-nombre">
              Nombre completo
            </label>
            <input
              id="reg-nombre"
              type="text"
              className="input"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              minLength={2}
              maxLength={120}
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="reg-email">
              Correo electrónico
            </label>
            <input
              id="reg-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="reg-password">
              Contraseña
            </label>
            <input
              id="reg-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <span className="field-help">Entre 8 y 72 bytes en formato UTF-8.</span>
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.88rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={consentimientoAceptado}
              onChange={(e) => setConsentimientoAceptado(e.target.checked)}
              style={{ marginTop: '0.2rem' }}
            />
            <span>
              He leído y acepto la{' '}
              <Link to="/legal" target="_blank" rel="noopener noreferrer">
                Política de privacidad y términos de Solón Capital
              </Link>{' '}
              conforme a la Ley N.º 8968.
            </span>
          </label>

          <button type="submit" className="btn btn-primary" disabled={enviando}>
            {enviando ? 'Creando cuenta...' : 'Registrarme en Solón Capital'}
          </button>
        </form>

        <p style={{ marginTop: '1.25rem', marginBottom: 0, textAlign: 'center', fontSize: '0.88rem', color: 'var(--mu)' }}>
          ¿Ya posee una cuenta? <Link to="/login">Iniciar sesión</Link>
        </p>
      </div>
    </div>
  );
}
