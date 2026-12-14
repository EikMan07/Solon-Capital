import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { usePreferencesOpcional } from '../hooks/usePreferences';
import ModalAerospaceShell from './ModalAerospaceShell';

export default function ModalBajaCuenta({
  abierto,
  onCerrar,
  onConfirmarEliminar,
  requierePassword = true,
}) {
  const { t } = usePreferencesOpcional();
  const [password, setPassword] = useState('');
  const [confirmacionTexto, setConfirmacionTexto] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!abierto) {
      setPassword('');
      setConfirmacionTexto('');
      setConfirmado(false);
      setError('');
    }
  }, [abierto]);

  const manejarEliminar = async (e) => {
    e.preventDefault();
    setError('');
    if (!confirmado) {
      setError(t('modalBaja.errorConfirmacion'));
      return;
    }
    if (requierePassword && !password) {
      setError(t('modalBaja.errorPassword'));
      return;
    }
    if (!requierePassword && confirmacionTexto.trim().toUpperCase() !== 'ELIMINAR') {
      setError(t('modalBaja.errorConfirmacionTexto'));
      return;
    }

    setEnviando(true);
    try {
      if (requierePassword) {
        await onConfirmarEliminar(password);
        setPassword('');
      } else {
        await onConfirmarEliminar({ confirmacion_texto: confirmacionTexto.trim() });
        setConfirmacionTexto('');
      }
    } catch (err) {
      setError(err?.mensaje || t('modalBaja.errorEliminar'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <ModalAerospaceShell
      abierto={Boolean(abierto)}
      onCerrar={onCerrar}
      bloquearCierre={enviando}
      maxWidth="480px"
      ariaLabelledBy="titulo-modal-baja"
    >
      <div className="modal-header" style={{ flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--dti-critico)' }}>
          <Trash2 size={18} aria-hidden="true" />
          <h3 id="titulo-modal-baja" style={{ margin: 0, fontSize: '1rem' }}>
            {t('modalBaja.titulo')}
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
        onSubmit={manejarEliminar}
        className="modal-body"
        style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}
      >
        <div className="alert alert-warning">
          {t('modalBaja.avisoLegal')}
        </div>

        {requierePassword ? (
          <div className="field">
            <label className="field-label" htmlFor="baja-password">
              {t('modalBaja.passwordLabel')}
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
        ) : (
          <div className="field">
            <label className="field-label" htmlFor="baja-confirmacion-texto">
              {t('modalBaja.confirmacionTextoLabel')}
            </label>
            <input
              id="baja-confirmacion-texto"
              type="text"
              className="input font-mono"
              value={confirmacionTexto}
              onChange={(e) => setConfirmacionTexto(e.target.value)}
              placeholder={t('modalBaja.confirmacionTextoPlaceholder')}
              autoComplete="off"
              required
            />
          </div>
        )}

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.88rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={confirmado}
            onChange={(e) => setConfirmado(e.target.checked)}
            style={{ marginTop: '0.2rem' }}
          />
          <span>{t('modalBaja.checkboxTexto')}</span>
        </label>

        {error && <div className="alert alert-error">{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <button type="button" className="btn" disabled={enviando} onClick={onCerrar}>
            {t('modalLogout.cancelar')}
          </button>
          <button type="submit" className="btn btn-danger" disabled={enviando}>
            {enviando ? t('modalBaja.procesando') : t('modalBaja.btnConfirmar')}
          </button>
        </div>
      </form>
    </ModalAerospaceShell>
  );
}
