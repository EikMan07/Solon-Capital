import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { conversarAsistente, obtenerContextoAsistente } from '../services/asistenteService';
import { usePreferences } from '../hooks/usePreferences';
import DtiBadge from '../components/DtiBadge';
import EsqueletoAero from '../components/EsqueletoAero';
import TransicionPaginaAero from '../components/TransicionPaginaAero';
import { formatearMoneda, formatearPorcentaje, tieneValorNumerico } from '../utils/formatters';

function formatearPlantilla(plantilla, valores = {}) {
  let resultado = String(plantilla ?? '');
  for (const [clave, valor] of Object.entries(valores)) {
    resultado = resultado.split(`{${clave}}`).join(String(valor ?? ''));
  }
  return resultado;
}

export default function AsistenteFinancieroPage() {
  const { t } = usePreferences();

  const [contexto, setContexto] = useState(null);
  const [cargandoContexto, setCargandoContexto] = useState(true);
  const [errorContexto, setErrorContexto] = useState('');
  const [mensajes, setMensajes] = useState([]);
  const [entrada, setEntrada] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState('');

  const finalListaRef = useRef(null);
  const enviandoRef = useRef(false);

  useEffect(() => {
    let activo = true;

    async function cargarContexto() {
      setCargandoContexto(true);
      setErrorContexto('');
      try {
        const data = await obtenerContextoAsistente();
        if (activo && data?.contexto_financiero) {
          setContexto(data.contexto_financiero);
        }
      } catch (err) {
        if (activo) {
          setErrorContexto(err?.mensaje || t('asistente.errorContexto'));
        }
      } finally {
        if (activo) {
          setCargandoContexto(false);
        }
      }
    }

    cargarContexto();
    return () => {
      activo = false;
    };
  }, [t]);

  useEffect(() => {
    if (finalListaRef.current && typeof finalListaRef.current.scrollIntoView === 'function') {
      const prefiereReducido =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      finalListaRef.current.scrollIntoView({
        behavior: prefiereReducido ? 'auto' : 'smooth',
        block: 'end',
      });
    }
  }, [mensajes, enviando]);

  const monedaPrincipal = contexto?.moneda_principal === 'USD' ? 'USD' : 'CRC';
  const tieneExcedenteNegativo =
    tieneValorNumerico(contexto?.excedente_libre_actual) && Number(contexto.excedente_libre_actual) <= 0;

  const sugerenciasIniciales = [
    t('asistente.sugerencia1'),
    t('asistente.sugerencia2'),
    t('asistente.sugerencia3'),
    t('asistente.sugerencia4'),
  ];

  const enviarConsulta = async (textoDirecto = null) => {
    if (enviandoRef.current || enviando) return;

    const borrador = typeof textoDirecto === 'string' ? textoDirecto : entrada;
    const textoLimpio = String(borrador ?? '').trim();

    setErrorEnvio('');
    if (textoLimpio.length < 3) {
      setErrorEnvio(t('asistente.errorMinimo'));
      return;
    }

    enviandoRef.current = true;
    const historialReciente = mensajes.slice(-6).map((m) => ({
      rol: m.rol,
      contenido: m.texto,
    }));

    const idUsuario = `u-${Date.now()}-${mensajes.length}`;
    const turnoUsuario = {
      id: idUsuario,
      rol: 'usuario',
      texto: textoLimpio,
    };

    setMensajes((prev) => [...prev, turnoUsuario]);
    if (typeof textoDirecto !== 'string') {
      setEntrada('');
    }
    setEnviando(true);

    try {
      const data = await conversarAsistente({
        mensaje: textoLimpio,
        historial: historialReciente,
      });

      if (data?.contexto_financiero) {
        setContexto(data.contexto_financiero);
      }

      const turnoAsistente = {
        id: `a-${Date.now()}-${mensajes.length + 1}`,
        rol: 'asistente',
        texto: data?.respuesta || '',
        recomendaciones: Array.isArray(data?.recomendaciones) ? data.recomendaciones : [],
        siguientePregunta: data?.siguiente_pregunta_sugerida || null,
        simulacion: data?.simulacion_escenario || null,
        degradado: Boolean(data?.degradado),
        pii_protegida: Boolean(data?.pii_protegida),
      };

      setMensajes((prev) => [...prev, turnoAsistente]);
    } catch (err) {
      setMensajes((prev) => prev.filter((item) => item.id !== idUsuario));
      if (typeof textoDirecto !== 'string') {
        setEntrada(textoLimpio);
      }
      setErrorEnvio(err?.mensaje || t('asistente.errorRed'));
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  };

  const manejarSubmit = (ev) => {
    ev.preventDefault();
    enviarConsulta();
  };

  const manejarKeyDown = (ev) => {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      enviarConsulta();
    }
  };

  const reiniciarConversacion = () => {
    if (enviandoRef.current || enviando) return;
    setMensajes([]);
    setErrorEnvio('');
  };

  const renderEscenario = (simulacion) => {
    if (!simulacion) return null;
    const monedaSim = simulacion.moneda === 'USD' ? 'USD' : 'CRC';

    if (simulacion.tipo === 'cuota') {
      return (
        <div className="asistente-escenario-card">
          <h3>{t('asistente.escenarioTituloCuota')}</h3>
          <p style={{ margin: 0, fontSize: '0.9rem' }}>
            {formatearPlantilla(t('asistente.cuotaImpactoResumen'), {
              cuota: formatearMoneda(simulacion.cuota_consultada_equivalente, monedaSim),
              dti: formatearPorcentaje(simulacion.nuevo_dti_pct),
              libre: formatearMoneda(simulacion.nuevo_excedente_libre, monedaSim),
            })}
          </p>
          <span className="field-help">
            {simulacion.viable_presupuesto ? t('asistente.viableSi') : t('asistente.viableNo')}
          </span>
        </div>
      );
    }

    if (simulacion.tipo === 'prestamo' && Array.isArray(simulacion.plazos)) {
      const alt = simulacion.alternativa_con_prima;
      return (
        <div className="asistente-escenario-card">
          <h3>{t('asistente.escenarioTituloPrestamo')}</h3>
          <p className="field-help" style={{ margin: 0 }}>
            {formatearPlantilla(t('asistente.notaTasaReferencial'), {
              tasa: formatearPorcentaje(simulacion.tasa_referencial_anual_pct),
            })}
          </p>

          <div className="table-wrapper">
            <table className="asistente-tabla-escenarios">
              <thead>
                <tr>
                  <th>{t('asistente.colPlazo')}</th>
                  <th className="col-moneda">{t('asistente.colCuota')}</th>
                  <th className="col-moneda">{t('asistente.colCompromiso')}</th>
                  <th className="col-moneda">{t('asistente.colLibre')}</th>
                  <th className="col-moneda">{t('asistente.colIntereses')}</th>
                  <th>{t('asistente.colViabilidad')}</th>
                </tr>
              </thead>
              <tbody>
                {simulacion.plazos.map((fila) => (
                  <tr key={fila.plazo_meses}>
                    <td>
                      <strong>
                        {formatearPlantilla(t('asistente.mesesEtiqueta'), { n: fila.plazo_meses })}
                      </strong>
                      {fila.es_plazo_solicitado && (
                        <div className="field-help">{t('asistente.plazoPedidoTag')}</div>
                      )}
                    </td>
                    <td className="col-moneda">
                      {formatearMoneda(fila.cuota_mensual_estimada, monedaSim)}
                    </td>
                    <td className="col-moneda">
                      {formatearPorcentaje(fila.nuevo_dti_pct)}
                    </td>
                    <td
                      className="col-moneda"
                      style={{
                        color: Number(fila.nuevo_excedente_libre) <= 0 ? 'var(--dti-critico)' : 'inherit',
                      }}
                    >
                      {formatearMoneda(fila.nuevo_excedente_libre, monedaSim)}
                    </td>
                    <td className="col-moneda">
                      {formatearMoneda(fila.intereses_totales_estimados, monedaSim)}
                    </td>
                    <td>
                      <span
                        className="badge"
                        style={{
                          borderColor: fila.viable_presupuesto ? 'var(--ac)' : 'var(--dti-riesgo-alto)',
                          color: fila.viable_presupuesto ? 'var(--ac)' : 'var(--dti-riesgo-alto)',
                        }}
                      >
                        {fila.viable_presupuesto ? t('asistente.viableSi') : t('asistente.viableNo')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {alt && (
            <div className="asistente-prima-box">
              <strong style={{ display: 'block', marginBottom: '0.25rem' }}>
                {t('asistente.primaTitulo')}
              </strong>
              <span>
                {alt.meses_ahorro_prima !== null && alt.meses_ahorro_prima !== undefined
                  ? formatearPlantilla(t('asistente.primaDetalleConMeses'), {
                      prima: formatearMoneda(alt.prima_sugerida, monedaSim),
                      meses: alt.meses_ahorro_prima,
                      ahorroMensual: formatearMoneda(alt.ahorro_mensual_sugerido, monedaSim),
                      montoNuevo: formatearMoneda(alt.nuevo_monto_financiar, monedaSim),
                      plazo: alt.plazo_meses,
                      cuota: formatearMoneda(alt.cuota_con_prima, monedaSim),
                      intereses: formatearMoneda(alt.ahorro_intereses_por_prima, monedaSim),
                    })
                  : formatearPlantilla(t('asistente.primaDetalleSinMargen'), {
                      prima: formatearMoneda(alt.prima_sugerida, monedaSim),
                      montoNuevo: formatearMoneda(alt.nuevo_monto_financiar, monedaSim),
                      plazo: alt.plazo_meses,
                      cuota: formatearMoneda(alt.cuota_con_prima, monedaSim),
                      intereses: formatearMoneda(alt.ahorro_intereses_por_prima, monedaSim),
                    })}
              </span>
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <TransicionPaginaAero className="solon-container solon-page asistente-layout">
      <div className="asistente-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <MessageSquareText size={22} style={{ color: 'var(--gold)' }} aria-hidden="true" />
            <h1 style={{ margin: 0, fontSize: 'clamp(1.45rem, 3vw, 1.95rem)' }}>
              {t('asistente.titulo')}
            </h1>
          </div>
          <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
            {t('asistente.subtitulo')}
          </p>
        </div>

        <div className="asistente-header-acciones">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={reiniciarConversacion}
            disabled={enviando || mensajes.length === 0}
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>{t('asistente.btnNueva')}</span>
          </button>
          <Link to="/consejero" className="btn btn-secondary">
            <BookOpen size={15} aria-hidden="true" />
            <span>{t('asistente.enlaceConsejero')}</span>
          </Link>
        </div>
      </div>

      {errorContexto && <div className="alert alert-error">{errorContexto}</div>}

      <AnimatePresence mode="wait" initial={false}>
        {cargandoContexto && !contexto ? (
          <motion.div
            key="asistente-contexto-cargando"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <EsqueletoAero variante="tarjetas" tarjetas={4} etiqueta={t('panel.cargandoResumen')} />
          </motion.div>
        ) : contexto ? (
          <motion.section
            key="asistente-contexto-listo"
            className="asistente-contexto-grid"
            aria-label={t('asistente.titulo')}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
          <article className="aero-panel asistente-kpi-card">
            <span className="asistente-kpi-label">{t('asistente.kpiIngreso')}</span>
            <span className="asistente-kpi-valor">
              {formatearMoneda(contexto.ingreso_neto_mensual, monedaPrincipal)}
            </span>
          </article>

          <article className="aero-panel asistente-kpi-card">
            <span className="asistente-kpi-label">{t('asistente.kpiGastos')}</span>
            <span className="asistente-kpi-valor">
              {formatearMoneda(contexto.gastos_fijos_mensuales, monedaPrincipal)}
            </span>
          </article>

          <article className="aero-panel asistente-kpi-card">
            <span className="asistente-kpi-label">{t('asistente.kpiCuotas')}</span>
            <span className="asistente-kpi-valor">
              {formatearMoneda(contexto.total_cuotas_vigentes, monedaPrincipal)}
            </span>
            {tieneValorNumerico(contexto.exposicion_otra_moneda?.total_otra_moneda) &&
              Number(contexto.exposicion_otra_moneda.total_otra_moneda) > 0 && (
                <span className="asistente-kpi-sub">
                  {formatearPlantilla(t('asistente.kpiOtraMoneda'), {
                    moneda: contexto.exposicion_otra_moneda.moneda_otra,
                    monto: formatearMoneda(
                      contexto.exposicion_otra_moneda.total_otra_moneda,
                      contexto.exposicion_otra_moneda.moneda_otra
                    ),
                  })}
                </span>
              )}
          </article>

          <article className="aero-panel asistente-kpi-card">
            <span className="asistente-kpi-label">{t('asistente.kpiLibre')}</span>
            <span
              className={`asistente-kpi-valor ${tieneExcedenteNegativo ? 'asistente-kpi-valor--critico' : ''}`}
            >
              {formatearMoneda(contexto.excedente_libre_actual, monedaPrincipal)}
            </span>
          </article>

          <article className="aero-panel asistente-kpi-card">
            <span className="asistente-kpi-label">{t('asistente.kpiCompromiso')}</span>
            <div style={{ marginTop: '0.1rem' }}>
              <DtiBadge
                dtiPorcentaje={contexto.dti_actual_pct}
                tramoDti={contexto.tramo_dti_actual}
                compacto
              />
            </div>
          </article>
          </motion.section>
        ) : null}
      </AnimatePresence>

      {contexto?.tipo_cambio?.dato_por_validar && (
        <div className="field-help" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <AlertTriangle size={14} style={{ color: 'var(--gold)' }} aria-hidden="true" />
          <span>{t('asistente.avisoTipoCambio')}</span>
        </div>
      )}

      {!cargandoContexto && contexto && !contexto.tiene_perfil_configurado && (
        <div
          className="simulador-aviso-penalizacion"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <span>{t('asistente.avisoPerfilTexto')}</span>
          <Link to="/cuenta" className="btn btn-secondary">
            {t('asistente.btnConfigurarPerfil')}
          </Link>
        </div>
      )}

      <section className="aero-panel asistente-chat-panel">
        <div className="asistente-mensajes" role="log" aria-live="polite">
          {mensajes.length === 0 ? (
            <div className="asistente-bienvenida">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Sparkles size={18} style={{ color: 'var(--gold)' }} aria-hidden="true" />
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
                  {t('asistente.bienvenidaTitulo')}
                </h2>
              </div>
              <p className="field-help" style={{ margin: 0 }}>
                {t('asistente.bienvenidaDesc')}
              </p>
              <div className="asistente-sugerencias">
                {sugerenciasIniciales.map((sugerencia) => (
                  <button
                    key={sugerencia}
                    type="button"
                    className="asistente-sugerencia-btn"
                    onClick={() => enviarConsulta(sugerencia)}
                    disabled={enviando}
                  >
                    {sugerencia}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            mensajes.map((msg) => (
              <article
                key={msg.id}
                className={`asistente-burbuja ${
                  msg.rol === 'usuario' ? 'asistente-burbuja--usuario' : 'asistente-burbuja--asistente'
                }`}
              >
                <span className="asistente-burbuja-meta">
                  {msg.rol === 'usuario'
                    ? t('asistente.etiquetaUsuario')
                    : t('asistente.etiquetaAsistente')}
                </span>

                {msg.rol === 'asistente' && msg.pii_protegida && (
                  <span className="asistente-pii-badge" role="note">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>{t('asistente.piiProtegida')}</span>
                  </span>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {String(msg.texto || '')
                    .split(/\n{2,}/)
                    .map((parrafo, idx) => (
                      <p key={`${msg.id}-p-${idx}`} style={{ margin: 0 }}>
                        {parrafo}
                      </p>
                    ))}
                </div>

                {msg.degradado && <span className="field-help">{t('asistente.notaRespaldo')}</span>}

                {renderEscenario(msg.simulacion)}

                {Array.isArray(msg.recomendaciones) && msg.recomendaciones.length > 0 && (
                  <div>
                    <strong style={{ fontSize: '0.86rem', color: 'var(--gold)' }}>
                      {t('asistente.recomendacionesTitulo')}
                    </strong>
                    <ul className="asistente-recomendaciones">
                      {msg.recomendaciones.map((rec, idx) => (
                        <li key={`${msg.id}-rec-${idx}`}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {msg.siguientePregunta && (
                  <button
                    type="button"
                    className="asistente-chip-siguiente"
                    onClick={() => enviarConsulta(msg.siguientePregunta)}
                    disabled={enviando}
                  >
                    <ArrowRight size={14} aria-hidden="true" />
                    <span>
                      {t('asistente.siguientePrefijo')}: {msg.siguientePregunta}
                    </span>
                  </button>
                )}
              </article>
            ))
          )}

          {enviando && (
            <div role="status" className="asistente-burbuja asistente-burbuja--asistente">
              <span className="asistente-burbuja-meta">{t('asistente.etiquetaAsistente')}</span>
              <span>{t('asistente.escribiendo')}</span>
            </div>
          )}

          <div ref={finalListaRef} />
        </div>

        {errorEnvio && <div className="alert alert-error">{errorEnvio}</div>}

        <form onSubmit={manejarSubmit} className="asistente-composer">
          <label className="field-label" htmlFor="asistente-input" style={{ width: '100%' }}>
            {t('asistente.labelEntrada')}
          </label>
          <textarea
            id="asistente-input"
            className="textarea"
            rows={2}
            maxLength={1200}
            value={entrada}
            onChange={(ev) => setEntrada(ev.target.value)}
            onKeyDown={manejarKeyDown}
            placeholder={t('asistente.placeholder')}
            disabled={enviando}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={enviando || entrada.trim().length < 3}
          >
            <Send size={15} aria-hidden="true" />
            <span>{t('asistente.btnEnviar')}</span>
          </button>
        </form>
      </section>
    </TransicionPaginaAero>
  );
}
