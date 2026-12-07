const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
const METODOS_MUTABLES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let authCallbacks = {
  getCsrfToken: () => null,
  setCsrfToken: () => {},
  onUnauthorized: () => {},
  onRateLimited: () => {},
};

export function configurarAuth(callbacks) {
  authCallbacks = { ...authCallbacks, ...callbacks };
}

export function setOnRateLimited(callback) {
  authCallbacks = {
    ...authCallbacks,
    onRateLimited: typeof callback === 'function' ? callback : () => {},
  };
}

function parsearRetryAfter(valorHeader) {
  if (valorHeader === null || valorHeader === undefined) {
    return 60;
  }
  const limpio = String(valorHeader).trim();
  if (!limpio) {
    return 60;
  }
  if (/^\d+$/.test(limpio)) {
    return Math.min(Math.max(0, Number(limpio)), 3600);
  }
  const msFecha = Date.parse(limpio);
  if (Number.isFinite(msFecha)) {
    return Math.min(Math.max(0, Math.ceil((msFecha - Date.now()) / 1000)), 3600);
  }
  return 60;
}

export class ApiError extends Error {
  constructor({ status, codigo, mensaje, detalles = null }) {
    super(mensaje || 'Ocurrio un error al procesar la solicitud.');
    this.name = 'ApiError';
    this.status = status;
    this.codigo = codigo || 'API_ERROR';
    this.mensaje = mensaje || 'Ocurrio un error al procesar la solicitud.';
    this.detalles = detalles;
  }
}

export async function apiFetch(ruta, opciones = {}) {
  const metodo = (opciones.method || 'GET').toUpperCase();
  const esFormData = typeof FormData !== 'undefined' && opciones.body instanceof FormData;

  const headers = {
    ...(opciones.headers || {}),
  };

  if (!esFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const csrfActual = authCallbacks.getCsrfToken();
  if (METODOS_MUTABLES.has(metodo) && csrfActual) {
    headers['X-CSRF-Token'] = csrfActual;
  }

  let bodyFinal;
  if (opciones.body !== undefined) {
    bodyFinal = esFormData ? opciones.body : JSON.stringify(opciones.body);
  }

  const respuesta = await fetch(`${BASE_URL}${ruta}`, {
    method: metodo,
    headers,
    credentials: 'include',
    body: bodyFinal,
  });

  const datos = respuesta.status === 204 ? null : await respuesta.json().catch(() => null);

  if (datos?.csrfToken) {
    authCallbacks.setCsrfToken(datos.csrfToken);
  }

  const esRutaPublicaAuth =
    ruta.startsWith('/auth/login') ||
    ruta.startsWith('/auth/registro') ||
    ruta.startsWith('/auth/olvide-password') ||
    ruta.startsWith('/auth/restablecer-password') ||
    ruta.startsWith('/auth/yo') ||
    ruta.startsWith('/auth/me') ||
    ruta.startsWith('/auth/logout');

  if (respuesta.status === 401 && !esRutaPublicaAuth) {
    authCallbacks.onUnauthorized({
      motivo: 'expirada',
      codigo: datos?.error?.codigo || 'TOKEN_EXPIRADO',
    });
  }

  if (!respuesta.ok && respuesta.status === 429) {
    const retryAfter = parsearRetryAfter(respuesta.headers?.get?.('Retry-After'));
    const rutaOrigen =
      typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/';
    authCallbacks.onRateLimited({ retryAfter, rutaOrigen });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('solon:http-429', {
          detail: { retryAfter, rutaOrigen },
        })
      );
    }
  }

  if (!respuesta.ok) {
    const errorPayload = datos?.error || {};
    throw new ApiError({
      status: respuesta.status,
      codigo: errorPayload.codigo || 'API_ERROR',
      mensaje:
        typeof errorPayload === 'string'
          ? errorPayload
          : errorPayload.mensaje || 'No se pudo completar la operacion solicitada.',
      detalles: errorPayload.detalles || null,
    });
  }

  return datos;
}
