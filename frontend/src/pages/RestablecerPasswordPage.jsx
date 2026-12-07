import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';
import { obtenerLongitudTexto } from '../utils/formatters';
import { restablecerPassword } from '../services/authService';
import AccesoMonolitoLayout from '../components/AccesoMonolitoLayout';
import { notificarEstadoBoveda } from '../components/BovedaSolonCanvas';

const TOKEN_HEX_REGEX = /^[a-f0-9]{64}$/i;

function evaluarFortalezaClave(clave) {
  if (!clave) {
    return { nivel: 0, claveEtiqueta: 'registro.fortalezaSinIngresar', color: 'var(--line)' };
  }
  let puntos = 0;
  if (clave.length >= 8) puntos += 1;
  if (clave.length >= 12) puntos += 1;
  if (/[A-Z]/.test(clave) && /[a-z]/.test(clave)) puntos += 1;
  if (/[0-9]/.test(clave) && /[^A-Za-z0-9]/.test(clave)) puntos += 1;

  if (puntos <= 1) return { nivel: 1, claveEtiqueta: 'registro.fortalezaInicial', color: '#F43F5E' };
  if (puntos === 2) return { nivel: 2, claveEtiqueta: 'registro.fortalezaBasica', color: '#F97316' };
  if (puntos === 3) return { nivel: 3, claveEtiqueta: 'registro.fortalezaFuerte', color: '#F5B73B' };
  return { nivel: 4, claveEtiqueta: 'registro.fortalezaOptima', color: '#38BDF8' };
}

export default function RestablecerPasswordPage() {
  const { t } = usePreferences();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();
  const tokenFormatoValido = TOKEN_HEX_REGEX.test(token);

  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmacionPassword, setConfirmacionPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [completado, setCompletado] = useState(false);
  const [error, setError] = useState('');

  const fortaleza = useMemo(() => evaluarFortalezaClave(nuevaPassword), [nuevaPassword]);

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

    const bytes = obtenerLongitudTexto(nuevaPassword);
    if (bytes < 8 || bytes > 72) {
      setError(t('registro.errorPassword'));
      return;
    }
    if (nuevaPassword !== confirmacionPassword) {
      setError(t('restablecer.errorCoincidencia'));
      return;
    }

    setEnviando(true);
    try {
      await restablecerPassword({ token, nueva_password: nuevaPassword });
      setCompletado(true);
      setNuevaPassword('');
      setConfirmacionPassword('');
    } catch (err) {
      setError(err?.mensaje || t('restablecer.errorGeneral'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AccesoMonolitoLayout
      modo="restablecer"
      titulo={t('restablecer.titulo')}
      subtitulo={t('restablecer.subtitulo')}
      maxWidth="460px"
      mostrarSelectorModo={false}
    >
      {error && (
        <div className="alert alert-error" style={{ marginBottom: '0.9rem' }}>
          {error}
        </div>
      )}

      {!tokenFormatoValido ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="alert alert-warning" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} aria-hidden="true" />
            <p style={{ margin: 0, fontSize: '0.9rem' }}>{t('restablecer.tokenFaltante')}</p>
          </div>
          <Link to="/recuperar-password" className="btn btn-primary" style={{ width: '100%', textAlign: 'center' }}>
            {t('restablecer.solicitarNuevo')}
          </Link>
        </div>
      ) : completado ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="alert alert-info" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} aria-hidden="true" />
            <div>
              <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{t('restablecer.exitoTitulo')}</div>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>{t('restablecer.exitoMensaje')}</p>
            </div>
          </div>
          <Link to="/login" className="btn btn-primary" style={{ width: '100%', textAlign: 'center' }}>
            {t('restablecer.irLogin')}
          </Link>
        </div>
      ) : (
        <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <div className="field">
            <label className="field-label" htmlFor="reset-password">
              {t('restablecer.nuevaLabel')}
            </label>
            <div className="password-field-wrap input-icon-wrap">
              <span className="input-icon-left" aria-hidden="true">
                <Lock size={16} />
              </span>
              <input
                id="reset-password"
                type={mostrarPassword ? 'text' : 'password'}
                className="input input-with-icon"
                value={nuevaPassword}
                onChange={(e) => setNuevaPassword(e.target.value)}
                onFocus={() => notificarEstadoBoveda({ mode: 'auth', vaultLocked: true })}
                onBlur={() => notificarEstadoBoveda({ mode: 'auth', vaultLocked: false })}
                autoComplete="new-password"
                placeholder={t('registro.passwordPlaceholder')}
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setMostrarPassword((v) => !v)}
                aria-label={mostrarPassword ? t('login.ocultarPassword') : t('login.mostrarPassword')}
              >
                {mostrarPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <div className="strength-bars" aria-hidden="true">
              {[1, 2, 3, 4].map((nivel) => (
                <span
                  key={nivel}
                  className="strength-bar-seg"
                  style={{
                    backgroundColor: fortaleza.nivel >= nivel ? fortaleza.color : 'var(--line)',
                  }}
                />
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <span className="field-help">{t('registro.passwordAyuda')}</span>
              <span
                className={`font-mono ${fortaleza.nivel === 0 ? 'strength-label--vacio' : ''}`}
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  ...(fortaleza.nivel > 0 ? { color: fortaleza.color } : {}),
                }}
              >
                {t(fortaleza.claveEtiqueta)}
              </span>
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="reset-password-confirm">
              {t('restablecer.confirmarLabel')}
            </label>
            <div className="password-field-wrap input-icon-wrap">
              <span className="input-icon-left" aria-hidden="true">
                <Lock size={16} />
              </span>
              <input
                id="reset-password-confirm"
                type={mostrarConfirmacion ? 'text' : 'password'}
                className="input input-with-icon"
                value={confirmacionPassword}
                onChange={(e) => setConfirmacionPassword(e.target.value)}
                onFocus={() => notificarEstadoBoveda({ mode: 'auth', vaultLocked: true })}
                onBlur={() => notificarEstadoBoveda({ mode: 'auth', vaultLocked: false })}
                autoComplete="new-password"
                placeholder={t('restablecer.confirmarPlaceholder')}
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setMostrarConfirmacion((v) => !v)}
                aria-label={mostrarConfirmacion ? t('login.ocultarPassword') : t('login.mostrarPassword')}
              >
                {mostrarConfirmacion ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={enviando}>
            {enviando ? t('restablecer.guardando') : t('restablecer.btnGuardar')}
          </button>

          <p style={{ margin: '0.2rem 0 0 0', textAlign: 'center', fontSize: '0.85rem', color: 'var(--mu)' }}>
            <Link to="/recuperar-password">{t('restablecer.solicitarNuevo')}</Link>
          </p>
        </form>
      )}
    </AccesoMonolitoLayout>
  );
}
