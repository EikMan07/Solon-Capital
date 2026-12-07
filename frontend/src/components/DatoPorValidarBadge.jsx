import { AlertTriangle } from 'lucide-react';
import { usePreferencesOpcional } from '../hooks/usePreferences';

export default function DatoPorValidarBadge({ detalle = '' }) {
  const { t } = usePreferencesOpcional();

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
        title={detalle || t('componentes.datoPorValidar.tituloDefault')}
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
        <span>[{t('componentes.datoPorValidar.etiqueta')}]</span>
      </span>
      {detalle && (
        <span style={{ fontSize: '0.78rem', color: 'var(--dti-precaucion)', fontWeight: 500 }}>
          {detalle}
        </span>
      )}
    </div>
  );
}
