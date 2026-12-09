import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  actualizarPerfilBasicoUsuario,
  actualizarPreferenciasUsuario,
  eliminarAvatarUsuario,
  marcarConsejoDiarioVisto,
  obtenerPreferenciasUsuario,
  subirAvatarUsuario,
} from '../services/usuarioService';
import { useAuth } from './AuthContext';
import { traducir } from '../i18n';
import { PREFERENCIAS_PREDETERMINADAS } from '../constants/preferencias';
import {
  obtenerBienvenidaPorIndice,
  obtenerConsejoDiarioPorIndice,
} from '../constants/consejosDiarios';
import { obtenerLocalePorIdioma } from '../utils/formatters';

export const PreferencesContext = createContext(null);

function aplicarAtributosHtml(prefs) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.setAttribute('data-theme', prefs.tema || 'dark');
  html.setAttribute('data-font-size', prefs.tamano_fuente || 'normal');
  html.setAttribute('data-daltonismo', prefs.daltonismo || 'ninguno');
  html.setAttribute('data-density', prefs.densidad_interfaz || 'comoda');
  html.setAttribute('data-reduced-motion', prefs.animaciones_interfaz ? 'false' : 'true');
  html.setAttribute('data-spotlight', prefs.efecto_spotlight ? 'on' : 'off');
  const codigoLang = prefs.idioma || 'es';
  html.lang = codigoLang;
  html.setAttribute('lang', codigoLang);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('solon:prefs-change', {
        detail: {
          tema: prefs.tema,
          cursor_interactivo: prefs.cursor_interactivo,
          fondo_animado: prefs.fondo_animado,
          efecto_spotlight: prefs.efecto_spotlight,
          animaciones_interfaz: prefs.animaciones_interfaz,
        },
      })
    );
  }
}

function normalizarPreferenciasSinConsejo(datosPreferencias = {}) {
  const siguiente = { ...PREFERENCIAS_PREDETERMINADAS };
  for (const clave of Object.keys(PREFERENCIAS_PREDETERMINADAS)) {
    if (
      Object.prototype.hasOwnProperty.call(datosPreferencias, clave) &&
      datosPreferencias[clave] !== undefined
    ) {
      siguiente[clave] = datosPreferencias[clave];
    }
  }
  return siguiente;
}

