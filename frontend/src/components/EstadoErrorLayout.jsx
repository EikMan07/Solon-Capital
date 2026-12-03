import { useEffect } from 'react';
import { Lock } from 'lucide-react';
import SolonLogo from './SolonLogo';

export default function EstadoErrorLayout({
  codigo,
  variante = 'egeo',
  icono,
  etiquetaEstado,
  titulo,
  descripcion,
  detalleSecundario = null,
  acciones,
  notaSeguridad,
}) {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.dispatchEvent(
      new CustomEvent('solon:vault-state', {
        detail: {
          mode: 'error',
          errorCode: codigo,
          variant: variante,
        },
      })
    );

    return () => {
      window.dispatchEvent(
        new CustomEvent('solon:vault-state', {
          detail: {
            mode: 'default',
            tramo: 'default',
            vaultLocked: false,
          },
        })
      );
    };
  }, [codigo, variante]);

  return (
    <div className="error-monolito-wrap">
      <section
        className={`error-monolito-card error-monolito-card--${variante}`}
        data-variante={variante}
        role="status"
        aria-live="polite"
      >
        <div className="error-monolito-bar" aria-hidden="true" />

        <div className="error-monolito-head">
          <SolonLogo variant="apilado" size={40} />
          <div className="error-monolito-code font-mono tabular-nums">{codigo}</div>
          <div className="error-monolito-badge" data-variante={variante}>
            {icono}
            <span>{etiquetaEstado}</span>
          </div>
        </div>

        <h1 className="error-monolito-title">{titulo}</h1>
        <p className="error-monolito-desc">{descripcion}</p>

        {detalleSecundario ? <div className="error-monolito-detail">{detalleSecundario}</div> : null}

        <div className="error-monolito-actions">{acciones}</div>

        <div className="error-monolito-footer">
          <Lock size={13} aria-hidden="true" style={{ color: 'var(--gold)', flexShrink: 0 }} />
          <span>{notaSeguridad}</span>
        </div>
      </section>
    </div>
  );
}
