import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, Lock, Scale, ScanLine } from 'lucide-react';
import SolonLogo from '../components/SolonLogo';
import DtiBadge from '../components/DtiBadge';
import { formatearMoneda } from '../utils/formatters';

function clasificarTramoLocal(dti) {
  if (dti <= 25) return 'saludable';
  if (dti <= 35) return 'precaucion';
  if (dti <= 50) return 'riesgo_alto';
  return 'sobreendeudamiento_critico';
}

export default function LandingPage() {
  const [ingresoSim, setIngresoSim] = useState(850000);
  const [gastosSim, setGastosSim] = useState(420000);
  const [cuotaSim, setCuotaSim] = useState(185000);

  const calculoSim = useMemo(() => {
    const ing = Math.max(1, Number(ingresoSim) || 1);
    const gas = Math.max(0, Number(gastosSim) || 0);
    const cuo = Math.max(0, Number(cuotaSim) || 0);
    const dti = Number(((cuo / ing) * 100).toFixed(2));
    const excedente = Number((ing - gas - cuo).toFixed(2));
    return {
      dti,
      tramo: clasificarTramoLocal(dti),
      excedente,
      deficit: excedente <= 0,
    };
  }, [ingresoSim, gastosSim, cuotaSim]);

  return (
    <div>
      <section className="hero-athens">
        <div className="meander-strip" aria-hidden="true" style={{ position: 'absolute', top: 0, left: 0 }} />

        <div className="solon-container split-grid-hero" style={{ paddingTop: '1.5rem' }}>
          <div>
            <h1
              className="font-display"
              style={{
                fontSize: 'clamp(2.1rem, 4.6vw, 3.45rem)',
                fontWeight: 800,
                lineHeight: 1.08,
                margin: 0,
              }}
            >
              El costo real de cada crédito, sin letra pequeña.
            </h1>

            <p style={{ marginTop: '1.15rem', fontSize: '1.08rem', color: 'var(--mu)', maxWidth: '58ch' }}>
              Solón Capital calcula con matemática determinista el interés real, la tasa implícita y el impacto
              exacto en su presupuesto antes de firmar una cuota comercial en Costa Rica.
            </p>

            <p className="font-serif" style={{ marginTop: '0.85rem', fontSize: '1.35rem', color: 'var(--gold)' }}>
              «Claridad para decidir, libertad para avanzar.»
            </p>

            <div style={{ marginTop: '1.65rem', display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center' }}>
              <Link to="/registro" className="beam-cta">
                <span className="beam-cta-inner">
                  <span>Analizar mi capacidad de pago</span>
                  <ArrowRight size={17} />
                </span>
              </Link>
              <Link to="/login" className="btn">
                Ya tengo cuenta
              </Link>
            </div>
          </div>

          <div className="surface-1" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <span className="font-display" style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                Simulador previo de cuatro tramos
              </span>
              <SolonLogo variant="isotipo" size={32} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div className="field">
                <label className="field-label" htmlFor="sim-ingreso" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Ingreso neto mensual</span>
                  <span className="font-mono">{formatearMoneda(ingresoSim, 'CRC')}</span>
                </label>
                <input
                  id="sim-ingreso"
                  type="range"
                  min="250000"
                  max="2500000"
                  step="25000"
                  value={ingresoSim}
                  onChange={(e) => setIngresoSim(Number(e.target.value))}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="sim-gastos" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Gastos esenciales fijos</span>
                  <span className="font-mono">{formatearMoneda(gastosSim, 'CRC')}</span>
                </label>
                <input
                  id="sim-gastos"
                  type="range"
                  min="100000"
                  max="1500000"
                  step="20000"
                  value={gastosSim}
                  onChange={(e) => setGastosSim(Number(e.target.value))}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="sim-cuota" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Total de cuotas mensuales</span>
                  <span className="font-mono">{formatearMoneda(cuotaSim, 'CRC')}</span>
                </label>
                <input
                  id="sim-cuota"
                  type="range"
                  min="15000"
                  max="900000"
                  step="10000"
                  value={cuotaSim}
                  onChange={(e) => setCuotaSim(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="surface-2" style={{ marginTop: '1.1rem', padding: '1rem' }}>
              <DtiBadge
                dtiPorcentaje={calculoSim.dti}
                tramoDti={calculoSim.tramo}
                deficitFlujo={calculoSim.deficit}
              />
              <div
                style={{
                  marginTop: '0.85rem',
                  paddingTop: '0.75rem',
                  borderTop: '1px solid var(--line)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '0.85rem', color: 'var(--mu)' }}>Excedente libre residual</span>
                <span
                  className="font-mono"
                  style={{
                    fontWeight: 700,
                    fontSize: '1.05rem',
                    color: calculoSim.deficit ? 'var(--dti-critico)' : 'var(--ac)',
                  }}
                >
                  {formatearMoneda(calculoSim.excedente, 'CRC')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="solon-container" style={{ paddingTop: '4rem', paddingBottom: '4rem' }}>
        <div style={{ maxWidth: '64ch', marginBottom: '2rem' }}>
          <h2 className="font-display" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.25rem)', margin: 0 }}>
            Tres garantías verificables antes de endeudarse
          </h2>
          <p style={{ color: 'var(--mu)', marginTop: '0.65rem' }}>
            Inspirado en la Seisachtheia de Solón de Atenas, el sistema separa el cálculo financiero exacto
            de la interpretación documental para proteger su patrimonio.
          </p>
        </div>

        <div className="kpi-grid">
          <article className="surface-1" style={{ padding: '1.5rem' }}>
            <Calculator size={22} style={{ color: 'var(--ac)' }} />
            <h3 style={{ marginTop: '0.85rem', marginBottom: '0.5rem', fontSize: '1.08rem' }}>
              Matemática determinista
            </h3>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--mu)' }}>
              Despejamos la tasa anual nominal y efectiva real a partir de la cuota, el precio de contado y el plazo,
              simulando abonos directos al capital y saltos de tasa escalonados.
            </p>
          </article>

          <article className="surface-1" style={{ padding: '1.5rem' }}>
            <ScanLine size={22} style={{ color: 'var(--gold)' }} />
            <h3 style={{ marginTop: '0.85rem', marginBottom: '0.5rem', fontSize: '1.08rem' }}>
              Lectura asistida sin invención
            </h3>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--mu)' }}>
              Fotografíe una etiqueta comercial desde computadora o teléfono; las imágenes se descartan de la memoria
              al instante y cualquier campo incierto exige confirmación manual.
            </p>
          </article>

          <article className="surface-1" style={{ padding: '1.5rem' }}>
            <Scale size={22} style={{ color: 'var(--ac)' }} />
            <h3 style={{ marginTop: '0.85rem', marginBottom: '0.5rem', fontSize: '1.08rem' }}>
              Comparación con fuentes verificadas
            </h3>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--mu)' }}>
              Contrastamos el precio de contado contra comercios locales únicamente cuando existe enlace seguro
              verificable, además de consultar la situación tributaria del comercio.
            </p>
          </article>

          <article className="surface-1" style={{ padding: '1.5rem' }}>
            <Lock size={22} style={{ color: 'var(--gold)' }} />
            <h3 style={{ marginTop: '0.85rem', marginBottom: '0.5rem', fontSize: '1.08rem' }}>
              Protección Ley N.º 8968
            </h3>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--mu)' }}>
              No solicitamos cédula personal, la asesoría especializada funciona por consentimiento expreso revocable y
              puede ejercer la eliminación definitiva de su cuenta en cualquier momento.
            </p>
          </article>
        </div>
      </section>

      <footer style={{ borderTop: '1px solid var(--line)', padding: '2.25rem 0', backgroundColor: 'var(--s1)' }}>
        <div
          className="solon-container"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <SolonLogo variant="horizontal" size={30} />
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--mu)' }}>
            Herramienta educativa y de defensa financiera en Costa Rica. No emite dictámenes crediticios vinculantes.
          </p>
          <Link to="/legal" className="btn">
            Política de privacidad y términos
          </Link>
        </div>
      </footer>
    </div>
  );
}
