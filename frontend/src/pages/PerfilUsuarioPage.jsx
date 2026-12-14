import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Compass,
  Eye,
  Globe,
  Moon,
  OctagonAlert,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { IDIOMAS_DISPONIBLES } from '../i18n';
import { eliminarCuentaDefinitiva } from '../services/cuentaService';
import { comprimirImagenAvatar } from '../utils/imageCompressor';
import ModalBajaCuenta from '../components/ModalBajaCuenta';
import TransicionPaginaAero from '../components/TransicionPaginaAero';

const SECCIONES_VALIDAS = new Set(['perfil', 'configuracion', 'accesibilidad']);

const OPCIONES_DALTONISMO = [
  'ninguno',
  'protanopia',
  'protanomalia',
  'deuteranopia',
  'deuteranomalia',
  'tritanopia',
  'tritanomalia',
  'acromatopsia',
];

const TAMANOS_LETRA = ['pequeno', 'normal', 'grande'];

const INTERRUPTORES_CONFIG = [
  { clave: 'cursor_interactivo', prefijo: 'perfil.config.cursor' },
  { clave: 'fondo_animado', prefijo: 'perfil.config.fondo' },
  { clave: 'efecto_spotlight', prefijo: 'perfil.config.spotlight' },
  { clave: 'animaciones_interfaz', prefijo: 'perfil.config.animaciones' },
];

const MUESTRAS_CROMATICAS = [
  { clave: 'tramo1', color: 'var(--dti-saludable)', Icono: CheckCircle2 },
  { clave: 'tramo2', color: 'var(--dti-precaucion)', Icono: AlertTriangle },
  { clave: 'tramo3', color: 'var(--dti-riesgo-alto)', Icono: OctagonAlert },
  { clave: 'tramo4', color: 'var(--dti-critico)', Icono: ShieldAlert },
];

