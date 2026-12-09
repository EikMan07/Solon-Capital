import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import fs from 'node:fs';
import path from 'node:path';
import ModalConsejoDiario from '../components/ModalConsejoDiario';
import Navbar from '../components/Navbar';
import PantallaPrimerIngreso from '../components/PantallaPrimerIngreso';
import PerfilUsuarioPage from '../pages/PerfilUsuarioPage';
import TarjetaRecordatorioConsejo from '../components/TarjetaRecordatorioConsejo';
import {
  BIENVENIDAS_SOLON,
  CONSEJOS_DIARIOS,
  TOTAL_BIENVENIDAS_SOLON,
  TOTAL_CONSEJOS_DIARIOS,
  obtenerBienvenidaPorIndice,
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
    bienvenidaActiva,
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
      <PantallaPrimerIngreso
        abierto={modalConsejoAbierto && esBienvenidaConsejo}
        nombreUsuario={authMock.usuario?.nombre || ''}
        rol={consejoDiarioActivo?.rol_contexto || authMock.usuario?.rol || 'deudor'}
        tema={preferencias.tema || 'dark'}
        locale={locale}
        animacionesInterfaz={preferencias.animaciones_interfaz !== false}
        bienvenidaIndice={bienvenidaActiva?.indice ?? 0}
        fechaHoy={consejoDiario?.fecha_hoy || null}
        onConfirmar={() => cerrarConsejoDiario(false)}
        onAccionSecundaria={() => cerrarConsejoDiario(false)}
        onCerrar={() => cerrarConsejoDiario(false)}
        t={t}
      />
      <ModalConsejoDiario
        abierto={modalConsejoAbierto && !esBienvenidaConsejo}
        consejo={consejoDiarioActivo}
        bienvenida={bienvenidaActiva}
        fechaHoy={consejoDiario?.fecha_hoy || null}
        locale={locale}
        onCerrar={cerrarConsejoDiario}
        esBienvenida={false}
        soloLecturaManual={modoManualConsejo}
        mostrarAutomatico={preferencias.mostrar_consejo_diario !== false}
        t={t}
      />
    </div>
  );
}

