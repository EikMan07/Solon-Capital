import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import fs from 'node:fs';
import path from 'node:path';
import ModalConsejoDiario from '../components/ModalConsejoDiario';
import Navbar from '../components/Navbar';
import TarjetaRecordatorioConsejo from '../components/TarjetaRecordatorioConsejo';
import {
  CONSEJOS_DIARIOS,
  TOTAL_CONSEJOS_DIARIOS,
  obtenerConsejoDiarioPorIndice,
} from '../constants/consejosDiarios';
import { PreferencesProvider, usePreferences } from '../context/PreferencesContext';
import { traducir } from '../i18n';
import es from '../i18n/es';
import en from '../i18n/en';
import ja from '../i18n/ja';
import pt from '../i18n/pt';
import de from '../i18n/de';

const authMock = {
  usuario: null,
  autenticado: false,
  cargando: false,
  preferenciasSesion: null,
  avatarSesion: null,
  actualizarUsuarioLocal: vi.fn(),
};

const apiFetchMock = vi.fn(async (ruta, opciones = {}) => {
  if (ruta === '/usuario/consejo-diario/visto' && opciones?.method === 'POST') {
    const reqIdx = opciones?.body?.indice;
    return {
      consejo_diario: {
        mostrar_hoy: false,
        ya_visto_hoy: true,
        fecha_hoy: '2026-12-06',
        indice: reqIdx !== null && reqIdx !== undefined ? reqIdx : 0,
        rol_contexto: authMock.usuario?.rol || 'deudor',
        estado_contexto: 'deudor_sin_perfil',
      },
    };
  }
  if (ruta === '/usuario/preferencias' && opciones?.method === 'PATCH') {
    const nuevaPref = {
      ...(authMock.preferenciasSesion || {}),
      ...(opciones.body || {}),
    };
    authMock.preferenciasSesion = nuevaPref;
    return {
      preferencias: nuevaPref,
      perfil: authMock.usuario,
      avatar_data_url: null,
    };
  }
  return {
    preferencias: authMock.preferenciasSesion || {},
    perfil: authMock.usuario,
    avatar_data_url: null,
  };
});

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authMock,
}));

vi.mock('../services/apiClient', () => ({
  apiFetch: (...args) => apiFetchMock(...args),
}));

afterEach(() => {
  cleanup();
  apiFetchMock.mockClear();
  authMock.usuario = null;
  authMock.autenticado = false;
  authMock.cargando = false;
  authMock.preferenciasSesion = null;
});

function ConsumidorConsejoTest() {
  const {
    consejoDiario,
    consejoDiarioActivo,
    esBienvenidaConsejo,
    modalConsejoAbierto,
    modoManualConsejo,
    preferencias,
    locale,
    cerrarConsejoDiario,
    abrirConsejoDiarioManual,
    t,
  } = usePreferences();

  return (
    <div>
      <TarjetaRecordatorioConsejo
        consejo={consejoDiarioActivo}
        visible={Boolean(consejoDiarioActivo && preferencias.mostrar_consejo_diario !== false)}
        onAbrirDetalle={abrirConsejoDiarioManual}
        t={t}
      />
      <ModalConsejoDiario
        abierto={modalConsejoAbierto}
        consejo={consejoDiarioActivo}
        fechaHoy={consejoDiario?.fecha_hoy || null}
        locale={locale}
        onCerrar={cerrarConsejoDiario}
        esBienvenida={esBienvenidaConsejo}
        soloLecturaManual={modoManualConsejo}
        mostrarAutomatico={preferencias.mostrar_consejo_diario !== false}
        t={t}
      />
    </div>
  );
}

