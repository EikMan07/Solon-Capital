import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DetalleAnalisisPage from '../pages/DetalleAnalisisPage';
import { PreferencesProvider } from '../context/PreferencesContext';
import { apiFetch } from '../services/apiClient';
import { obtenerAnalisisPorIdCuenta } from '../services/analisisService';

const authMock = {
  usuario: { id: 7, rol: 'deudor', moneda_preferida: 'CRC' },
  autenticado: true,
  preferenciasSesion: { idioma: 'es', tema: 'dark', animaciones_interfaz: false },
  avatarSesion: null,
};

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => authMock,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authMock,
}));

vi.mock('../services/apiClient', () => ({
  apiFetch: vi.fn(async (ruta) => {
    if (ruta === '/usuario/preferencias') {
      return {
        preferencias: authMock.preferenciasSesion,
        perfil: authMock.usuario,
        avatar_data_url: null,
      };
    }
    return {};
  }),
}));

vi.mock('../services/analisisService', () => ({
  obtenerAnalisisPorIdCuenta: vi.fn(),
  actualizarAnalisisCuenta: vi.fn(),
  eliminarAnalisisCuenta: vi.fn(),
}));

const ANALISIS_BASE = {
  id: 42,
  nombre_producto: 'Grand Theft Auto VI',
  moneda: 'CRC',
  precio_contado: 50000,
  prima: 5000,
  cuota: 4500,
  periodicidad: 'mensual',
  plazo_meses: 12,
  numero_cuotas: 12,
  costo_total_real: 59000,
  intereses_totales: 9000,
  tasa_anual_nominal: 28,
  tasa_efectiva_anual: 31.89,
  es_tasa_implicita: true,
  dti_porcentaje: 12.5,
  tramo_dti: 'verde',
  excedente_libre_residual: 300000,
  deficit_flujo: 0,
  estado_validacion_tributaria: 'verificado',
  tipo_cambio_degradado: false,
  tiene_tasa_escalonada: false,
  tiene_codigo_modelo: false,
  comercio_nombre_detectado: 'Comercio Demo',
  resumen_salud_ia: 'Resumen listo para pruebas.',
  auditoria_clausulas_ia: null,
  simulaciones: [],
  comparaciones: [
    {
      id: 101,
      comercio_nombre: 'Haven Costa Rica',
      producto_encontrado: 'Grand Theft Auto VI PS5',
      precio_contado: 43000,
      moneda: 'CRC',
      url_fuente: 'https://havencostarica.com/producto/gta-6',
      origen: 'busqueda_web',
      dato_por_validar: false,
      nivel_coincidencia: 'modelo_exacto',
      ahorro_vs_contado: 7000,
      ahorro_vs_credito_total: 16000,
    },
    {
      id: 102,
      comercio_nombre: 'Videojuegos CR',
      producto_encontrado: 'Grand Theft Auto VI Standard',
      precio_contado: 45900,
      moneda: 'CRC',
      url_fuente: 'https://videojuegoscr.example/gta-6',
      origen: 'busqueda_web',
      dato_por_validar: false,
      nivel_coincidencia: 'similar',
      ahorro_vs_contado: 4100,
      ahorro_vs_credito_total: 13100,
    },
  ],
};

function renderDetalle() {
  return render(
    <PreferencesProvider>
      <MemoryRouter initialEntries={['/analisis/42']}>
        <Routes>
          <Route path="/analisis/:id" element={<DetalleAnalisisPage />} />
        </Routes>
      </MemoryRouter>
    </PreferencesProvider>
  );
}

