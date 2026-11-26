import { AlertTriangle } from 'lucide-react';

export default function DatoPorValidarBadge({ detalle = '' }) {
  return (
    <span
      className="badge font-mono"
      title={detalle || 'Dato pendiente de confirmacion manual por el usuario.'}
      style={{
        borderColor: 'var(--dti-precaucion)',
        color: 'var(--dti-precaucion)',
        backgroundColor: 'var(--glow-gold)',
      }}
    >
      <AlertTriangle size={13} aria-hidden="true" />
      <span>[DATO POR VALIDAR]</span>
      {detalle && <span style={{ fontFamily: 'var(--font-body)', fontWeight: 500 }}>· {detalle}</span>}
    </span>
  );
}
