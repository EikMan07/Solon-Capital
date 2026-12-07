import { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { usePreferencesOpcional } from '../hooks/usePreferences';
import ModalAerospaceShell from './ModalAerospaceShell';

export default function ModalConsentimientoAsesor({ abierto, analisisId, onCerrar, onSolicitar }) {
  const { t } = usePreferencesOpcional();
  const [aceptado, setAceptado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!abierto) {
      setAceptado(false);
      setError('');
    }
  }, [abierto]);

  const manejarSolicitar = async (e) => {
    e.preventDefault();
    setError('');
    if (!aceptado) {
      setError(t('modalAsesor.errorConsentimiento'));
      return;
    }

    setEnviando(true);
    try {
      await onSolicitar(analisisId);
      setAceptado(false);
    } catch (err) {
      setError(err?.mensaje || t('modalAsesor.errorRegistro'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <ModalAerospaceShell
      abierto={Boolean(abierto)}
      onCerrar={onCerrar}
      bloquearCierre={enviando}
      maxWidth="520px"
      ariaLabelledBy="titulo-modal-asesor"
    >
      <div className="modal-header" style={{ flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={18} style={{ color: 'var(--ac)' }} aria-hidden="true" />
          <h3 id="titulo-modal-asesor" style={{ margin: 0, fontSize: '1rem' }}>
            {t('modalAsesor.titulo')}
          </h3>
        </div>
        <button
          type="button"
          className="btn"
          disabled={enviando}
          onClick={onCerrar}
          aria-label={t('modalAsesor.cerrarAria')}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <form
        onSubmit={manejarSolicitar}
        className="modal-body"
        style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}
      >
        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--mu)' }}>
          {t('modalAsesor.parrafo1')}
        </p>
        <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--mu)' }}>
          {t('modalAsesor.parrafo2')}
        </p>

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.88rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={aceptado}
            onChange={(e) => setAceptado(e.target.checked)}
            style={{ marginTop: '0.2rem' }}
          />
          <span>{t('modalAsesor.checkboxTexto')}</span>
        </label>

        {error && <div className="alert alert-error">{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <button type="button" className="btn" disabled={enviando} onClick={onCerrar}>
            {t('modalLogout.cancelar')}
          </button>
          <button type="submit" className="btn btn-primary" disabled={enviando}>
            {enviando ? t('modalAsesor.enviando') : t('modalAsesor.btnConfirmar')}
          </button>
        </div>
      </form>
    </ModalAerospaceShell>
  );
}
