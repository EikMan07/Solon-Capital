import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { obtenerLongitudTexto, rutaInicioPorRol } from '../utils/formatters';
import AccesoMonolitoLayout from '../components/AccesoMonolitoLayout';
import { notificarEstadoBoveda } from '../components/BovedaSolonCanvas';

function evaluarFortalezaClave(clave) {
  if (!clave) {
    return { nivel: 0, etiqueta: 'Sin ingresar', color: 'var(--line)' };
  }
  let puntos = 0;
  if (clave.length >= 8) puntos += 1;
  if (clave.length >= 12) puntos += 1;
  if (/[A-Z]/.test(clave) && /[a-z]/.test(clave)) puntos += 1;
  if (/[0-9]/.test(clave) && /[^A-Za-z0-9]/.test(clave)) puntos += 1;

  if (puntos <= 1) return { nivel: 1, etiqueta: 'Inicial', color: '#F43F5E' };
  if (puntos === 2) return { nivel: 2, etiqueta: 'Básica', color: '#F97316' };
  if (puntos === 3) return { nivel: 3, etiqueta: 'Fuerte', color: '#F5B73B' };
  return { nivel: 4, etiqueta: 'Óptima', color: '#38BDF8' };
}

export default function RegistroPage() {
  const { registrarUsuario, autenticado, usuario } = useAuth();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [consentimientoAceptado, setConsentimientoAceptado] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const fortaleza = useMemo(() => evaluarFortalezaClave(password), [password]);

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

    const largo = obtenerLongitudTexto(password);
    if (nombre.trim().length < 2) {
      setError('Ingrese su nombre completo de al menos 2 caracteres.');
      return;
    }
    if (largo < 8 || largo > 72) {
      setError('La contraseña debe tener entre 8 y 72 caracteres.');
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
    <AccesoMonolitoLayout
      modo="registro"
      titulo="Crear cuenta"
      subtitulo="No solicitamos cédula de identidad ni historial crediticio externo."
      maxWidth="480px"
    >
      {error && (
        <div className="alert alert-error" style={{ marginBottom: '0.85rem' }}>
          {error}
        </div>
      )}

      <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.82rem' }}>
        <div className="field">
          <label className="field-label" htmlFor="reg-nombre">
            Nombre completo
          </label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <User size={16} />
            </span>
            <input
              id="reg-nombre"
              type="text"
              className="input input-with-icon"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              minLength={2}
              maxLength={120}
              placeholder="Ej. Nombre y apellidos"
              required
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="reg-email">
            Correo electrónico
          </label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <Mail size={16} />
            </span>
            <input
              id="reg-email"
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
          <label className="field-label" htmlFor="reg-password">
            Contraseña
          </label>
          <div className="password-field-wrap input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <Lock size={16} />
            </span>
            <input
              id="reg-password"
              type={mostrarPassword ? 'text' : 'password'}
              className="input input-with-icon"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => notificarEstadoBoveda({ mode: 'auth', vaultLocked: true })}
              onBlur={() => notificarEstadoBoveda({ mode: 'auth', vaultLocked: false })}
              autoComplete="new-password"
              placeholder="Entre 8 y 72 caracteres"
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

          <div className="strength-bars" aria-hidden="true">
            {[1, 2, 3, 4].map((nivel) => (
              <span
                key={nivel}
                className="strength-bar-seg"
                style={{
                  backgroundColor: fortaleza.nivel >= nivel ? fortaleza.color : 'var(--line)',
                }}
              />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span className="field-help">Entre 8 y 72 caracteres.</span>
            <span className="font-mono" style={{ fontSize: '0.75rem', fontWeight: 700, color: fortaleza.color }}>
              {fortaleza.etiqueta}
            </span>
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.84rem', cursor: 'pointer' }}>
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

        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={enviando}>
          {enviando ? 'Creando cuenta...' : 'Registrarme en Solón Capital'}
        </button>
      </form>

      <p style={{ marginTop: '0.9rem', marginBottom: 0, textAlign: 'center', fontSize: '0.84rem', color: 'var(--mu)' }}>
        ¿Ya posee una cuenta? <Link to="/login">Iniciar sesión</Link>
      </p>
    </AccesoMonolitoLayout>
  );
}
