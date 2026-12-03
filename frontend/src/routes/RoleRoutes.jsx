import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import Error401Page from '../pages/Error401Page';
import Error403Page from '../pages/Error403Page';

export default function RoleRoutes({ rolesPermitidos = [] }) {
  const { usuario, cargando } = useAuth();
  const location = useLocation();

  if (cargando) {
    return (
      <div className="solon-container solon-page">
        <div className="surface-1" style={{ padding: '2rem', textAlign: 'center' }}>
          <p className="field-help">Validando permisos de acceso...</p>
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
