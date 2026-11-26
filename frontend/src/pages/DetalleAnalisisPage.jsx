import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ExternalLink, Scale, Search, ShieldAlert, TrendingDown } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import DtiBadge from '../components/DtiBadge';
import DatoPorValidarBadge from '../components/DatoPorValidarBadge';
import ModalConsentimientoAsesor from '../components/ModalConsentimientoAsesor';
import { formatearMoneda, formatearPorcentaje, tieneValorNumerico } from '../utils/formatters';

export default function DetalleAnalisisPage() {
  const { id } = useParams();

  const [analisis, setAnalisis] = useState(null);
  const [resumenSalud, setResumenSalud] = useState('');
  const [cargandoSalud, setCargandoSalud] = useState(false);

  const [textoClausulas, setTextoClausulas] = useState('');
  const [auditoriaClausulas, setAuditoriaClausulas] = useState(null);
  const [auditando, setAuditando] = useState(false);

  const [comparacionRes, setComparacionRes] = useState(null);
  const [comparando, setComparando] = useState(false);

  const [abonoExtra, setAbonoExtra] = useState('');
  const [simulacionRes, setSimulacionRes] = useState(null);
  const [simulando, setSimulando] = useState(false);

  const [modalAsesorAbierto, setModalAsesorAbierto] = useState(false);
  const [casoAsesoriaCreado, setCasoAsesoriaCreado] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargarAnalisis = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const resp = await apiFetch(`/analisis/${id}`);
      const registro = resp.analisis;
      setAnalisis(registro);
      if (registro.auditoria_clausulas_ia) {
        setAuditoriaClausulas(registro.auditoria_clausulas_ia);
      }
      if (registro.resumen_salud_ia) {
        setResumenSalud(registro.resumen_salud_ia);
      } else {
        setCargandoSalud(true);
        apiFetch(`/analisis/${id}/resumen-salud`, { method: 'POST', body: {} })
          .then((resIa) => {
            setResumenSalud(resIa.resumen_salud_ia || '');
          })
          .catch(() => {
            setResumenSalud('Resumen narrativo no disponible temporalmente.');
          })
          .finally(() => {
            setCargandoSalud(false);
          });
      }
    } catch (err) {
      setError(err?.mensaje || 'No se pudo cargar el análisis solicitado.');
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    cargarAnalisis();
  }, [cargarAnalisis]);

  const manejarAuditarClausulas = async (e) => {
    e.preventDefault();
    setError('');
    setAuditando(true);
    try {
      const res = await apiFetch(`/analisis/${id}/auditar-clausulas`, {
        method: 'POST',
        body: { texto_clausulas: textoClausulas },
      });
      setAuditoriaClausulas(res.auditoria_clausulas_ia);
    } catch (err) {
      setError(err?.mensaje || 'No se pudo completar la revisión de cláusulas.');
    } finally {
      setAuditando(false);
    }
  };

  const manejarCompararPrecios = async () => {
    setError('');
    setComparando(true);
    try {
      const res = await apiFetch(`/analisis/${id}/comparar-precios`, {
        method: 'POST',
        body: {},
      });
      setComparacionRes(res);
    } catch (err) {
      setError(err?.mensaje || 'No se pudo comparar precios de contado.');
    } finally {
      setComparando(false);
    }
  };

  const manejarSimularAbono = async (e) => {
    e.preventDefault();
    setError('');
    const montoExtra = Number(abonoExtra);
    if (!Number.isFinite(montoExtra) || montoExtra <= 0) {
      setError('Ingrese un abono extraordinario mensual mayor a cero.');
      return;
    }

    setSimulando(true);
    try {
      const res = await apiFetch(`/analisis/${id}/simular-amortizacion`, {
        method: 'POST',
        body: { abono_extra_mensual: montoExtra },
      });
      setSimulacionRes(res);
    } catch (err) {
      setError(err?.mensaje || 'No se pudo simular el abono extraordinario.');
    } finally {
      setSimulando(false);
    }
  };

  if (cargando) {
    return (
      <div className="solon-container solon-page">
        <p className="field-help">Cargando diagnóstico financiero...</p>
      </div>
    );
  }

  if (!analisis) {
    return (
      <div className="solon-container solon-page">
        <div className="alert alert-error">{error || 'Análisis no encontrado.'}</div>
      </div>
    );
  }

  const excedenteNegativo = Number(analisis.excedente_libre_residual) <= 0;
  const dtiCritico = Number(analisis.dti_porcentaje) > 50;

  return (
    <div className="solon-container solon-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
        <div>
          <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ac)' }}>
            Análisis financiero #{analisis.id} · {analisis.periodicidad} · {analisis.plazo_meses} meses
          </span>
          <h1 style={{ margin: '0.25rem 0 0 0', fontSize: 'clamp(1.5rem, 3vw, 2.1rem)' }}>
            {analisis.nombre_producto}
          </h1>
          <p className="field-help" style={{ margin: '0.25rem 0 0 0' }}>
            Comercio: {analisis.comercio_nombre_detectado || 'No especificado'}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          {analisis.estado_validacion_tributaria === 'dato_por_validar' ? (
            <DatoPorValidarBadge detalle="Situación tributaria pendiente en Hacienda" />
          ) : analisis.estado_validacion_tributaria === 'inactivo' ? (
            <span className="badge" style={{ borderColor: 'var(--dti-critico)', color: 'var(--dti-critico)' }}>
              Comercio inactivo en Hacienda
            </span>
          ) : (
            <span className="badge" style={{ borderColor: 'var(--ac)', color: 'var(--ac)' }}>
              Comercio verificado en Hacienda
            </span>
          )}

          {analisis.tipo_cambio_degradado && (
            <DatoPorValidarBadge detalle="Tipo de cambio BCCR con más de 72 horas" />
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <div className="surface-1" style={{ padding: '1.25rem' }}>
          <span className="field-help">Costo total real</span>
          <div className="font-mono" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {formatearMoneda(analisis.costo_total_real, analisis.moneda)}
          </div>
          <span className="field-help">
            Prima aplicada:{' '}
            <strong className="font-mono">{formatearMoneda(analisis.prima, analisis.moneda)}</strong>
          </span>
        </div>

        <div className="surface-1" style={{ padding: '1.25rem' }}>
          <span className="field-help">Intereses y recargos totales</span>
          <div className="font-mono" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '0.35rem', color: 'var(--dti-riesgo-alto)' }}>
            {formatearMoneda(analisis.intereses_totales, analisis.moneda)}
          </div>
          <span className="field-help">
            {analisis.numero_cuotas} cuotas de{' '}
            <strong className="font-mono">{formatearMoneda(analisis.cuota, analisis.moneda)}</strong>
          </span>
        </div>

        <div className="surface-1" style={{ padding: '1.25rem' }}>
          <span className="field-help">
            {analisis.es_tasa_implicita ? 'Tasa implícita calculada' : 'Tasa anual declarada'}
          </span>
          <div className="font-mono" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '0.35rem', color: 'var(--gold)' }}>
            {tieneValorNumerico(analisis.tasa_anual_nominal)
              ? `${formatearPorcentaje(analisis.tasa_anual_nominal)} TNA`
              : 'Sin definir'}
          </div>
          <span className="field-help font-mono">
            {formatearPorcentaje(analisis.tasa_efectiva_anual)} TEA efectiva
          </span>
        </div>

        <div className="surface-1" style={{ padding: '1.25rem' }}>
          <span className="field-help">Excedente libre residual</span>
          <div
            className="font-mono"
            style={{
              fontSize: '1.45rem',
              fontWeight: 700,
              marginTop: '0.35rem',
              color: excedenteNegativo ? 'var(--dti-critico)' : 'var(--ac)',
            }}
          >
            {formatearMoneda(analisis.excedente_libre_residual, analisis.moneda)}
          </div>
          <span className="field-help">
            {excedenteNegativo ? 'Flujo mensual insuficiente' : 'Flujo mensual positivo'}
          </span>
        </div>
      </div>

      <section className="surface-1" style={{ padding: '1.5rem' }}>
        <h2 style={{ marginTop: 0, marginBottom: '0.85rem', fontSize: '1.15rem' }}>
          Capacidad de pago y relación deuda sobre ingreso
        </h2>
        <DtiBadge
          dtiPorcentaje={analisis.dti_porcentaje}
          tramoDti={analisis.tramo_dti}
          deficitFlujo={Boolean(analisis.deficit_flujo)}
        />

        <div className="surface-2" style={{ marginTop: '1.25rem', padding: '1rem' }}>
          <h3 style={{ margin: '0 0 0.45rem 0', fontSize: '0.96rem', color: 'var(--gold)' }}>
            Explicación de salud financiera
          </h3>
          {cargandoSalud ? (
            <p className="field-help" style={{ margin: 0 }}>Generando explicación personalizada...</p>
          ) : (
            <p style={{ margin: 0, whiteSpace: 'pre-line', fontSize: '0.92rem' }}>{resumenSalud}</p>
          )}
        </div>

        {dtiCritico && (
          <div
            className="alert"
            style={{
              marginTop: '1.1rem',
              borderColor: 'var(--dti-critico)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <ShieldAlert size={20} style={{ color: 'var(--dti-critico)' }} />
              <span>
                Alerta privada: este crédito sitúa su nivel de endeudamiento por encima del 50%. Si lo desea,
                puede solicitar revisión voluntaria con un asesor financiero.
              </span>
            </div>
            {casoAsesoriaCreado ? (
              <span className="badge">Solicitud #{casoAsesoriaCreado.id} registrada</span>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => setModalAsesorAbierto(true)}>
                Solicitar acompañamiento voluntario
              </button>
            )}
          </div>
        )}
      </section>

      <section className="surface-1" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Search size={18} style={{ color: 'var(--ac)' }} />
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Comparador de precios de contado en Costa Rica</h2>
          </div>
          <button type="button" className="btn btn-primary" onClick={manejarCompararPrecios} disabled={comparando}>
            {comparando ? 'Buscando referencias...' : 'Comparar precios verificables'}
          </button>
        </div>

        {comparacionRes && (
          <div className="table-wrap">
            <table className="solon-table">
              <thead>
                <tr>
                  <th>Comercio</th>
                  <th>Precio de contado</th>
                  <th>Origen</th>
                  <th>Enlace de verificación</th>
                </tr>
              </thead>
              <tbody>
                {comparacionRes.comparaciones.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="field-help">
                      No se encontraron referencias públicas con enlace verificable para este producto.
                    </td>
                  </tr>
                ) : (
                  comparacionRes.comparaciones.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.comercio_nombre}</strong>
                        {c.dato_por_validar && (
                          <div style={{ marginTop: '0.3rem' }}>
                            <DatoPorValidarBadge detalle="Referencia mayor a 30 días" />
                          </div>
                        )}
                      </td>
                      <td className="font-mono">{formatearMoneda(c.precio_contado, c.moneda)}</td>
                      <td>{c.origen === 'busqueda_web' ? 'Búsqueda en línea' : 'Catálogo referencial'}</td>
                      <td>
                        {c.url_fuente && c.url_fuente.startsWith('https://') ? (
                          <a href={c.url_fuente} target="_blank" rel="noopener noreferrer" className="btn">
                            <span>Abrir tienda</span>
                            <ExternalLink size={14} />
                          </a>
                        ) : (
                          <span className="field-help">Sin enlace</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="split-grid">
        <section className="surface-1" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <TrendingDown size={18} style={{ color: 'var(--gold)' }} />
            <h2 style={{ margin: 0, fontSize: '1.12rem' }}>Simulador de abono extraordinario</h2>
          </div>

          <form onSubmit={manejarSimularAbono} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="field" style={{ flex: '1 1 200px' }}>
              <label className="field-label" htmlFor="sim-abono-extra">
                Abono adicional mensual al capital ({analisis.moneda})
              </label>
              <input
                id="sim-abono-extra"
                type="number"
                step="0.01"
                min="0.01"
                className="input font-mono"
                value={abonoExtra}
                onChange={(e) => setAbonoExtra(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={simulando}>
              {simulando ? 'Simulando...' : 'Calcular ahorro'}
            </button>
          </form>

          {simulacionRes && (
            <div className="surface-2" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="field-help">Meses reducidos del plazo</span>
                <strong className="font-mono" style={{ color: 'var(--ac)' }}>
                  {simulacionRes.detalle_motor.mesesReducidos} meses
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="field-help">Intereses ahorrados</span>
                <strong className="font-mono" style={{ color: 'var(--gold)' }}>
                  {formatearMoneda(simulacionRes.detalle_motor.interesesAhorrados, analisis.moneda)}
                </strong>
              </div>
              <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.88rem' }}>
                {simulacionRes.estrategia.recomendacion_principal}
              </p>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--mu)' }}>
                {simulacionRes.estrategia.advertencia_liquidez}
              </p>
            </div>
          )}
        </section>

        <section className="surface-1" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Scale size={18} style={{ color: 'var(--ac)' }} />
            <h2 style={{ margin: 0, fontSize: '1.12rem' }}>Revisión informativa de cláusulas</h2>
          </div>

          <form onSubmit={manejarAuditarClausulas} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <textarea
              className="textarea"
              rows={4}
              maxLength={4000}
              value={textoClausulas}
              onChange={(e) => setTextoClausulas(e.target.value)}
              placeholder="Pegue aquí el extracto de condiciones o cláusulas del contrato para detectar penalizaciones o saltos de tasa..."
              required
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={auditando}>
                {auditando ? 'Revisando...' : 'Revisar cláusulas'}
              </button>
            </div>
          </form>

          {auditoriaClausulas && (
            <div className="surface-2" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span className="badge">
                  Penalización anticipada: {auditoriaClausulas.riesgo_penalizacion_anticipada ? 'Posible' : 'No detectada'}
                </span>
                <span className="badge">
                  Salto de tasa: {auditoriaClausulas.salto_tasa_detectado ? 'Detectado' : 'No detectado'}
                </span>
              </div>
              <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.88rem' }}>{auditoriaClausulas.resumen_sin_dictamen}</p>
              {Array.isArray(auditoriaClausulas.alertas) && auditoriaClausulas.alertas.length > 0 && (
                <ul style={{ margin: '0.25rem 0 0 1.1rem', padding: 0, fontSize: '0.85rem', color: 'var(--mu)' }}>
                  {auditoriaClausulas.alertas.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>

      <ModalConsentimientoAsesor
        abierto={modalAsesorAbierto}
        analisisId={analisis.id}
        onCerrar={() => setModalAsesorAbierto(false)}
        onCreado={(caso) => {
          setCasoAsesoriaCreado(caso);
          setModalAsesorAbierto(false);
        }}
      />
    </div>
  );
}
