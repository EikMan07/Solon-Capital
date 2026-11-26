import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { apiFetch } from '../services/apiClient';

export default function ModalBajaCuenta({ abierto, onCerrar, onEliminada }) {
  const [password, setPassword] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  if (!abierto) {
    return null;
  }

  const manejarEliminar = async (e) => {
    e.preventDefault();
    setError('');
    if (!confirmado) {
      setError('Confirme que comprende que la eliminacion de cuenta es permanente.');
      return;
    }
    if (!password) {
      setError('Ingrese su contraseña actual para verificar su identidad.');
      return;
    }

    setEnviando(true);
    try {
      const resp = await apiFetch('/cuenta', {
        method: 'DELETE',
        body: { password },
      });
      setPassword('');
      onEliminada(resp);
    } catch (err) {
      setError(err?.mensaje || 'No se pudo completar la eliminacion de la cuenta.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="titulo-modal-baja">
      <div className="modal-panel">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--dti-critico)' }}>
            <Trash2 size={18} />
            <h3 id="titulo-modal-baja" style={{ margin: 0, fontSize: '1rem' }}>
              Eliminar cuenta de forma definitiva
            </h3>
          </div>
          <button type="button" className="btn" onClick={onCerrar} aria-label="Cerrar ventana">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={manejarEliminar} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="alert alert-warning">
            Conforme al derecho de supresión de la Ley N.º 8968, esta acción elimina físicamente su usuario,
            sus deudas registradas y sus análisis de crédito, y anonimiza de forma irreversible los registros de auditoría.
          </div>

          <div className="field">
            <label className="field-label" htmlFor="baja-password">
              Contraseña actual
            </label>
            <input
              id="baja-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.88rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={confirmado}
              onChange={(e) => setConfirmado(e.target.checked)}
              style={{ marginTop: '0.2rem' }}
            />
            <span>Comprendo que esta acción es irreversible y cerrará mi sesión de inmediato.</span>
          </label>

          {error && <div className="alert alert-error">{error}</div>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn" onClick={onCerrar}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-danger" disabled={enviando}>
              {enviando ? 'Procesando baja...' : 'Eliminar cuenta definitivamente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
