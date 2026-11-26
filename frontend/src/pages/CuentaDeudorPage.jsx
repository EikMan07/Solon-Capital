import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import ModalBajaCuenta from '../components/ModalBajaCuenta';
import { formatearMoneda, tieneValorNumerico } from '../utils/formatters';

export default function CuentaDeudorPage() {
  const { actualizarUsuarioLocal, limpiarSesionLocal } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState('perfil');
  const [monedaPreferida, setMonedaPreferida] = useState('CRC');
  const [ingresoNeto, setIngresoNeto] = useState('');
  const [gastosFijos, setGastosFijos] = useState('0');
  const [deudas, setDeudas] = useState([]);
  const [descDeuda, setDescDeuda] = useState('');
  const [cuotaDeuda, setCuotaDeuda] = useState('');
  const [monedaDeuda, setMonedaDeuda] = useState('CRC');
  const [modalBajaAbierto, setModalBajaAbierto] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  const cargarCuenta = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [resPerfil, resDeudas] = await Promise.all([apiFetch('/perfil'), apiFetch('/deudas')]);
      const p = resPerfil.perfil;
      setMonedaPreferida(p.moneda_preferida || 'CRC');
      setIngresoNeto(tieneValorNumerico(p.ingreso_neto_mensual) ? String(p.ingreso_neto_mensual) : '');
      setGastosFijos(tieneValorNumerico(p.gastos_fijos_mensuales) ? String(p.gastos_fijos_mensuales) : '0');
      setDeudas(resDeudas.deudas || []);
    } catch (err) {
      setError(err?.mensaje || 'No se pudieron cargar los datos de su cuenta.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarCuenta();
  }, [cargarCuenta]);

  const guardarPerfil = async (e) => {
    e.preventDefault();
    setMensaje('');
    setError('');
    const ingresoNum = Number(ingresoNeto);
    const gastosNum = gastosFijos !== '' ? Number(gastosFijos) : 0;

    if (!Number.isFinite(ingresoNum) || ingresoNum <= 0) {
      setError('El ingreso neto mensual debe ser mayor a cero.');
      return;
    }
    if (!Number.isFinite(gastosNum) || gastosNum < 0) {
      setError('Los gastos fijos mensuales no pueden ser negativos.');
      return;
    }

    try {
      const res = await apiFetch('/perfil', {
        method: 'PUT',
        body: {
          moneda_preferida: monedaPreferida,
          ingreso_neto_mensual: ingresoNum,
          gastos_fijos_mensuales: gastosNum,
        },
      });
      actualizarUsuarioLocal(res.perfil);
      setMensaje('Perfil financiero actualizado correctamente.');
    } catch (err) {
      setError(err?.mensaje || 'No se pudo actualizar su perfil financiero.');
    }
  };

  const agregarDeuda = async (e) => {
    e.preventDefault();
    setMensaje('');
    setError('');
    const cuotaNum = Number(cuotaDeuda);
    if (!descDeuda.trim() || descDeuda.trim().length < 2) {
      setError('Describa la obligación financiera (mínimo 2 caracteres).');
      return;
    }
    if (!Number.isFinite(cuotaNum) || cuotaNum <= 0) {
      setError('La cuota mensual debe ser mayor a cero.');
      return;
    }

    try {
      await apiFetch('/deudas', {
        method: 'POST',
        body: {
          descripcion: descDeuda.trim(),
          cuota_mensual: cuotaNum,
          moneda: monedaDeuda,
          activa: true,
        },
      });
      setDescDeuda('');
      setCuotaDeuda('');
      setMensaje('Obligación registrada correctamente.');
      await cargarCuenta();
    } catch (err) {
      setError(err?.mensaje || 'No se pudo registrar la obligación.');
    }
  };

  const alternarDeudaActiva = async (deuda) => {
    setError('');
    try {
      await apiFetch(`/deudas/${deuda.id}`, {
        method: 'PUT',
        body: { activa: !deuda.activa },
      });
      await cargarCuenta();
    } catch (err) {
      setError(err?.mensaje || 'No se pudo actualizar la deuda.');
    }
  };

  const eliminarDeuda = async (deudaId) => {
    setError('');
    try {
      await apiFetch(`/deudas/${deudaId}`, { method: 'DELETE' });
      await cargarCuenta();
    } catch (err) {
      setError(err?.mensaje || 'No se pudo eliminar la deuda.');
    }
  };

  const manejarBajaCompletada = () => {
    setModalBajaAbierto(false);
    limpiarSesionLocal('');
    navigate('/', { replace: true });
  };

  return (
    <div className="solon-container solon-page" style={{ maxWidth: '920px' }}>
      <h1 style={{ margin: '0 0 0.35rem 0', fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>Mi cuenta y privacidad</h1>
      <p className="field-help" style={{ marginTop: 0, marginBottom: '1.25rem' }}>
        Configure sus ingresos, deudas mensuales vigentes y sus derechos de supresión bajo la Ley N.º 8968.
      </p>

      <div className="tab-bar" role="tablist">
        <button
          type="button"
          className={`tab-btn ${tab === 'perfil' ? 'active' : ''}`}
          onClick={() => setTab('perfil')}
        >
          Perfil financiero
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'deudas' ? 'active' : ''}`}
          onClick={() => setTab('deudas')}
        >
          Deudas actuales
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'privacidad' ? 'active' : ''}`}
          onClick={() => setTab('privacidad')}
        >
          Privacidad y cuenta
        </button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div>}
      {mensaje && <div className="alert alert-info" style={{ marginBottom: '1rem' }}>{mensaje}</div>}

      {cargando ? (
        <p className="field-help">Cargando información de cuenta...</p>
      ) : tab === 'perfil' ? (
        <form onSubmit={guardarPerfil} className="surface-1" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor="perf-moneda">
                Moneda principal de ingresos
              </label>
              <select
                id="perf-moneda"
                className="select"
                value={monedaPreferida}
                onChange={(e) => setMonedaPreferida(e.target.value)}
              >
                <option value="CRC">Colones costarricenses (CRC)</option>
                <option value="USD">Dólares estadounidenses (USD)</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="perf-ingreso">
                Ingreso neto mensual
              </label>
              <input
                id="perf-ingreso"
                type="number"
                step="0.01"
                min="0.01"
                className="input font-mono"
                value={ingresoNeto}
                onChange={(e) => setIngresoNeto(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="perf-gastos">
                Gastos esenciales fijos mensuales
              </label>
              <input
                id="perf-gastos"
                type="number"
                step="0.01"
                min="0"
                className="input font-mono"
                value={gastosFijos}
                onChange={(e) => setGastosFijos(e.target.value)}
              />
              <span className="field-help">Alquiler, alimentación, servicios básicos y transporte.</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary">
              Guardar perfil financiero
            </button>
          </div>
        </form>
      ) : tab === 'deudas' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <form onSubmit={agregarDeuda} className="surface-1" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Registrar nueva obligación mensual</h2>
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="deuda-desc">
                  Descripción de la deuda
                </label>
                <input
                  id="deuda-desc"
                  className="input"
                  value={descDeuda}
                  onChange={(e) => setDescDeuda(e.target.value)}
                  placeholder="Ejemplo: Tarjeta bancaria o préstamo vehicular"
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="deuda-cuota">
                  Cuota mensual
                </label>
                <input
                  id="deuda-cuota"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input font-mono"
                  value={cuotaDeuda}
                  onChange={(e) => setCuotaDeuda(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="deuda-moneda">
                  Moneda
                </label>
                <select
                  id="deuda-moneda"
                  className="select"
                  value={monedaDeuda}
                  onChange={(e) => setMonedaDeuda(e.target.value)}
                >
                  <option value="CRC">CRC</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary">
                Agregar deuda
              </button>
            </div>
          </form>

          <div className="table-wrap">
            <table className="solon-table">
              <thead>
                <tr>
                  <th>Descripción</th>
                  <th>Cuota mensual</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {deudas.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="field-help">
                      No tiene deudas vigentes registradas.
                    </td>
                  </tr>
                ) : (
                  deudas.map((d) => (
                    <tr key={d.id}>
                      <td>{d.descripcion}</td>
                      <td className="font-mono">{formatearMoneda(d.cuota_mensual, d.moneda)}</td>
                      <td>
                        <button type="button" className="btn" onClick={() => alternarDeudaActiva(d)}>
                          {d.activa ? 'Activa' : 'Pausada'}
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => eliminarDeuda(d.id)}
                          aria-label={`Eliminar deuda ${d.descripcion}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="surface-1" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Derecho de supresión (Ley N.º 8968)</h2>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Si decide cerrar su cuenta, Solón Capital ejecutará el borrado físico de su perfil, deudas, análisis,
            simulaciones y casos de asesoría, conservando únicamente registros técnicos anonimizados sin vínculo con su
            identidad.
          </p>
          <div>
            <button type="button" className="btn btn-danger" onClick={() => setModalBajaAbierto(true)}>
              Solicitar eliminación definitiva de mi cuenta
            </button>
          </div>
        </div>
      )}

      <ModalBajaCuenta
        abierto={modalBajaAbierto}
        onCerrar={() => setModalBajaAbierto(false)}
        onEliminada={manejarBajaCompletada}
      />
    </div>
  );
}