describe('Comparador en DetalleAnalisisPage', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    cleanup();
  });

  test('oculta badge completado durante recarga, muestra aviso conservado y aplica pausa de 15 s', async () => {
    vi.useFakeTimers();
    obtenerAnalisisPorIdCuenta.mockResolvedValue({ analisis: ANALISIS_BASE });

    let resolverPost;
    apiFetch.mockImplementation(async (ruta, opciones = {}) => {
      if (ruta === '/usuario/preferencias') {
        return {
          preferencias: authMock.preferenciasSesion,
          perfil: authMock.usuario,
          avatar_data_url: null,
        };
      }
      if (ruta === '/analisis/42/comparar-precios' && opciones.method === 'POST') {
        return new Promise((resolve) => {
          resolverPost = resolve;
        });
      }
      return {};
    });

    renderDetalle();

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText('Búsqueda completa · 2 enlaces verificados')).toBeTruthy();
    const btnActualizar = screen.getByRole('button', { name: 'Actualizar precios' });
    expect(btnActualizar.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(btnActualizar);
    });

    // Mientras busca: desaparece badge de búsqueda completa y se muestra estado en progreso
    expect(screen.queryByText('Búsqueda completa · 2 enlaces verificados')).toBeNull();
    expect(
      screen.getByText('Buscando y verificando enlaces activos en comercios de Costa Rica...')
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Buscando y verificando enlaces activos...' }).disabled).toBe(
      true
    );

    await act(async () => {
      resolverPost({
        analisis_id: 42,
        fuente: 'busqueda_web',
        degradado: false,
        conservado_anterior: true,
        comparaciones: ANALISIS_BASE.comparaciones,
        resumen_coincidencia: { exactos: 1, similares: 1, tiene_codigo_modelo: false },
        total_verificados: 2,
        enlaces_descartados: 0,
        busqueda_profunda: true,
      });
      await Promise.resolve();
    });

    // Aviso conservado visible, enlaces intactos y botón pausado 15 s
    expect(
      screen.getByText(
        'La búsqueda más reciente no devolvió resultados nuevos; se conservan los enlaces verificados anteriormente.'
      )
    ).toBeTruthy();
    expect(screen.getByText('Búsqueda completa · 2 enlaces verificados')).toBeTruthy();
    expect(screen.getByText('Haven Costa Rica')).toBeTruthy();

    const btnPausa15 = screen.getByRole('button', { name: 'Actualizar en 15 s' });
    expect(btnPausa15.disabled).toBe(true);

    // Avanza 15 segundos -> reactiva el botón y desaparece aviso al llegar resultados frescos
    await act(async () => {
      vi.advanceTimersByTime(15000);
    });

    const btnReactivado = screen.getByRole('button', { name: 'Actualizar precios' });
    expect(btnReactivado.disabled).toBe(false);

    apiFetch.mockImplementation(async (ruta, opciones = {}) => {
      if (ruta === '/usuario/preferencias') {
        return {
          preferencias: authMock.preferenciasSesion,
          perfil: authMock.usuario,
          avatar_data_url: null,
        };
      }
      if (ruta === '/analisis/42/comparar-precios' && opciones.method === 'POST') {
        return {
          analisis_id: 42,
          fuente: 'busqueda_web',
          degradado: false,
          conservado_anterior: false,
          comparaciones: [ANALISIS_BASE.comparaciones[0]],
          resumen_coincidencia: { exactos: 1, similares: 0, tiene_codigo_modelo: false },
          total_verificados: 1,
          enlaces_descartados: 0,
          busqueda_profunda: true,
        };
      }
      return {};
    });

    await act(async () => {
      fireEvent.click(btnReactivado);
      await Promise.resolve();
    });

    expect(
      screen.queryByText(
        'La búsqueda más reciente no devolvió resultados nuevos; se conservan los enlaces verificados anteriormente.'
      )
    ).toBeNull();
    expect(screen.getByText('Búsqueda completa · 1 enlace verificado')).toBeTruthy();
  });

  test('no aplica pausa anti-rafagas cuando la busqueda devuelve cero enlaces verificados', async () => {
    obtenerAnalisisPorIdCuenta.mockResolvedValue({
      analisis: { ...ANALISIS_BASE, comparaciones: [] },
    });

    apiFetch.mockImplementation(async (ruta, opciones = {}) => {
      if (ruta === '/usuario/preferencias') {
        return {
          preferencias: authMock.preferenciasSesion,
          perfil: authMock.usuario,
          avatar_data_url: null,
        };
      }
      if (ruta === '/analisis/42/comparar-precios' && opciones.method === 'POST') {
        return {
          analisis_id: 42,
          fuente: 'sin_resultados',
          degradado: true,
          conservado_anterior: false,
          comparaciones: [],
          resumen_coincidencia: { exactos: 0, similares: 0, tiene_codigo_modelo: false },
          total_verificados: 0,
          enlaces_descartados: 0,
          busqueda_profunda: true,
        };
      }
      return {};
    });

    renderDetalle();

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const btnBuscar = screen.getByRole('button', { name: /Comparar precios|Buscar precios/i });
    await act(async () => {
      fireEvent.click(btnBuscar);
      await Promise.resolve();
    });

    const btnActualizarLibre = screen.getByRole('button', { name: 'Actualizar precios' });
    expect(btnActualizarLibre.disabled).toBe(false);
    expect(screen.queryByText(/Actualizar en \d+ s/)).toBeNull();
  });

  test('reorganiza encabezado de ancho completo y diferencia los estados tributarios de Hacienda en tarjeta solida', async () => {
    obtenerAnalisisPorIdCuenta.mockResolvedValue({
      analisis: {
        ...ANALISIS_BASE,
        estado_validacion_tributaria: 'dato_por_validar',
        comercio_cedula_juridica: null,
        comercio: null,
      },
    });

    const vistaSinCedula = renderDetalle();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const header = document.querySelector('.detalle-header');
    expect(header).not.toBeNull();
    expect(header.querySelector('.detalle-header-titulo-bloque h1')?.textContent).toBe('Grand Theft Auto VI');
    const bloqueBotones = header.querySelector('.detalle-header-botones');
    expect(bloqueBotones).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Volver al panel' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Editar oferta' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Eliminar análisis' })).toBeTruthy();

    const tarjetaSinCedula = document.querySelector('.detalle-hacienda-card.detalle-hacienda-card--sin-cedula');
    expect(tarjetaSinCedula).not.toBeNull();
    expect(screen.getByText('Comercio sin cédula jurídica')).toBeTruthy();
    expect(
      screen.getByText(
        'Opcional: edite la oferta e ingrese la cédula jurídica para verificar al comercio ante el Ministerio de Hacienda.'
      )
    ).toBeTruthy();
    expect(screen.queryByText('[Dato por validar]')).toBeNull();
    expect(screen.queryByText('Estado tributario por validar')).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Editar oferta' }));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(document.getElementById('conf-cedula-jur')).not.toBeNull();
    });
    vistaSinCedula.unmount();

    obtenerAnalisisPorIdCuenta.mockResolvedValue({
      analisis: {
        ...ANALISIS_BASE,
        estado_validacion_tributaria: 'dato_por_validar',
        comercio_cedula_juridica: '3-101-123456',
        comercio: { identificacion_tributaria: '3-101-123456', estado_tributario: 'dato_por_validar' },
      },
    });

    const vistaPendiente = renderDetalle();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(document.querySelector('.detalle-hacienda-card.detalle-hacienda-card--pendiente')).not.toBeNull();
    expect(screen.getByText('[Dato por validar]')).toBeTruthy();
    expect(screen.getByText('Verificación tributaria pendiente')).toBeTruthy();
    vistaPendiente.unmount();

    obtenerAnalisisPorIdCuenta.mockResolvedValue({
      analisis: {
        ...ANALISIS_BASE,
        estado_validacion_tributaria: 'activo',
        comercio_cedula_juridica: '3-101-654321',
        comercio: { identificacion_tributaria: '3-101-654321', estado_tributario: 'activo' },
      },
    });

    const vistaActivo = renderDetalle();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(document.querySelector('.detalle-hacienda-card.detalle-hacienda-card--verificado')).not.toBeNull();
    expect(screen.getByText('Hacienda: contribuyente activo')).toBeTruthy();
    expect(screen.queryByText('[Dato por validar]')).toBeNull();
    vistaActivo.unmount();

    obtenerAnalisisPorIdCuenta.mockResolvedValue({
      analisis: {
        ...ANALISIS_BASE,
        estado_validacion_tributaria: 'inactivo',
        comercio_cedula_juridica: '3-101-999999',
        comercio: { identificacion_tributaria: '3-101-999999', estado_tributario: 'inactivo' },
      },
    });

    renderDetalle();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(document.querySelector('.detalle-hacienda-card.detalle-hacienda-card--alerta')).not.toBeNull();
    expect(screen.getByText('Hacienda: comercio inactivo o moroso')).toBeTruthy();
  });
});
