import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { rutaInicioPorRol } from '../utils/formatters';
import EstadoErrorLayout from '../components/EstadoErrorLayout';

export default function Error403Page() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const { t } = usePreferences();

  const rutaPrincipal = usuario ? rutaInicioPorRol(usuario.rol) : '/';

  const manejarVolverAtras = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(rutaPrincipal, { replace: true });
  };

  const acciones = (
    <>
      <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate(rutaPrincipal)}>
        {usuario ? t('errores.comun.btnMiPanel') : t('errores.comun.btnInicio')}
      </button>
      <button type="button" className="btn btn-secondary btn-lg" onClick={manejarVolverAtras}>
        {t('errores.comun.btnVolverAtras')}
      </button>
    </>
  );

  return (
    <EstadoErrorLayout
      codigo="403"
      variante="terracota"
      icono={<ShieldAlert size={15} aria-hidden="true" />}
      etiquetaEstado={t('errores.403.insignia')}
      titulo={t('errores.403.titulo')}
      descripcion={t('errores.403.desc')}
      acciones={acciones}
      notaSeguridad={t('errores.comun.notaSeguridad')}
    />
  );
}
