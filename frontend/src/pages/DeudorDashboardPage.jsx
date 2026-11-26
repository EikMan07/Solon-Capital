import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, FileText, ScanLine, ShieldAlert, UserCheck } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import DtiBadge from '../components/DtiBadge';
import { formatearFecha, formatearMoneda, tieneValorNumerico } from '../utils/formatters';

export default function DeudorDashboardPage() {
  const { usuario } = useAuth();
  const [perfil, setPerfil] = useState(null);
  const [deudas, setDeudas] = useState([]);
  const [analisisLista, setAnalisisLista] = useState([]);
  const [casosAsesoria, setCasosAsesoria] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargarResumen = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [resPerfil, resDeudas, resAnalisis, resCasos] = await Promise.all([
        apiFetch('/perfil'),
        apiFetch('/deudas'),
        apiFetch('/analisis'),
        apiFetch('/asesoria/casos'),
      ]);
      setPerfil(resPerfil.perfil);
      setDeudas(resDeudas.deudas || []);
      setAnalisisLista(resAnalisis.analisis || []);
      setCasosAsesoria(resCasos.casos || []);
    } catch (err) {
      setError(err?.mensaje || 'No se pudo cargar su resumen financiero.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarResumen();
  }, [cargarResumen]);

  const manejarRevocar = async (casoId) => {
    setMensaje('');
    setError('');
    try {
      await apiFetch(`/asesoria/casos/${casoId}/revocar`, { method: 'POST', body: {} });
      setMensaje('El acceso del asesor fue revocado correctamente.');
      await cargarResumen();
    } catch (err) {
      setError(err?.mensaje || 'No se pudo revocar el acceso del caso.');
    }
  };

  const monedaBase = perfil?.moneda_preferida || usuario?.moneda_preferida || 'CRC';
  const deudasActivasCount = deudas.filter((d) => d.activa !== false).length;
  const ultimoAnalisis = analisisLista[0] || null;

  return (
    <div className="solon-container solon-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.55rem, 3vw, 2.05rem)' }}>
            Panel financiero de {usuario?.nombre || 'su cuenta'}
          </h1>
          <p className="field-help" style={{ margin: '0.3rem 0 0 0' }}>
            Resumen de su capacidad de pago, historial de créditos evaluados y acompañamientos autorizados.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
          <Link to="/escaner" className="btn btn-primary">
            <ScanLine size={16} />
            <span>Analizar nueva oferta</span>
          </Link>
          <Link to="/consejero" className="btn">
            <BookOpen size={16} />
            <span>Consultar derechos</span>
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-info">{mensaje}</div>}

      {!cargando && !tieneValorNumerico(perfil?.ingreso_neto_mensual) && (
        <div className="alert alert-warning" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldAlert size={18} />
            <span>Complete su ingreso neto mensual en Mi cuenta antes de calcular el diagnóstico de un crédito.</span>
          </div>
          <Link to="/cuenta" className="btn">
            Configurar perfil financiero
          </Link>
        </div>
      )}

      <div className="kpi-grid">
        <div className="surface-1" style={{ padding: '1.25rem' }}>
          <span className="field-help">Ingreso neto mensual</span>
          <div className="font-mono" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {tieneValorNumerico(perfil?.ingreso_neto_mensual)
              ? formatearMoneda(perfil.ingreso_neto_mensual, monedaBase)
              : 'Pendiente'}
          </div>
          <span className="field-help">
            Gastos fijos:{' '}
            <strong className="font-mono">
              {formatearMoneda(perfil?.gastos_fijos_mensuales ?? 0, monedaBase)}
            </strong>
          </span>
        </div>

        <div className="surface-1" style={{ padding: '1.25rem' }}>
          <span className="field-help">Deudas vigentes registradas</span>
          <div className="font-mono" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {deudasActivasCount}
          </div>
          <Link to="/cuenta" style={{ fontSize: '0.82rem' }}>
            Administrar obligaciones
          </Link>
        </div>

        <div className="surface-1" style={{ padding: '1.25rem' }}>
          <span className="field-help">Último indicador de deuda</span>
          <div style={{ marginTop: '0.5rem' }}>
            {ultimoAnalisis ? (
              <DtiBadge
                dtiPorcentaje={ultimoAnalisis.dti_porcentaje}
                tramoDti={ultimoAnalisis.tramo_dti}
                compacto
              />
            ) : (
              <span className="field-help">Sin análisis registrados aún</span>
            )}
          </div>
        </div>
      </div>

      <section className="surface-1" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <FileText size={18} style={{ color: 'var(--ac)' }} />
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Historial de análisis de crédito</h2>
        </div>

        {cargando ? (
          <p className="field-help">Cargando análisis...</p>
        ) : analisisLista.length === 0 ? (
          <p className="field-help">
            Todavía no ha evaluado ninguna oferta. Use el escáner o el formulario manual para comenzar.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="solon-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Comercio</th>
                  <th>Costo total real</th>
                  <th>Tasa efectiva</th>
                  <th>Nivel DTI</th>
                  <th>Fecha</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {analisisLista.map((item) => (
                  <tr key={item.id}>
                    <td style={{ fontWeight: 600 }}>{item.nombre_producto}</td>
                    <td>{item.comercio_nombre_detectado || 'No indicado'}</td>
                    <td className="font-mono">{formatearMoneda(item.costo_total_real, item.moneda)}</td>
                    <td className="font-mono">{Number(item.tasa_efectiva_anual).toFixed(2)}%</td>
                    <td>
                      <DtiBadge dtiPorcentaje={item.dti_porcentaje} tramoDti={item.tramo_dti} compacto />
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.8rem' }}>
                      {formatearFecha(item.created_at)}
                    </td>
                    <td>
                      <Link to={`/analisis/${item.id}`} className="btn">
                        Ver detalle
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="surface-1" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <UserCheck size={18} style={{ color: 'var(--gold)' }} />
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Solicitudes de acompañamiento financiero</h2>
        </div>

        {casosAsesoria.length === 0 ? (
          <p className="field-help" style={{ margin: 0 }}>
            No tiene solicitudes de acompañamiento activas. Solo se habilitan de forma voluntaria cuando el DTI
            supera el 50%.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {casosAsesoria.map((caso) => (
              <div key={caso.id} className="surface-2" style={{ padding: '1rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                  <div>
                    <strong>{caso.analisis?.nombre_producto || `Análisis #${caso.analisis_id}`}</strong>
                    <span className="badge" style={{ marginLeft: '0.6rem' }}>
                      Estado: {caso.estado}
                    </span>
                  </div>

                  {caso.estado !== 'revocado_usuario' && (
                    <button type="button" className="btn btn-danger" onClick={() => manejarRevocar(caso.id)}>
                      Revocar acceso
                    </button>
                  )}
                </div>

                {caso.recomendacion_asesor && (
                  <p style={{ margin: '0.75rem 0 0 0', fontSize: '0.92rem' }}>
                    <strong>Recomendación del asesor:</strong> {caso.recomendacion_asesor}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
