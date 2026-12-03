import { useLocation, useNavigate } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';
import EstadoErrorLayout from '../components/EstadoErrorLayout';

export default function Error401Page({ motivoProp = null, fromProp = null }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = usePreferences();

  const motivo = motivoProp || location.state?.motivo || 'requerida';
  const esExpirada = motivo === 'expirada';
  const rutaDestino = fromProp || location.state?.from || null;

  const acciones = (
    <>
      <button
        type="button"
        className="btn btn-primary btn-lg"
        onClick={() => navigate('/login', rutaDestino ? { state: { from: rutaDestino } } : undefined)}
      >
        {t('errores.401.btnIniciarSesion')}
      </button>
      <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate('/')}>
        {t('errores.comun.btnInicio')}
      </button>
    </>
  );

  return (
    <EstadoErrorLayout
      codigo="401"
      variante="oro"
      icono={<LockKeyhole size={15} aria-hidden="true" />}
      etiquetaEstado={t(esExpirada ? 'errores.401.insigniaExpirada' : 'errores.401.insigniaRequerida')}
      titulo={t(esExpirada ? 'errores.401.tituloExpirada' : 'errores.401.tituloRequerida')}
      descripcion={t(esExpirada ? 'errores.401.descExpirada' : 'errores.401.descRequerida')}
      acciones={acciones}
      notaSeguridad={t('errores.comun.notaSeguridad')}
    />
  );
}
