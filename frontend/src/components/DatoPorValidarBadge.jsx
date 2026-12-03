import { AlertTriangle } from 'lucide-react';

export default function DatoPorValidarBadge({ detalle = '' }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '6px',
      }}
    >
      <span
        className="badge font-mono"
        title={detalle || 'Dato pendiente de confirmación manual por la persona usuaria.'}
        style={{
          borderColor: 'var(--dti-precaucion)',
          color: 'var(--dti-precaucion)',
          backgroundColor: 'var(--glow-gold)',
          whiteSpace: 'nowrap',
          display: 'inline-flex',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        <AlertTriangle size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
        <span>[DATO POR VALIDAR]</span>
      </span>
      {detalle && (
        <span style={{ fontSize: '0.78rem', color: 'var(--dti-precaucion)', fontWeight: 500 }}>
          {detalle}
        </span>
      )}
    </div>
  );
}
