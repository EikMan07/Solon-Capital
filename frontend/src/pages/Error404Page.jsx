import { useLocation, useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { rutaInicioPorRol } from '../utils/formatters';
import EstadoErrorLayout from '../components/EstadoErrorLayout';

export default function Error404Page() {
  const { usuario } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = usePreferences();

  const rutaPrincipal = usuario ? rutaInicioPorRol(usuario.rol) : '/';
  const mostrarRuta = Boolean(location.pathname && location.pathname !== '/404');

  const manejarVolverAtras = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(rutaPrincipal, { replace: true });
  };

  const detalleSecundario = mostrarRuta ? (
    <div className="error-monolito-detail-row">
      <span className="error-monolito-detail-label">{t('errores.404.rutaLabel')}</span>
      <code className="error-monolito-path font-mono">{location.pathname}</code>
    </div>
  ) : null;

  const acciones = (
    <>
      <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate(rutaPrincipal)}>
        {usuario ? t('errores.comun.btnMiPanel') : t('errores.comun.btnIrInicio')}
      </button>
      <button type="button" className="btn btn-secondary btn-lg" onClick={manejarVolverAtras}>
        {t('errores.comun.btnVolverAtras')}
      </button>
    </>
  );

  return (
    <EstadoErrorLayout
      codigo="404"
      variante="egeo"
      icono={<Compass size={15} aria-hidden="true" />}
      etiquetaEstado={t('errores.404.insignia')}
      titulo={t('errores.404.titulo')}
      descripcion={t('errores.404.desc')}
      detalleSecundario={detalleSecundario}
      acciones={acciones}
      notaSeguridad={t('errores.comun.notaSeguridad')}
    />
  );
}