describe('ModalConsejoDiario contextual, TarjetaRecordatorioConsejo y catalogo multi-rol en 5 idiomas', () => {
  test('Catalogo contiene 34 consejos, 12 bienvenidas unisex y protege indice 0 y desalineacion de rol', () => {
    expect(TOTAL_CONSEJOS_DIARIOS).toBe(34);
    expect(CONSEJOS_DIARIOS).toHaveLength(34);
    expect(TOTAL_BIENVENIDAS_SOLON).toBe(12);
    expect(BIENVENIDAS_SOLON).toHaveLength(12);
    expect(obtenerBienvenidaPorIndice(0).indice).toBe(0);
    expect(obtenerBienvenidaPorIndice(17).indice).toBe(5);
    expect(obtenerBienvenidaPorIndice(null).indice).toBe(0);
    expect(obtenerConsejoDiarioPorIndice(0, 'deudor').indice).toBe(0);
    expect(obtenerConsejoDiarioPorIndice(0, 'deudor').rol).toBe('deudor');
    expect(obtenerConsejoDiarioPorIndice(20, 'asesor_financiero').estado).toBe('asesor_urgente');
    expect(obtenerConsejoDiarioPorIndice(40, 'administrador').estado).toBe('admin_bccr_desactualizado');
    expect(obtenerConsejoDiarioPorIndice(64, 'auditor_gobernanza').estado).toBe('auditor_cumplimiento_estable');
    // Un indice de otro rol resuelve al respaldo seguro del rol solicitado
    expect(obtenerConsejoDiarioPorIndice(40, 'deudor').rol).toBe('deudor');
    expect(obtenerConsejoDiarioPorIndice(null, 'asesor_financiero').rol).toBe('asesor_financiero');
  });

  test('PantallaPrimerIngreso, ModalConsejoDiario y TarjetaRecordatorioConsejo son 100% presentacionales sin imports prohibidos ni fetch', () => {
    for (const rel of [
      'src/components/PantallaPrimerIngreso.jsx',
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

  test('Los 34 consejos, 12 bienvenidas y 5 idiomas cumplen paridad exacta, cero Bienvenido/Bienvenida y cero tuteo', () => {
    const dicts = { es, en, ja, pt, de };
    const baseKeys = Object.keys(es).sort();
    const tuteoRe = /\b(tú|tu|tus|puedes|tienes|ganas|firmes|pagues|haz|revisa|saques|pierdas|cuidas|cuídate|aprende|consejes|mira|desconfía|rige)\b/i;

    for (const [lang, dic] of Object.entries(dicts)) {
      expect(Object.keys(dic).sort()).toEqual(baseKeys);
      for (const k of baseKeys) {
        const val = String(dic[k] ?? '');
        if (lang === 'es') {
          expect(val).not.toMatch(/\bbienvenid[oa]s?\b/i);
        } else if (lang === 'pt') {
          expect(val).not.toMatch(/\bbem[- ]vind[oa]s?\b|\bboas-vindas\b/i);
        }
        if (!k.startsWith('consejoDiario.') && !k.startsWith('perfil.config.consejoDiario.')) continue;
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

  test('PantallaPrimerIngreso muestra logo real, busto dual, pasos por rol, anti-falsy 0 y oculta ModalConsejoDiario en bienvenida', async () => {
    const user = userEvent.setup();
    const onConfirmar = vi.fn();
    const onAccionSecundaria = vi.fn();
    const onCerrar = vi.fn();
    const tEs = (clave) => traducir('es', clave);

    const { rerender } = render(
      <>
        <ModalConsejoDiario
          abierto
          esBienvenida
          bienvenida={obtenerBienvenidaPorIndice(0)}
          consejo={obtenerConsejoDiarioPorIndice(0, 'deudor')}
          fechaHoy="2026-12-08"
          locale="es-CR"
          onCerrar={onCerrar}
          t={tEs}
        />
        <PantallaPrimerIngreso
          abierto
          nombreUsuario="Sofía Mora"
          rol="deudor"
          tema="dark"
          locale="es-CR"
          bienvenidaIndice={0}
          fechaHoy="2026-12-08"
          onConfirmar={onConfirmar}
          onAccionSecundaria={onAccionSecundaria}
          onCerrar={onCerrar}
          t={tEs}
        />
      </>
    );

    // Solo debe existir el dialogo ceremonial (ModalConsejoDiario oculto cuando esBienvenida=true)
    const dialogos = await screen.findAllByRole('dialog');
    expect(dialogos).toHaveLength(1);
    const dialog = dialogos[0];
    expect(dialog.className).toContain('primer-ingreso-overlay');
    expect(dialog.textContent).not.toContain('CONSEJO DIARIO DE SOLÓN');
    expect(dialog.textContent).not.toMatch(/\bbienvenid[oa]s?\b/i);

    // Logo oficial real y busto oscuro sin inputs de prueba/carga
    expect(screen.getByRole('img', { name: 'Emblema Solón Capital' })).toBeInTheDocument();
    const imgBustoOscuro = screen.getByAltText('Retrato escultórico en mármol de Solón de Atenas');
    expect(imgBustoOscuro.getAttribute('src')).toContain('solon-busto-oscuro');
    expect(document.querySelector('input[type="file"]')).not.toBeInTheDocument();

    // Anti-falsy 0, saludo con primer nombre, sin etiqueta interna de rol para deudor y 3 pasos
    expect(screen.getByText(/Hola, Sofía/)).toBeInTheDocument();
    expect(screen.queryByText('Persona titular de crédito')).not.toBeInTheDocument();
    expect(screen.getByText('Su espacio financiero está listo')).toBeInTheDocument();
    expect(screen.getByText('«Nada en demasía.»')).toBeInTheDocument();
    expect(screen.getByText('Perfil y margen real')).toBeInTheDocument();
    expect(screen.getByText('Escáner y tasa efectiva')).toBeInTheDocument();
    expect(screen.getByText('Asistente y normativa')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Configurar perfil financiero' }));
    expect(onAccionSecundaria).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Comenzar' }));
    expect(onConfirmar).toHaveBeenCalledTimes(1);

    // Cambio a modo claro y roles institucionales con sus 3 pasos propios
    for (const [rolItem, etiquetaRol, primerPaso] of [
      ['asesor_financiero', 'Asesor financiero', 'Casos con consentimiento'],
      ['administrador', 'Administrador de plataforma', 'Monitoreo cambiario oficial'],
      ['auditor_gobernanza', 'Auditor de gobernanza', 'Bitácora de agentes inteligentes'],
    ]) {
      rerender(
        <PantallaPrimerIngreso
          abierto
          nombreUsuario="Marco Brenes"
          rol={rolItem}
          tema="light"
          locale="es-CR"
          bienvenidaIndice={5}
          fechaHoy="2026-12-08"
          onConfirmar={onConfirmar}
          onAccionSecundaria={onAccionSecundaria}
          onCerrar={onCerrar}
          t={tEs}
        />
      );
      expect(
        screen.getByAltText('Retrato escultórico en mármol de Solón de Atenas').getAttribute('src')
      ).toContain('solon-busto-claro');
      expect(screen.getByText(etiquetaRol)).toBeInTheDocument();
      expect(screen.getByText(primerPaso)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Configurar perfil financiero' })).not.toBeInTheDocument();
    }

    await user.keyboard('{Escape}');
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  test('PreferencesContext evita GET redundante, oculta TarjetaRecordatorio durante primer ingreso y Navbar oculta Iniciar sesion al cargar', async () => {
    const user = userEvent.setup();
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
        bienvenida_indice: 5,
        fecha_hoy: '2026-12-07',
        indice: 0,
        rol_contexto: 'deudor',
        estado_contexto: 'deudor_sin_perfil',
      },
    };

    const { rerender } = render(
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

    // Al terminar de cargar en modo primer ingreso: se muestra el modal y NO la tarjeta detras
    authMock.cargando = false;
    rerender(
      <MemoryRouter>
        <PreferencesProvider>
          <Navbar />
          <ConsumidorConsejoTest />
        </PreferencesProvider>
      </MemoryRouter>
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();

    // Tras presionar Comenzar se cierra el primer ingreso y aparece la tarjeta del consejo diario
    await user.click(screen.getByRole('button', { name: 'Comenzar' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('complementary')).toBeInTheDocument();
  });

  test('Oculta Rol asignado y Persona titular de credito para rol deudor en PerfilUsuarioPage y Navbar, manteniendolos para roles institucionales', async () => {
    const user = userEvent.setup();
    authMock.usuario = {
      id: 30,
      nombre: 'Camila Rojas',
      email: 'camila@solon.test',
      rol: 'deudor',
    };
    authMock.autenticado = true;
    authMock.cargando = false;
    authMock.preferenciasSesion = {
      idioma: 'es',
      mostrar_consejo_diario: false,
      consejo_diario: {
        mostrar_hoy: false,
        ya_visto_hoy: true,
        es_bienvenida: false,
        bienvenida_indice: 0,
        fecha_hoy: '2026-12-07',
        indice: 0,
        rol_contexto: 'deudor',
        estado_contexto: 'deudor_sin_perfil',
      },
    };

    const { rerender } = render(
      <MemoryRouter>
        <PreferencesProvider>
          <Navbar />
          <PerfilUsuarioPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(screen.queryByText('Rol asignado')).not.toBeInTheDocument();
    expect(screen.queryByText('Persona titular de crédito')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menú de perfil y ajustes' }));
    expect(screen.queryByText('Persona titular de crédito')).not.toBeInTheDocument();

    // Rol institucional si muestra Rol asignado en /perfil y Navbar
    authMock.usuario = {
      id: 31,
      nombre: 'Marco Brenes',
      email: 'marco@solon.test',
      rol: 'asesor_financiero',
    };
    rerender(
      <MemoryRouter>
        <PreferencesProvider>
          <Navbar />
          <PerfilUsuarioPage />
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Rol asignado')).toBeInTheDocument();
    expect(screen.getAllByText('Asesor financiero').length).toBeGreaterThanOrEqual(2);
  });

  test('ModalConsejoDiario muestra Ejemplo con sus números para deudor con finanzas, ilustrativo sin perfil y rol operativo en es y en', async () => {
    const consejoBaseSaludable = obtenerConsejoDiarioPorIndice(13, 'deudor');
    const consejoConDatosDeudor = {
      ...consejoBaseSaludable,
      rol_contexto: 'deudor',
      estado_contexto: 'deudor_saludable',
      ejemplo_datos: {
        moneda: 'CRC',
        tiene_perfil_financiero: true,
        ingreso_neto: 950000,
        gastos_esenciales: 250000,
        cuotas_vigentes: 120000,
        limite_saludable_25: 237500,
        margen_seguro_25: 117500,
        exceso_sobre_25: 0,
        excedente_libre: 580000,
        porcentaje_comprometido: 12.6,
        deudas_activas_count: 2,
        cuotas_otra_moneda: 0,
        otra_moneda: 'USD',
        impacto_subida_tc_20: 0,
      },
    };

    const { rerender } = render(
      <ModalConsejoDiario
        abierto
        consejo={consejoConDatosDeudor}
        fechaHoy="2026-12-08"
        locale="es-CR"
        onCerrar={vi.fn()}
        soloLecturaManual
        mostrarAutomatico
        t={(clave) => traducir('es', clave)}
      />
    );

    expect(screen.getByText('Ejemplo con sus números')).toBeInTheDocument();
    expect(screen.getByText(/₡950,000\.00/)).toBeInTheDocument();
    expect(screen.getByText(/₡237,500\.00/)).toBeInTheDocument();
    expect(screen.getByText(/₡120,000\.00/)).toBeInTheDocument();
    expect(screen.getByText(/₡117,500\.00/)).toBeInTheDocument();

    // Version en ingles con los mismos numeros
    rerender(
      <ModalConsejoDiario
        abierto
        consejo={consejoConDatosDeudor}
        fechaHoy="2026-12-08"
        locale="en-US"
        onCerrar={vi.fn()}
        soloLecturaManual
        mostrarAutomatico
        t={(clave) => traducir('en', clave)}
      />
    );
    expect(screen.getByText('Example with your numbers')).toBeInTheDocument();
    expect(screen.getByText(/With your net income of ₡950,000\.00/)).toBeInTheDocument();

    // Deudor sin perfil configurado -> ejemplo ilustrativo
    rerender(
      <ModalConsejoDiario
        abierto
        consejo={{
          ...obtenerConsejoDiarioPorIndice(0, 'deudor'),
          rol_contexto: 'deudor',
          estado_contexto: 'deudor_sin_perfil',
          ejemplo_datos: { moneda: 'CRC', tiene_perfil_financiero: false },
        }}
        fechaHoy="2026-12-08"
        locale="es-CR"
        onCerrar={vi.fn()}
        soloLecturaManual
        mostrarAutomatico
        t={(clave) => traducir('es', clave)}
      />
    );
    expect(screen.getByText('Ejemplo ilustrativo')).toBeInTheDocument();
    expect(screen.getByText(/₡800,000\.00/)).toBeInTheDocument();
    expect(screen.getByText(/₡200,000\.00/)).toBeInTheDocument();

    // Rol operativo: administrador en ingles y asesor en espanol
    rerender(
      <ModalConsejoDiario
        abierto
        consejo={{
          ...obtenerConsejoDiarioPorIndice(22, 'asesor_financiero'),
          rol_contexto: 'asesor_financiero',
          estado_contexto: 'asesor_pendientes',
          ejemplo_datos: { casos_pendientes: 2, casos_activos: 3, casos_totales: 9 },
        }}
        fechaHoy="2026-12-08"
        locale="es-CR"
        onCerrar={vi.fn()}
        soloLecturaManual
        mostrarAutomatico
        t={(clave) => traducir('es', clave)}
      />
    );
    expect(screen.getByText('Ejemplo aplicado a su panel')).toBeInTheDocument();
    expect(screen.getByText(/2 casos pendientes/)).toBeInTheDocument();
    expect(screen.getByText(/3 expedientes activos/)).toBeInTheDocument();

    rerender(
      <ModalConsejoDiario
        abierto
        consejo={{
          ...obtenerConsejoDiarioPorIndice(44, 'administrador'),
          rol_contexto: 'administrador',
          estado_contexto: 'admin_operacion_estable',
          ejemplo_datos: { venta_usd: 512.4, compra_usd: 504.1, usuarios_activos: 18, analisis_totales: 41 },
        }}
        fechaHoy="2026-12-08"
        locale="en-US"
        onCerrar={vi.fn()}
        soloLecturaManual
        mostrarAutomatico
        t={(clave) => traducir('en', clave)}
      />
    );
    expect(screen.getByText('Example from your workspace')).toBeInTheDocument();
    expect(screen.getByText(/₡512\.40 sell/)).toBeInTheDocument();
  });
});
