import { useState } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { BookOpen, MessageSquareText, Send } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { usePreferences } from '../hooks/usePreferences';
import TransicionPaginaAero from '../components/TransicionPaginaAero';

const COMPONENTES_MARKDOWN = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
};

export default function ConsejeroRagPage() {
  const { t } = usePreferences();
  const [pregunta, setPregunta] = useState('');
  const [respuesta, setRespuesta] = useState(null);
  const [consultando, setConsultando] = useState(false);
  const [error, setError] = useState('');

  const manejarConsulta = async (e) => {
    e.preventDefault();
    setError('');
    if (pregunta.trim().length < 5) {
      setRespuesta(null);
      setError(t('consejero.errorMinimo'));
      return;
    }

    setConsultando(true);
    try {
      const data = await apiFetch('/rag/consultar', {
        method: 'POST',
        body: { pregunta: pregunta.trim() },
      });
      setRespuesta(data);
    } catch (err) {
      setRespuesta(null);
      setError(err?.mensaje || t('consejero.errorConsulta'));
    } finally {
      setConsultando(false);
    }
  };

  return (
    <TransicionPaginaAero className="solon-container solon-page" style={{ maxWidth: '880px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <BookOpen size={22} style={{ color: 'var(--gold)' }} />
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>
            {t('consejero.titulo')}
          </h1>
        </div>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          {t('consejero.subtitulo')}
        </p>
      </div>

      <div
        className="aero-panel"
        style={{
          padding: '0.95rem 1.15rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: '1 1 280px' }}>
          <MessageSquareText size={18} style={{ color: 'var(--ac)', flexShrink: 0 }} aria-hidden="true" />
          <span style={{ fontSize: '0.9rem' }}>{t('consejero.avisoAsistenteTexto')}</span>
        </div>
        <Link to="/asistente" className="btn btn-secondary">
          {t('consejero.avisoAsistenteBtn')}
        </Link>
      </div>

      <form onSubmit={manejarConsulta} className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <label className="field-label" htmlFor="rag-pregunta">
          {t('consejero.labelPregunta')}
        </label>
        <textarea
          id="rag-pregunta"
          className="textarea"
          rows={3}
          maxLength={600}
          value={pregunta}
          onChange={(e) => setPregunta(e.target.value)}
          placeholder={t('consejero.placeholder')}
          required
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="field-help">{t('consejero.notaFidelidad')}</span>
          <button type="submit" className="btn btn-primary" disabled={consultando}>
            <Send size={15} />
            <span>{consultando ? t('consejero.btnConsultando') : t('consejero.btnConsultar')}</span>
          </button>
        </div>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {consultando && (
        <div role="status" aria-live="polite" className="consejero-estado-carga">
          <BookOpen size={16} aria-hidden="true" />
          <span>{t('consejero.consultandoAviso')}</span>
        </div>
      )}

      {respuesta && (
        <section
          className={`surface-aero consejero-resultado${consultando ? ' consejero-resultado--cargando' : ''}`}
          aria-busy={consultando}
          style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          {respuesta.fail_closed && (
            <div className="alert alert-warning">
              {t('consejero.sinCoincidencias')}
            </div>
          )}

          <div style={{ lineHeight: 1.65 }}>
            <ReactMarkdown components={COMPONENTES_MARKDOWN}>
              {respuesta.respuesta_markdown}
            </ReactMarkdown>
          </div>

          {Array.isArray(respuesta.citas) && respuesta.citas.length > 0 && (
            <div style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
              <h2 style={{ margin: '0 0 0.65rem 0', fontSize: '0.95rem', color: 'var(--gold)' }}>
                {t('consejero.fuentesTitulo')}
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                {respuesta.citas.map((c) => (
                  <span key={c.codigo} className="badge">
                    <strong className="font-mono">{c.codigo}</strong>
                    <span>·</span>
                    <span>{c.titulo}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </TransicionPaginaAero>
  );
}