function obtenerIniciales(nombre) {
  if (!nombre) return 'SC';
  const partes = String(nombre).trim().split(/\s+/).filter(Boolean);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

function formatearFechaRegistro(fechaIso, locale, respaldo) {
  if (!fechaIso) return respaldo;
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return respaldo;
  try {
    return new Intl.DateTimeFormat(locale || 'es-CR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(fecha);
  } catch {
    return fecha.toLocaleDateString();
  }
}

export default function PerfilUsuarioPage() {
  const { usuario, limpiarSesionLocal, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const {
    preferencias,
    avatarDataUrl,
    perfilBasico,
    locale,
    t,
    guardandoPreferencia,
    errorPreferencia,
    actualizarPreferencia,
    restablecerPreferencias,
    abrirConsejoDiarioManual,
    actualizarNombreCompleto,
    subirAvatar,
    eliminarAvatar,
  } = usePreferences();

  const [searchParams, setSearchParams] = useSearchParams();
  const inputAvatarRef = useRef(null);

  const seccionParam = (searchParams.get('seccion') || '').trim().toLowerCase();
  const seccionActiva = SECCIONES_VALIDAS.has(seccionParam) ? seccionParam : 'perfil';

  const [nombreInput, setNombreInput] = useState(usuario?.nombre || '');
  const [estadoMensajeClave, setEstadoMensajeClave] = useState('');
  const [errorLocal, setErrorLocal] = useState('');
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [modalBajaAbierto, setModalBajaAbierto] = useState(false);

  useEffect(() => {
    setNombreInput(perfilBasico?.nombre_completo || usuario?.nombre || '');
  }, [perfilBasico?.nombre_completo, usuario?.nombre]);

  const cambiarSeccion = (nuevaSeccion) => {
    setEstadoMensajeClave('');
    setErrorLocal('');
    setSearchParams({ seccion: nuevaSeccion }, { replace: true });
  };

  const manejarSpotlight = (ev) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    ev.currentTarget.style.setProperty('--spot-x', `${ev.clientX - rect.left}px`);
    ev.currentTarget.style.setProperty('--spot-y', `${ev.clientY - rect.top}px`);
  };

  const manejarSeleccionFoto = async (ev) => {
    const archivo = ev.target.files?.[0];
    ev.target.value = '';
    if (!archivo) return;

    setErrorLocal('');
    setEstadoMensajeClave('');
    setProcesandoFoto(true);
    try {
      const comprimido = await comprimirImagenAvatar(archivo);
      await subirAvatar(comprimido);
      setEstadoMensajeClave('perfil.identidad.fotoActualizada');
    } catch (err) {
      setErrorLocal(err?.message || err?.mensaje || t('perfil.identidad.errorSubirFoto'));
    } finally {
      setProcesandoFoto(false);
    }
  };

  const manejarEliminarFoto = async () => {
    setErrorLocal('');
    setEstadoMensajeClave('');
    setProcesandoFoto(true);
    try {
      await eliminarAvatar();
      setEstadoMensajeClave('perfil.identidad.fotoEliminada');
    } catch (err) {
      setErrorLocal(err?.mensaje || t('perfil.identidad.errorEliminarFoto'));
    } finally {
      setProcesandoFoto(false);
    }
  };

  const manejarGuardarNombre = async (ev) => {
    ev.preventDefault();
    setErrorLocal('');
    setEstadoMensajeClave('');
    try {
      await actualizarNombreCompleto(nombreInput.trim());
      setEstadoMensajeClave('perfil.identidad.nombreGuardado');
    } catch (err) {
      setErrorLocal(err?.mensaje || t('perfil.identidad.errorNombre'));
    }
  };

  const manejarCambioPreferencia = async (parcial) => {
    setErrorLocal('');
    setEstadoMensajeClave('');
    try {
      await actualizarPreferencia(parcial);
      setEstadoMensajeClave('perfil.guardado');
    } catch (err) {
      setErrorLocal(err?.mensaje || t('perfil.config.errorActualizar'));
    }
  };

  const manejarRestablecer = async () => {
    setErrorLocal('');
    setEstadoMensajeClave('');
    try {
      await restablecerPreferencias();
      setEstadoMensajeClave('perfil.guardado');
    } catch (err) {
      setErrorLocal(err?.mensaje || t('perfil.config.errorRestablecer'));
    }
  };

  const manejarBajaCompletada = async () => {
    setModalBajaAbierto(false);
    if (typeof limpiarSesionLocal === 'function') {
      limpiarSesionLocal('');
    } else if (typeof cerrarSesion === 'function') {
      await cerrarSesion('baja');
    }
    navigate('/', { replace: true });
  };

  const nombreMostrar = perfilBasico?.nombre_completo || usuario?.nombre || '';
  const correoMostrar = perfilBasico?.correo || usuario?.email || '';
  const rolMostrar = usuario?.rol ? t(`roles.${usuario.rol}`) : '';
  const fechaRegistro = formatearFechaRegistro(
    perfilBasico?.creado_en || usuario?.creado_en,
    locale,
    t('perfil.identidad.fechaNoDisponible')
  );

  const tabs = [
    { id: 'perfil', label: t('perfil.tabs.perfil'), Icono: User },
    { id: 'configuracion', label: t('perfil.tabs.configuracion'), Icono: SlidersHorizontal },
    { id: 'accesibilidad', label: t('perfil.tabs.accesibilidad'), Icono: Eye },
  ];

  return (
    <>
      <TransicionPaginaAero className="solon-container solon-page">
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ margin: '0 0 0.45rem 0', fontSize: 'clamp(1.6rem, 3vw, 2.15rem)' }}>
          {t('perfil.titulo')}
        </h1>
        <p className="field-help" style={{ margin: 0, maxWidth: '68ch', fontSize: '0.94rem' }}>
          {t('perfil.subtitulo')}
        </p>
      </div>

      {(errorLocal || errorPreferencia) && (
        <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
          {errorLocal || errorPreferencia}
        </div>
      )}

      {(estadoMensajeClave || guardandoPreferencia) && (
        <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
          {guardandoPreferencia ? t('perfil.guardando') : t(estadoMensajeClave)}
        </div>
      )}

      <div className="perfil-layout">
        <aside
          className="aero-panel card-spotlight"
          onMouseMove={manejarSpotlight}
          style={{ padding: '1rem' }}
        >
          <nav className="perfil-nav-list" aria-label={t('perfil.titulo')}>
            {tabs.map((item) => {
              const IconoTab = item.Icono;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`perfil-nav-btn ${seccionActiva === item.id ? 'active' : ''}`}
                  onClick={() => cambiarSeccion(item.id)}
                >
                  <IconoTab size={17} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <section style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`perfil-seccion-${seccionActiva}`}
              style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {seccionActiva === 'perfil' && (
            <div
              className="aero-panel card-spotlight"
              onMouseMove={manejarSpotlight}
              style={{ padding: 'var(--card-pad, 1.45rem)' }}
            >
              <h2 style={{ margin: '0 0 0.3rem 0', fontSize: '1.2rem' }}>
                {t('perfil.identidad.titulo')}
              </h2>
              <p className="field-help" style={{ margin: '0 0 1.35rem 0' }}>
                {t('perfil.identidad.subtitulo')}
              </p>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '1.25rem',
                  paddingBottom: '1.35rem',
                  marginBottom: '1.35rem',
                  borderBottom: '1px solid var(--line)',
                }}
              >
                <div className="perfil-avatar-lg">
                  {avatarDataUrl ? (
                    <img src={avatarDataUrl} alt={nombreMostrar} />
                  ) : (
                    <span>{obtenerIniciales(nombreMostrar)}</span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', flex: '1 1 260px' }}>
                  <input
                    ref={inputAvatarRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={manejarSeleccionFoto}
                    style={{ display: 'none' }}
                  />

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={procesandoFoto || guardandoPreferencia}
                      onClick={() => inputAvatarRef.current?.click()}
                    >
                      <Camera size={16} />
                      <span>
                        {procesandoFoto
                          ? t('perfil.identidad.subiendoFoto')
                          : t('perfil.identidad.cambiarFoto')}
                      </span>
                    </button>

                    {avatarDataUrl && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={procesandoFoto || guardandoPreferencia}
                        onClick={manejarEliminarFoto}
                      >
                        <Trash2 size={15} />
                        <span>{t('perfil.identidad.quitarFoto')}</span>
                      </button>
                    )}
                  </div>

                  <p className="field-help" style={{ margin: 0 }}>
                    {t('perfil.identidad.formatoFoto')}
                  </p>
                </div>
              </div>

              <form onSubmit={manejarGuardarNombre} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="perfil-nombre-completo" className="field-label">
                      {t('perfil.identidad.nombreLabel')}
                    </label>
                    <input
                      id="perfil-nombre-completo"
                      type="text"
                      className="input"
                      minLength={2}
                      maxLength={120}
                      required
                      value={nombreInput}
                      onChange={(ev) => setNombreInput(ev.target.value)}
                    />
                  </div>

                  <div className="field">
                    <span className="field-label">{t('perfil.identidad.correoLabel')}</span>
                    <div className="input" style={{ opacity: 0.85 }}>
                      {correoMostrar}
                    </div>
                  </div>

                  {usuario?.rol && usuario.rol !== 'deudor' && (
                    <div className="field">
                      <span className="field-label">{t('perfil.identidad.rolLabel')}</span>
                      <div className="input" style={{ opacity: 0.85 }}>
                        {rolMostrar}
                      </div>
                    </div>
                  )}

                  <div className="field">
                    <span className="field-label">{t('perfil.identidad.fechaLabel')}</span>
                    <div className="input" style={{ opacity: 0.85 }}>
                      {fechaRegistro}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    gap: '0.75rem',
                    marginTop: '0.35rem',
                  }}
                >
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={guardandoPreferencia || nombreInput.trim().length < 2}
                  >
                    {t('perfil.identidad.guardarNombre')}
                  </button>
                </div>
              </form>

              {(usuario?.proveedores_oauth?.length > 0 || usuario?.tiene_password_local === false) && (
                <div className="perfil-acceso-externo">
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="field-label" style={{ margin: 0 }}>
                      {t('perfil.acceso.titulo')}
                    </span>
                    {(usuario?.proveedores_oauth || []).map((prov) => (
                      <span key={prov} className="badge perfil-acceso-badge">
                        {prov === 'google'
                          ? t('auth.oauth.google')
                          : prov === 'github'
                            ? t('auth.oauth.github')
                            : prov}
                      </span>
                    ))}
                  </div>
                  {usuario?.tiene_password_local === false && (
                    <p className="field-help" style={{ margin: 0 }}>
                      {t('perfil.acceso.sinPasswordLocal')}{' '}
                      <Link to="/recuperar-password">{t('perfil.acceso.definirPassword')}</Link>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {seccionActiva === 'perfil' && (
            <div
              className="aero-panel card-spotlight"
              onMouseMove={manejarSpotlight}
              style={{
                padding: 'var(--card-pad, 1.45rem)',
                borderColor: 'var(--dti-critico)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', color: 'var(--dti-critico)' }}>
                <ShieldAlert size={18} aria-hidden="true" />
                <h2 style={{ margin: 0, fontSize: '1.12rem' }}>
                  {t('perfil.baja.titulo')}
                </h2>
              </div>
              <p className="field-help" style={{ margin: 0 }}>
                {t('perfil.baja.descripcion')}
              </p>
              {usuario?.rol === 'administrador' && (
                <div className="alert alert-warning" style={{ margin: 0 }}>
                  {t('perfil.baja.avisoAdmin')}
                </div>
              )}
              <div>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setModalBajaAbierto(true)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  <span>{t('perfil.baja.btnAbrir')}</span>
                </button>
              </div>
            </div>
          )}

          {seccionActiva === 'configuracion' && (
            <div
              className="aero-panel card-spotlight"
              onMouseMove={manejarSpotlight}
              style={{ padding: 'var(--card-pad, 1.45rem)', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
            >
              <div>
                <h2 style={{ margin: '0 0 0.3rem 0', fontSize: '1.2rem' }}>
                  {t('perfil.config.titulo')}
                </h2>
                <p className="field-help" style={{ margin: 0 }}>
                  {t('perfil.config.subtitulo')}
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {INTERRUPTORES_CONFIG.map((item) => {
                  const activo = Boolean(preferencias[item.clave]);
                  return (
                    <div className="switch-row" key={item.clave}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                          {t(`${item.prefijo}.titulo`)}
                        </div>
                        <div className="field-help">{t(`${item.prefijo}.desc`)}</div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={activo}
                        aria-label={t(`${item.prefijo}.titulo`)}
                        className="switch-control"
                        onClick={() => manejarCambioPreferencia({ [item.clave]: !activo })}
                      >
                        <span className="switch-thumb" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="switch-row" style={{ flexWrap: 'wrap', gap: '0.85rem' }}>
                <div style={{ flex: '1 1 280px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                    {t('perfil.config.consejoDiario.titulo')}
                  </div>
                  <div className="field-help">{t('perfil.config.consejoDiario.desc')}</div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minHeight: '34px', padding: '0.35rem 0.8rem', fontSize: '0.82rem' }}
                    onClick={abrirConsejoDiarioManual}
                  >
                    <Compass size={15} aria-hidden="true" />
                    <span>{t('perfil.config.consejoDiario.verHoy')}</span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferencias.mostrar_consejo_diario !== false}
                    aria-label={t('perfil.config.consejoDiario.titulo')}
                    className="switch-control"
                    onClick={() =>
                      manejarCambioPreferencia({
                        mostrar_consejo_diario: preferencias.mostrar_consejo_diario === false,
                      })
                    }
                  >
                    <span className="switch-thumb" />
                  </button>
                </div>
              </div>

              <div className="switch-row" style={{ flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                    {t('perfil.config.densidad.titulo')}
                  </div>
                  <div className="field-help">{t('perfil.config.densidad.desc')}</div>
                </div>

                <div className="segmented-choice">
                  {['comoda', 'compacta'].map((modo) => (
                    <button
                      key={modo}
                      type="button"
                      className={`segmented-choice-btn ${
                        preferencias.densidad_interfaz === modo ? 'active' : ''
                      }`}
                      onClick={() => manejarCambioPreferencia({ densidad_interfaz: modo })}
                    >
                      {t(`perfil.config.densidad.${modo}`)}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={guardandoPreferencia}
                  onClick={manejarRestablecer}
                >
                  <RotateCcw size={15} />
                  <span>{t('perfil.config.restablecer')}</span>
                </button>
              </div>
            </div>
          )}

          {seccionActiva === 'accesibilidad' && (
            <>
              <div
                className="aero-panel card-spotlight"
                onMouseMove={manejarSpotlight}
                style={{ padding: 'var(--card-pad, 1.45rem)' }}
              >
                <h2 style={{ margin: '0 0 0.3rem 0', fontSize: '1.15rem' }}>
                  {t('perfil.a11y.tema.titulo')}
                </h2>
                <p className="field-help" style={{ margin: '0 0 1rem 0' }}>
                  {t('perfil.a11y.tema.desc')}
                </p>

                <div className="theme-choice-grid">
                  <button
                    type="button"
                    className={`theme-choice-card ${preferencias.tema === 'dark' ? 'active' : ''}`}
                    onClick={() => manejarCambioPreferencia({ tema: 'dark' })}
                  >
                    <Moon size={20} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 700 }}>{t('perfil.a11y.tema.oscuro')}</div>
                      <div className="field-help">{t('perfil.a11y.tema.oscuroDesc')}</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`theme-choice-card ${preferencias.tema === 'light' ? 'active' : ''}`}
                    onClick={() => manejarCambioPreferencia({ tema: 'light' })}
                  >
                    <Sun size={20} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 700 }}>{t('perfil.a11y.tema.claro')}</div>
                      <div className="field-help">{t('perfil.a11y.tema.claroDesc')}</div>
                    </div>
                  </button>
                </div>
              </div>

              <div
                className="aero-panel card-spotlight"
                onMouseMove={manejarSpotlight}
                style={{ padding: 'var(--card-pad, 1.45rem)' }}
              >
                <h2 style={{ margin: '0 0 0.3rem 0', fontSize: '1.15rem' }}>
                  {t('perfil.a11y.fuente.titulo')}
                </h2>
                <p className="field-help" style={{ margin: '0 0 1rem 0' }}>
                  {t('perfil.a11y.fuente.desc')}
                </p>

                <div className="segmented-choice" style={{ width: '100%', marginBottom: '1rem' }}>
                  {TAMANOS_LETRA.map((tam) => (
                    <button
                      key={tam}
                      type="button"
                      className={`segmented-choice-btn ${
                        preferencias.tamano_fuente === tam ? 'active' : ''
                      }`}
                      onClick={() => manejarCambioPreferencia({ tamano_fuente: tam })}
                    >
                      {t(`perfil.a11y.fuente.${tam}`)}
                    </button>
                  ))}
                </div>

                <div className="surface-2" style={{ padding: '0.95rem 1.05rem' }}>
                  <div className="field-label" style={{ marginBottom: '0.25rem' }}>
                    {t('perfil.a11y.fuente.previewLabel')}
                  </div>
                  <p style={{ margin: 0 }}>{t('perfil.a11y.fuente.previewTexto')}</p>
                </div>
              </div>

              <div
                className="aero-panel card-spotlight"
                onMouseMove={manejarSpotlight}
                style={{ padding: 'var(--card-pad, 1.45rem)' }}
              >
                <h2 style={{ margin: '0 0 0.3rem 0', fontSize: '1.15rem' }}>
                  {t('perfil.a11y.daltonismo.titulo')}
                </h2>
                <p className="field-help" style={{ margin: '0 0 1rem 0' }}>
                  {t('perfil.a11y.daltonismo.desc')}
                </p>

                <div className="daltonismo-grid">
                  {OPCIONES_DALTONISMO.map((tipo) => (
                    <button
                      key={tipo}
                      type="button"
                      className={`daltonismo-card ${preferencias.daltonismo === tipo ? 'active' : ''}`}
                      onClick={() => manejarCambioPreferencia({ daltonismo: tipo })}
                    >
                      <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                        {t(`perfil.a11y.daltonismo.${tipo}.nombre`)}
                      </span>
                      <span className="field-help" style={{ fontSize: '0.78rem' }}>
                        {t(`perfil.a11y.daltonismo.${tipo}.desc`)}
                      </span>
                    </button>
                  ))}
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <div className="field-label">{t('perfil.a11y.daltonismo.vistaPrevia')}</div>
                  <div className="daltonismo-swatches">
                    {MUESTRAS_CROMATICAS.map((muestra) => {
                      const IconoMuestra = muestra.Icono;
                      return (
                        <div
                          key={muestra.clave}
                          className="daltonismo-swatch-pill"
                          style={{
                            borderColor: muestra.color,
                            color: muestra.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem',
                          }}
                        >
                          <IconoMuestra size={14} aria-hidden="true" />
                          <span>{t(`perfil.a11y.daltonismo.${muestra.clave}`)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div
                className="aero-panel card-spotlight"
                onMouseMove={manejarSpotlight}
                style={{ padding: 'var(--card-pad, 1.45rem)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.3rem' }}>
                  <Globe size={18} style={{ color: 'var(--gold)' }} />
                  <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                    {t('perfil.a11y.idioma.titulo')}
                  </h2>
                </div>
                <p className="field-help" style={{ margin: '0 0 1rem 0' }}>
                  {t('perfil.a11y.idioma.desc')}
                </p>

                <div className="lang-grid">
                  {IDIOMAS_DISPONIBLES.map((item) => (
                    <button
                      key={item.codigo}
                      type="button"
                      className={`lang-btn ${preferencias.idioma === item.codigo ? 'active' : ''}`}
                      onClick={() => manejarCambioPreferencia({ idioma: item.codigo })}
                    >
                      <span>{item.etiquetaNativa}</span>
                      <span className="font-mono field-help">{item.etiquetaCorto}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
      </TransicionPaginaAero>

      <ModalBajaCuenta
        abierto={modalBajaAbierto}
        requierePassword={usuario?.tiene_password_local !== false}
        onCerrar={() => setModalBajaAbierto(false)}
        onConfirmarEliminar={async (credencial) => {
          await eliminarCuentaDefinitiva(credencial);
          await manejarBajaCompletada();
        }}
      />
    </>
  );
}
