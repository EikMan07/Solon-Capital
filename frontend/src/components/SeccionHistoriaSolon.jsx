import { useId, useMemo } from 'react';
import bustoOscuro from '../assets/solon-busto-oscuro.jpg';
import bustoClaro from '../assets/solon-busto-claro.jpg';

const NUMEROS_HITOS = ['01', '02', '03'];

/**
 * Seccion editorial sobre el origen historico de Solon de Atenas y sus tres
 * pilares aplicados a la proteccion financiera en la portada publica.
 *
 * @param {object} props
 * @param {'dark'|'light'} [props.tema='dark'] Tema visual activo de preferencias.
 * @param {Function} props.t Funcion de traduccion activa del contexto i18n.
 * @returns {import('react').ReactElement}
 */
export default function SeccionHistoriaSolon({ tema = 'dark', t }) {
  const tituloId = useId();
  const traducirClave = typeof t === 'function' ? t : (clave) => clave;

  const hitos = useMemo(
    () =>
      NUMEROS_HITOS.map((numero) => ({
        numero,
        titulo: traducirClave(`landing.historiaSolon.hitos.${numero}.titulo`),
        desc: traducirClave(`landing.historiaSolon.hitos.${numero}.desc`),
      })),
    [traducirClave]
  );

  const esTemaClaro = tema === 'light';
  const imagenBusto = esTemaClaro ? bustoClaro : bustoOscuro;

  return (
    <section
      id="historia-solon"
      className="solon-container reveal-section landing-solon-historia"
      data-reveal
      aria-labelledby={tituloId}
    >
      <div className="landing-solon-panel">
        <div className="landing-solon-grid">
          <figure className="landing-solon-retrato">
            <div className="landing-solon-retrato-marco">
              <img
                src={imagenBusto}
                alt={traducirClave('landing.historiaSolon.bustoAlt')}
                className="landing-solon-retrato-img"
                loading="lazy"
                decoding="async"
              />
            </div>
            <figcaption className="landing-solon-retrato-pie">
              <span>{traducirClave('landing.historiaSolon.pieSubtitulo')}</span>
            </figcaption>
          </figure>

          <div className="landing-solon-narrativa">
            <p className="landing-solon-eyebrow font-mono">
              {traducirClave('landing.historiaSolon.eyebrow')}
            </p>
            <h2 id={tituloId} className="landing-solon-titulo font-display">
              {traducirClave('landing.historiaSolon.titulo')}
            </h2>
            <p className="landing-solon-intro">
              {traducirClave('landing.historiaSolon.intro')}
            </p>

            <blockquote className="landing-solon-cita">
              <p className="landing-solon-cita-texto font-serif">
                «{traducirClave('landing.historiaSolon.cita')}»
              </p>
              <footer className="landing-solon-cita-autor font-mono">
                — {traducirClave('landing.historiaSolon.autor')}
              </footer>
            </blockquote>

            <div
              className="landing-solon-hitos"
              aria-label={traducirClave('landing.historiaSolon.hitosAria')}
            >
              {hitos.map((hito) => (
                <article key={hito.numero} className="landing-solon-hito-card">
                  <span className="landing-solon-hito-numero font-mono">
                    {hito.numero}
                  </span>
                  <h3 className="landing-solon-hito-titulo">{hito.titulo}</h3>
                  <p className="landing-solon-hito-desc">{hito.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
