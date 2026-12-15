import { AlertCircle, AlertTriangle, CheckCircle2, OctagonAlert, ShieldAlert } from 'lucide-react';
import { usePreferencesOpcional } from '../hooks/usePreferences';
import { formatearPorcentaje, tieneValorNumerico } from '../utils/formatters';

const CONFIG_TRAMOS = {
  saludable: {
    claveEtiqueta: 'tramoDti.saludable',
    claveRango: 'tramoDti.rangoSaludable',
    color: 'var(--dti-saludable)',
    Icono: CheckCircle2,
  },
  precaucion: {
    claveEtiqueta: 'tramoDti.precaucion',
    claveRango: 'tramoDti.rangoPrecaucion',
    color: 'var(--dti-precaucion)',
    Icono: AlertTriangle,
  },
  riesgo_alto: {
    claveEtiqueta: 'tramoDti.riesgoAlto',
    claveRango: 'tramoDti.rangoRiesgoAlto',
    color: 'var(--dti-riesgo-alto)',
    Icono: OctagonAlert,
  },
  sobreendeudamiento_critico: {
    claveEtiqueta: 'tramoDti.critico',
    claveRango: 'tramoDti.rangoCritico',
    color: 'var(--dti-critico)',
    Icono: ShieldAlert,
  },
};

export default function DtiBadge({
  dtiPorcentaje,
  tramoDti,
  deficitFlujo = false,
  compacto = false,
  mostrarPorcentaje = true,
}) {
  const { t } = usePreferencesOpcional();
  const cfg = CONFIG_TRAMOS[tramoDti] || CONFIG_TRAMOS.precaucion;
  const IconoTramo = cfg.Icono;
  const etiqueta = t(cfg.claveEtiqueta);
  const rango = t(cfg.claveRango);
  const pct = tieneValorNumerico(dtiPorcentaje) ? Number(dtiPorcentaje) : 0;
  const posicionAguja = Math.min(100, Math.max(0, (pct / 70) * 100));

  if (compacto) {
    return (
      <span
        className={`badge dti-badge-refuerzo ${mostrarPorcentaje ? 'font-mono' : ''}`}
        data-tramo={tramoDti || 'precaucion'}
        style={{
          borderColor: cfg.color,
          color: cfg.color,
          whiteSpace: 'nowrap',
        }}
      >
        <IconoTramo size={13} aria-hidden="true" />
        {mostrarPorcentaje && (
          <>
            <span>{formatearPorcentaje(pct)}</span>
            <span>·</span>
          </>
        )}
        <span>{etiqueta}</span>
      </span>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <span
          className="badge dti-badge-refuerzo"
          data-tramo={tramoDti || 'precaucion'}
          style={{
            borderColor: cfg.color,
            color: cfg.color,
            whiteSpace: 'nowrap',
          }}
        >
          <IconoTramo size={14} aria-hidden="true" />
          <strong>{etiqueta}</strong>
          <span>·</span>
          <span>{rango}</span>
        </span>
        {mostrarPorcentaje && (
          <span
            className="font-mono tabular-nums"
            style={{ fontSize: '1.35rem', fontWeight: 700, color: cfg.color, whiteSpace: 'nowrap' }}
          >
            {formatearPorcentaje(pct)}
          </span>
        )}
      </div>

      <div className="dti-track" aria-hidden="true">
        <div className="dti-needle" style={{ left: `calc(${posicionAguja}% - 2.5px)` }} />
      </div>

      {deficitFlujo && (
        <div
          className="alert"
          style={{
            borderColor: 'var(--dti-critico)',
            color: 'var(--dti-critico)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.55rem 0.75rem',
            fontSize: '0.82rem',
          }}
        >
          <AlertCircle size={16} />
          <span>{t('tramoDti.deficitAlerta')}</span>
        </div>
      )}
    </div>
  );
}
