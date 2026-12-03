import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../services/apiClient';
import { useAuth } from './AuthContext';
import { traducir } from '../i18n';
import { PREFERENCIAS_PREDETERMINADAS } from '../constants/preferencias';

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
  html.setAttribute('lang', prefs.idioma || 'es');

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

export function PreferencesProvider({ children }) {
  const {
    usuario,
    autenticado,
    preferenciasSesion,
    avatarSesion,
    actualizarUsuarioLocal,
  } = useAuth();

  const [preferencias, setPreferencias] = useState(() => ({ ...PREFERENCIAS_PREDETERMINADAS }));
  const [avatarDataUrl, setAvatarDataUrl] = useState(null);
  const [perfilBasico, setPerfilBasico] = useState(null);
  const [guardandoPreferencia, setGuardandoPreferencia] = useState(false);
  const [errorPreferencia, setErrorPreferencia] = useState('');

  useEffect(() => {
    aplicarAtributosHtml(preferencias);
  }, [preferencias]);

  useEffect(() => {
    if (!autenticado || !usuario?.id) {
      setAvatarDataUrl(null);
      setPerfilBasico(null);
      setErrorPreferencia('');
      return;
    }

    setPerfilBasico((prev) => ({
      id: usuario.id,
      nombre_completo: usuario.nombre,
      correo: usuario.email,
      rol: usuario.rol,
      creado_en: usuario.creado_en || prev?.creado_en || null,
    }));

    if (preferenciasSesion) {
      setPreferencias({ ...PREFERENCIAS_PREDETERMINADAS, ...preferenciasSesion });
    }
    if (avatarSesion !== undefined) {
      setAvatarDataUrl(avatarSesion || null);
    }

    let activo = true;
    apiFetch('/usuario/preferencias')
      .then((datos) => {
        if (!activo || !datos) return;
        if (datos.preferencias) {
          setPreferencias({ ...PREFERENCIAS_PREDETERMINADAS, ...datos.preferencias });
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
  }, [autenticado, usuario?.id, usuario?.nombre, usuario?.email, usuario?.rol, usuario?.creado_en, preferenciasSesion, avatarSesion]);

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
        const datos = await apiFetch('/usuario/preferencias', {
          method: 'PATCH',
          body: parcial,
        });
        if (datos?.preferencias) {
          setPreferencias({ ...PREFERENCIAS_PREDETERMINADAS, ...datos.preferencias });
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

  const actualizarNombreCompleto = useCallback(
    async (nombreCompleto) => {
      setErrorPreferencia('');
      setGuardandoPreferencia(true);
      try {
        const datos = await apiFetch('/usuario/perfil', {
          method: 'PATCH',
          body: { nombre_completo: nombreCompleto },
        });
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
      const formData = new FormData();
      formData.append('avatar', archivo);
      const datos = await apiFetch('/usuario/avatar', {
        method: 'PUT',
        body: formData,
      });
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
      await apiFetch('/usuario/avatar', { method: 'DELETE' });
      setAvatarDataUrl(null);
      return null;
    } catch (err) {
      setErrorPreferencia(err?.mensaje || 'No se pudo eliminar la fotografia de perfil.');
      throw err;
    } finally {
      setGuardandoPreferencia(false);
    }
  }, []);

  const idioma = preferencias.idioma || 'es';

  const t = useCallback((clave) => traducir(idioma, clave), [idioma]);

  const valor = useMemo(
    () => ({
      preferencias,
      avatarDataUrl,
      perfilBasico,
      idioma,
      t,
      guardandoPreferencia,
      errorPreferencia,
      actualizarPreferencia,
      restablecerPreferencias,
      actualizarNombreCompleto,
      subirAvatar,
      eliminarAvatar,
    }),
    [
      preferencias,
      avatarDataUrl,
      perfilBasico,
      idioma,
      t,
      guardandoPreferencia,
      errorPreferencia,
      actualizarPreferencia,
      restablecerPreferencias,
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
