import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, configurarAuth } from '../services/apiClient';

const INACTIVIDAD_MS = 25 * 60 * 1000;
const EVENTOS_ACTIVIDAD = ['mousemove', 'keydown', 'click', 'touchstart'];

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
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
    setMensajeSesion(
      motivo === 'expirada' ? 'Su sesion expiro por inactividad. Inicie sesion nuevamente.' : ''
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

  const recargarSesion = useCallback(async () => {
    setCargando(true);
    try {
      const datos = await apiFetch('/auth/yo');
      if (datos?.usuario) {
        setUsuario(datos.usuario);
        setCsrfToken(datos.csrfToken || null);
        setMensajeSesion('');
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
  }, [limpiarSesionLocal, setCsrfToken]);

  useEffect(() => {
    configurarAuth({
      getCsrfToken: () => csrfRef.current,
      setCsrfToken,
      onUnauthorized: () => limpiarSesionLocal('expirada'),
    });
  }, [limpiarSesionLocal, setCsrfToken]);

  useEffect(() => {
    let montado = true;
    apiFetch('/auth/yo')
      .then((datos) => {
        if (montado && datos?.usuario) {
          setUsuario(datos.usuario);
          setCsrfToken(datos.csrfToken || null);
          setMensajeSesion('');
        }
      })
      .catch(() => {
        if (montado) {
          setUsuario(null);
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
  }, [setCsrfToken]);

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
      setUsuario(datos.usuario);
      setCsrfToken(datos.csrfToken || null);
      setMensajeSesion('');
      return datos.usuario;
    },
    [setCsrfToken]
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
      setUsuario(datos.usuario);
      setCsrfToken(datos.csrfToken || null);
      setMensajeSesion('');
      return datos.usuario;
    },
    [setCsrfToken]
  );

  const actualizarUsuarioLocal = useCallback((perfilActualizado) => {
    setUsuario((prev) => (prev ? { ...prev, ...perfilActualizado } : perfilActualizado));
  }, []);

  const valor = useMemo(
    () => ({
      usuario,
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
