import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Accessibility,
  ChevronDown,
  Eye,
  LogOut,
  Menu,
  SlidersHorizontal,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import ModalAccesibilidadPublica from './ModalAccesibilidadPublica';
import ModalConfirmarCierreSesion from './ModalConfirmarCierreSesion';
import SolonLogo from './SolonLogo';

function enlacesPorRol(rol, t) {
  if (rol === 'deudor') {
    return [
      { to: '/panel', label: t('nav.panel') },
      { to: '/escaner', label: t('nav.escaner') },
      { to: '/asistente', label: t('nav.asistente') },
      { to: '/consejero', label: t('nav.consejero') },
    ];
  }
  if (rol === 'asesor_financiero') {
    return [{ to: '/asesor', label: t('nav.asesor') }];
  }
  if (rol === 'administrador') {
    return [{ to: '/admin', label: t('nav.admin') }];
  }
  if (rol === 'auditor_gobernanza') {
    return [{ to: '/auditoria', label: t('nav.auditoria') }];
  }
  return [];
}

function obtenerIniciales(nombre) {
  if (!nombre) return 'SC';
  const partes = String(nombre).trim().split(/\s+/).filter(Boolean);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

function primerNombre(nombre, respaldo = 'Perfil') {
  if (!nombre) return respaldo;
  return String(nombre).trim().split(/\s+/)[0] || respaldo;
}

export default function Navbar() {
  const { usuario, autenticado, cargando, cerrarSesion } = useAuth();
  const { avatarDataUrl, t } = usePreferences();
  const navigate = useNavigate();
  const location = useLocation();

  const [menuAbierto, setMenuAbierto] = useState(false);
  const [menuPerfilAbierto, setMenuPerfilAbierto] = useState(false);
  const [modalA11yAbierto, setModalA11yAbierto] = useState(false);
  const [modalCerrarSesionAbierto, setModalCerrarSesionAbierto] = useState(false);
  const [cerrandoSesion, setCerrandoSesion] = useState(false);
  const [conScroll, setConScroll] = useState(false);

  const perfilMenuRef = useRef(null);

  useEffect(() => {
    const alDesplazar = () => {
      setConScroll(window.scrollY > 10);
    };
    alDesplazar();
    window.addEventListener('scroll', alDesplazar, { passive: true });
    return () => window.removeEventListener('scroll', alDesplazar);
  }, []);

  useEffect(() => {
    if (!menuPerfilAbierto) return undefined;

    const cerrarAlClickFuera = (ev) => {
      if (perfilMenuRef.current && !perfilMenuRef.current.contains(ev.target)) {
        setMenuPerfilAbierto(false);
      }
    };
    const cerrarConEscape = (ev) => {
      if (ev.key === 'Escape') {
        setMenuPerfilAbierto(false);
      }
    };

    document.addEventListener('mousedown', cerrarAlClickFuera);
    window.addEventListener('keydown', cerrarConEscape);
    return () => {
      document.removeEventListener('mousedown', cerrarAlClickFuera);
      window.removeEventListener('keydown', cerrarConEscape);
    };
  }, [menuPerfilAbierto]);

  useEffect(() => {
    if (cargando) {
      setMenuAbierto(false);
      setMenuPerfilAbierto(false);
    }
  }, [cargando]);

  const enlacesRol = usuario ? enlacesPorRol(usuario.rol, t) : [];
  const iniciales = obtenerIniciales(usuario?.nombre);
  const rolLegible = usuario?.rol ? t(`roles.${usuario.rol}`) : '';
  const esDeudor = usuario?.rol === 'deudor';

  const seccionPerfilActual =
    location.pathname === '/perfil'
      ? new URLSearchParams(location.search).get('seccion') || 'perfil'
      : '';
  const enCuenta = location.pathname === '/cuenta';

  const irASeccionPerfil = (seccion) => {
    setMenuPerfilAbierto(false);
    setMenuAbierto(false);
    navigate(`/perfil?seccion=${seccion}`);
  };

  const irAFinanzasYPrivacidad = () => {
    setMenuPerfilAbierto(false);
    setMenuAbierto(false);
    navigate('/cuenta');
  };

  const solicitarCierreSesion = () => {
    setMenuPerfilAbierto(false);
    setMenuAbierto(false);
    setModalCerrarSesionAbierto(true);
  };

  const confirmarLogout = async () => {
    setCerrandoSesion(true);
    try {
      await cerrarSesion('manual');
      setModalCerrarSesionAbierto(false);
      navigate('/login');
    } finally {
      setCerrandoSesion(false);
    }
  };

  return (
    <>
      <header className={`brand-header ${conScroll ? 'brand-header--scrolled' : ''}`}>
        <div className="solon-container nav-inner">
          <Link
            to="/"
            onClick={() => {
              setMenuAbierto(false);
              setMenuPerfilAbierto(false);
            }}
            className="nav-brand-link"
          >
            <SolonLogo variant="horizontal" size={34} />
          </Link>

          <div className="nav-right-group">
            {cargando ? (
              <div
                className="navbar-session-loading"
                role="status"
                aria-live="polite"
                aria-label={t('rutas.verificandoSesion')}
              >
                <span className="navbar-session-dot" aria-hidden="true" />
                <span className="navbar-session-placeholder" aria-hidden="true" />
              </div>
            ) : (
              <>
                {autenticado && enlacesRol.length > 0 && (
                  <nav className="nav-links nav-links-desktop" aria-label={t('nav.navegacionPrincipal')}>
                    {enlacesRol.map((item) => (
                      <NavLink key={item.to} to={item.to} className="nav-link">
                        {item.label}
                      </NavLink>
                    ))}
                  </nav>
                )}

                {!autenticado ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setModalA11yAbierto(true)}
                      className="btn nav-a11y-icon-btn"
                      aria-label={t('nav.accesibilidad')}
                      title={t('nav.accesibilidad')}
                    >
                      <Accessibility size={19} strokeWidth={1.8} aria-hidden="true" />
                    </button>

                    <Link
                      to="/login"
                      className="btn btn-primary nav-desktop-action"
                      onClick={() => setMenuAbierto(false)}
                    >
                      {t('nav.iniciarSesion')}
                    </Link>
                  </>
                ) : (
                  <div className="navbar-profile-wrap nav-desktop-action" ref={perfilMenuRef}>
                    <button
                      type="button"
                      className="navbar-profile-trigger"
                      aria-expanded={menuPerfilAbierto}
                      aria-haspopup="menu"
                      aria-label={t('nav.menuPerfil')}
                      onClick={() => setMenuPerfilAbierto((v) => !v)}
                    >
                      <span className="navbar-avatar-circle">
                        {avatarDataUrl ? (
                          <img src={avatarDataUrl} alt={usuario?.nombre || t('nav.perfilCorto')} />
                        ) : (
                          <span>{iniciales}</span>
                        )}
                      </span>
                      <span>{primerNombre(usuario?.nombre, t('nav.perfilCorto'))}</span>
                      <ChevronDown size={15} />
                    </button>

                    {menuPerfilAbierto && (
                      <div className="navbar-profile-menu" role="menu">
                        <div className="navbar-profile-header">
                          <div className="navbar-profile-name">{usuario?.nombre}</div>
                          {usuario?.rol && usuario.rol !== 'deudor' && (
                            <div className="navbar-profile-role">{rolLegible}</div>
                          )}
                        </div>

                        <button
                          type="button"
                          role="menuitem"
                          className={`navbar-profile-item ${seccionPerfilActual === 'perfil' ? 'active' : ''}`}
                          onClick={() => irASeccionPerfil('perfil')}
                        >
                          <User size={15} />
                          <span>{t('nav.miPerfil')}</span>
                        </button>

                        {esDeudor && (
                          <button
                            type="button"
                            role="menuitem"
                            className={`navbar-profile-item ${enCuenta ? 'active' : ''}`}
                            onClick={irAFinanzasYPrivacidad}
                          >
                            <Wallet size={15} />
                            <span>{t('nav.cuenta')}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          role="menuitem"
                          className={`navbar-profile-item ${seccionPerfilActual === 'configuracion' ? 'active' : ''}`}
                          onClick={() => irASeccionPerfil('configuracion')}
                        >
                          <SlidersHorizontal size={15} />
                          <span>{t('nav.configuracion')}</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          className={`navbar-profile-item ${seccionPerfilActual === 'accesibilidad' ? 'active' : ''}`}
                          onClick={() => irASeccionPerfil('accesibilidad')}
                        >
                          <Eye size={15} />
                          <span>{t('nav.accesibilidad')}</span>
                        </button>

                        <div className="navbar-profile-divider" />

                        <button
                          type="button"
                          role="menuitem"
                          className="navbar-profile-item navbar-profile-item--danger"
                          onClick={solicitarCierreSesion}
                        >
                          <LogOut size={15} />
                          <span>{t('nav.cerrarSesion')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setMenuAbierto((v) => !v)}
                  className="btn navbar-hamburger-btn"
                  aria-expanded={menuAbierto}
                  aria-label={t('nav.abrirMenu')}
                >
                  {menuAbierto ? <X size={18} /> : <Menu size={18} />}
                </button>
              </>
            )}
          </div>
        </div>

        {!cargando && menuAbierto && (
          <div className="navbar-mobile-drawer solon-container">
            {!autenticado ? (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setMenuAbierto(false);
                    setModalA11yAbierto(true);
                  }}
                >
                  <Accessibility size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span>{t('nav.accesibilidad')}</span>
                </button>
                <Link to="/login" className="btn btn-primary" onClick={() => setMenuAbierto(false)}>
                  {t('nav.iniciarSesion')}
                </Link>
                <Link to="/registro" className="btn" onClick={() => setMenuAbierto(false)}>
                  {t('nav.crearCuenta')}
                </Link>
              </>
            ) : (
              <>
                {enlacesRol.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className="nav-link"
                    onClick={() => setMenuAbierto(false)}
                  >
                    {item.label}
                  </NavLink>
                ))}
                <button
                  type="button"
                  className={`btn ${seccionPerfilActual === 'perfil' ? 'active' : ''}`}
                  onClick={() => irASeccionPerfil('perfil')}
                >
                  <User size={15} />
                  <span>{t('nav.miPerfil')}</span>
                </button>
                {esDeudor && (
                  <button
                    type="button"
                    className={`btn ${enCuenta ? 'active' : ''}`}
                    onClick={irAFinanzasYPrivacidad}
                  >
                    <Wallet size={15} />
                    <span>{t('nav.cuenta')}</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`btn ${seccionPerfilActual === 'configuracion' ? 'active' : ''}`}
                  onClick={() => irASeccionPerfil('configuracion')}
                >
                  <SlidersHorizontal size={15} />
                  <span>{t('nav.configuracion')}</span>
                </button>
                <button
                  type="button"
                  className={`btn ${seccionPerfilActual === 'accesibilidad' ? 'active' : ''}`}
                  onClick={() => irASeccionPerfil('accesibilidad')}
                >
                  <Eye size={15} />
                  <span>{t('nav.accesibilidad')}</span>
                </button>
                <button type="button" onClick={solicitarCierreSesion} className="btn btn-danger">
                  <LogOut size={15} />
                  <span>{t('nav.cerrarSesion')}</span>
                </button>
              </>
            )}
          </div>
        )}
      </header>

      <ModalAccesibilidadPublica
        abierto={modalA11yAbierto}
        alCerrar={() => setModalA11yAbierto(false)}
      />

      <ModalConfirmarCierreSesion
        abierto={modalCerrarSesionAbierto}
        cerrando={cerrandoSesion}
        alCancelar={() => setModalCerrarSesionAbierto(false)}
        alConfirmar={confirmarLogout}
      />
    </>
  );
}
