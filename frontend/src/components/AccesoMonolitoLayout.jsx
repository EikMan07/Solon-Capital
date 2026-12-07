import { Link } from 'react-router-dom';
import { Cpu, Lock, Scale } from 'lucide-react';
import { usePreferencesOpcional } from '../hooks/usePreferences';
import SolonLogo from './SolonLogo';
import TransicionPaginaAero from './TransicionPaginaAero';

export default function AccesoMonolitoLayout({
  modo = 'login',
  titulo,
  subtitulo,
  maxWidth = '450px',
  mostrarSelectorModo = true,
  children,
}) {
  const { t } = usePreferencesOpcional();

  return (
    <div className="monolith-stage">
      <TransicionPaginaAero style={{ width: '100%', maxWidth }}>
        <section className="monolito-card" style={{ maxWidth }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            marginBottom: '1.1rem',
            textAlign: 'center',
          }}
        >
          <SolonLogo variant="apilado" size={44} />
          <h1 style={{ marginTop: '0.85rem', marginBottom: '0.2rem', fontSize: '1.4rem' }}>{titulo}</h1>
          <p className="field-help" style={{ margin: 0, maxWidth: '38ch' }}>
            {subtitulo}
          </p>
        </div>

        {mostrarSelectorModo && (
          <nav className="monolith-tabs" aria-label={t('acceso.tabsAria')}>
            <Link to="/login" className={`monolith-tab ${modo === 'login' ? 'active' : ''}`}>
              {t('acceso.tabLogin')}
            </Link>
            <Link to="/registro" className={`monolith-tab ${modo === 'registro' ? 'active' : ''}`}>
              {t('acceso.tabRegistro')}
            </Link>
          </nav>
        )}

        {children}

        <div className="monolith-guarantees" aria-label={t('acceso.garantiasAria')}>
          <span className="monolith-guarantee-item">
            <Lock size={13} style={{ color: 'var(--gold)' }} aria-hidden="true" />
            <span>{t('acceso.garantiaCifrado')}</span>
          </span>
          <span className="monolith-guarantee-item">
            <Cpu size={13} style={{ color: 'var(--gold)' }} aria-hidden="true" />
            <span>{t('acceso.garantiaMemoria')}</span>
          </span>
          <span className="monolith-guarantee-item">
            <Scale size={13} style={{ color: 'var(--gold)' }} aria-hidden="true" />
            <span>{t('acceso.garantiaLey')}</span>
          </span>
        </div>
      </section>
      </TransicionPaginaAero>
    </div>
  );
}
