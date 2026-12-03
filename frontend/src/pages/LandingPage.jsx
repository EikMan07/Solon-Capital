import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  FileSearch,
  Landmark,
  Lock,
  Scale,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import SolonLogo from '../components/SolonLogo';
import DtiBadge from '../components/DtiBadge';
import { notificarEstadoBoveda } from '../components/BovedaSolonCanvas';
import { usePreferences } from '../context/PreferencesContext';
import { formatearMoneda, formatearNumero, formatearPorcentaje, tieneValorNumerico } from '../utils/formatters';

function clasificarTramoLocal(dti) {
  if (dti <= 25) return 'saludable';
  if (dti <= 35) return 'precaucion';
  if (dti <= 50) return 'riesgo_alto';
  return 'sobreendeudamiento_critico';
}

function calcularCuotaAnualidadCliente(principal, tasaAnualPct, meses) {
  if (!tieneValorNumerico(principal) || Number(principal) <= 0 || meses <= 0) return 0;
  const r = Number(tasaAnualPct) / 100 / 12;
  if (r === 0) return principal / meses;
  return (principal * r) / (1 - Math.pow(1 + r, -meses));
}

function polarSvgRad(cx, cy, radio, anguloGrados) {
  const rad = (anguloGrados * Math.PI) / 180;
  return {
    x: cx + radio * Math.cos(rad),
    y: cy + radio * Math.sin(rad),
  };
}

function crearArcoGauge240(cx, cy, radio, inicioGrados, finGrados) {
  const inicio = polarSvgRad(cx, cy, radio, inicioGrados);
  const fin = polarSvgRad(cx, cy, radio, finGrados);
  const delta = finGrados - inicioGrados;
  const granArco = delta > 180 ? '1' : '0';
  return `M ${inicio.x.toFixed(2)} ${inicio.y.toFixed(2)} A ${radio} ${radio} 0 ${granArco} 1 ${fin.x.toFixed(2)} ${fin.y.toFixed(2)}`;
}

function calcularPctSlider(valor, min, max) {
  if (max <= min) return '0%';
  const pct = Math.min(100, Math.max(0, ((Number(valor) - min) / (max - min)) * 100));
  return `${pct.toFixed(1)}%`;
}

const COLORES_HEX_TRAMO = {
  saludable: '#38BDF8',
  precaucion: '#F5B73B',
  riesgo_alto: '#F97316',
  sobreendeudamiento_critico: '#F43F5E',
};

const COLORES_CSS_TRAMO = {
  saludable: 'var(--dti-saludable)',
  precaucion: 'var(--dti-precaucion)',
  riesgo_alto: 'var(--dti-riesgo-alto)',
  sobreendeudamiento_critico: 'var(--dti-critico)',
};

const PASOS_USO = [
  {
    numero: '01',
    titulo: 'Configure su presupuesto',
    tituloCompleto: 'Configure su presupuesto mensual',
    detalle:
      'Indique su salario neto, gastos fijos esenciales y deudas activas para conocer su capacidad real antes de asumir una nueva cuota.',
    clave: 'Calculamos su margen mensual libre sin solicitar cédula personal ni historial en burós.',
  },
  {
    numero: '02',
    titulo: 'Escanee o digite la oferta',
    tituloCompleto: 'Escanee o ingrese la oferta de crédito',
    detalle:
      'Suba una fotografía de la etiqueta comercial o digite el precio de contado, la prima, el monto de cuota y el plazo.',
    clave: 'Las fotografías se procesan únicamente en memoria temporal y se descartan al terminar.',
  },
  {
    numero: '03',
    titulo: 'Descubra el costo real',
    tituloCompleto: 'Descubra el costo real y las cláusulas',
    detalle:
      'Calculamos la tasa anual nominal y efectiva real, validamos saltos de tasa escalonada y revisamos posibles penalizaciones.',
    clave: 'Despejamos la tasa implícita automáticamente aunque la etiqueta comercial la omita.',
  },
  {
    numero: '04',
    titulo: 'Compare y planifique abonos',
    tituloCompleto: 'Compare opciones y planifique abonos',
    detalle:
      'Contraste precios de contado verificables en comercios de Costa Rica y simule cuánto ahorro genera cada abono extraordinario al capital.',
    clave: 'Solo mostramos enlaces de comercios públicos verificados antes de que firme.',
  },
];

