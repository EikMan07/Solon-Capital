import { useEffect } from 'react';
import { Eye, Moon, Sun, X } from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';
import { IDIOMAS_DISPONIBLES } from '../i18n';

const OPCIONES_DALTONISMO = [
  'ninguno',
  'protanopia',
  'protanomalia',
  'deuteranopia',
  'deuteranomalia',
  'tritanopia',
  'tritanomalia',
  'acromatopsia',
];

const TAMANOS_LETRA = ['pequeno', 'normal', 'grande'];

export default function ModalAccesibilidadPublica({ abierto, alCerrar }) {
  const { preferencias, actualizarPreferencia, t } = usePreferences();

  useEffect(() => {
    if (!abierto) return undefined;
    const alPresionarTecla = (ev) => {
      if (ev.key === 'Escape') {
        alCerrar();
      }
    };
    window.addEventListener('keydown', alPresionarTecla);
    return () => window.removeEventListener('keydown', alPresionarTecla);
  }, [abierto, alCerrar]);

  if (!abierto) {
    return null;
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-a11y-titulo"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) alCerrar();
      }}
    >
      <div className="modal-panel" style={{ maxWidth: '640px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Eye size={18} style={{ color: 'var(--gold)' }} />
            <h2 id="modal-a11y-titulo" style={{ margin: 0, fontSize: '1.05rem' }}>
              {t('modalA11y.titulo')}
            </h2>
          </div>
          <button
            type="button"
            className="btn"
            onClick={alCerrar}
            aria-label={t('modalA11y.cerrar')}
            style={{ minHeight: '34px', padding: '0.35rem 0.6rem' }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <p className="field-help" style={{ margin: 0 }}>
            {t('modalA11y.subtitulo')}
          </p>

          <div>
            <div className="field-label" style={{ marginBottom: '0.5rem' }}>
              {t('perfil.a11y.tema.titulo')}
            </div>
            <div className="theme-choice-grid">
              <button
                type="button"
                className={`theme-choice-card ${preferencias.tema === 'dark' ? 'active' : ''}`}
                onClick={() => actualizarPreferencia({ tema: 'dark' })}
              >
                <Moon size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    {t('perfil.a11y.tema.oscuro')}
                  </div>
                  <div className="field-help">{t('perfil.a11y.tema.oscuroDesc')}</div>
                </div>
              </button>

              <button
                type="button"
                className={`theme-choice-card ${preferencias.tema === 'light' ? 'active' : ''}`}
                onClick={() => actualizarPreferencia({ tema: 'light' })}
              >
                <Sun size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    {t('perfil.a11y.tema.claro')}
                  </div>
                  <div className="field-help">{t('perfil.a11y.tema.claroDesc')}</div>
                </div>
              </button>
            </div>
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: '0.5rem' }}>
              {t('perfil.a11y.fuente.titulo')}
            </div>
            <div className="segmented-choice" style={{ width: '100%' }}>
              {TAMANOS_LETRA.map((tam) => (
                <button
                  key={tam}
                  type="button"
                  className={`segmented-choice-btn ${preferencias.tamano_fuente === tam ? 'active' : ''}`}
                  onClick={() => actualizarPreferencia({ tamano_fuente: tam })}
                >
                  {t(`perfil.a11y.fuente.${tam}`)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: '0.5rem' }}>
              {t('perfil.a11y.daltonismo.titulo')}
            </div>
            <div className="daltonismo-grid">
              {OPCIONES_DALTONISMO.map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  className={`daltonismo-card ${preferencias.daltonismo === tipo ? 'active' : ''}`}
                  onClick={() => actualizarPreferencia({ daltonismo: tipo })}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                    {t(`perfil.a11y.daltonismo.${tipo}.nombre`)}
                  </span>
                  <span className="field-help" style={{ fontSize: '0.75rem' }}>
                    {t(`perfil.a11y.daltonismo.${tipo}.desc`)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: '0.5rem' }}>
              {t('perfil.a11y.idioma.titulo')}
            </div>
            <div className="lang-grid">
              {IDIOMAS_DISPONIBLES.map((item) => (
                <button
                  key={item.codigo}
                  type="button"
                  className={`lang-btn ${preferencias.idioma === item.codigo ? 'active' : ''}`}
                  onClick={() => actualizarPreferencia({ idioma: item.codigo })}
                >
                  <span>{item.etiquetaNativa}</span>
                  <span className="font-mono field-help">{item.etiquetaCorto}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="switch-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t('modalA11y.cursorTitulo')}</div>
              <div className="field-help">{t('modalA11y.cursorDesc')}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferencias.cursor_interactivo}
              className="switch-control"
              onClick={() =>
                actualizarPreferencia({ cursor_interactivo: !preferencias.cursor_interactivo })
              }
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div className="alert alert-info" style={{ fontSize: '0.8rem' }}>
            {t('modalA11y.notaVisitante')}
          </div>
        </div>
      </div>
    </div>
  );
}
