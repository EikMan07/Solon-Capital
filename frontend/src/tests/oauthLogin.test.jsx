import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import LoginPage from '../pages/LoginPage';
import RegistroPage from '../pages/RegistroPage';
import ModalBajaCuenta from '../components/ModalBajaCuenta';
import { PreferencesProvider } from '../context/PreferencesContext';
import { apiFetch } from '../services/apiClient';
import es from '../i18n/es';
import en from '../i18n/en';
import ja from '../i18n/ja';
import pt from '../i18n/pt';
import de from '../i18n/de';

function UbicacionActual() {
  const location = useLocation();
  return <span data-testid="ubicacion-search">{location.search}</span>;
}

const authMock = {
  usuario: null,
  autenticado: false,
  preferenciasSesion: { idioma: 'es', tema: 'dark', animaciones_interfaz: false },
  avatarSesion: null,
  mensajeSesion: '',
  iniciarSesion: vi.fn(),
  registrarUsuario: vi.fn(),
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authMock,
}));

vi.mock('../services/apiClient', () => ({
  apiFetch: vi.fn(async (ruta) => {
    if (ruta === '/usuario/preferencias') {
      return {
        preferencias: authMock.preferenciasSesion,
        perfil: authMock.usuario || null,
        avatar_data_url: null,
      };
    }
    if (ruta === '/auth/oauth/proveedores') {
      return { google: true, github: true };
    }
    return {};
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Autenticacion Google y GitHub en Monolito Orbital y Baja OAuth', () => {
  test('LoginPage renderiza BotonesOAuth, muestra mensajes traducidos de oauth_error y limpia query string', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/login?oauth_error=correo_no_verificado']}>
        <PreferencesProvider>
          <UbicacionActual />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByText('El proveedor seleccionado no confirmó un correo electrónico verificado.')
    ).toBeInTheDocument();

    expect(await screen.findByRole('button', { name: 'Google' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'GitHub' })).toBeInTheDocument();
    expect(screen.getByText('O continúe con')).toBeInTheDocument();
    expect(container.querySelector('.oauth-buttons-grid')).not.toBeNull();
    await waitFor(() => {
      expect(screen.getByTestId('ubicacion-search').textContent).toBe('');
    });

    cleanup();

    render(
      <MemoryRouter initialEntries={['/login?oauth_error=acceso_cancelado']}>
        <PreferencesProvider>
          <LoginPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Se canceló el inicio de sesión con el proveedor seleccionado.')
    ).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith('/auth/oauth/proveedores');
  });

  test('RegistroPage renderiza BotonesOAuth con nota legal y ModalBajaCuenta valida palabra ELIMINAR sin password', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/registro']}>
        <PreferencesProvider>
          <RegistroPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: 'Google' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'GitHub' })).toBeInTheDocument();
    expect(screen.getByText(/Al registrarse mediante Google o GitHub/i)).toBeInTheDocument();

    cleanup();

    const onConfirmarEliminar = vi.fn().mockResolvedValue({});
    render(
      <PreferencesProvider>
        <ModalBajaCuenta
          abierto
          requierePassword={false}
          onCerrar={vi.fn()}
          onConfirmarEliminar={onConfirmarEliminar}
        />
      </PreferencesProvider>
    );

    expect(screen.queryByLabelText(/Confirme con su contraseña actual/i)).toBeNull();
    const campoTexto = screen.getByLabelText(/Escriba ELIMINAR para confirmar la baja definitiva/i);
    await user.click(screen.getByRole('checkbox'));
    await user.type(campoTexto, 'OTRA');
    await user.click(screen.getByRole('button', { name: /Sí, eliminar mi cuenta definitivamente/i }));

    expect(
      await screen.findByText('Debe escribir exactamente la palabra ELIMINAR para continuar.')
    ).toBeInTheDocument();
    expect(onConfirmarEliminar).not.toHaveBeenCalled();

    await user.clear(campoTexto);
    await user.type(campoTexto, 'ELIMINAR');
    await user.click(screen.getByRole('button', { name: /Sí, eliminar mi cuenta definitivamente/i }));

    await waitFor(() => {
      expect(onConfirmarEliminar).toHaveBeenCalledWith({ confirmacion_texto: 'ELIMINAR' });
    });
  });

  test('Paridad exacta de llaves auth.oauth, perfil.acceso y modalBaja sin tecnicismos en los 5 idiomas', () => {
    const llavesOauth = [
      'auth.oauth.divisor',
      'auth.oauth.google',
      'auth.oauth.github',
      'auth.oauth.redirigiendo',
      'auth.oauth.avisoLegal',
      'auth.oauth.errorCancelado',
      'auth.oauth.errorEstado',
      'auth.oauth.errorCorreoNoVerificado',
      'auth.oauth.errorCuentaInactiva',
      'auth.oauth.errorProveedorNoDisponible',
      'auth.oauth.errorGenerico',
      'perfil.acceso.titulo',
      'perfil.acceso.sinPasswordLocal',
      'perfil.acceso.definirPassword',
      'modalBaja.confirmacionTextoLabel',
      'modalBaja.confirmacionTextoPlaceholder',
      'modalBaja.errorConfirmacionTexto',
    ];

    for (const [codigo, dic] of Object.entries({ es, en, ja, pt, de })) {
      for (const clave of llavesOauth) {
        const valor = String(dic[clave] ?? '');
        expect(valor.trim().length, `${codigo}.${clave}`).toBeGreaterThan(0);
        expect(valor, `Sin oauth en ${codigo}.${clave}`).not.toMatch(/\boauth\b/i);
        expect(valor, `Sin token en ${codigo}.${clave}`).not.toMatch(/\btoken\b/i);
        expect(valor, `Sin cookie en ${codigo}.${clave}`).not.toMatch(/\bcookie\b/i);
      }
    }
  });
});