export function PreferencesProvider({ children }) {
  const {
    usuario,
    autenticado,
    cargando: cargandoAuth,
    preferenciasSesion,
    avatarSesion,
    actualizarUsuarioLocal,
  } = useAuth();

  const [preferencias, setPreferencias] = useState(() => ({ ...PREFERENCIAS_PREDETERMINADAS }));
  const [consejoDiario, setConsejoDiario] = useState(null);
  const [modalConsejoAbierto, setModalConsejoAbierto] = useState(false);
  const [modoManualConsejo, setModoManualConsejo] = useState(false);
  const [avatarDataUrl, setAvatarDataUrl] = useState(null);
  const [perfilBasico, setPerfilBasico] = useState(null);
  const [guardandoPreferencia, setGuardandoPreferencia] = useState(false);
  const [errorPreferencia, setErrorPreferencia] = useState('');

  const consejoDisparadoKeyRef = useRef('');
  const usuarioPrevioIdRef = useRef(null);

  const cargarPreferenciasDesdeApi = useCallback(async () => {
    try {
      const datos = await obtenerPreferenciasUsuario();
      if (!datos) return null;
      if (datos.preferencias) {
        setPreferencias(normalizarPreferenciasSinConsejo(datos.preferencias));
        if (datos.preferencias.consejo_diario) {
          setConsejoDiario(datos.preferencias.consejo_diario);
        }
      }
      if (datos.perfil) {
        setPerfilBasico(datos.perfil);
      }
      setAvatarDataUrl(datos.avatar_data_url || null);
      return datos;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    aplicarAtributosHtml(preferencias);
  }, [preferencias]);

  useEffect(() => {
    if (!autenticado || !usuario?.id) {
      usuarioPrevioIdRef.current = null;
      setAvatarDataUrl(null);
      setPerfilBasico(null);
      setErrorPreferencia('');
      setConsejoDiario(null);
      setModalConsejoAbierto(false);
      setModoManualConsejo(false);
      consejoDisparadoKeyRef.current = '';
      return;
    }

    if (usuarioPrevioIdRef.current !== null && usuarioPrevioIdRef.current !== usuario.id) {
      setConsejoDiario(null);
      setModalConsejoAbierto(false);
      setModoManualConsejo(false);
      consejoDisparadoKeyRef.current = '';
    }
    usuarioPrevioIdRef.current = usuario.id;

    setPerfilBasico((prev) => ({
      id: usuario.id,
      nombre_completo: usuario.nombre,
      correo: usuario.email,
      rol: usuario.rol,
      creado_en: usuario.creado_en || prev?.creado_en || null,
    }));

    const sesionYaHidratada = Boolean(
      preferenciasSesion &&
        Object.prototype.hasOwnProperty.call(preferenciasSesion, 'consejo_diario')
    );

    if (preferenciasSesion) {
      setPreferencias(normalizarPreferenciasSinConsejo(preferenciasSesion));
      if (preferenciasSesion.consejo_diario) {
        setConsejoDiario(preferenciasSesion.consejo_diario);
      }
    }
    if (avatarSesion !== undefined) {
      setAvatarDataUrl(avatarSesion || null);
    }

    if (sesionYaHidratada) {
      return undefined;
    }

    let activo = true;
    obtenerPreferenciasUsuario()
      .then((datos) => {
        if (!activo || !datos) return;
        if (datos.preferencias) {
          setPreferencias(normalizarPreferenciasSinConsejo(datos.preferencias));
          if (datos.preferencias.consejo_diario) {
            setConsejoDiario(datos.preferencias.consejo_diario);
          }
        }
        if (datos.perfil) {
          setPerfilBasico(datos.perfil);
        }
        setAvatarDataUrl(datos.avatar_data_url || null);
      })
      .catch(() => {
        // Conserva el estado en memoria ya hidratado desde la sesion
      });

    return () => {
      activo = false;
    };
  }, [
    autenticado,
    usuario?.id,
    usuario?.nombre,
    usuario?.email,
    usuario?.rol,
    usuario?.creado_en,
    preferenciasSesion,
    avatarSesion,
  ]);

  useEffect(() => {
    if (!autenticado || cargandoAuth || !usuario?.id || !consejoDiario) {
      return;
    }
    if (preferencias.mostrar_consejo_diario === false || consejoDiario.mostrar_hoy !== true) {
      return;
    }

    const claveDia = `${usuario.id}:${consejoDiario.fecha_hoy || ''}`;
    if (consejoDisparadoKeyRef.current === claveDia) {
      return;
    }

    consejoDisparadoKeyRef.current = claveDia;
    setModoManualConsejo(false);
    setModalConsejoAbierto(true);
  }, [
    autenticado,
    cargandoAuth,
    usuario?.id,
    consejoDiario,
    preferencias.mostrar_consejo_diario,
  ]);

  const actualizarPreferencia = useCallback(
    async (parcial) => {
      setErrorPreferencia('');
      let estadoAnterior = null;
      setPreferencias((prev) => {
        estadoAnterior = prev;
        return { ...prev, ...parcial };
      });

      if (!autenticado) {
        return { ...estadoAnterior, ...parcial };
      }

      setGuardandoPreferencia(true);
      try {
        const datos = await actualizarPreferenciasUsuario(parcial);
        if (datos?.preferencias) {
          setPreferencias(normalizarPreferenciasSinConsejo(datos.preferencias));
          if (datos.preferencias.consejo_diario) {
            setConsejoDiario(datos.preferencias.consejo_diario);
          }
          return datos.preferencias;
        }
        return null;
      } catch (err) {
        if (estadoAnterior) {
          setPreferencias(estadoAnterior);
        }
        setErrorPreferencia(err?.mensaje || 'No se pudieron guardar sus preferencias.');
        throw err;
      } finally {
        setGuardandoPreferencia(false);
      }
    },
    [autenticado]
  );

  const restablecerPreferencias = useCallback(async () => {
    return actualizarPreferencia({ ...PREFERENCIAS_PREDETERMINADAS });
  }, [actualizarPreferencia]);

  const abrirConsejoDiarioManual = useCallback(() => {
    setModoManualConsejo(true);
    setModalConsejoAbierto(true);
  }, []);

  const cerrarConsejoDiario = useCallback(
    async (desactivarFuturos = false) => {
      const fueManual = modoManualConsejo;
      const indiceActual =
        consejoDiario &&
        consejoDiario.indice !== null &&
        consejoDiario.indice !== undefined &&
        Number.isInteger(Number(consejoDiario.indice))
          ? Number(consejoDiario.indice)
          : 0;

      setModalConsejoAbierto(false);
      setModoManualConsejo(false);

      if (!autenticado || fueManual) {
        return;
      }

      setConsejoDiario((prev) =>
        prev
          ? {
              ...prev,
              mostrar_hoy: false,
              ya_visto_hoy: true,
              es_bienvenida: false,
            }
          : prev
      );

      try {
        const respVisto = await marcarConsejoDiarioVisto(indiceActual);
        if (respVisto?.consejo_diario) {
          setConsejoDiario(respVisto.consejo_diario);
        } else if (respVisto?.preferencias?.consejo_diario) {
          setConsejoDiario(respVisto.preferencias.consejo_diario);
        }
      } catch {
        // Mantiene el cierre optimista en memoria para no bloquear la navegacion
      }

      if (desactivarFuturos === true && preferencias.mostrar_consejo_diario !== false) {
        try {
          await actualizarPreferencia({ mostrar_consejo_diario: false });
        } catch {
          // Error ya gestionado en estado de preferencias
        }
      }
    },
    [
      autenticado,
      modoManualConsejo,
      consejoDiario,
      preferencias.mostrar_consejo_diario,
      actualizarPreferencia,
    ]
  );

  const actualizarNombreCompleto = useCallback(
    async (nombreCompleto) => {
      setErrorPreferencia('');
      setGuardandoPreferencia(true);
      try {
        const datos = await actualizarPerfilBasicoUsuario(nombreCompleto);
        if (datos?.perfil) {
          setPerfilBasico(datos.perfil);
          actualizarUsuarioLocal({ nombre: datos.perfil.nombre_completo });
        }
        return datos?.perfil || null;
      } catch (err) {
        setErrorPreferencia(err?.mensaje || 'No se pudo actualizar su nombre completo.');
        throw err;
      } finally {
        setGuardandoPreferencia(false);
      }
    },
    [actualizarUsuarioLocal]
  );

  const subirAvatar = useCallback(async (archivo) => {
    setErrorPreferencia('');
    setGuardandoPreferencia(true);
    try {
      const datos = await subirAvatarUsuario(archivo);
      setAvatarDataUrl(datos?.avatar_data_url || null);
      return datos?.avatar_data_url || null;
    } catch (err) {
      setErrorPreferencia(err?.mensaje || 'No se pudo cargar la fotografia de perfil.');
      throw err;
    } finally {
      setGuardandoPreferencia(false);
    }
  }, []);

  const eliminarAvatar = useCallback(async () => {
    setErrorPreferencia('');
    setGuardandoPreferencia(true);
    try {
      await eliminarAvatarUsuario();
      setAvatarDataUrl(null);
      return null;
    } catch (err) {
      setErrorPreferencia(err?.mensaje || 'No se pudo eliminar la fotografia de perfil.');
      throw err;
    } finally {
      setGuardandoPreferencia(false);
    }
  }, []);

  const bienvenidaActiva = useMemo(() => {
    if (!autenticado) {
      return null;
    }
    const tieneBienvenidaIdx =
      consejoDiario &&
      consejoDiario.bienvenida_indice !== null &&
      consejoDiario.bienvenida_indice !== undefined &&
      Number.isInteger(Number(consejoDiario.bienvenida_indice));
    const indiceRespaldo = ((Math.abs(Number(usuario?.id) || 1) - 1) * 5) % 12;
    const indiceBienvenida = tieneBienvenidaIdx
      ? Number(consejoDiario.bienvenida_indice)
      : indiceRespaldo;
    return obtenerBienvenidaPorIndice(indiceBienvenida);
  }, [autenticado, consejoDiario, usuario?.id]);

  const consejoDiarioActivo = useMemo(() => {
    if (!autenticado) {
      return null;
    }
    const rolResuelto = consejoDiario?.rol_contexto || usuario?.rol || 'deudor';
    if (!consejoDiario && !modoManualConsejo) {
      return null;
    }
    const indiceBase =
      consejoDiario &&
      consejoDiario.indice !== null &&
      consejoDiario.indice !== undefined &&
      Number.isInteger(Number(consejoDiario.indice))
        ? Number(consejoDiario.indice)
        : null;
    const definicion = obtenerConsejoDiarioPorIndice(indiceBase, rolResuelto);
    return {
      ...definicion,
      fecha_hoy: consejoDiario?.fecha_hoy || null,
      ya_visto_hoy: Boolean(consejoDiario?.ya_visto_hoy),
      mostrar_hoy: Boolean(consejoDiario?.mostrar_hoy),
      es_bienvenida: Boolean(consejoDiario?.es_bienvenida),
      bienvenida_indice: bienvenidaActiva?.indice ?? 0,
      rol_contexto: rolResuelto,
      estado_contexto: consejoDiario?.estado_contexto || definicion?.estado || null,
      ejemplo_datos: consejoDiario?.ejemplo_datos ?? null,
    };
  }, [autenticado, consejoDiario, modoManualConsejo, usuario?.rol, bienvenidaActiva]);

  const esBienvenidaConsejo = Boolean(
    !modoManualConsejo && consejoDiario?.es_bienvenida === true
  );

  const idioma = preferencias.idioma || 'es';
  const locale = obtenerLocalePorIdioma(idioma);

  const t = useCallback((clave) => traducir(idioma, clave), [idioma]);

  const valor = useMemo(
    () => ({
      preferencias,
      consejoDiario,
      consejoDiarioActivo,
      bienvenidaActiva,
      esBienvenidaConsejo,
      modalConsejoAbierto,
      modoManualConsejo,
      avatarDataUrl,
      perfilBasico,
      idioma,
      locale,
      t,
      guardandoPreferencia,
      errorPreferencia,
      actualizarPreferencia,
      restablecerPreferencias,
      recargarPreferencias: cargarPreferenciasDesdeApi,
      abrirConsejoDiarioManual,
      cerrarConsejoDiario,
      actualizarNombreCompleto,
      subirAvatar,
      eliminarAvatar,
    }),
    [
      preferencias,
      consejoDiario,
      consejoDiarioActivo,
      bienvenidaActiva,
      esBienvenidaConsejo,
      modalConsejoAbierto,
      modoManualConsejo,
      avatarDataUrl,
      perfilBasico,
      idioma,
      locale,
      t,
      guardandoPreferencia,
      errorPreferencia,
      actualizarPreferencia,
      restablecerPreferencias,
      cargarPreferenciasDesdeApi,
      abrirConsejoDiarioManual,
      cerrarConsejoDiario,
      actualizarNombreCompleto,
      subirAvatar,
      eliminarAvatar,
    ]
  );

  return <PreferencesContext.Provider value={valor}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences debe utilizarse dentro de PreferencesProvider.');
  }
  return ctx;
}
