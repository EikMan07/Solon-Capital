import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ModalConfirmacionEliminarAnalisis from '../components/ModalConfirmacionEliminarAnalisis';
import DtiBadge from '../components/DtiBadge';
import BarraFiltrosAuditoria from '../components/BarraFiltrosAuditoria';
import SelectorFechaAero from '../components/SelectorFechaAero';
import AuditorPanelPage from '../pages/AuditorPanelPage';
import AsesorBandejaPage from '../pages/AsesorBandejaPage';
import PerfilUsuarioPage from '../pages/PerfilUsuarioPage';
import { PreferencesProvider } from '../context/PreferencesContext';
import es from '../i18n/es';
import en from '../i18n/en';
import ja from '../i18n/ja';
import pt from '../i18n/pt';
import de from '../i18n/de';

const authMock = {
  usuario: null,
  autenticado: false,
  preferenciasSesion: null,
  avatarSesion: null,
  actualizarUsuarioLocal: vi.fn(),
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authMock,
}));

vi.mock('../services/apiClient', () => ({
  apiFetch: vi.fn(async (ruta, opciones = {}) => {
    if (ruta === '/usuario/preferencias' && opciones?.method === 'PATCH') {
      const nuevaPref = { ...(authMock.preferenciasSesion || { idioma: 'es' }), ...(opciones.body || {}) };
      authMock.preferenciasSesion = nuevaPref;
      return {
        preferencias: nuevaPref,
        perfil: authMock.usuario || null,
        avatar_data_url: null,
      };
    }
    if (ruta === '/usuario/preferencias') {
      return {
        preferencias: authMock.preferenciasSesion || { idioma: 'es' },
        perfil: authMock.usuario || null,
        avatar_data_url: null,
      };
    }
    if (ruta === '/auditoria/bitacora-ia') {
      return {
        registros: [
          {
            id: 101,
            codigo_agente: 'AGENTE_1_EXTRACTOR',
            modelo_groq: 'llama-3.3-70b',
            latencia_ms: 0,
            estado: 'exito',
            resumen_sin_pii: 'Extraccion visual exitosa de AGENTE_1_EXTRACTOR',
            created_at: '2026-12-04T15:30:05.000Z',
          },
        ],
      };
    }
    if (ruta === '/auditoria/consentimientos') {
      return { consentimientos: [] };
    }
    if (ruta === '/auditoria/eliminaciones') {
      return { eliminaciones: [] };
    }
    if (ruta === '/asesoria/casos') {
      return {
        casos: [
          {
            id: 501,
            estado: 'abierto',
            recomendacion_asesor: 'Recomendación amplia inicial para evaluar capacidad de pago.',
            consentimiento: { otorgado_en: '2026-12-04T15:00:00.000Z' },
            analisis: {
              id: 88,
              nombre_producto: 'Toyota Hilux QA',
              moneda: 'USD',
              moneda_perfil: 'CRC',
              costo_total_real: 50370.8,
              tasa_efectiva_anual: 12.68,
              dti_porcentaje: 64.56,
              tramo_dti: 'sobreendeudamiento_critico',
              excedente_libre_residual: 21467.31,
              deficit_flujo: false,
            },
          },
          {
            id: 502,
            estado: 'abierto',
            recomendacion_asesor: '',
            consentimiento: { otorgado_en: '2026-12-04T16:00:00.000Z' },
            analisis: {
              id: 89,
              nombre_producto: 'Caso Vacío QA',
              moneda: 'USD',
              moneda_perfil: 'CRC',
              costo_total_real: 12000,
              tasa_efectiva_anual: 18.0,
              dti_porcentaje: 52.1,
              tramo_dti: 'sobreendeudamiento_critico',
              excedente_libre_residual: 15000,
              deficit_flujo: false,
            },
          },
        ],
      };
    }
    return {};
  }),
}));

afterEach(() => {
  cleanup();
  authMock.usuario = null;
  authMock.autenticado = false;
  authMock.preferenciasSesion = null;
});

