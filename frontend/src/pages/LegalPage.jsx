import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Shield } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';
import TransicionPaginaAero from '../components/TransicionPaginaAero';

export default function LegalPage() {
  const { t } = usePreferences();
  const [tab, setTab] = useState('privacidad');

  return (
    <TransicionPaginaAero className="solon-container solon-page" style={{ maxWidth: '880px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.75rem' }}>
        <Shield size={22} style={{ color: 'var(--gold)' }} aria-hidden="true" />
        <h1 style={{ margin: 0, fontSize: 'clamp(1.6rem, 3vw, 2.1rem)' }}>
          {t('legal.titulo')}
        </h1>
      </div>
      <p style={{ color: 'var(--mu)', marginTop: 0, marginBottom: '1.5rem' }}>
        {t('legal.subtitulo')}
      </p>

      <div className="tab-bar" role="tablist" aria-label={t('legal.tabsAria')}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'privacidad'}
          className={`tab-btn ${tab === 'privacidad' ? 'active' : ''}`}
          onClick={() => setTab('privacidad')}
        >
          {t('legal.tabPrivacidad')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'terminos'}
          className={`tab-btn ${tab === 'terminos' ? 'active' : ''}`}
          onClick={() => setTab('terminos')}
        >
          {t('legal.tabTerminos')}
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`legal-${tab}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {tab === 'privacidad' ? (
            <article className="surface-aero" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{t('legal.privacidad.p1Titulo')}</h2>
              <p style={{ margin: 0, color: 'var(--mu)' }}>
                {t('legal.privacidad.p1Texto')}
              </p>

              <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{t('legal.privacidad.p2Titulo')}</h2>
              <p style={{ margin: 0, color: 'var(--mu)' }}>
                {t('legal.privacidad.p2Texto')}
              </p>

              <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{t('legal.privacidad.p3Titulo')}</h2>
              <p style={{ margin: 0, color: 'var(--mu)' }}>
                {t('legal.privacidad.p3Texto')}
              </p>

              <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{t('legal.privacidad.p4Titulo')}</h2>
              <p style={{ margin: 0, color: 'var(--mu)' }}>
                {t('legal.privacidad.p4Texto')}
              </p>
            </article>
          ) : (
            <article className="surface-aero" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{t('legal.terminos.t1Titulo')}</h2>
              <p style={{ margin: 0, color: 'var(--mu)' }}>
                {t('legal.terminos.t1Texto')}
              </p>

              <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{t('legal.terminos.t2Titulo')}</h2>
              <p style={{ margin: 0, color: 'var(--mu)' }}>
                {t('legal.terminos.t2Texto')}
              </p>

              <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{t('legal.terminos.t3Titulo')}</h2>
              <p style={{ margin: 0, color: 'var(--mu)' }}>
                {t('legal.terminos.t3Texto')}
              </p>

              <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{t('legal.terminos.t4Titulo')}</h2>
              <p style={{ margin: 0, color: 'var(--mu)' }}>
                {t('legal.terminos.t4Texto')}
              </p>

              <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{t('legal.terminos.t5Titulo')}</h2>
              <p style={{ margin: 0, color: 'var(--mu)' }}>
                {t('legal.terminos.t5Texto')}
              </p>
            </article>
          )}
        </motion.div>
      </AnimatePresence>
    </TransicionPaginaAero>
  );
}