const MATRIZ_TRAMOS = [
  {
    id: 'saludable',
    titulo: 'Saludable',
    rango: 'Hasta 25.00%',
    color: 'var(--dti-saludable)',
    colorHex: '#38BDF8',
    resumen: 'Compromiso moderado y equilibrado frente a su ingreso mensual neto.',
    accion: 'Margen favorable para atender compromisos, conservar su fondo de reserva y elegir la oferta con menor costo total.',
    posicionPct: 12.5,
  },
  {
    id: 'precaucion',
    titulo: 'Precaución',
    rango: '25.01% a 35.00%',
    color: 'var(--dti-precaucion)',
    colorHex: '#F5B73B',
    resumen: 'Zona intermedia donde el presupuesto empieza a perder flexibilidad ante imprevistos.',
    accion: 'Compare tasas efectivas y evite plazos extensos con cuotas aparentemente bajas que multiplican intereses.',
    posicionPct: 37.5,
  },
  {
    id: 'riesgo_alto',
    titulo: 'Riesgo elevado',
    rango: '35.01% a 50.00%',
    color: 'var(--dti-riesgo-alto)',
    colorHex: '#F97316',
    resumen: 'Presión alta sobre su liquidez mensual disponible tras cubrir gastos esenciales.',
    accion: 'Considere aumentar la prima inicial, negociar una tasa menor o ahorrar previamente para pago de contado.',
    posicionPct: 62.5,
  },
  {
    id: 'sobreendeudamiento_critico',
    titulo: 'Sobreendeudamiento crítico',
    rango: 'Más de 50.00%',
    color: 'var(--dti-critico)',
    colorHex: '#F43F5E',
    resumen: 'Compromete rubros esenciales como vivienda, alimentación o servicios básicos.',
    accion: 'Detenga la firma de nuevas cuotas y valore solicitar acompañamiento financiero voluntario y revocable.',
    posicionPct: 87.5,
  },
];

