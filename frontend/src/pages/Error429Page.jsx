import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Timer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { rutaInicioPorRol } from '../utils/formatters';
import EstadoErrorLayout from '../components/EstadoErrorLayout';

export default function Error429Page() {
  const { usuario } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = usePreferences();

  const rawRetry = location.state?.retryAfter;
  const segundosIniciales =
    rawRetry !== null &&
    rawRetry !== undefined &&
    rawRetry !== '' &&
    Number.isFinite(Number(rawRetry)) &&
    Number(rawRetry) >= 0
      ? Math.min(Math.ceil(Number(rawRetry)), 3600)
      : 60;

  const [segundosRestantes, setSegundosRestantes] = useState(segundosIniciales);

  useEffect(() => {
    setSegundosRestantes(segundosIniciales);
  }, [segundosIniciales, location.key]);

  const esperando = segundosRestantes > 0;

  useEffect(() => {
    if (!esperando || typeof window === 'undefined') {
      return undefined;
    }

    const intervalo = window.setInterval(() => {
      setSegundosRestantes((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      window.clearInterval(intervalo);
    };
  }, [esperando]);

  const rutaPrincipal = usuario ? rutaInicioPorRol(usuario.rol) : '/';
  const minutos = String(Math.floor(segundosRestantes / 60)).padStart(2, '0');
  const segundos = String(segundosRestantes % 60).padStart(2, '0');
  const tiempoFormateado = `${minutos}:${segundos}`;

  const progresoPct =
    segundosIniciales > 0
      ? Math.min(100, Math.max(0, ((segundosIniciales - segundosRestantes) / segundosIniciales) * 100))
      : 100;

  const manejarReintentar = () => {
    const rutaOrigen = location.state?.rutaOrigen;
    if (
      typeof rutaOrigen === 'string' &&
      rutaOrigen.startsWith('/') &&
      !rutaOrigen.startsWith('//') &&
      rutaOrigen !== '/429'
    ) {
      navigate(rutaOrigen, { replace: true });
      return;
    }

    if (typeof window !== 'undefined' && window.history.length > 1) {
      navigate(-1);
      return;
    }

    navigate(rutaPrincipal, { replace: true });
  };

  const detalleSecundario = (
    <div className="error-monolito-wait">
      <div className="error-monolito-wait-row">
        <span className="error-monolito-detail-label">
          {t(esperando ? 'errores.429.esperaLabel' : 'errores.429.listoLabel')}
        </span>
        <span className="error-monolito-timer font-mono tabular-nums">{tiempoFormateado}</span>
      </div>
      <div className="error-monolito-progress" aria-hidden="true">
        <div className="error-monolito-progress-fill" style={{ width: `${progresoPct}%` }} />
      </div>
    </div>
  );

  const acciones = (
    <>
      <button
        type="button"
        className="btn btn-primary btn-lg"
        disabled={esperando}
        onClick={manejarReintentar}
      >
        {esperando
          ? t('errores.429.btnEsperando').replace('{tiempo}', tiempoFormateado)
          : t('errores.429.btnReintentar')}
      </button>
      <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate(rutaPrincipal)}>
        {usuario ? t('errores.comun.btnMiPanel') : t('errores.comun.btnInicio')}
      </button>
    </>
  );

  return (
    <EstadoErrorLayout
      codigo="429"
      variante="ambar"
      icono={<Timer size={15} aria-hidden="true" />}
      etiquetaEstado={t('errores.429.insignia')}
      titulo={t('errores.429.titulo')}
      descripcion={t('errores.429.desc')}
      detalleSecundario={detalleSecundario}
      acciones={acciones}
      notaSeguridad={t('errores.comun.notaSeguridad')}
    />
  );
}
