import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { rutaInicioPorRol } from '../utils/formatters';

export default function RoleRoute({ rolesPermitidos = [], children }) {
  const { usuario, cargando } = useAuth();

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
    return <Navigate to="/login" replace />;
  }

  if (!rolesPermitidos.includes(usuario.rol)) {
    return <Navigate to={rutaInicioPorRol(usuario.rol)} replace />;
  }

  return children;
}
