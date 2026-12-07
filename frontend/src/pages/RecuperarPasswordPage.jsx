import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';
import { solicitarRecuperacionPassword } from '../services/authService';
import AccesoMonolitoLayout from '../components/AccesoMonolitoLayout';
import { notificarEstadoBoveda } from '../components/BovedaSolonCanvas';

export default function RecuperarPasswordPage() {
  const { t } = usePreferences();
  const [correo, setCorreo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    notificarEstadoBoveda({ mode: 'auth', vaultLocked: false });
    return () => {
      notificarEstadoBoveda({ mode: 'default', vaultLocked: false });
    };
  }, []);

  const manejarSubmit = async (e) => {
    e.preventDefault();
    if (enviando) return;
    setError('');
    setEnviando(true);
    try {
      await solicitarRecuperacionPassword(correo.trim());
      setEnviado(true);
    } catch (err) {
      setError(err?.mensaje || t('recuperar.errorSolicitud'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AccesoMonolitoLayout
      modo="recuperar"
      titulo={t('recuperar.titulo')}
      subtitulo={t('recuperar.subtitulo')}
      maxWidth="460px"
      mostrarSelectorModo={false}
    >
      {error && (
        <div className="alert alert-error" style={{ marginBottom: '0.9rem' }}>
          {error}
        </div>
      )}

      {enviado ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="alert alert-info" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} aria-hidden="true" />
            <div>
              <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{t('recuperar.enviadoTitulo')}</div>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>{t('recuperar.enviadoMensaje')}</p>
            </div>
          </div>

          <Link to="/login" className="btn btn-primary" style={{ width: '100%', textAlign: 'center' }}>
            {t('recuperar.volverLogin')}
          </Link>
        </div>
      ) : (
        <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <div className="field">
            <label className="field-label" htmlFor="recuperar-correo">
              {t('login.correoLabel')}
            </label>
            <div className="input-icon-wrap">
              <span className="input-icon-left" aria-hidden="true">
                <Mail size={16} />
              </span>
              <input
                id="recuperar-correo"
                type="email"
                className="input input-with-icon"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                autoComplete="email"
                placeholder={t('recuperar.correoPlaceholder')}
                required
              />
            </div>
            <span className="field-help">{t('recuperar.ayudaCorreo')}</span>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={enviando}>
            {enviando ? t('recuperar.enviando') : t('recuperar.btnEnviar')}
          </button>

          <p style={{ margin: '0.2rem 0 0 0', textAlign: 'center', fontSize: '0.85rem', color: 'var(--mu)' }}>
            <Link to="/login">{t('recuperar.volverLogin')}</Link>
          </p>
        </form>
      )}
    </AccesoMonolitoLayout>
  );
}
