import { LogOut, X } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';
import ModalAerospaceShell from './ModalAerospaceShell';

export default function ModalConfirmarCierreSesion({
  abierto,
  cerrando = false,
  alCancelar,
  alConfirmar,
}) {
  const { t } = usePreferences();

  return (
    <ModalAerospaceShell
      abierto={Boolean(abierto)}
      onCerrar={alCancelar}
      bloquearCierre={cerrando}
      maxWidth="460px"
      ariaLabelledBy="modal-logout-titulo"
    >
      <div className="modal-header" style={{ flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <LogOut size={18} style={{ color: 'var(--gold)' }} aria-hidden="true" />
          <h2 id="modal-logout-titulo" style={{ margin: 0, fontSize: '1.05rem' }}>
            {t('modalLogout.titulo')}
          </h2>
        </div>

        <button
          type="button"
          className="btn"
          disabled={cerrando}
          onClick={alCancelar}
          aria-label={t('modalLogout.cerrarVentana')}
          style={{ minHeight: '34px', padding: '0.35rem 0.6rem' }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div
        className="modal-body"
        style={{
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.35rem',
        }}
      >
        <p style={{ margin: 0, color: 'var(--mu)', fontSize: '0.94rem', lineHeight: 1.6 }}>
          {t('modalLogout.mensaje')}
        </p>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            gap: '0.65rem',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            disabled={cerrando}
            onClick={alCancelar}
          >
            {t('modalLogout.cancelar')}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={cerrando}
            onClick={alConfirmar}
          >
            <LogOut size={15} aria-hidden="true" />
            <span>{cerrando ? t('modalLogout.cerrando') : t('modalLogout.confirmar')}</span>
          </button>
        </div>
      </div>
    </ModalAerospaceShell>
  );
}
