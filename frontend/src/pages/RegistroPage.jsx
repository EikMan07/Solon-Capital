import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../hooks/usePreferences';
import { obtenerProveedoresOauth, obtenerUrlInicioOauth } from '../services/authService';
import { obtenerLongitudTexto, rutaInicioPorRol } from '../utils/formatters';
import AccesoMonolitoLayout from '../components/AccesoMonolitoLayout';
import BotonesOAuth from '../components/BotonesOAuth';
import { notificarEstadoBoveda } from '../components/BovedaSolonCanvas';

function evaluarFortalezaClave(clave) {
  if (!clave) {
    return { nivel: 0, claveEtiqueta: 'registro.fortalezaSinIngresar', color: 'var(--line)' };
  }
  let puntos = 0;
  if (clave.length >= 8) puntos += 1;
  if (clave.length >= 12) puntos += 1;
  if (/[A-Z]/.test(clave) && /[a-z]/.test(clave)) puntos += 1;
  if (/[0-9]/.test(clave) && /[^A-Za-z0-9]/.test(clave)) puntos += 1;

  if (puntos <= 1) return { nivel: 1, claveEtiqueta: 'registro.fortalezaInicial', color: '#F43F5E' };
  if (puntos === 2) return { nivel: 2, claveEtiqueta: 'registro.fortalezaBasica', color: '#F97316' };
  if (puntos === 3) return { nivel: 3, claveEtiqueta: 'registro.fortalezaFuerte', color: '#F5B73B' };
  return { nivel: 4, claveEtiqueta: 'registro.fortalezaOptima', color: '#38BDF8' };
}

export default function RegistroPage() {
  const { registrarUsuario, autenticado, usuario } = useAuth();
  const { t } = usePreferences();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [consentimientoAceptado, setConsentimientoAceptado] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [proveedoresOauth, setProveedoresOauth] = useState({ google: false, github: false });
  const [cargandoOauth, setCargandoOauth] = useState(null);

  const fortaleza = useMemo(() => evaluarFortalezaClave(password), [password]);

  useEffect(() => {
    let montado = true;
    obtenerProveedoresOauth()
      .then((res) => {
        if (montado && res && typeof res === 'object') {
          setProveedoresOauth({
            google: Boolean(res.google),
            github: Boolean(res.github),
          });
        }
      })
      .catch(() => {
        // Respaldo silencioso si la consulta de proveedores no responde
      });
    return () => {
      montado = false;
    };
  }, []);

  useEffect(() => {
    if (autenticado && usuario) {
      navigate(rutaInicioPorRol(usuario.rol), { replace: true });
    }
  }, [autenticado, usuario, navigate]);

  useEffect(() => {
    notificarEstadoBoveda({ mode: 'auth', vaultLocked: false });
    const manejarSeleccionOauth = (proveedor) => {
    setError('');
    setCargandoOauth(proveedor);
    window.location.assign(obtenerUrlInicioOauth(proveedor));
  };

  return () => {
      notificarEstadoBoveda({ mode: 'default', vaultLocked: false });
    };
  }, []);

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const largo = obtenerLongitudTexto(password);
    if (nombre.trim().length < 2) {
      setError(t('registro.errorNombre'));
      return;
    }
    if (largo < 8 || largo > 72) {
      setError(t('registro.errorPassword'));
      return;
    }
    if (!consentimientoAceptado) {
      setError(t('registro.errorConsentimiento'));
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
      setError(err?.mensaje || t('registro.errorRegistro'));
    } finally {
      setEnviando(false);
    }
  };

  const manejarSeleccionOauth = (proveedor) => {
    setError('');
    setCargandoOauth(proveedor);
    window.location.assign(obtenerUrlInicioOauth(proveedor));
  };

  return (
    <AccesoMonolitoLayout
      modo="registro"
      titulo={t('registro.titulo')}
      subtitulo={t('registro.subtitulo')}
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
            {t('registro.nombreLabel')}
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
              placeholder={t('registro.nombrePlaceholder')}
              required
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="reg-email">
            {t('login.correoLabel')}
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
              placeholder={t('login.correoPlaceholder')}
              required
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="reg-password">
            {t('login.passwordLabel')}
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
              placeholder={t('registro.passwordPlaceholder')}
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
            <span className="field-help">{t('registro.passwordAyuda')}</span>
            <span
              className={`font-mono ${fortaleza.nivel === 0 ? 'strength-label--vacio' : ''}`}
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                ...(fortaleza.nivel > 0 ? { color: fortaleza.color } : {}),
              }}
            >
              {t(fortaleza.claveEtiqueta)}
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
            {t('registro.aceptoPrefijo')}{' '}
            <Link to="/legal" target="_blank" rel="noopener noreferrer">
              {t('registro.aceptoEnlace')}
            </Link>{' '}
            {t('registro.aceptoSufijo')}
          </span>
        </label>

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%' }}
          disabled={enviando || Boolean(cargandoOauth)}
        >
          {enviando ? t('registro.creando') : t('registro.btnRegistrar')}
        </button>
      </form>

      <BotonesOAuth
        proveedores={proveedoresOauth}
        cargandoProveedor={cargandoOauth}
        onSeleccionar={manejarSeleccionOauth}
        textoDivisor={t('auth.oauth.divisor')}
        textoGoogle={t('auth.oauth.google')}
        textoGithub={t('auth.oauth.github')}
        textoRedirigiendo={t('auth.oauth.redirigiendo')}
        avisoLegal={t('auth.oauth.avisoLegal')}
        textoEnlaceLegal={t('registro.aceptoEnlace')}
        rutaLegal="/legal"
      />

      <p style={{ marginTop: '0.9rem', marginBottom: 0, textAlign: 'center', fontSize: '0.84rem', color: 'var(--mu)' }}>
        {t('registro.yaTieneCuenta')} <Link to="/login">{t('login.titulo')}</Link>
      </p>
    </AccesoMonolitoLayout>
  );
}