export default function LandingPage() {
  const { t } = usePreferences();
  const [ingresoSim, setIngresoSim] = useState(850000);
  const [gastosSim, setGastosSim] = useState(420000);
  const [cuotaSim, setCuotaSim] = useState(185000);

  const [montoLab, setMontoLab] = useState(1800000);
  const [tasaPromoLab, setTasaPromoLab] = useState(14);
  const [tasaPostLab, setTasaPostLab] = useState(38);
  const [mesSaltoLab, setMesSaltoLab] = useState(7);

  const [pasoActivo, setPasoActivo] = useState(0);
  const [tramoMatrizActivo, setTramoMatrizActivo] = useState('saludable');

  const calculoSim = useMemo(() => {
    const ing = tieneValorNumerico(ingresoSim) && Number(ingresoSim) > 0 ? Number(ingresoSim) : 1;
    const gas = tieneValorNumerico(gastosSim) && Number(gastosSim) >= 0 ? Number(gastosSim) : 0;
    const cuo = tieneValorNumerico(cuotaSim) && Number(cuotaSim) >= 0 ? Number(cuotaSim) : 0;
    const dti = Number(((cuo / ing) * 100).toFixed(2));
    const excedente = Number((ing - gas - cuo).toFixed(2));
    return {
      dti,
      tramo: clasificarTramoLocal(dti),
      excedente,
      deficit: excedente <= 0,
    };
  }, [ingresoSim, gastosSim, cuotaSim]);

  const laboratorioSalto = useMemo(() => {
    const plazoTotal = 36;
    const principal = tieneValorNumerico(montoLab) && Number(montoLab) > 0 ? Number(montoLab) : 100000;
    const tasa1 = tieneValorNumerico(tasaPromoLab) && Number(tasaPromoLab) >= 0 ? Number(tasaPromoLab) : 0;
    const tasa2 = tieneValorNumerico(tasaPostLab) && Number(tasaPostLab) >= 0 ? Number(tasaPostLab) : 0;
    const mesCorte = Math.min(plazoTotal, Math.max(2, Number(mesSaltoLab) || 7));

    const cuotaInicial = calcularCuotaAnualidadCliente(principal, tasa1, plazoTotal);
    const r1 = tasa1 / 100 / 12;
    let saldo = principal;

    for (let m = 1; m < mesCorte; m += 1) {
      const interesMes = saldo * r1;
      saldo -= cuotaInicial - interesMes;
    }

    const saldoRestante = Math.max(0, saldo);
    const mesesRestantes = plazoTotal - (mesCorte - 1);
    const cuotaEscalonada = calcularCuotaAnualidadCliente(saldoRestante, tasa2, mesesRestantes);

    const totalSinSalto = cuotaInicial * plazoTotal;
    const totalConSalto = cuotaInicial * (mesCorte - 1) + cuotaEscalonada * mesesRestantes;
    const sobrecostoSalto = Math.max(0, totalConSalto - totalSinSalto);

    return {
      plazoTotal,
      mesCorte,
      cuotaInicial: Number(cuotaInicial.toFixed(2)),
      cuotaEscalonada: Number(cuotaEscalonada.toFixed(2)),
      sobrecostoSalto: Number(sobrecostoSalto.toFixed(2)),
    };
  }, [montoLab, tasaPromoLab, tasaPostLab, mesSaltoLab]);

  useEffect(() => {
    notificarEstadoBoveda({
      mode: 'landing',
      tier: calculoSim.tramo,
      tramo: calculoSim.tramo,
      vaultLocked: false,
    });
  }, [calculoSim.tramo]);

  useEffect(() => {
    return () => {
      notificarEstadoBoveda({ mode: 'default', tier: 'default', tramo: 'default', vaultLocked: false });
    };
  }, []);

  useEffect(() => {
    const elementos = Array.from(document.querySelectorAll('[data-reveal]'));
    if (elementos.length === 0) return undefined;

    if (typeof window.IntersectionObserver !== 'function') {
      elementos.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }

    const observer = new window.IntersectionObserver(
      (entradas) => {
        entradas.forEach((entrada) => {
          if (entrada.isIntersecting) {
            entrada.target.classList.add('is-visible');
            observer.unobserve(entrada.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' }
    );

    elementos.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        el.classList.add('is-visible');
      } else {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, []);

  const actualizarSpotlight = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  // Parámetros Gauge Orbital Calibrado 240° (-210° a +30°)
  const gaugeCx = 130;
  const gaugeCy = 118;
  const gaugeRadio = 82;
  const gaugeInicio = -210;
  const gaugeFin = 30;
  const gaugePctVisual = Math.min(1, Math.max(0, calculoSim.dti / 100));
  const gaugeAnguloActivo = gaugeInicio + gaugePctVisual * 240;
  const puntoPuntaGauge = polarSvgRad(gaugeCx, gaugeCy, gaugeRadio, gaugeAnguloActivo);
  const colorGaugeCss = COLORES_CSS_TRAMO[calculoSim.tramo] || 'var(--ac)';
  const colorGaugeHex = COLORES_HEX_TRAMO[calculoSim.tramo] || '#38BDF8';

  const marcasCalibracion = Array.from({ length: 13 }, (_, idx) => {
    const pct = (idx / 12) * 100;
    const deg = gaugeInicio + (idx / 12) * 240;
    const p1 = polarSvgRad(gaugeCx, gaugeCy, gaugeRadio + 10, deg);
    const p2 = polarSvgRad(gaugeCx, gaugeCy, gaugeRadio + (idx % 3 === 0 ? 18 : 14), deg);
    const etiquetaPos = polarSvgRad(gaugeCx, gaugeCy, gaugeRadio + 27, deg);
    let etiqueta = '';
    if (idx === 0) etiqueta = '0%';
    else if (idx === 3) etiqueta = '25%';
    else if (idx === 6) etiqueta = '50%';
    else if (idx === 12) etiqueta = '100%';
    return { idx, pct, p1, p2, etiquetaPos, etiqueta, destacada: idx % 3 === 0 };
  });

  // Parámetros Gráfica SVG Laboratorio de Salto de Tasa (viewBox 520x230)
  const chartLeft = 74;
  const chartRight = 496;
  const chartTop = 26;
  const chartBottom = 186;
  const chartW = chartRight - chartLeft;
  const chartH = chartBottom - chartTop;

  const maxCuotaLab = Math.max(laboratorioSalto.cuotaInicial, laboratorioSalto.cuotaEscalonada, 10000);
  const escalaMax = maxCuotaLab * 1.16;
  const valorAY = (monto) => chartBottom - (Math.max(0, monto) / escalaMax) * chartH;

  const xSalto = chartLeft + ((laboratorioSalto.mesCorte - 1) / (laboratorioSalto.plazoTotal - 1)) * chartW;
  const yPromo = valorAY(laboratorioSalto.cuotaInicial);
  const yEsc = valorAY(laboratorioSalto.cuotaEscalonada);

  const ticksY = [0, 0.33, 0.66, 1].map((f) => {
    const monto = Math.round((escalaMax * f) / 1000) * 1000;
    return {
      monto,
      y: valorAY(monto),
      label: `₡${formatearNumero(monto, { maxDecimales: 0 })}`,
    };
  });

  const tramoSeleccionado = MATRIZ_TRAMOS.find((t) => t.id === tramoMatrizActivo) || MATRIZ_TRAMOS[0];
  const anchoRielProgreso = `${(pasoActivo / (PASOS_USO.length - 1)) * 100}%`;

  return (
    <div>
      <section className="hero-athens">
        <div className="solon-container split-grid-hero" style={{ paddingTop: '0.5rem' }}>
          <div>
            <div className="badge font-mono hero-bccr-pill">
              <Activity size={13} className="hero-bccr-pill-icon" aria-hidden="true" />
              <span>Referencia cambiaria oficial BCCR 317 · 318</span>
            </div>

            <h1
              className="font-display"
              style={{
                fontSize: 'clamp(2.15rem, 4.6vw, 3.5rem)',
                fontWeight: 800,
                lineHeight: 1.08,
                margin: 0,
              }}
            >
              El costo real de cada crédito,{' '}
              <span className="hero-egeo-accent">sin letra pequeña.</span>
            </h1>

            <p style={{ marginTop: '1.15rem', fontSize: '1.08rem', color: 'var(--mu)', maxWidth: '56ch' }}>
              Solón Capital calcula con precisión exacta el interés real, la tasa implícita y el impacto en su
              presupuesto antes de firmar una cuota comercial en Costa Rica.
            </p>

            <blockquote className="font-serif hero-editorial-quote">
              «Claridad para decidir, libertad para avanzar.»
            </blockquote>

            <div style={{ marginTop: '1.65rem', display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center' }}>
              <Link to="/registro" className="btn btn-primary btn-lg">
                <span>Analizar mi capacidad de pago</span>
                <ArrowRight size={17} />
              </Link>
              <Link to="/login" className="btn btn-secondary btn-lg">
                Ya tengo cuenta
              </Link>
            </div>
          </div>

          <div
            className="terminal-card card-spotlight"
            onMouseMove={actualizarSpotlight}
            style={{ padding: '1.5rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
              <div>
                <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--gold)', fontWeight: 700 }}>
                  SIMULADOR EN VIVO
                </span>
                <div className="font-display" style={{ fontWeight: 700, fontSize: '1rem' }}>
                  Capacidad real de pago
                </div>
              </div>
              <SolonLogo variant="isotipo" size={32} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '0.75rem' }}>
              <svg
                viewBox="0 0 260 190"
                style={{ width: '100%', maxWidth: '260px', height: 'auto', overflow: 'visible' }}
                role="img"
                aria-label="Medidor orbital calibrado de nivel de endeudamiento"
              >
                {marcasCalibracion.map((m) => (
                  <g key={m.idx}>
                    <line
                      x1={m.p1.x}
                      y1={m.p1.y}
                      x2={m.p2.x}
                      y2={m.p2.y}
                      stroke={m.destacada ? 'var(--gold)' : 'var(--line)'}
                      strokeWidth={m.destacada ? 1.8 : 1}
                      strokeLinecap="round"
                    />
                    {m.etiqueta && (
                      <text
                        x={m.etiquetaPos.x}
                        y={m.etiquetaPos.y + 3}
                        textAnchor="middle"
                        className="font-mono"
                        fill="var(--mu)"
                        fontSize="9.5"
                        fontWeight="600"
                      >
                        {m.etiqueta}
                      </text>
                    )}
                  </g>
                ))}

                <path
                  d={crearArcoGauge240(gaugeCx, gaugeCy, gaugeRadio, gaugeInicio, gaugeFin)}
                  fill="none"
                  stroke="rgba(148, 179, 214, 0.18)"
                  strokeWidth="12"
                  strokeLinecap="round"
                />

                {gaugePctVisual > 0.005 && (
                  <path
                    d={crearArcoGauge240(gaugeCx, gaugeCy, gaugeRadio, gaugeInicio, gaugeAnguloActivo)}
                    fill="none"
                    stroke={colorGaugeCss}
                    strokeWidth="12"
                    strokeLinecap="round"
                    style={{ filter: `drop-shadow(0 0 10px ${colorGaugeHex})` }}
                  />
                )}

                <circle
                  cx={puntoPuntaGauge.x}
                  cy={puntoPuntaGauge.y}
                  r="6"
                  fill="#F4F6F9"
                  stroke={colorGaugeCss}
                  strokeWidth="3"
                  style={{ filter: `drop-shadow(0 0 8px ${colorGaugeHex})` }}
                />

                <text
                  x={gaugeCx}
                  y={gaugeCy + 2}
                  textAnchor="middle"
                  className="font-mono"
                  fill="var(--tx)"
                  style={{ fontSize: '2.05rem', fontWeight: 700 }}
                >
                  {formatearPorcentaje(calculoSim.dti)}
                </text>
                <text x={gaugeCx} y={gaugeCy + 22} textAnchor="middle" fill="var(--mu)" fontSize="10.5" fontWeight="600">
                  Compromiso del ingreso
                </text>
              </svg>

              <DtiBadge dtiPorcentaje={calculoSim.dti} tramoDti={calculoSim.tramo} compacto />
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
                  className="aero-slider"
                  style={{
                    '--range-pct': calcularPctSlider(ingresoSim, 250000, 2500000),
                    '--range-accent': colorGaugeHex,
                  }}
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
                  className="aero-slider"
                  style={{
                    '--range-pct': calcularPctSlider(gastosSim, 100000, 1500000),
                    '--range-accent': '#E0B354',
                  }}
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
                  className="aero-slider"
                  style={{
                    '--range-pct': calcularPctSlider(cuotaSim, 15000, 900000),
                    '--range-accent': colorGaugeHex,
                  }}
                  onChange={(e) => setCuotaSim(Number(e.target.value))}
                />
              </div>
            </div>

            <div
              className="surface-2"
              style={{
                marginTop: '1rem',
                padding: '0.9rem 1rem',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.6rem',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--mu)', fontWeight: 600 }}>Excedente libre residual</div>
                <div style={{ fontSize: '0.76rem', color: calculoSim.deficit ? 'var(--dti-critico)' : 'var(--mu)' }}>
                  {calculoSim.deficit ? 'Déficit mensual tras gastos esenciales' : 'Margen mensual positivo'}
                </div>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                {calculoSim.deficit && <AlertCircle size={17} style={{ color: 'var(--dti-critico)' }} />}
                <span
                  className="font-mono"
                  style={{
                    fontWeight: 700,
                    fontSize: '1.22rem',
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

      <section className="solon-container reveal-section" data-reveal style={{ paddingTop: '4rem', paddingBottom: '2.5rem' }}>
        <div style={{ maxWidth: '64ch', marginBottom: '2rem' }}>
          <h2 className="font-display" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.25rem)', margin: 0 }}>
            Cuatro garantías verificables antes de endeudarse
          </h2>
          <p style={{ color: 'var(--mu)', marginTop: '0.65rem' }}>
            Inspirado en la Seisachtheia de Solón de Atenas, separamos el cálculo financiero exacto de la lectura
            documental para proteger su patrimonio y evitar sorpresas en la cuota final.
          </p>
        </div>

        <div className="kpi-grid">
          <article className="aero-panel card-interactive card-spotlight" onMouseMove={actualizarSpotlight} style={{ padding: '1.5rem' }}>
            <div className="icon-medallion">
              <Calculator size={20} style={{ color: 'var(--ac)' }} />
            </div>
            <h3 style={{ marginTop: '0.9rem', marginBottom: '0.5rem', fontSize: '1.08rem' }}>
              Matemática exacta y transparente
            </h3>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--mu)' }}>
              Despejamos la tasa anual nominal y efectiva real a partir de la cuota, el precio de contado y el plazo,
              simulando abonos directos al capital y saltos de tasa escalonados.
            </p>
          </article>

          <article className="aero-panel card-interactive card-spotlight" onMouseMove={actualizarSpotlight} style={{ padding: '1.5rem' }}>
            <div className="icon-medallion">
              <ScanLine size={20} style={{ color: 'var(--gold)' }} />
            </div>
            <h3 style={{ marginTop: '0.9rem', marginBottom: '0.5rem', fontSize: '1.08rem' }}>
              Lectura asistida sin invención
            </h3>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--mu)' }}>
              Fotografíe una etiqueta comercial desde computadora o teléfono; las imágenes se descartan de inmediato al
              terminar y cualquier campo incierto exige confirmación manual.
            </p>
          </article>

          <article className="aero-panel card-interactive card-spotlight" onMouseMove={actualizarSpotlight} style={{ padding: '1.5rem' }}>
            <div className="icon-medallion">
              <Scale size={20} style={{ color: 'var(--ac)' }} />
            </div>
            <h3 style={{ marginTop: '0.9rem', marginBottom: '0.5rem', fontSize: '1.08rem' }}>
              Comparación con fuentes verificadas
            </h3>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--mu)' }}>
              Contrastamos el precio de contado contra comercios locales únicamente cuando existe enlace seguro
              verificable, además de consultar la situación tributaria del comercio.
            </p>
          </article>

          <article className="aero-panel card-interactive card-spotlight" onMouseMove={actualizarSpotlight} style={{ padding: '1.5rem' }}>
            <div className="icon-medallion">
              <Lock size={20} style={{ color: 'var(--gold)' }} />
            </div>
            <h3 style={{ marginTop: '0.9rem', marginBottom: '0.5rem', fontSize: '1.08rem' }}>
              Protección Ley N.º 8968
            </h3>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--mu)' }}>
              No solicitamos cédula personal, la asesoría especializada funciona por consentimiento expreso revocable y
              puede ejercer la eliminación definitiva de su cuenta en cualquier momento.
            </p>
          </article>
        </div>
      </section>

      <section className="solon-container reveal-section" data-reveal style={{ paddingTop: '2.5rem', paddingBottom: '2.5rem' }}>
        <div className="aero-panel" style={{ padding: '1.75rem' }}>
          <div style={{ marginBottom: '1.5rem' }}>
            <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--gold)', fontWeight: 700 }}>
              SIMULACIÓN EDUCATIVA · PLAZO FIJO DE 36 MESES
            </span>
            <h2 className="font-display" style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2rem)', margin: '0.35rem 0 0 0' }}>
              Laboratorio interactivo de salto de tasa
            </h2>
            <p style={{ color: 'var(--mu)', marginTop: '0.45rem', marginBottom: 0 }}>
              Observe cómo cambia su cuota mensual cuando termina una tasa promocional inicial y se aplica una tasa ordinaria más alta.
            </p>
          </div>

          <div className="split-grid" style={{ alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="field">
                <label className="field-label" htmlFor="lab-monto" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Monto financiado</span>
                  <span className="font-mono">{formatearMoneda(montoLab, 'CRC')}</span>
                </label>
                <input
                  id="lab-monto"
                  type="range"
                  min="300000"
                  max="5000000"
                  step="100000"
                  value={montoLab}
                  className="aero-slider"
                  style={{
                    '--range-pct': calcularPctSlider(montoLab, 300000, 5000000),
                    '--range-accent': '#38BDF8',
                  }}
                  onChange={(e) => setMontoLab(Number(e.target.value))}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="lab-promo" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tasa promocional anual</span>
                  <span className="font-mono">{formatearPorcentaje(tasaPromoLab)}</span>
                </label>
                <input
                  id="lab-promo"
                  type="range"
                  min="0"
                  max="25"
                  step="1"
                  value={tasaPromoLab}
                  className="aero-slider"
                  style={{
                    '--range-pct': calcularPctSlider(tasaPromoLab, 0, 25),
                    '--range-accent': '#38BDF8',
                  }}
                  onChange={(e) => setTasaPromoLab(Number(e.target.value))}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="lab-post" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tasa posterior anual</span>
                  <span className="font-mono">{formatearPorcentaje(tasaPostLab)}</span>
                </label>
                <input
                  id="lab-post"
                  type="range"
                  min="15"
                  max="48"
                  step="1"
                  value={tasaPostLab}
                  className="aero-slider"
                  style={{
                    '--range-pct': calcularPctSlider(tasaPostLab, 15, 48),
                    '--range-accent': '#F97316',
                  }}
                  onChange={(e) => setTasaPostLab(Number(e.target.value))}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="lab-mes" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Mes de inicio del salto</span>
                  <span className="font-mono">Mes {mesSaltoLab}</span>
                </label>
                <input
                  id="lab-mes"
                  type="range"
                  min="3"
                  max="18"
                  step="1"
                  value={mesSaltoLab}
                  className="aero-slider"
                  style={{
                    '--range-pct': calcularPctSlider(mesSaltoLab, 3, 18),
                    '--range-accent': '#E0B354',
                  }}
                  onChange={(e) => setMesSaltoLab(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="lab-chart-panel">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--mu)', fontWeight: 600 }}>
                  PROYECCIÓN MENSUAL DE CUOTA
                </span>
                <div style={{ display: 'flex', gap: '1rem', fontSize: '0.75rem', color: 'var(--mu)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: '10px', height: '3px', backgroundColor: '#F97316', display: 'inline-block' }} />
                    <span>Cuota con salto</span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: '10px', height: '2px', borderTop: '2px dashed #38BDF8', display: 'inline-block' }} />
                    <span>Referencia sin salto</span>
                  </span>
                </div>
              </div>

              <svg viewBox="0 0 520 230" style={{ width: '100%', height: 'auto' }} role="img" aria-label="Gráfica comparativa de cuota promocional y cuota escalonada">
                <defs>
                  <linearGradient id="gradPromoArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id="gradSaltoArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F97316" stopOpacity="0.36" />
                    <stop offset="100%" stopColor="#E0B354" stopOpacity="0.03" />
                  </linearGradient>
                </defs>

                {ticksY.map((t) => (
                  <g key={`tick-${t.label}`}>
                    <line x1={chartLeft} y1={t.y} x2={chartRight} y2={t.y} stroke="rgba(148, 179, 214, 0.14)" strokeWidth="1" />
                    <text x={chartLeft - 8} y={t.y + 3} textAnchor="end" fill="var(--mu)" fontSize="10" className="font-mono">
                      {t.label}
                    </text>
                  </g>
                ))}

                {/* Áreas degradadas bajo la curva */}
                <polygon
                  points={`${chartLeft},${chartBottom} ${chartLeft},${yPromo} ${xSalto},${yPromo} ${xSalto},${chartBottom}`}
                  fill="url(#gradPromoArea)"
                />
                <polygon
                  points={`${xSalto},${chartBottom} ${xSalto},${yEsc} ${chartRight},${yEsc} ${chartRight},${chartBottom}`}
                  fill="url(#gradSaltoArea)"
                />

                {/* Línea base punteada "Sin salto" */}
                <line
                  x1={chartLeft}
                  y1={yPromo}
                  x2={chartRight}
                  y2={yPromo}
                  stroke="#38BDF8"
                  strokeWidth="1.6"
                  strokeDasharray="5 5"
                  opacity="0.75"
                />

                {/* Línea vertical de transición */}
                <line
                  x1={xSalto}
                  y1={chartTop}
                  x2={xSalto}
                  y2={chartBottom}
                  stroke="#E0B354"
                  strokeWidth="1.4"
                  strokeDasharray="4 4"
                />

                {/* Trazo promocional y trazo tras el salto */}
                <line x1={chartLeft} y1={yPromo} x2={xSalto} y2={yPromo} stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
                <polyline
                  points={`${xSalto},${yPromo} ${xSalto},${yEsc} ${chartRight},${yEsc}`}
                  fill="none"
                  stroke="#F97316"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {/* Nodo luminoso del salto */}
                <circle cx={xSalto} cy={yEsc} r="8" fill="rgba(224, 179, 84, 0.28)" />
                <circle cx={xSalto} cy={yEsc} r="4.5" fill="#E0B354" stroke="#060D19" strokeWidth="1.5" />

                {/* Etiquetas eje X */}
                <text x={chartLeft} y={chartBottom + 20} fill="var(--mu)" fontSize="10" className="font-mono">
                  Mes 1
                </text>
                <text x={xSalto} y={chartTop - 8} textAnchor="middle" fill="#E0B354" fontSize="10.5" fontWeight="700" className="font-mono">
                  Salto · Mes {laboratorioSalto.mesCorte}
                </text>
                <text x={chartRight} y={chartBottom + 20} textAnchor="end" fill="var(--mu)" fontSize="10" className="font-mono">
                  Mes 36
                </text>
              </svg>
            </div>
          </div>

          <div className="lab-kpi-row">
            <div className="surface-2" style={{ padding: '1rem' }}>
              <span className="field-help">Cuota inicial</span>
              <div className="font-mono" style={{ fontWeight: 700, color: 'var(--ac)', fontSize: '1.15rem', marginTop: '0.25rem' }}>
                {formatearMoneda(laboratorioSalto.cuotaInicial, 'CRC')}
              </div>
            </div>
            <div className="surface-2" style={{ padding: '1rem' }}>
              <span className="field-help">Cuota tras el salto</span>
              <div className="font-mono" style={{ fontWeight: 700, color: 'var(--dti-riesgo-alto)', fontSize: '1.15rem', marginTop: '0.25rem' }}>
                {formatearMoneda(laboratorioSalto.cuotaEscalonada, 'CRC')}
              </div>
            </div>
            <div className="surface-2" style={{ padding: '1rem' }}>
              <span className="field-help">Sobrecosto estimado del salto</span>
              <div className="font-mono" style={{ fontWeight: 700, color: 'var(--gold)', fontSize: '1.15rem', marginTop: '0.25rem' }}>
                {formatearMoneda(laboratorioSalto.sobrecostoSalto, 'CRC')}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="solon-container reveal-section" data-reveal style={{ paddingTop: '2.5rem', paddingBottom: '2.5rem' }}>
        <div style={{ maxWidth: '64ch', marginBottom: '1.75rem' }}>
          <h2 className="font-display" style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2.05rem)', margin: 0 }}>
            Cómo funciona en cuatro pasos
          </h2>
          <p style={{ color: 'var(--mu)', marginTop: '0.55rem' }}>
            Explore cada estación orbital para conocer el recorrido completo de evaluación financiera.
          </p>
        </div>

        <div className="orbital-rail-wrap">
          <div className="orbital-rail-line" aria-hidden="true">
            <div className="orbital-rail-fill" style={{ width: anchoRielProgreso }} />
          </div>

          <div className="orbital-nodes-grid" role="tablist" aria-label="Línea de tiempo orbital">
            {PASOS_USO.map((paso, idx) => {
              const estadoClase = idx === pasoActivo ? 'active' : idx < pasoActivo ? 'completed' : '';
              return (
                <button
                  key={paso.numero}
                  type="button"
                  role="tab"
                  aria-selected={idx === pasoActivo}
                  className={`orbital-step-btn ${estadoClase}`}
                  onClick={() => setPasoActivo(idx)}
                >
                  <span className="orbital-circle">{paso.numero}</span>
                  <strong style={{ fontSize: '0.94rem', lineHeight: 1.3 }}>{paso.titulo}</strong>
                </button>
              );
            })}
          </div>
        </div>

        <div className="aero-panel" style={{ marginTop: '1.35rem', padding: '1.5rem' }}>
          <span className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--gold)', fontWeight: 700 }}>
            ESTACIÓN ORBITAL {PASOS_USO[pasoActivo].numero}
          </span>
          <h3 style={{ margin: '0.3rem 0 0.45rem 0', fontSize: '1.2rem' }}>{PASOS_USO[pasoActivo].tituloCompleto}</h3>
          <p style={{ margin: 0, color: 'var(--mu)', fontSize: '0.96rem' }}>{PASOS_USO[pasoActivo].detalle}</p>
          <div
            className="surface-2"
            style={{
              marginTop: '1rem',
              padding: '0.8rem 1rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.86rem',
            }}
          >
            <CheckCircle2 size={16} style={{ color: 'var(--ac)', flexShrink: 0 }} />
            <span>{PASOS_USO[pasoActivo].clave}</span>
          </div>
        </div>
      </section>

      <section className="solon-container reveal-section" data-reveal style={{ paddingTop: '2.5rem', paddingBottom: '2.5rem' }}>
        <div className="aero-panel" style={{ padding: '1.75rem' }}>
          <div style={{ marginBottom: '1.25rem' }}>
            <h2 className="font-display" style={{ fontSize: 'clamp(1.4rem, 2.6vw, 1.95rem)', margin: 0 }}>
              Matriz interactiva de los cuatro tramos de endeudamiento
            </h2>
            <p style={{ color: 'var(--mu)', marginTop: '0.45rem', marginBottom: 0 }}>
              Seleccione un tramo para visualizar el criterio de capacidad real y la acción sugerida.
            </p>
          </div>

          <div className="tab-bar" role="tablist" aria-label="Tramos de endeudamiento">
            {MATRIZ_TRAMOS.map((tramo) => (
              <button
                key={tramo.id}
                type="button"
                role="tab"
                aria-selected={tramoMatrizActivo === tramo.id}
                className={`tab-btn ${tramoMatrizActivo === tramo.id ? 'active' : ''}`}
                onClick={() => setTramoMatrizActivo(tramo.id)}
              >
                {tramo.titulo}
              </button>
            ))}
          </div>

          <div className="spectral-bar-wrap" aria-hidden="true">
            <div
              className="spectral-marker"
              style={{
                left: `${tramoSeleccionado.posicionPct}%`,
                backgroundColor: tramoSeleccionado.colorHex,
              }}
            />
            <div className="spectral-bar">
              <div style={{ backgroundColor: '#38BDF8' }} />
              <div style={{ backgroundColor: '#F5B73B' }} />
              <div style={{ backgroundColor: '#F97316' }} />
              <div style={{ backgroundColor: '#F43F5E' }} />
            </div>
          </div>

          <div className="matrix-detail-grid">
            <div
              className="surface-2"
              style={{
                padding: '1.35rem',
                borderLeft: `4px solid ${tramoSeleccionado.color}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                <strong style={{ fontSize: '1.2rem', color: tramoSeleccionado.color }}>{tramoSeleccionado.titulo}</strong>
                <span className="badge font-mono" style={{ borderColor: tramoSeleccionado.color, color: tramoSeleccionado.color }}>
                  {tramoSeleccionado.rango}
                </span>
              </div>
              <p style={{ margin: 0, fontWeight: 600 }}>{tramoSeleccionado.resumen}</p>
            </div>

            <div className="surface-2" style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--gold)', fontWeight: 700 }}>
                ACCIÓN RECOMENDADA
              </span>
              <p style={{ margin: 0, color: 'var(--mu)', fontSize: '0.94rem' }}>{tramoSeleccionado.accion}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="solon-container reveal-section" data-reveal style={{ paddingTop: '2.5rem', paddingBottom: '3.5rem' }}>
        <div style={{ maxWidth: '64ch', marginBottom: '1.75rem' }}>
          <h2 className="font-display" style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2.05rem)', margin: 0 }}>
            Respaldo normativo en Costa Rica
          </h2>
          <p style={{ color: 'var(--mu)', marginTop: '0.55rem' }}>
            Cada análisis y cada consulta educativa se apoya en el marco vigente de defensa del consumidor y protección de datos.
          </p>
        </div>

        <div className="kpi-grid">
          <article className="aero-panel card-interactive card-spotlight" onMouseMove={actualizarSpotlight} style={{ padding: '1.5rem' }}>
            <div className="icon-medallion">
              <FileSearch size={20} style={{ color: 'var(--ac)' }} />
            </div>
            <h3 style={{ marginTop: '0.85rem', marginBottom: '0.45rem', fontSize: '1.05rem' }}>
              Ley N.º 7472 · Defensa del Consumidor
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--mu)' }}>
              Respalda su derecho a conocer el precio de contado equivalente, el costo total real del crédito y la nulidad de cláusulas abusivas en contratos de adhesión.
            </p>
          </article>

          <article className="aero-panel card-interactive card-spotlight" onMouseMove={actualizarSpotlight} style={{ padding: '1.5rem' }}>
            <div className="icon-medallion">
              <Landmark size={20} style={{ color: 'var(--gold)' }} />
            </div>
            <h3 style={{ marginTop: '0.85rem', marginBottom: '0.45rem', fontSize: '1.05rem' }}>
              Ley N.º 9859 · Topes de Usura
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--mu)' }}>
              Permite contrastar la tasa efectiva anual de su financiamiento frente a los límites máximos semestrales publicados por el Banco Central de Costa Rica.
            </p>
          </article>

          <article className="aero-panel card-interactive card-spotlight" onMouseMove={actualizarSpotlight} style={{ padding: '1.5rem' }}>
            <div className="icon-medallion">
              <ShieldCheck size={20} style={{ color: 'var(--ac)' }} />
            </div>
            <h3 style={{ marginTop: '0.85rem', marginBottom: '0.45rem', fontSize: '1.05rem' }}>
              Ley N.º 8968 · Protección de Datos
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--mu)' }}>
              Garantiza consentimiento informado para datos socioeconómicos sensibles, acceso revocable para asesoría y eliminación definitiva en un clic.
            </p>
          </article>
        </div>
      </section>

      <section className="solon-container reveal-section" data-reveal style={{ paddingBottom: '4rem' }}>
        <div
          className="aero-panel card-interactive"
          style={{
            padding: '2rem',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1.25rem',
            borderColor: 'var(--gold)',
          }}
        >
          <div style={{ maxWidth: '56ch' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: 'var(--gold)', fontSize: '0.86rem', fontWeight: 600 }}>
              <CheckCircle2 size={16} />
              <span>Acceso gratuito y sin historial crediticio externo</span>
            </div>
            <h2 className="font-display" style={{ margin: '0.4rem 0 0.35rem 0', fontSize: '1.5rem' }}>
              Evalúe hoy su próxima compra a plazo antes de firmar
            </h2>
            <p style={{ margin: 0, color: 'var(--mu)', fontSize: '0.94rem' }}>
              Cree su cuenta personal en menos de un minuto o consulte el marco de privacidad completo.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            <Link to="/registro" className="btn btn-primary btn-lg">
              <span>Crear cuenta gratuita</span>
              <ArrowRight size={17} />
            </Link>
            <Link to="/legal" className="btn btn-secondary btn-lg">
              Consultar marco legal
            </Link>
          </div>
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
          <Link to="/legal" className="btn btn-secondary">
            {t('footer.politicaLegal')}
          </Link>
        </div>
      </footer>
    </div>
  );
}
