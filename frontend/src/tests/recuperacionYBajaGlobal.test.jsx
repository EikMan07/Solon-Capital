import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RecuperarPasswordPage from '../pages/RecuperarPasswordPage';
import RestablecerPasswordPage from '../pages/RestablecerPasswordPage';
import PerfilUsuarioPage from '../pages/PerfilUsuarioPage';
import LegalPage from '../pages/LegalPage';
import EsqueletoAero from '../components/EsqueletoAero';
import { PreferencesProvider } from '../context/PreferencesContext';
import { apiFetch } from '../services/apiClient';

const authMock = {
  usuario: null,
  autenticado: false,
  preferenciasSesion: { idioma: 'es', tema: 'dark' },
  avatarSesion: null,
  actualizarUsuarioLocal: vi.fn(),
  limpiarSesionLocal: vi.fn(),
  cerrarSesion: vi.fn(),
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authMock,
}));

vi.mock('../services/apiClient', () => ({
  apiFetch: vi.fn(async (ruta, opciones = {}) => {
    if (ruta === '/auth/olvide-password') {
      return { ok: true, mensaje: 'Procesado' };
    }
    if (ruta === '/auth/restablecer-password') {
      return { ok: true, mensaje: 'Actualizada' };
    }
    if (ruta === '/cuenta' && opciones?.method === 'DELETE') {
      if (authMock.usuario?.rol === 'administrador') {
        const err = new Error('Ultimo administrador');
        err.status = 409;
        err.mensaje = 'No se puede eliminar al ultimo administrador activo del sistema.';
        throw err;
      }
      return { ok: true };
    }
    if (ruta === '/usuario/preferencias') {
      return {
        preferencias: authMock.preferenciasSesion || { idioma: 'es' },
        perfil: authMock.usuario || null,
        avatar_data_url: null,
      };
    }
    return {};
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authMock.usuario = null;
  authMock.autenticado = false;
});

describe('Recuperacion de contrasena, baja global en /perfil y LegalPage', () => {
  test('RecuperarPasswordPage envia solicitud neutra, oculta selector de modo y muestra enlace de regreso a /login', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={['/recuperar-password']}>
        <PreferencesProvider>
          <RecuperarPasswordPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(container.querySelector('.monolith-tabs')).not.toBeInTheDocument();

    const inputCorreo = screen.getByLabelText(/Correo electrónico/i);
    await user.type(inputCorreo, 'persona@solon.test');
    await user.click(screen.getByRole('button', { name: /Enviar enlace de recuperación/i }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith('/auth/olvide-password', {
        method: 'POST',
        body: { correo: 'persona@solon.test' },
      });
    });

    expect(await screen.findByText(/Solicitud procesada/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Volver a iniciar sesión/i })).toHaveAttribute('href', '/login');
  });

  test('RestablecerPasswordPage alerta si falta token y restablece correctamente con token valido', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/restablecer-password']}>
        <PreferencesProvider>
          <RestablecerPasswordPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/El enlace de recuperación falta/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Solicitar nuevo enlace/i })).toHaveAttribute(
      'href',
      '/recuperar-password'
    );

    cleanup();

    const tokenValido = 'a'.repeat(64);
    const { container: resetContainer } = render(
      <MemoryRouter initialEntries={[`/restablecer-password?token=${tokenValido}`]}>
        <PreferencesProvider>
          <RestablecerPasswordPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(resetContainer.querySelector('.monolith-tabs')).not.toBeInTheDocument();
    expect(screen.queryByText(/bytes/i)).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('Repita la contraseña')).toBeInTheDocument();
    expect(screen.getByText('Sin ingresar')).toHaveClass('strength-label--vacio');

    await user.type(screen.getByLabelText(/^Nueva contraseña$/i), 'NuevaClave#2026');
    await user.type(screen.getByLabelText(/^Confirmar nueva contraseña$/i), 'NuevaClave#2026');
    await user.click(screen.getByRole('button', { name: /Guardar nueva contraseña/i }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith('/auth/restablecer-password', {
        method: 'POST',
        body: { token: tokenValido, nueva_password: 'NuevaClave#2026' },
      });
    });

    expect(await screen.findByText(/Contraseña actualizada/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ir a iniciar sesión/i })).toHaveAttribute('href', '/login');
  });

  test('PerfilUsuarioPage expone baja definitiva para asesor_financiero y maneja HTTP 409 en administrador', async () => {
    const user = userEvent.setup();
    authMock.autenticado = true;
    authMock.usuario = {
      id: 2,
      rol: 'asesor_financiero',
      nombre: 'Marco Brenes',
      email: 'asesor@solon.test',
      creado_en: '2026-12-01T12:00:00.000Z',
    };

    render(
      <MemoryRouter initialEntries={['/perfil']}>
        <PreferencesProvider>
          <PerfilUsuarioPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Privacidad y baja definitiva de cuenta/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Eliminar mi cuenta definitivamente/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    cleanup();

    authMock.usuario = {
      id: 3,
      rol: 'administrador',
      nombre: 'Valeria Mora',
      email: 'admin@solon.test',
      creado_en: '2026-12-01T12:00:00.000Z',
    };

    render(
      <MemoryRouter initialEntries={['/perfil']}>
        <PreferencesProvider>
          <PerfilUsuarioPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/única administradora activa/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Eliminar mi cuenta definitivamente/i }));
    await user.type(screen.getByLabelText(/Confirme con su contraseña actual/i), 'ClaveAdmin#2026');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Sí, eliminar mi cuenta definitivamente/i }));

    expect(
      await screen.findByText(/No se puede eliminar al ultimo administrador activo/i)
    ).toBeInTheDocument();
  });

  test('LegalPage muestra las cinco secciones exigidas de privacidad, proveedores y limites IA', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/legal']}>
        <PreferencesProvider>
          <LegalPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/1\. Datos recopilados, finalidad y lo que no recolectamos/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Proveedores tecnológicos y transferencias a terceros/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. Protección técnica, conservación y control de acceso/i)).toBeInTheDocument();
    expect(screen.getByText(/4\. Derecho al olvido y baja definitiva bajo Ley N\.º 8968/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Términos de uso/i }));
    expect(
      await screen.findByText(/4\. Uso aceptable de los agentes de inteligencia artificial/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/5\. Límites de responsabilidad de la inteligencia artificial/i)).toBeInTheDocument();
  });

  test('EsqueletoAero renderiza role status, aria-busy y las cuatro variantes aeroespaciales', () => {
    const { rerender, container } = render(<EsqueletoAero variante="panel" etiqueta="Cargando panel" />);
    const estado = screen.getByRole('status', { name: 'Cargando panel' });
    expect(estado).toHaveAttribute('aria-busy', 'true');
    expect(estado).toHaveAttribute('aria-live', 'polite');
    expect(container.querySelector('.esqueleto-aero-kpi-grid')).toBeInTheDocument();
    expect(container.querySelector('.esqueleto-aero-tabla')).toBeInTheDocument();

    rerender(<EsqueletoAero variante="detalle" etiqueta="Cargando detalle" />);
    expect(screen.getByRole('status', { name: 'Cargando detalle' })).toBeInTheDocument();
    expect(container.querySelector('.esqueleto-aero--detalle')).toBeInTheDocument();

    rerender(<EsqueletoAero variante="tabla" filas={3} etiqueta="Cargando tabla" />);
    expect(container.querySelectorAll('.esqueleto-aero-fila')).toHaveLength(3);

    rerender(<EsqueletoAero variante="tarjetas" tarjetas={2} etiqueta="Cargando tarjetas" />);
    expect(container.querySelectorAll('.esqueleto-aero-tarjetas .esqueleto-aero-card')).toHaveLength(2);
  });
});
