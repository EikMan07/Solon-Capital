import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, configurarAuth } from '../services/apiClient';

const INACTIVIDAD_MS = 25 * 60 * 1000;
const EVENTOS_ACTIVIDAD = ['mousemove', 'keydown', 'click', 'touchstart'];

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [preferenciasSesion, setPreferenciasSesion] = useState(null);
  const [avatarSesion, setAvatarSesion] = useState(null);
  const [csrfToken, setCsrfTokenState] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [mensajeSesion, setMensajeSesion] = useState('');

  const csrfRef = useRef(null);
  const timerRef = useRef(null);

  const setCsrfToken = useCallback((nuevoCsrf) => {
    csrfRef.current = nuevoCsrf;
    setCsrfTokenState(nuevoCsrf);
  }, []);

  const limpiarSesionLocal = useCallback((motivo = '') => {
    clearTimeout(timerRef.current);
    csrfRef.current = null;
    setCsrfTokenState(null);
    setUsuario(null);
    setPreferenciasSesion(null);
    setAvatarSesion(null);
    setMensajeSesion(
      motivo === 'expirada' ? 'Su sesión expiró por inactividad. Inicie sesión nuevamente.' : ''
    );
  }, []);

  const cerrarSesion = useCallback(
    async (motivo = 'manual') => {
      try {
        if (csrfRef.current) {
          await apiFetch('/auth/logout', { method: 'POST' });
        }
      } catch (err) {
        console.warn('[AuthContext] Cierre de sesion remoto no disponible:', err?.codigo || 'red');
      } finally {
        limpiarSesionLocal(motivo);
      }
    },
    [limpiarSesionLocal]
  );

  const aplicarDatosSesion = useCallback(
    (datos) => {
      setUsuario(datos.usuario);
      setPreferenciasSesion(datos.preferencias || null);
      setAvatarSesion(datos.avatar_data_url || null);
      setCsrfToken(datos.csrfToken || null);
      setMensajeSesion('');
    },
    [setCsrfToken]
  );

  const recargarSesion = useCallback(async () => {
    setCargando(true);
    try {
      const datos = await apiFetch('/auth/me');
      if (datos?.usuario) {
        aplicarDatosSesion(datos);
        return datos.usuario;
      }
      limpiarSesionLocal('');
      return null;
    } catch (err) {
      limpiarSesionLocal('');
      return null;
    } finally {
      setCargando(false);
    }
  }, [aplicarDatosSesion, limpiarSesionLocal]);

  useEffect(() => {
    configurarAuth({
      getCsrfToken: () => csrfRef.current,
      setCsrfToken,
      onUnauthorized: (info) => {
        limpiarSesionLocal('expirada');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('solon:session-expired', {
              detail: {
                motivo: info?.motivo || 'expirada',
                from: {
                  pathname: window.location.pathname,
                  search: window.location.search,
                },
              },
            })
          );
        }
      },
    });
  }, [limpiarSesionLocal, setCsrfToken]);

  useEffect(() => {
    let montado = true;
    apiFetch('/auth/me')
      .then((datos) => {
        if (montado && datos?.usuario) {
          aplicarDatosSesion(datos);
        }
      })
      .catch(() => {
        if (montado) {
          setUsuario(null);
          setPreferenciasSesion(null);
          setAvatarSesion(null);
          setCsrfToken(null);
        }
      })
      .finally(() => {
        if (montado) {
          setCargando(false);
        }
      });

    return () => {
      montado = false;
    };
  }, [aplicarDatosSesion, setCsrfToken]);

  const autenticado = Boolean(usuario);

  useEffect(() => {
    if (!autenticado || cargando) {
      return undefined;
    }

    const reiniciarTemporizador = () => {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        cerrarSesion('expirada');
      }, INACTIVIDAD_MS);
    };

    EVENTOS_ACTIVIDAD.forEach((ev) => window.addEventListener(ev, reiniciarTemporizador, { passive: true }));
    reiniciarTemporizador();

    return () => {
      EVENTOS_ACTIVIDAD.forEach((ev) => window.removeEventListener(ev, reiniciarTemporizador));
      clearTimeout(timerRef.current);
    };
  }, [autenticado, cargando, cerrarSesion]);

  const iniciarSesion = useCallback(
    async ({ email, password }) => {
      const datos = await apiFetch('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      aplicarDatosSesion(datos);
      return datos.usuario;
    },
    [aplicarDatosSesion]
  );

  const registrarUsuario = useCallback(
    async ({ nombre, email, password, consentimiento_aceptado }) => {
      const datos = await apiFetch('/auth/registro', {
        method: 'POST',
        body: {
          nombre,
          email,
          password,
          consentimiento_aceptado,
          version_documento: 'v1.0',
        },
      });
      aplicarDatosSesion(datos);
      return datos.usuario;
    },
    [aplicarDatosSesion]
  );

  const actualizarUsuarioLocal = useCallback((perfilActualizado) => {
    setUsuario((prev) => (prev ? { ...prev, ...perfilActualizado } : perfilActualizado));
  }, []);

  const valor = useMemo(
    () => ({
      usuario,
      preferenciasSesion,
      avatarSesion,
      csrfToken,
      autenticado,
      cargando,
      mensajeSesion,
      iniciarSesion,
      registrarUsuario,
      cerrarSesion,
      recargarSesion,
      limpiarSesionLocal,
      actualizarUsuarioLocal,
    }),
    [
      usuario,
      preferenciasSesion,
      avatarSesion,
      csrfToken,
      autenticado,
      cargando,
      mensajeSesion,
      iniciarSesion,
      registrarUsuario,
      cerrarSesion,
      recargarSesion,
      limpiarSesionLocal,
      actualizarUsuarioLocal,
    ]
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
  }
  return ctx;
}