describe('ModalConsejoDiario contextual, TarjetaRecordatorioConsejo y catalogo multi-rol en 5 idiomas', () => {
  test('Catalogo contiene 34 consejos en 4 roles y protege indice 0 y desalineacion de rol', () => {
    expect(TOTAL_CONSEJOS_DIARIOS).toBe(34);
    expect(CONSEJOS_DIARIOS).toHaveLength(34);
    expect(obtenerConsejoDiarioPorIndice(0, 'deudor').indice).toBe(0);
    expect(obtenerConsejoDiarioPorIndice(0, 'deudor').rol).toBe('deudor');
    expect(obtenerConsejoDiarioPorIndice(20, 'asesor_financiero').estado).toBe('asesor_urgente');
    expect(obtenerConsejoDiarioPorIndice(40, 'administrador').estado).toBe('admin_bccr_desactualizado');
    expect(obtenerConsejoDiarioPorIndice(64, 'auditor_gobernanza').estado).toBe('auditor_cumplimiento_estable');
    // Un indice de otro rol resuelve al respaldo seguro del rol solicitado
    expect(obtenerConsejoDiarioPorIndice(40, 'deudor').rol).toBe('deudor');
    expect(obtenerConsejoDiarioPorIndice(null, 'asesor_financiero').rol).toBe('asesor_financiero');
  });

  test('ModalConsejoDiario y TarjetaRecordatorioConsejo son 100% presentacionales sin imports prohibidos ni fetch', () => {
    for (const rel of [
      'src/components/ModalConsejoDiario.jsx',
      'src/components/TarjetaRecordatorioConsejo.jsx',
    ]) {
      const contenido = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(contenido).not.toMatch(/services\/|apiClient|pages\/|\bfetch\s*\(|\bapiFetch\b/);
    }
  });

  test('ModalConsejoDiario elimina topes X de 15 y codigos SOLON-XX, muestra fecha localizada y contexto del rol', async () => {
    const user = userEvent.setup();
    const onCerrar = vi.fn();
    const consejoCero = obtenerConsejoDiarioPorIndice(0, 'deudor');

    const { rerender } = render(
      <ModalConsejoDiario
        abierto
        consejo={consejoCero}
        fechaHoy="2026-12-06"
        locale="es-CR"
        onCerrar={onCerrar}
        soloLecturaManual={false}
        mostrarAutomatico
        t={(clave) => traducir('es', clave)}
      />
    );

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog.textContent).not.toMatch(/\bde 15\b|\bde 28\b|SOLON-/i);
    expect(screen.getByText('La medida precede a la prosperidad')).toBeInTheDocument();
    expect(
      screen.getByText('Orientación inicial para configurar su presupuesto')
    ).toBeInTheDocument();
    expect(screen.getByText(/06.*dic.*2026/i)).toBeInTheDocument();

    const checkbox = screen.getByLabelText('No mostrar consejos diarios automáticamente');
    await user.click(checkbox);
    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(onCerrar).toHaveBeenCalledWith(true);

    onCerrar.mockClear();
    rerender(
      <ModalConsejoDiario
        abierto
        consejo={obtenerConsejoDiarioPorIndice(2, 'deudor')}
        fechaHoy="2026-12-06"
        locale="en-US"
        onCerrar={onCerrar}
        soloLecturaManual={false}
        mostrarAutomatico
        t={(clave) => traducir('en', clave)}
      />
    );
    expect(screen.getByText(/Dec.*06.*2026/)).toBeInTheDocument();
    expect(screen.getByText('Stop new installments in the 50% red zone')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onCerrar).toHaveBeenCalledWith(false);

    onCerrar.mockClear();
    rerender(
      <ModalConsejoDiario
        abierto
        consejo={obtenerConsejoDiarioPorIndice(64, 'auditor_gobernanza')}
        fechaHoy="2026-12-06"
        locale="ja-JP"
        onCerrar={onCerrar}
        soloLecturaManual
        mostrarAutomatico
        t={(clave) => traducir('ja', clave)}
      />
    );
    expect(screen.getByText(/2026.*12.*06/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'ソロンの日次助言を閉じる' }));
    expect(onCerrar).toHaveBeenCalledWith(false);
  });

  test('TarjetaRecordatorioConsejo renderiza consejo activo en los 5 idiomas, dispara onAbrirDetalle y se oculta si visible=false', async () => {
    const user = userEvent.setup();
    const onAbrirDetalle = vi.fn();
    const consejoCero = obtenerConsejoDiarioPorIndice(0, 'deudor');

    const { rerender } = render(
      <TarjetaRecordatorioConsejo
        consejo={consejoCero}
        visible
        onAbrirDetalle={onAbrirDetalle}
        t={(clave) => traducir('es', clave)}
      />
    );

    expect(screen.getByText('Consejo del día')).toBeInTheDocument();
    expect(screen.getByText('La medida precede a la prosperidad')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Abrir el detalle completo/ }));
    expect(onAbrirDetalle).toHaveBeenCalledTimes(1);

    for (const [idioma, expectedBadge] of [
      ['en', 'Advice of the day'],
      ['ja', '本日の助言'],
      ['pt', 'Conselho do dia'],
      ['de', 'Rat des Tages'],
    ]) {
      rerender(
        <TarjetaRecordatorioConsejo
          consejo={obtenerConsejoDiarioPorIndice(20, 'asesor_financiero')}
          visible
          onAbrirDetalle={onAbrirDetalle}
          t={(clave) => traducir(idioma, clave)}
        />
      );
      expect(screen.getByText(expectedBadge)).toBeInTheDocument();
    }

    rerender(
      <TarjetaRecordatorioConsejo
        consejo={consejoCero}
        visible={false}
        onAbrirDetalle={onAbrirDetalle}
        t={(clave) => traducir('es', clave)}
      />
    );
    expect(screen.queryByText('Consejo del día')).not.toBeInTheDocument();

    rerender(
      <TarjetaRecordatorioConsejo
        consejo={null}
        visible
        onAbrirDetalle={onAbrirDetalle}
        t={(clave) => traducir('es', clave)}
      />
    );
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  test('PreferencesContext sincroniza ModalConsejoDiario y TarjetaRecordatorioConsejo sin mutar en apertura manual', async () => {
    const user = userEvent.setup();
    authMock.usuario = { id: 12, nombre: 'Deudor QA', email: 'deudor.qa@solon.test', rol: 'deudor' };
    authMock.autenticado = true;
    authMock.preferenciasSesion = {
      idioma: 'es',
      mostrar_consejo_diario: true,
      consejo_diario: {
        mostrar_hoy: true,
        ya_visto_hoy: false,
        fecha_hoy: '2026-12-06',
        indice: 0,
        rol_contexto: 'deudor',
        estado_contexto: 'deudor_sin_perfil',
      },
    };

    await act(async () => {
      render(
        <PreferencesProvider>
          <ConsumidorConsejoTest />
        </PreferencesProvider>
      );
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Consejo del día')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(apiFetchMock).toHaveBeenCalledWith('/usuario/consejo-diario/visto', {
      method: 'POST',
      body: { indice: 0 },
    });

    apiFetchMock.mockClear();
    await user.click(screen.getByRole('button', { name: /Abrir el detalle completo/ }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(apiFetchMock).not.toHaveBeenCalledWith('/usuario/consejo-diario/visto', expect.anything());
  });

  test('Los 34 consejos y 5 idiomas cumplen paridad exacta, cero tuteo en es.js y cero patrones prohibidos', () => {
    const dicts = { es, en, ja, pt, de };
    const baseKeys = Object.keys(es).sort();
    const tuteoRe = /\b(tú|tu|tus|puedes|tienes|ganas|firmes|pagues|haz|revisa|saques|pierdas|cuidas|cuídate)\b/i;

    for (const [lang, dic] of Object.entries(dicts)) {
      expect(Object.keys(dic).sort()).toEqual(baseKeys);
      for (const k of baseKeys) {
        if (!k.startsWith('consejoDiario.') && !k.startsWith('perfil.config.consejoDiario.')) continue;
        const val = String(dic[k] ?? '');
        expect(val.trim().length).toBeGreaterThan(0);
        expect(val).not.toMatch(/\bde 15\b|\bde 28\b|SOLON-/i);
        expect(val).not.toContain('/');
        expect(val).not.toMatch(/\([^)]*\)/);
        expect(val).not.toMatch(/\b[a-z]{2,}_[a-z0-9_]{2,}\b/);
        expect(val).not.toMatch(/\p{Extended_Pictographic}/u);
        if (lang === 'es') {
          expect(val).not.toMatch(tuteoRe);
        } else if (!(lang === 'pt' && k === 'consejoDiario.btnEntendido')) {
          expect(val).not.toBe(es[k]);
        }
      }
    }
  });

  test('Modo Bienvenida muestra cita real de Solon, primer paso por rol y boton Comenzar sin casilla diaria', async () => {
    const user = userEvent.setup();
    const onCerrar = vi.fn();

    const { rerender } = render(
      <ModalConsejoDiario
        abierto
        esBienvenida
        consejo={obtenerConsejoDiarioPorIndice(0, 'deudor')}
        fechaHoy="2026-12-07"
        locale="es-CR"
        onCerrar={onCerrar}
        soloLecturaManual={false}
        mostrarAutomatico
        t={(clave) => traducir('es', clave)}
      />
    );

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).not.toContain('CONSEJO DIARIO DE SOLÓN');
    expect(screen.getByText('Bienvenida')).toBeInTheDocument();
    expect(screen.getByText('BIENVENIDA A SOLÓN CAPITAL')).toBeInTheDocument();
    expect(screen.getByText('Le damos la bienvenida a Solón Capital')).toBeInTheDocument();
    expect(screen.getByText('«Nada en demasía.»')).toBeInTheDocument();
    expect(screen.getByText(/Solón de Atenas/)).toBeInTheDocument();
    expect(
      screen.getByText(
        'Configure su ingreso neto mensual y sus gastos fijos esenciales antes de cotizar créditos.'
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Comenzar' }));
    expect(onCerrar).toHaveBeenCalledWith(false);

    rerender(
      <ModalConsejoDiario
        abierto
        esBienvenida
        consejo={obtenerConsejoDiarioPorIndice(40, 'administrador')}
        fechaHoy="2026-12-07"
        locale="es-CR"
        onCerrar={onCerrar}
        soloLecturaManual={false}
        mostrarAutomatico
        t={(clave) => traducir('es', clave)}
      />
    );
    expect(
      screen.getByText(
        'Verifique la vigencia del tipo de cambio oficial del Banco Central y los parámetros generales de la plataforma.'
      )
    ).toBeInTheDocument();
  });

  test('PreferencesContext evita GET redundante cuando auth ya hidrato consejo_diario y Navbar oculta Iniciar sesion al cargar', async () => {
    authMock.usuario = { id: 25, nombre: 'Deudor Nuevo', email: 'nuevo@solon.test', rol: 'deudor' };
    authMock.autenticado = true;
    authMock.cargando = true;
    authMock.preferenciasSesion = {
      idioma: 'es',
      mostrar_consejo_diario: true,
      consejo_diario: {
        mostrar_hoy: true,
        ya_visto_hoy: false,
        es_bienvenida: true,
        fecha_hoy: '2026-12-07',
        indice: 0,
        rol_contexto: 'deudor',
        estado_contexto: 'deudor_sin_perfil',
      },
    };

    render(
      <MemoryRouter>
        <PreferencesProvider>
          <Navbar />
          <ConsumidorConsejoTest />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(screen.queryByText('Iniciar sesión')).not.toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: 'Verificando su sesión de forma segura...' })
    ).toBeInTheDocument();
    expect(apiFetchMock).not.toHaveBeenCalledWith('/usuario/preferencias');
  });
});
