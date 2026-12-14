import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CuentaDeudorPage from '../pages/CuentaDeudorPage';
import { PreferencesProvider } from '../context/PreferencesContext';
import { apiFetch } from '../services/apiClient';

const authMock = {
  usuario: null,
  autenticado: true,
  preferenciasSesion: { idioma: 'es', tema: 'dark', animaciones_interfaz: false },
  avatarSesion: null,
  actualizarUsuarioLocal: vi.fn(),
  limpiarSesionLocal: vi.fn(),
  cerrarSesion: vi.fn(),
};

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => authMock,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authMock,
}));

vi.mock('../services/apiClient', () => ({
  apiFetch: vi.fn(async (ruta, opciones = {}) => {
    if (ruta === '/usuario/preferencias') {
      return {
        preferencias: authMock.preferenciasSesion,
        perfil: authMock.usuario,
        avatar_data_url: null,
      };
    }
    if (ruta === '/perfil') {
      return {
        perfil: {
          moneda_preferida: 'CRC',
          ingreso_neto_mensual: 850000,
          gastos_fijos_mensuales: 320000,
        },
      };
    }
    if (ruta === '/deudas') {
      return { deudas: [] };
    }
    if (ruta === '/cuenta' && opciones?.method === 'DELETE') {
      return { solicitud_id: 99, estado: 'completada', webhook_n8n_enviado: true };
    }
    return {};
  }),
}));

function renderCuenta(rutaInicial = '/cuenta') {
  return render(
    <MemoryRouter initialEntries={[rutaInicial]}>
      <PreferencesProvider>
        <Routes>
          <Route path="/cuenta" element={<CuentaDeudorPage />} />
          <Route path="/" element={<div data-testid="inicio-redirect">Inicio</div>} />
        </Routes>
      </PreferencesProvider>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authMock.usuario = null;
});

describe('CuentaDeudorPage regresion OAuth y ModalBajaCuenta', () => {
  test('renderiza /cuenta y /cuenta?tab=privacidad para cuenta OAuth sin password local y confirma baja con ELIMINAR', async () => {
    const user = userEvent.setup();
    authMock.usuario = {
      id: 14,
      rol: 'deudor',
      nombre: 'Elena Vargas',
      email: 'elena@solon.test',
      moneda_preferida: 'CRC',
      tiene_password_local: false,
      proveedores_oauth: ['google'],
    };

    renderCuenta('/cuenta');

    expect(await screen.findByRole('tab', { name: /Presupuesto mensual/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Deudas actuales/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Privacidad y baja definitiva/i })).toBeInTheDocument();

    cleanup();

    renderCuenta('/cuenta?tab=privacidad');

    const btnAbrirBaja = await screen.findByRole('button', {
      name: /Eliminar mi cuenta permanentemente/i,
    });
    await user.click(btnAbrirBaja);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Confirme con su contraseña actual/i)).toBeNull();

    const campoConfirmacion = screen.getByLabelText(
      /Escriba ELIMINAR para confirmar la baja definitiva/i
    );
    await user.type(campoConfirmacion, 'ELIMINAR');
    await user.click(screen.getByRole('checkbox'));
    await user.click(
      screen.getByRole('button', { name: /Sí, eliminar mi cuenta definitivamente/i })
    );

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith('/cuenta', {
        method: 'DELETE',
        body: { confirmacion_texto: 'ELIMINAR' },
      });
    });
    expect(authMock.limpiarSesionLocal).toHaveBeenCalled();
  });

  test('solicita contrasena actual en ModalBajaCuenta para cuenta tradicional con password local', async () => {
    const user = userEvent.setup();
    authMock.usuario = {
      id: 15,
      rol: 'deudor',
      nombre: 'Carlos Rojas',
      email: 'carlos@solon.test',
      moneda_preferida: 'CRC',
      tiene_password_local: true,
      proveedores_oauth: [],
    };

    renderCuenta('/cuenta?tab=privacidad');

    const btnAbrirBaja = await screen.findByRole('button', {
      name: /Eliminar mi cuenta permanentemente/i,
    });
    await user.click(btnAbrirBaja);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(/Confirme con su contraseña actual/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Escriba ELIMINAR para confirmar la baja definitiva/i)).toBeNull();
  });
});
