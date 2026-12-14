import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../hooks/usePreferences';
import { obtenerProveedoresOauth, obtenerUrlInicioOauth } from '../services/authService';
import { rutaInicioPorRol } from '../utils/formatters';
import AccesoMonolitoLayout from '../components/AccesoMonolitoLayout';
import BotonesOAuth from '../components/BotonesOAuth';
import { notificarEstadoBoveda } from '../components/BovedaSolonCanvas';

const RUTAS_DEUDOR_RETORNO = new Set([
  '/panel',
  '/cuenta',
  '/escaner',
  '/asistente',
  '/consejero',
]);

function resolverDestinoPostLogin(fromState, rol) {
  const destinoBase = rutaInicioPorRol(rol);
  if (!fromState || typeof fromState.pathname !== 'string') {
    return destinoBase;
  }
  const ruta = fromState.pathname;
  if (!ruta.startsWith('/') || ruta.startsWith('//') || ruta.includes('\\')) {
    return destinoBase;
  }
  const busqueda =
    typeof fromState.search === 'string' && fromState.search.startsWith('?')
      ? fromState.search
      : '';
  if (ruta === '/perfil') {
    return `${ruta}${busqueda}`;
  }
  if (
    rol === 'deudor' &&
    (RUTAS_DEUDOR_RETORNO.has(ruta) || /^\/analisis\/[^/]+$/.test(ruta))
  ) {
    return `${ruta}${busqueda}`;
  }
  if (rol === 'asesor_financiero' && ruta === '/asesor') {
    return `${ruta}${busqueda}`;
  }
  if (rol === 'administrador' && ruta === '/admin') {
    return `${ruta}${busqueda}`;
  }
  if (rol === 'auditor_gobernanza' && ruta === '/auditoria') {
    return `${ruta}${busqueda}`;
  }
  return destinoBase;
}

const ERRORES_OAUTH_MAPA = Object.freeze({
  acceso_cancelado: 'auth.oauth.errorCancelado',
  estado_invalido: 'auth.oauth.errorEstado',
  correo_no_verificado: 'auth.oauth.errorCorreoNoVerificado',
  cuenta_inactiva: 'auth.oauth.errorCuentaInactiva',
  proveedor_no_disponible: 'auth.oauth.errorProveedorNoDisponible',
  error_oauth: 'auth.oauth.errorGenerico',
});

export default function LoginPage() {
  const { iniciarSesion, autenticado, usuario, mensajeSesion } = useAuth();
  const { t } = usePreferences();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [proveedoresOauth, setProveedoresOauth] = useState({ google: false, github: false });
  const [cargandoOauth, setCargandoOauth] = useState(null);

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
        // Si no hay proveedores externos activos, la interfaz conserva el acceso local sin ruido
      });
    return () => {
      montado = false;
    };
  }, []);

  useEffect(() => {
    const codigoOauth = searchParams.get('oauth_error');
    if (!codigoOauth) return;
    const claveTraducida = ERRORES_OAUTH_MAPA[codigoOauth] || ERRORES_OAUTH_MAPA.error_oauth;
    setError(t(claveTraducida));
    const siguientesParams = new URLSearchParams(searchParams);
    siguientesParams.delete('oauth_error');
    setSearchParams(siguientesParams, { replace: true });
  }, [searchParams, setSearchParams, t]);

  useEffect(() => {
    if (autenticado && usuario) {
      navigate(resolverDestinoPostLogin(location.state?.from, usuario.rol), { replace: true });
    }
  }, [autenticado, usuario, location.state, navigate]);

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
    setEnviando(true);
    try {
      const usuarioLogueado = await iniciarSesion({ email, password });
      navigate(resolverDestinoPostLogin(location.state?.from, usuarioLogueado.rol), {
        replace: true,
      });
    } catch (err) {
      setError(err?.mensaje || t('login.errorCredenciales'));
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

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%' }}
          disabled={enviando || Boolean(cargandoOauth)}
        >
          {enviando ? t('login.verificando') : t('login.btnIngresar')}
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
      />

      <div style={{ textAlign: 'center', marginTop: '0.85rem' }}>
        <Link to="/recuperar-password" style={{ fontSize: '0.84rem' }}>
          {t('login.olvidoPassword')}
        </Link>
      </div>

      <p style={{ marginTop: '0.9rem', marginBottom: 0, textAlign: 'center', fontSize: '0.85rem', color: 'var(--mu)' }}>
        {t('login.sinCuentaPregunta')} <Link to="/registro">{t('login.crearCuentaLink')}</Link>
      </p>
    </AccesoMonolitoLayout>
  );
}
