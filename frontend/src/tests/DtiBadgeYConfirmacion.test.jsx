import { describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DtiBadge from '../components/DtiBadge';
import FormularioConfirmacionEscaneo from '../components/FormularioConfirmacionEscaneo';
import { PreferencesProvider } from '../context/PreferencesContext';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    usuario: null,
    autenticado: false,
    preferenciasSesion: null,
    avatarSesion: null,
    actualizarUsuarioLocal: vi.fn(),
  }),
}));

describe('DtiBadge y FormularioConfirmacionEscaneo', () => {
  test('DtiBadge renderiza los 4 tramos, protege el valor 0% y muestra alerta de deficit', () => {
    const { rerender, container } = render(
      <DtiBadge dtiPorcentaje={0} tramoDti="saludable" />
    );
    expect(screen.getByText('0.00%')).toBeInTheDocument();
    expect(screen.getByText('Saludable')).toBeInTheDocument();
    expect(container.querySelector('[data-tramo="saludable"]')).not.toBeNull();

    rerender(<DtiBadge dtiPorcentaje={25} tramoDti="saludable" />);
    expect(screen.getByText('25.00%')).toBeInTheDocument();

    rerender(<DtiBadge dtiPorcentaje={30} tramoDti="precaucion" />);
    expect(screen.getByText('30.00%')).toBeInTheDocument();
    expect(screen.getByText('Precaución')).toBeInTheDocument();

    rerender(<DtiBadge dtiPorcentaje={42} tramoDti="riesgo_alto" />);
    expect(screen.getByText('42.00%')).toBeInTheDocument();
    expect(screen.getByText('Riesgo elevado')).toBeInTheDocument();

    rerender(
      <DtiBadge
        dtiPorcentaje={55}
        tramoDti="sobreendeudamiento_critico"
        deficitFlujo
      />
    );
    expect(screen.getByText('55.00%')).toBeInTheDocument();
    expect(screen.getByText('Sobreendeudamiento crítico')).toBeInTheDocument();
    expect(screen.getByText(/Déficit de flujo mensual/i)).toBeInTheDocument();

    rerender(
      <DtiBadge
        dtiPorcentaje={111.32}
        tramoDti="sobreendeudamiento_critico"
        compacto
        mostrarPorcentaje={false}
      />
    );
    expect(screen.getByText('Sobreendeudamiento crítico')).toBeInTheDocument();
    expect(screen.queryByText('111.32%')).toBeNull();
  });

  test('FormularioConfirmacionEscaneo detecta cuota incoherente y recalcula 47,913.47 sin texto de 10 a 10 meses', async () => {
    const user = userEvent.setup();

    render(
      <PreferencesProvider>
        <FormularioConfirmacionEscaneo
          datosIniciales={{
            nombre_producto: 'Motocicleta urbana',
            moneda: 'CRC',
            precio_contado: 449000,
            prima: 49000,
            cuota: 19500,
            periodicidad: 'mensual',
            plazo_meses: 36,
            es_tasa_implicita: true,
          }}
          versionExtraccion={1}
          onCalcular={vi.fn()}
        />
      </PreferencesProvider>
    );

    const inputPlazo = document.getElementById('conf-plazo');
    const inputCuota = document.getElementById('conf-cuota');
    expect(inputCuota).toHaveValue('19,500');

    await user.clear(inputPlazo);
    await user.type(inputPlazo, '10');
    await waitFor(() => {
      expect(inputCuota).toHaveValue('47,913.47');
    });

    await user.clear(inputCuota);
    await user.type(inputCuota, '19500');

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('Cuota inferior al capital financiado');

    const btnRecalcular = screen.getByRole('button', { name: 'Ajustar cuota a ₡47,913.47' });
    await user.click(btnRecalcular);

    await waitFor(() => {
      expect(inputCuota).toHaveValue('47,913.47');
    });
    expect(screen.queryByRole('alert')).toBeNull();

    const banner = await screen.findByRole('status');
    expect(banner).toHaveTextContent('Para 10 meses manteniendo la tasa de referencia');
    expect(banner.textContent).not.toContain('de 10 a 10 meses');

    await user.clear(inputPlazo);
    await user.type(inputPlazo, '36');
    await waitFor(() => {
      expect(inputCuota).toHaveValue('19,500');
    });
  });

  test('Plazo total en meses rechaza comas y acota a 480; alerta inmediata ante prima >= contado y protege prima 0', async () => {
    const user = userEvent.setup();

    render(
      <PreferencesProvider>
        <FormularioConfirmacionEscaneo
          datosIniciales={{ moneda: 'CRC', prima: 0 }}
          versionExtraccion={1}
          onCalcular={vi.fn()}
        />
      </PreferencesProvider>
    );

    const inputPrecio = document.getElementById('conf-precio');
    const inputPrima = document.getElementById('conf-prima');
    const inputPlazo = document.getElementById('conf-plazo');
    const btnEnviar = screen.getByRole('button', { name: 'Confirmar y calcular costo real' });

    await user.type(inputPlazo, '1000');
    expect(inputPlazo).toHaveValue('480');
    expect(inputPlazo.value).not.toContain(',');

    await user.type(inputPrecio, '939.90');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(btnEnviar).not.toBeDisabled();

    await user.clear(inputPrima);
    await user.type(inputPrima, '50000');

    const alertaPrima = await screen.findByRole('alert');
    expect(alertaPrima).toHaveTextContent('La prima inicial iguala o supera el precio de contado');
    expect(alertaPrima).toHaveTextContent('₡50,000.00');
    expect(alertaPrima).toHaveTextContent('₡939.90');
    expect(btnEnviar).toBeDisabled();

    await user.clear(inputPrima);
    await user.type(inputPrima, '0');
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(btnEnviar).not.toBeDisabled();
  });

  test('Captura manual completa muestra vista previa con consejo y recalcula cuota al cambiar plazo de 20 a 10', async () => {
    const user = userEvent.setup();

    render(
      <PreferencesProvider>
        <FormularioConfirmacionEscaneo
          datosIniciales={null}
          versionExtraccion={1}
          onCalcular={vi.fn()}
        />
      </PreferencesProvider>
    );

    const inputPrecio = document.getElementById('conf-precio');
    const inputPrima = document.getElementById('conf-prima');
    const inputCuota = document.getElementById('conf-cuota');
    const inputPlazo = document.getElementById('conf-plazo');

    await user.type(inputPrecio, '939900');
    await user.clear(inputPrima);
    await user.type(inputPrima, '50000');
    await user.type(inputCuota, '70000');
    await user.clear(inputPlazo);
    await user.type(inputPlazo, '20');

    const vistaPrevia = await screen.findByRole('status');
    expect(vistaPrevia).toHaveTextContent('Vista previa de la oferta');
    expect(vistaPrevia).toHaveTextContent('Costo muy alto');
    expect(vistaPrevia).toHaveTextContent('₡889,900.00');
    expect(vistaPrevia).toHaveTextContent('₡510,100.00');
    expect(vistaPrevia).toHaveTextContent('₡1,450,000.00');
    expect(vistaPrevia).toHaveTextContent('20 meses');
    expect(vistaPrevia).toHaveTextContent('Qué puede hacer');
    expect(vistaPrevia).toHaveTextContent('₡44,495.00');

    await user.clear(inputPlazo);
    await user.type(inputPlazo, '10');

    const bannerRecalculo = await screen.findByRole('status');
    expect(bannerRecalculo).toHaveTextContent('Cuota ajustada automáticamente según el nuevo plazo');
    expect(bannerRecalculo).toHaveTextContent('Al cambiar de 20 a 10 meses manteniendo la tasa original');
    expect(inputCuota.value).not.toBe('70,000');
  });

  test('Entradas sucias en plazo, igualdad prima === contado, moneda USD y sincronizacion de #conf-mes-esc', async () => {
    const user = userEvent.setup();

    render(
      <PreferencesProvider>
        <FormularioConfirmacionEscaneo
          datosIniciales={{ moneda: 'CRC', prima: 0 }}
          versionExtraccion={2}
          onCalcular={vi.fn()}
        />
      </PreferencesProvider>
    );

    const inputPrecio = document.getElementById('conf-precio');
    const inputPrima = document.getElementById('conf-prima');
    const inputPlazo = document.getElementById('conf-plazo');
    const selectMoneda = document.getElementById('conf-moneda');
    const btnEnviar = screen.getByRole('button', { name: 'Confirmar y calcular costo real' });

    for (const [pegado, esperado] of [
      ['1,000', '480'],
      ['12.5', '12'],
      ['-24', '24'],
      ['abc36', '36'],
      ['00048', '48'],
    ]) {
      await user.clear(inputPlazo);
      await user.click(inputPlazo);
      await user.paste(pegado);
      expect(inputPlazo).toHaveValue(esperado);
      expect(inputPlazo.value).not.toContain(',');
      expect(inputPlazo.value).not.toContain('.');
    }

    await user.clear(inputPlazo);
    await user.type(inputPlazo, '12');
    const chkEscalonada = screen.getByRole('checkbox');
    await user.click(chkEscalonada);
    const inputMesEsc = document.getElementById('conf-mes-esc');
    await user.type(inputMesEsc, '10');
    expect(inputMesEsc).toHaveValue('10');

    await user.clear(inputPlazo);
    await user.type(inputPlazo, '6');
    await waitFor(() => {
      expect(inputMesEsc).toHaveValue('5');
    });

    await user.type(inputPrecio, '449000');
    await user.clear(inputPrima);
    await user.type(inputPrima, '449000');
    const alertaIgualdad = await screen.findByRole('alert');
    expect(alertaIgualdad).toHaveTextContent('₡449,000.00');
    expect(btnEnviar).toBeDisabled();

    await user.selectOptions(selectMoneda, 'USD');
    expect(alertaIgualdad).toHaveTextContent('US$449,000.00');

    await user.clear(inputPrecio);
    await user.type(inputPrecio, '939900');
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(btnEnviar).not.toBeDisabled();
  });

  test('Captura manual Orden 2 (plazo antes que cuota) y proteccion tasa 0% anti-falsy sin_recargo', async () => {
    const user = userEvent.setup();

    render(
      <PreferencesProvider>
        <FormularioConfirmacionEscaneo
          datosIniciales={null}
          versionExtraccion={3}
          onCalcular={vi.fn()}
        />
      </PreferencesProvider>
    );

    const inputPrecio = document.getElementById('conf-precio');
    const inputPrima = document.getElementById('conf-prima');
    const inputCuota = document.getElementById('conf-cuota');
    const inputPlazo = document.getElementById('conf-plazo');
    const selectMoneda = document.getElementById('conf-moneda');

    // Orden 2: contado -> prima -> plazo -> cuota
    await user.type(inputPrecio, '939900');
    await user.clear(inputPrima);
    await user.type(inputPrima, '50000');
    await user.type(inputPlazo, '20');
    await user.clear(inputCuota);
    await user.type(inputCuota, '70000');

    const vistaOrden2 = await screen.findByRole('status');
    expect(vistaOrden2).toHaveAttribute('data-nivel', 'muy_alto');
    expect(vistaOrden2).toHaveTextContent('₡889,900.00');

    await user.clear(inputPlazo);
    await user.type(inputPlazo, '10');
    const bannerOrden2 = await screen.findByRole('status');
    expect(bannerOrden2).toHaveTextContent('Al cambiar de 20 a 10 meses manteniendo la tasa original');

    // Tasa 0% anti-falsy -> sin_recargo + actualizacion instantanea a USD
    await user.clear(inputPrecio);
    await user.type(inputPrecio, '300000');
    await user.clear(inputPrima);
    await user.type(inputPrima, '0');
    await user.clear(inputPlazo);
    await user.type(inputPlazo, '10');
    await user.clear(inputCuota);
    await user.type(inputCuota, '30000');

    const vistaCero = await screen.findByRole('status');
    expect(vistaCero).toHaveAttribute('data-nivel', 'sin_recargo');
    expect(vistaCero).toHaveTextContent('Sin recargo');
    expect(vistaCero).toHaveTextContent('0.00%');
    expect(vistaCero).toHaveTextContent('₡0.00');
    expect(vistaCero).toHaveTextContent(
      'No pagará intereses adicionales; la suma de la prima y las cuotas coincide con el precio de contado.'
    );
    expect(vistaCero).toHaveTextContent(
      'Confirme únicamente que la cuota de ₡30,000.00 se ajuste cómodamente a su presupuesto mensual y revise las condiciones antes de firmar.'
    );
    expect(vistaCero).toHaveTextContent('₡300,000.00');

    await user.selectOptions(selectMoneda, 'USD');
    expect(vistaCero).toHaveTextContent('US$300,000.00');
  });

  test('Autocalculo bidireccional editable Cuota <-> Plazo (49,000 / 5,000) y doble boton ante incoherencia', async () => {
    const user = userEvent.setup();

    render(
      <PreferencesProvider>
        <FormularioConfirmacionEscaneo
          datosIniciales={{ moneda: 'CRC', prima: 0 }}
          versionExtraccion={10}
          onCalcular={vi.fn()}
        />
      </PreferencesProvider>
    );

    const inputPrecio = document.getElementById('conf-precio');
    const inputPrima = document.getElementById('conf-prima');
    const inputCuota = document.getElementById('conf-cuota');
    const inputPlazo = document.getElementById('conf-plazo');

    // 1. Digitar contado 49,000, prima 5,000 y cuota 5,000 -> autocompleta plazo = 9 meses
    await user.type(inputPrecio, '49000');
    await user.clear(inputPrima);
    await user.type(inputPrima, '5000');
    await user.type(inputCuota, '5000');

    await waitFor(() => {
      expect(inputPlazo).toHaveValue('9');
    });
    expect(screen.getByText('Plazo sugerido automáticamente según su cuota')).toBeInTheDocument();

    // 2. Borrar cuota y digitar plazo 8 meses -> autocompleta cuota = 5,500
    await user.clear(inputCuota);
    await user.clear(inputPlazo);
    await user.type(inputPlazo, '8');

    await waitFor(() => {
      expect(inputCuota).toHaveValue('5,500');
    });
    expect(screen.getByText('Cuota sugerida automáticamente según su plazo')).toBeInTheDocument();

    // 3. Forzar cuota 5,000 y plazo 2 meses -> muestra ambos botones de correccion
    await user.clear(inputCuota);
    await user.type(inputCuota, '5000');
    await user.clear(inputPlazo);
    await user.type(inputPlazo, '2');

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('Cuota inferior al capital financiado');
    const btnAjustarPlazo = screen.getByRole('button', { name: 'Ajustar plazo a 9 meses' });
    const btnAjustarCuota = screen.getByRole('button', { name: 'Ajustar cuota a ₡22,000.00' });

    await user.click(btnAjustarPlazo);
    await waitFor(() => {
      expect(inputPlazo).toHaveValue('9');
      expect(screen.queryByRole('alert')).toBeNull();
    });

    // Re-forzar incoherencia y probar segundo boton (Ajustar cuota a ₡22,000.00)
    await user.clear(inputPlazo);
    await user.type(inputPlazo, '2');
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Ajustar cuota a ₡22,000.00' }));

    await waitFor(() => {
      expect(inputCuota).toHaveValue('22,000');
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  test('Vista previa accionable reproduce caso captura Karategi (107k, prima 30k, cuota 25k, 4 meses) con intereses 23k y cuota sin intereses 19,250', async () => {
    render(
      <PreferencesProvider>
        <FormularioConfirmacionEscaneo
          datosIniciales={{
            nombre_producto: 'KARATEGI DE COMPETICIÓN KUMITE "LIGHT PRO"',
            moneda: 'CRC',
            precio_contado: 107000,
            prima: 30000,
            cuota: 25000,
            periodicidad: 'mensual',
            plazo_meses: 4,
            es_tasa_implicita: true,
          }}
          versionExtraccion={21}
          onCalcular={vi.fn()}
        />
      </PreferencesProvider>
    );

    const vistaPrevia = await screen.findByRole('status');
    expect(vistaPrevia).toHaveAttribute('data-nivel', 'muy_alto');
    expect(vistaPrevia).toHaveTextContent('Vista previa de la oferta');
    expect(vistaPrevia).toHaveTextContent('Costo muy alto');
    expect(vistaPrevia).toHaveTextContent('Monto a financiar');
    expect(vistaPrevia).toHaveTextContent('₡77,000.00');
    expect(vistaPrevia).toHaveTextContent('Intereses estimados');
    expect(vistaPrevia).toHaveTextContent('₡23,000.00');
    expect(vistaPrevia).toHaveTextContent('Costo total estimado');
    expect(vistaPrevia).toHaveTextContent('₡130,000.00');
    expect(vistaPrevia).toHaveTextContent('136.09%');
    expect(vistaPrevia).toHaveTextContent(
      'Con estas condiciones pagará ₡23,000.00 adicionales en intereses sobre el precio de contado en 4 meses, un costo financiero muy alto para un crédito de este monto.'
    );
    expect(vistaPrevia).toHaveTextContent('Qué puede hacer');
    expect(vistaPrevia).toHaveTextContent(
      'Verifique si el comercio realmente cobra ₡25,000.00 por 4 meses. Sin intereses en ese mismo plazo, cada cuota sería de ₡19,250.00.'
    );
    expect(vistaPrevia).toHaveTextContent(
      'Si aumenta la prima inicial o ahorra los ₡77,000.00 para comprar de contado, evita pagar ₡23,000.00 en intereses.'
    );
    expect(vistaPrevia).toHaveTextContent(
      'Confirme la oferta para evaluar si esta cuota se ajusta a su presupuesto mensual y comparar precios de contado en otras tiendas de Costa Rica.'
    );
  });
});
