import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { apiFetch } from '../services/apiClient';

export default function ModalConsentimientoAsesor({ abierto, analisisId, onCerrar, onCreado }) {
  const [aceptado, setAceptado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  if (!abierto) {
    return null;
  }

  const manejarSolicitar = async (e) => {
    e.preventDefault();
    setError('');
    if (!aceptado) {
      setError('Debe marcar el consentimiento expreso antes de compartir su analisis.');
      return;
    }

    setEnviando(true);
    try {
      const resp = await apiFetch('/asesoria/solicitar', {
        method: 'POST',
        body: {
          analisis_id: analisisId,
          consentimiento_aceptado: true,
          version_documento: 'v1.0',
        },
      });
      setAceptado(false);
      onCreado(resp.caso);
    } catch (err) {
      setError(err?.mensaje || 'No se pudo registrar su solicitud de acompanamiento.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="titulo-modal-asesor">
      <div className="modal-panel">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheck size={18} style={{ color: 'var(--ac)' }} />
            <h3 id="titulo-modal-asesor" style={{ margin: 0, fontSize: '1rem' }}>
              Acompañamiento financiero voluntario
            </h3>
          </div>
          <button type="button" className="btn" onClick={onCerrar} aria-label="Cerrar ventana">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={manejarSolicitar} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--mu)' }}>
            En cumplimiento del derecho de autodeterminación informativa (Ley N.º 8968), ningún asesor
            financiero puede acceder a su diagnóstico sin su autorización expresa.
          </p>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--mu)' }}>
            Al autorizar esta revisión, un asesor acreditado podrá consultar las cifras de este análisis
            para emitirle una recomendación educativa. Usted podrá revocar este acceso en cualquier momento
            desde su panel principal.
          </p>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.88rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={aceptado}
              onChange={(e) => setAceptado(e.target.checked)}
              style={{ marginTop: '0.2rem' }}
            />
            <span>
              Autorizo expresamente compartir este diagnóstico de deuda con un asesor financiero bajo mi consentimiento revocable.
            </span>
          </label>

          {error && <div className="alert alert-error">{error}</div>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn" onClick={onCerrar}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={enviando}>
              {enviando ? 'Enviando solicitud...' : 'Confirmar y solicitar revisión'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
