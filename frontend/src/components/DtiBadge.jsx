import { AlertCircle, AlertTriangle, CheckCircle2, OctagonAlert, ShieldAlert } from 'lucide-react';
import { formatearPorcentaje, tieneValorNumerico } from '../utils/formatters';

const CONFIG_TRAMOS = {
  saludable: {
    etiqueta: 'Saludable',
    rango: 'Hasta 25.00%',
    color: 'var(--dti-saludable)',
    Icono: CheckCircle2,
  },
  precaucion: {
    etiqueta: 'Precaución',
    rango: '25.01% a 35.00%',
    color: 'var(--dti-precaucion)',
    Icono: AlertTriangle,
  },
  riesgo_alto: {
    etiqueta: 'Riesgo elevado',
    rango: '35.01% a 50.00%',
    color: 'var(--dti-riesgo-alto)',
    Icono: OctagonAlert,
  },
  sobreendeudamiento_critico: {
    etiqueta: 'Sobreendeudamiento crítico',
    rango: 'Más de 50.00%',
    color: 'var(--dti-critico)',
    Icono: ShieldAlert,
  },
};

export default function DtiBadge({ dtiPorcentaje, tramoDti, deficitFlujo = false, compacto = false }) {
  const cfg = CONFIG_TRAMOS[tramoDti] || CONFIG_TRAMOS.precaucion;
  const IconoTramo = cfg.Icono;
  const pct = tieneValorNumerico(dtiPorcentaje) ? Number(dtiPorcentaje) : 0;
  const posicionAguja = Math.min(100, Math.max(0, (pct / 70) * 100));

  if (compacto) {
    return (
      <span
        className="badge dti-badge-refuerzo font-mono"
        data-tramo={tramoDti || 'precaucion'}
        style={{
          borderColor: cfg.color,
          color: cfg.color,
          whiteSpace: 'nowrap',
        }}
      >
        <IconoTramo size={13} aria-hidden="true" />
        <span>{formatearPorcentaje(pct)}</span>
        <span>·</span>
        <span>{cfg.etiqueta}</span>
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
          <strong>{cfg.etiqueta}</strong>
          <span>·</span>
          <span>{cfg.rango}</span>
        </span>
        <span
          className="font-mono tabular-nums"
          style={{ fontSize: '1.35rem', fontWeight: 700, color: cfg.color, whiteSpace: 'nowrap' }}
        >
          {formatearPorcentaje(pct)}
        </span>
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
          <span>Déficit de flujo mensual: la nueva cuota supera su excedente disponible tras gastos fijos.</span>
        </div>
      )}
    </div>
  );
}
