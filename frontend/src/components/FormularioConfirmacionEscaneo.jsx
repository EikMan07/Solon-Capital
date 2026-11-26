import { useState } from 'react';
import DatoPorValidarBadge from './DatoPorValidarBadge';
import { tieneValorNumerico } from '../utils/formatters';

function valorInicialNumero(val, fallback = '') {
  return tieneValorNumerico(val) ? String(val) : fallback;
}

export default function FormularioConfirmacionEscaneo({
  datosIniciales = null,
  confianzaCampos = {},
  camposFaltantes = [],
  onCalcular,
  cargando = false,
}) {
  const iniciales = datosIniciales || {};
  const [nombreProducto, setNombreProducto] = useState(iniciales.nombre_producto || '');
  const [comercioNombre, setComercioNombre] = useState(iniciales.comercio_nombre || '');
  const [cedulaJuridica, setCedulaJuridica] = useState(iniciales.cedula_juridica || '');
  const [moneda, setMoneda] = useState(iniciales.moneda === 'USD' ? 'USD' : 'CRC');
  const [precioContado, setPrecioContado] = useState(valorInicialNumero(iniciales.precio_contado, ''));
  const [prima, setPrima] = useState(valorInicialNumero(iniciales.prima, '0'));
  const [cuota, setCuota] = useState(valorInicialNumero(iniciales.cuota, ''));
  const [periodicidad, setPeriodicidad] = useState(iniciales.periodicidad || 'mensual');
  const [plazoMeses, setPlazoMeses] = useState(valorInicialNumero(iniciales.plazo_meses, ''));
  const [tasaAnualNominal, setTasaAnualNominal] = useState(
    valorInicialNumero(iniciales.tasa_anual_nominal, '')
  );
  const [tieneEscalonada, setTieneEscalonada] = useState(false);
  const [tasaEscalonadaAnual, setTasaEscalonadaAnual] = useState('');
  const [mesInicioEscalonada, setMesInicioEscalonada] = useState('');
  const [errorForm, setErrorForm] = useState('');

  const requiereValidar = (campo) =>
    confianzaCampos?.[campo] === 'baja' || camposFaltantes.includes(campo);

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setErrorForm('');

    const precioNum = Number(precioContado);
    const primaNum = prima !== '' ? Number(prima) : 0;
    const cuotaNum = Number(cuota);
    const plazoNum = Number.parseInt(plazoMeses, 10);
    const tasaNum = tasaAnualNominal !== '' ? Number(tasaAnualNominal) : null;
    const tasaEscNum = tieneEscalonada && tasaEscalonadaAnual !== '' ? Number(tasaEscalonadaAnual) : null;
    const mesEscNum = tieneEscalonada && mesInicioEscalonada !== '' ? Number.parseInt(mesInicioEscalonada, 10) : null;

    if (!nombreProducto.trim() || nombreProducto.trim().length < 2) {
      setErrorForm('Indique el nombre del producto o credito (minimo 2 caracteres).');
      return;
    }
    if (!Number.isFinite(precioNum) || precioNum <= 0) {
      setErrorForm('El precio de contado debe ser mayor a cero.');
      return;
    }
    if (!Number.isFinite(primaNum) || primaNum < 0 || primaNum >= precioNum) {
      setErrorForm('La prima debe ser igual o mayor a cero y menor al precio de contado.');
      return;
    }
    if (!Number.isFinite(cuotaNum) || cuotaNum <= 0) {
      setErrorForm('El monto de la cuota debe ser mayor a cero.');
      return;
    }
    if (!Number.isInteger(plazoNum) || plazoNum <= 0) {
      setErrorForm('El plazo en meses debe ser un numero entero positivo.');
      return;
    }
    if (tieneEscalonada) {
      if (tasaEscNum === null || !Number.isFinite(tasaEscNum) || tasaEscNum < 0) {
        setErrorForm('Indique la tasa anual escalonada posterior al periodo promocional.');
        return;
      }
      if (!Number.isInteger(mesEscNum) || mesEscNum <= 1 || mesEscNum >= plazoNum) {
        setErrorForm('El mes de cambio de tasa debe ser mayor a 1 y menor al plazo total.');
        return;
      }
    }

    const payload = {
      nombre_producto: nombreProducto.trim(),
      comercio_nombre: comercioNombre.trim() || null,
      cedula_juridica: cedulaJuridica.trim() || null,
      moneda,
      precio_contado: precioNum,
      prima: primaNum,
      cuota: cuotaNum,
      periodicidad,
      plazo_meses: plazoNum,
      tasa_anual_nominal: tasaNum,
      tiene_tasa_escalonada: tieneEscalonada,
      tasa_escalonada_anual: tieneEscalonada ? tasaEscNum : null,
      mes_inicio_escalonada: tieneEscalonada ? mesEscNum : null,
    };

    try {
      await onCalcular(payload);
    } catch (err) {
      setErrorForm(err?.mensaje || 'No se pudo completar el calculo financiero.');
    }
  };

  return (
    <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {errorForm && <div className="alert alert-error">{errorForm}</div>}

      <div className="form-grid">
        <div className="field">
          <label className="field-label" htmlFor="conf-producto">
            Nombre del producto o crédito
          </label>
          <input
            id="conf-producto"
            className="input"
            value={nombreProducto}
            onChange={(e) => setNombreProducto(e.target.value)}
            placeholder="Ejemplo: Refrigeradora Samsung 14 pies"
            required
          />
          {requiereValidar('nombre_producto') && <DatoPorValidarBadge detalle="Confirme este campo" />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-comercio">
            Comercio (opcional)
          </label>
          <input
            id="conf-comercio"
            className="input"
            value={comercioNombre}
            onChange={(e) => setComercioNombre(e.target.value)}
            placeholder="Ejemplo: Tienda Monge"
          />
          {requiereValidar('comercio_nombre') && <DatoPorValidarBadge />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-cedula-jur">
            Cédula jurídica del comercio (opcional)
          </label>
          <input
            id="conf-cedula-jur"
            className="input font-mono"
            value={cedulaJuridica}
            onChange={(e) => setCedulaJuridica(e.target.value)}
            placeholder="Formato 3-101-123456"
          />
          <span className="field-help">Permite consultar la situación tributaria del comercio en Hacienda.</span>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-moneda">
            Moneda de la oferta
          </label>
          <select
            id="conf-moneda"
            className="select"
            value={moneda}
            onChange={(e) => setMoneda(e.target.value)}
          >
            <option value="CRC">Colones costarricenses (CRC)</option>
            <option value="USD">Dólares estadounidenses (USD)</option>
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-precio">
            Precio de contado
          </label>
          <input
            id="conf-precio"
            type="number"
            step="0.01"
            min="0.01"
            className="input font-mono"
            value={precioContado}
            onChange={(e) => setPrecioContado(e.target.value)}
            required
          />
          {requiereValidar('precio_contado') && <DatoPorValidarBadge />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-prima">
            Prima inicial
          </label>
          <input
            id="conf-prima"
            type="number"
            step="0.01"
            min="0"
            className="input font-mono"
            value={prima}
            onChange={(e) => setPrima(e.target.value)}
          />
          {requiereValidar('prima') && <DatoPorValidarBadge />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-cuota">
            Monto de cada cuota
          </label>
          <input
            id="conf-cuota"
            type="number"
            step="0.01"
            min="0.01"
            className="input font-mono"
            value={cuota}
            onChange={(e) => setCuota(e.target.value)}
            required
          />
          {requiereValidar('cuota') && <DatoPorValidarBadge />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-periodicidad">
            Periodicidad de pago
          </label>
          <select
            id="conf-periodicidad"
            className="select"
            value={periodicidad}
            onChange={(e) => setPeriodicidad(e.target.value)}
          >
            <option value="mensual">Mensual</option>
            <option value="quincenal">Quincenal</option>
            <option value="semanal">Semanal</option>
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-plazo">
            Plazo total en meses
          </label>
          <input
            id="conf-plazo"
            type="number"
            min="1"
            step="1"
            className="input font-mono"
            value={plazoMeses}
            onChange={(e) => setPlazoMeses(e.target.value)}
            required
          />
          {requiereValidar('plazo_meses') && <DatoPorValidarBadge />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-tasa">
            Tasa anual nominal (%) si aparece en etiqueta
          </label>
          <input
            id="conf-tasa"
            type="number"
            step="0.01"
            min="0"
            max="500"
            className="input font-mono"
            value={tasaAnualNominal}
            onChange={(e) => setTasaAnualNominal(e.target.value)}
            placeholder="Deje vacio para calcular TIR implicita"
          />
          <span className="field-help">Si la etiqueta omite la tasa, el sistema despeja la tasa implícita real.</span>
        </div>
      </div>

      <div className="surface-2" style={{ padding: '1rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 600, fontSize: '0.9rem' }}>
          <input
            type="checkbox"
            checked={tieneEscalonada}
            onChange={(e) => setTieneEscalonada(e.target.checked)}
          />
          <span>Esta oferta incluye tasa promocional inicial y salto de tasa posterior</span>
        </label>

        {tieneEscalonada && (
          <div className="form-grid" style={{ marginTop: '1rem' }}>
            <div className="field">
              <label className="field-label" htmlFor="conf-tasa-esc">
                Tasa anual escalonada posterior (%)
              </label>
              <input
                id="conf-tasa-esc"
                type="number"
                step="0.01"
                min="0"
                max="500"
                className="input font-mono"
                value={tasaEscalonadaAnual}
                onChange={(e) => setTasaEscalonadaAnual(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="conf-mes-esc">
                Mes en que inicia la tasa escalonada
              </label>
              <input
                id="conf-mes-esc"
                type="number"
                min="2"
                step="1"
                className="input font-mono"
                value={mesInicioEscalonada}
                onChange={(e) => setMesInicioEscalonada(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="submit" className="btn btn-primary" disabled={cargando}>
          {cargando ? 'Calculando diagnostico...' : 'Confirmar y calcular costo real'}
        </button>
      </div>
    </form>
  );
}
