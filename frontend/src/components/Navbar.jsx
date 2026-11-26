import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import SolonLogo from './SolonLogo';

function enlacesPorRol(rol) {
  if (rol === 'deudor') {
    return [
      { to: '/panel', label: 'Panel principal' },
      { to: '/escaner', label: 'Escanear etiqueta' },
      { to: '/consejero', label: 'Consejero normativo' },
      { to: '/cuenta', label: 'Mi cuenta' },
    ];
  }
  if (rol === 'asesor_financiero') {
    return [{ to: '/asesor', label: 'Bandeja de asesoría' }];
  }
  if (rol === 'administrador') {
    return [{ to: '/admin', label: 'Administración' }];
  }
  if (rol === 'auditor_gobernanza') {
    return [{ to: '/auditoria', label: 'Panel de auditoría' }];
  }
  return [];
}

export default function Navbar() {
  const { usuario, autenticado, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [temaOscuro, setTemaOscuro] = useState(
    () => document.documentElement.getAttribute('data-theme') !== 'light'
  );

  const enlacesRol = usuario ? enlacesPorRol(usuario.rol) : [];

  const alternarTema = () => {
    const siguienteOscuro = !temaOscuro;
    setTemaOscuro(siguienteOscuro);
    document.documentElement.setAttribute('data-theme', siguienteOscuro ? 'dark' : 'light');
  };

  const manejarLogout = async () => {
    setMenuAbierto(false);
    await cerrarSesion('manual');
    navigate('/login');
  };

  return (
    <header className="brand-header">
      <div className="solon-container nav-inner">
        <Link to="/" onClick={() => setMenuAbierto(false)} style={{ textDecoration: 'none' }}>
          <SolonLogo variant="horizontal" size={34} />
        </Link>

        <nav className="nav-links nav-links-desktop" aria-label="Navegacion principal">
          {!autenticado ? (
            <>
              <NavLink to="/legal" className="nav-link">
                Marco legal
              </NavLink>
              <NavLink to="/login" className="nav-link">
                Iniciar sesión
              </NavLink>
              <Link to="/registro" className="btn btn-primary">
                Crear cuenta
              </Link>
            </>
          ) : (
            <>
              {enlacesRol.map((item) => (
                <NavLink key={item.to} to={item.to} className="nav-link">
                  {item.label}
                </NavLink>
              ))}
              <NavLink to="/legal" className="nav-link">
                Marco legal
              </NavLink>
            </>
          )}

          <button
            type="button"
            onClick={alternarTema}
            className="btn"
            aria-label={temaOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={temaOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {temaOscuro ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {autenticado && (
            <button type="button" onClick={manejarLogout} className="btn">
              <LogOut size={15} />
              <span>Salir</span>
            </button>
          )}
        </nav>

        <div className="nav-mobile-toggle" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={alternarTema}
            className="btn"
            aria-label={temaOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {temaOscuro ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            onClick={() => setMenuAbierto((v) => !v)}
            className="btn"
            aria-expanded={menuAbierto}
            aria-label="Abrir menu de navegacion"
          >
            {menuAbierto ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuAbierto && (
        <div
          className="nav-links-mobile solon-container"
          style={{
            paddingTop: '0.75rem',
            paddingBottom: '1rem',
            borderTop: '1px solid var(--line)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          {!autenticado ? (
            <>
              <NavLink to="/legal" className="nav-link" onClick={() => setMenuAbierto(false)}>
                Marco legal
              </NavLink>
              <NavLink to="/login" className="nav-link" onClick={() => setMenuAbierto(false)}>
                Iniciar sesión
              </NavLink>
              <Link to="/registro" className="btn btn-primary" onClick={() => setMenuAbierto(false)}>
                Crear cuenta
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
              <NavLink to="/legal" className="nav-link" onClick={() => setMenuAbierto(false)}>
                Marco legal
              </NavLink>
              <button type="button" onClick={manejarLogout} className="btn">
                <LogOut size={15} />
                <span>Cerrar sesión</span>
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}
