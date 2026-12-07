import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { usePreferencesOpcional } from '../hooks/usePreferences';
import Error401Page from '../pages/Error401Page';
import Error403Page from '../pages/Error403Page';

export default function RoleRoutes({ rolesPermitidos = [] }) {
  const { usuario, cargando } = useAuth();
  const { t } = usePreferencesOpcional();
  const location = useLocation();

  if (cargando) {
    return (
      <div className="solon-container solon-page">
        <div
          className="surface-1 ruta-verificando-card"
          role="status"
          aria-live="polite"
        >
          <span className="ruta-verificando-indicador" aria-hidden="true" />
          <p className="field-help" style={{ margin: 0 }}>
            {t('rutas.validandoPermisos')}
          </p>
        </div>
      </div>
    );
  }

  if (!usuario) {
    return <Error401Page motivoProp="requerida" fromProp={location} />;
  }

  if (!rolesPermitidos.includes(usuario.rol)) {
    return <Error403Page />;
  }

  return <Outlet />;
}