describe('Paridad i18n en 5 idiomas y ModalConfirmacionEliminarAnalisis', () => {
  test('Los 5 diccionarios mantienen paridad exacta y cero patrones prohibidos', () => {
    const idiomas = { es, en, ja, pt, de };
    const llavesBase = Object.keys(es).sort();

    for (const [codigo, diccionario] of Object.entries(idiomas)) {
      const llavesActuales = Object.keys(diccionario).sort();
      expect(llavesActuales, `Paridad en ${codigo}`).toEqual(llavesBase);

      for (const clave of llavesBase) {
        const valor = String(diccionario[clave] ?? '');
        expect(valor.trim().length, `${codigo}.${clave} no vacio`).toBeGreaterThan(0);

        const placeholdersBase = [...String(es[clave]).matchAll(/\{[^}]+\}/g)]
          .map((m) => m[0])
          .sort();
        const placeholdersActuales = [...valor.matchAll(/\{[^}]+\}/g)]
          .map((m) => m[0])
          .sort();
        expect(placeholdersActuales, `Placeholders en ${codigo}.${clave}`).toEqual(placeholdersBase);

        expect(valor, `Sin / en ${codigo}.${clave}`).not.toContain('/');
        expect(valor, `Sin (...) en ${codigo}.${clave}`).not.toMatch(/\([^)]*\)/);
        expect(valor, `Sin snake_case en ${codigo}.${clave}`).not.toMatch(/\b[a-z]{2,}_[a-z0-9_]{2,}\b/);
        expect(valor, `Sin emojis en ${codigo}.${clave}`).not.toMatch(/\p{Extended_Pictographic}/u);
        expect(valor, `Sin palabras prohibidas en ${codigo}.${clave}`).not.toMatch(
          /\b(determinist\w*|corpus|base de datos|aplicativo|sistema|postgresql|jsonb)\b/i
        );
      }
    }
  });

  test('ModalConfirmacionEliminarAnalisis protege costo 0, enfoca Cancelar, bloquea en procesando y muestra exito', async () => {
    const onCancelar = vi.fn();
    const onConfirmar = vi.fn();
    const onCerrarExito = vi.fn();
    const analisisCero = {
      id: 42,
      nombre_producto: 'Análisis Referencial',
      comercio_nombre_detectado: 'Comercio Demo',
      moneda: 'CRC',
      costo_total_real: 0,
    };

    const { rerender } = render(
      <PreferencesProvider>
        <ModalConfirmacionEliminarAnalisis
          analisis={analisisCero}
          procesando={false}
          onCancelar={onCancelar}
          onConfirmar={onConfirmar}
          onCerrarExito={onCerrarExito}
        />
      </PreferencesProvider>
    );

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('₡0.00')).toBeInTheDocument();

    const btnCancelar = screen.getByRole('button', { name: 'Cancelar' });
    await waitFor(() => {
      expect(btnCancelar).toHaveFocus();
    });

    rerender(
      <PreferencesProvider>
        <ModalConfirmacionEliminarAnalisis
          analisis={analisisCero}
          procesando
          onCancelar={onCancelar}
          onConfirmar={onConfirmar}
          onCerrarExito={onCerrarExito}
        />
      </PreferencesProvider>
    );

    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Eliminando análisis...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cerrar ventana de confirmación' })).toBeDisabled();

    rerender(
      <PreferencesProvider>
        <ModalConfirmacionEliminarAnalisis
          analisis={null}
          procesando={false}
          eventoExito={{
            idEvento: 'ev-1',
            nombreProducto: 'Análisis Referencial',
            moneda: 'CRC',
            costoTotalReal: 0,
          }}
          onCancelar={onCancelar}
          onConfirmar={onConfirmar}
          onCerrarExito={onCerrarExito}
        />
      </PreferencesProvider>
    );

    expect(await screen.findByText('Análisis retirado del historial')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
  });

  test('DtiBadge, BarraFiltrosAuditoria y AuditorPanelPage renderizan textos completos en ingles y document.lang en', async () => {
    authMock.usuario = { id: 9, nombre: 'Auditor QA', email: 'auditor@solon.test', rol: 'auditor_gobernanza' };
    authMock.autenticado = true;
    authMock.preferenciasSesion = { idioma: 'en' };

    await act(async () => {
      render(
        <PreferencesProvider>
          <DtiBadge dtiPorcentaje={18.5} tramoDti="saludable" />
          <BarraFiltrosAuditoria totalRegistros={3} totalFiltrados={1} />
          <AuditorPanelPage />
        </PreferencesProvider>
      );
    });

    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    expect(screen.getByText('Up to 25%')).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 3 records')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Audit and governance' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Technical log without PII' })).toBeInTheDocument();
    expect(await screen.findByText('0 ms')).toBeInTheDocument();
    expect(screen.getByText(/:\d{2}:\d{2}/)).toBeInTheDocument();
    expect(screen.getByText(/Dec/)).toBeInTheDocument();
    expect(screen.getAllByText('Visual offer extractor').length).toBeGreaterThan(0);
    expect(screen.getByText('Successful operation')).toBeInTheDocument();
    expect(screen.queryByText('Auditoría y gobernanza')).not.toBeInTheDocument();
    expect(screen.queryByText('Saludable')).not.toBeInTheDocument();
  });

  test('DtiBadge, BarraFiltrosAuditoria y AuditorPanelPage renderizan textos completos en japones y document.lang ja', async () => {
    authMock.usuario = { id: 9, nombre: 'Auditor QA', email: 'auditor@solon.test', rol: 'auditor_gobernanza' };
    authMock.autenticado = true;
    authMock.preferenciasSesion = { idioma: 'ja' };

    await act(async () => {
      render(
        <PreferencesProvider>
          <DtiBadge dtiPorcentaje={54.2} tramoDti="sobreendeudamiento_critico" />
          <BarraFiltrosAuditoria totalRegistros={4} totalFiltrados={2} />
          <AuditorPanelPage />
        </PreferencesProvider>
      );
    });

    expect(document.documentElement.lang).toBe('ja');
    expect(screen.getByText('危険な過剰債務')).toBeInTheDocument();
    expect(screen.getByText('50%超')).toBeInTheDocument();
    expect(screen.getByText('4 件中 2 件を表示')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: '監査とガバナンス' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '個人情報除外ログ' })).toBeInTheDocument();
    expect(await screen.findByText('0 ms')).toBeInTheDocument();
    expect(screen.getByText(/12月/)).toBeInTheDocument();
    expect(screen.getAllByText('オファー画像読取').length).toBeGreaterThan(0);
    expect(screen.getByText('正常完了')).toBeInTheDocument();
    expect(screen.queryByText('Auditoría y gobernanza')).not.toBeInTheDocument();
    expect(screen.queryByText('Sobreendeudamiento crítico')).not.toBeInTheDocument();
  });

  test('AsesorBandejaPage usa moneda_perfil para el excedente, expande y limpia el editor sin falsy 0', async () => {
    const user = userEvent.setup();
    authMock.usuario = {
      id: 7,
      nombre: 'Asesor QA',
      email: 'asesor@solon.test',
      rol: 'asesor_financiero',
      moneda_preferida: 'USD',
    };
    authMock.autenticado = true;
    authMock.preferenciasSesion = { idioma: 'es' };

    await act(async () => {
      render(
        <PreferencesProvider>
          <AsesorBandejaPage />
        </PreferencesProvider>
      );
    });

    expect(await screen.findByText('US$50,370.80')).toBeInTheDocument();
    expect(screen.getByText('₡21,467.31')).toBeInTheDocument();
    expect(screen.queryByText('US$21,467.31')).not.toBeInTheDocument();

    const btnExpandir = screen.getByRole('button', { name: /Expandir editor/i });
    expect(btnExpandir).toHaveAttribute('aria-pressed', 'false');
    await user.click(btnExpandir);
    expect(screen.getByRole('button', { name: /Vista compacta/i })).toHaveAttribute('aria-pressed', 'true');
    const textareaExpandido = screen.getByRole('textbox', { name: /Recomendación técnica/i });
    expect(textareaExpandido.style.height).toBe('460px');

    const btnLimpiar = screen.getByRole('button', { name: /Limpiar borrador/i });
    await user.click(btnLimpiar);
    expect(screen.getByText('0 palabras · 0 caracteres')).toBeInTheDocument();
    expect(textareaExpandido.style.height).toBe('220px');

    const btnCasoVacio = screen.getByRole('button', { name: /#502/i });
    await user.click(btnCasoVacio);
    const textarea = screen.getByRole('textbox', { name: /Recomendación técnica/i });
    expect(textarea.style.height).toBe('220px');
    expect(screen.getByText('0 palabras · 0 caracteres')).toBeInTheDocument();
  });

  test('SelectorFechaAero localiza meses en ingles y japones, devuelve YYYY-MM-DD y soporta Hoy y Limpiar', async () => {
    const user = userEvent.setup();
    const onChangeEn = vi.fn();
    const onChangeJa = vi.fn();

    const { rerender } = render(
      <SelectorFechaAero
        id="fecha-test-en"
        label="From"
        value="2026-12-04"
        onChange={onChangeEn}
        locale="en-US"
        placeholder="Select date"
        textoHoy="Today"
        textoLimpiar="Clear"
        ariaMesAnterior="Previous month"
        ariaMesSiguiente="Next month"
        ariaSelectorAnio="Year"
      />
    );

    const btnEn = screen.getByRole('button', { name: /From:/i });
    await user.click(btnEn);
    const dialogoEn = screen.getByRole('dialog', { name: 'From' });
    expect(dialogoEn).toHaveTextContent(/December/i);
    expect(dialogoEn).not.toHaveTextContent(/diciembre/i);

    const gridEn = dialogoEn.querySelector('.selector-fecha-grid');
    const childrenEn = Array.from(gridEn.children);
    expect(childrenEn[0].className).toContain('selector-fecha-vacio');
    expect(childrenEn[1]).toHaveTextContent('1');
    expect(childrenEn[4]).toHaveTextContent('4');

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('dialog', { name: 'From' })).toHaveTextContent(/January/i);
    expect(screen.getByRole('combobox', { name: 'Year' })).toHaveValue('2027');

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await user.click(screen.getByRole('button', { name: '15' }));
    expect(onChangeEn).toHaveBeenCalledWith('2026-12-15');

    rerender(
      <SelectorFechaAero
        id="fecha-test-bisiesto"
        label="Fecha"
        value="2024-02-29"
        onChange={onChangeEn}
        locale="es-CR"
        placeholder="Seleccionar fecha"
        textoHoy="Hoy"
        textoLimpiar="Limpiar"
      />
    );
    const btnBisiesto = screen.getByRole('button', { name: /Fecha:/i });
    await user.click(btnBisiesto);
    expect(screen.getByRole('button', { name: '29' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(btnBisiesto).toHaveFocus();

    rerender(
      <SelectorFechaAero
        id="fecha-test-ja"
        label="開始日"
        value="2026-12-04"
        onChange={onChangeJa}
        locale="ja-JP"
        placeholder="日付を選択"
        textoHoy="今日"
        textoLimpiar="クリア"
      />
    );

    await user.click(screen.getByRole('button', { name: /開始日:/i }));
    const dialogoJa = screen.getByRole('dialog', { name: '開始日' });
    expect(dialogoJa).toHaveTextContent(/12月/);
    expect(dialogoJa).not.toHaveTextContent(/diciembre/i);
    await user.click(screen.getByRole('button', { name: '今日' }));
    expect(onChangeJa).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));

    await user.click(screen.getByRole('button', { name: /開始日:/i }));
    await user.click(screen.getByRole('button', { name: 'クリア' }));
    expect(onChangeJa).toHaveBeenCalledWith('');
  });

  test('PerfilUsuarioPage actualiza de inmediato el banner de confirmacion al cambiar de idioma', async () => {
    const user = userEvent.setup();
    authMock.usuario = { id: 4, nombre: 'Auditor QA', email: 'auditor@solon.test', rol: 'auditor_gobernanza' };
    authMock.autenticado = true;
    authMock.preferenciasSesion = { idioma: 'es' };

    await act(async () => {
      render(
        <MemoryRouter initialEntries={['/perfil?seccion=accesibilidad']}>
          <PreferencesProvider>
            <PerfilUsuarioPage />
          </PreferencesProvider>
        </MemoryRouter>
      );
    });

    await user.click(screen.getByRole('button', { name: /English/i }));
    expect(await screen.findByText('Preferences synchronized with your account.')).toBeInTheDocument();
    expect(screen.queryByText(/Preferencias sincronizadas/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /日本語/i }));
    expect(await screen.findByText('アカウントに設定が同期されました。')).toBeInTheDocument();
    expect(screen.queryByText(/Preferences synchronized/)).not.toBeInTheDocument();
  });
});
