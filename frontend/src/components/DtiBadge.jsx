import { AlertCircle } from 'lucide-react';
import { formatearPorcentaje, tieneValorNumerico } from '../utils/formatters';

const CONFIG_TRAMOS = {
  saludable: {
    etiqueta: 'Saludable',
    rango: 'Hasta 25.00%',
    color: 'var(--dti-saludable)',
  },
  precaucion: {
    etiqueta: 'Precaución',
    rango: 'De 25.01% a 35.00%',
    color: 'var(--dti-precaucion)',
  },
  riesgo_alto: {
    etiqueta: 'Riesgo alto',
    rango: 'De 35.01% a 50.00%',
    color: 'var(--dti-riesgo-alto)',
  },
  sobreendeudamiento_critico: {
    etiqueta: 'Sobreendeudamiento crítico',
    rango: 'Superior a 50.00%',
    color: 'var(--dti-critico)',
  },
};

export default function DtiBadge({ dtiPorcentaje, tramoDti, deficitFlujo = false, compacto = false }) {
  const cfg = CONFIG_TRAMOS[tramoDti] || CONFIG_TRAMOS.precaucion;
  const pct = tieneValorNumerico(dtiPorcentaje) ? Number(dtiPorcentaje) : 0;
  const posicionAguja = Math.min(100, Math.max(0, (pct / 70) * 100));

  if (compacto) {
    return (
      <span
        className="badge font-mono"
        style={{
          borderColor: cfg.color,
          color: cfg.color,
        }}
      >
        <span>{formatearPorcentaje(pct)}</span>
        <span>·</span>
        <span>{cfg.etiqueta}</span>
      </span>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
        <span
          className="badge"
          style={{
            borderColor: cfg.color,
            color: cfg.color,
          }}
        >
          <strong>{cfg.etiqueta}</strong>
          <span>({cfg.rango})</span>
        </span>
        <span className="font-mono tabular-nums" style={{ fontSize: '1.35rem', fontWeight: 700, color: cfg.color }}>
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
