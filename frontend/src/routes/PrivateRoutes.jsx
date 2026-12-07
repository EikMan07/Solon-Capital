import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { usePreferencesOpcional } from '../hooks/usePreferences';
import Error401Page from '../pages/Error401Page';

export default function PrivateRoutes() {
  const { autenticado, cargando, mensajeSesion } = useAuth();
  const { t } = usePreferencesOpcional();
  const location = useLocation();

  if (cargando) {
    return (
      <div className="solon-container solon-page">
        <div className="surface-1" style={{ padding: '2rem', textAlign: 'center' }}>
          <p className="field-help">{t('rutas.verificandoSesion')}</p>
        </div>
      </div>
    );
  }

  if (!autenticado) {
    return <Error401Page motivoProp={mensajeSesion ? 'expirada' : 'requerida'} fromProp={location} />;
  }

  return <Outlet />;
}
