const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
const METODOS_MUTABLES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let authCallbacks = {
  getCsrfToken: () => null,
  setCsrfToken: () => {},
  onUnauthorized: () => {},
};

export function configurarAuth(callbacks) {
  authCallbacks = { ...authCallbacks, ...callbacks };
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
    ruta.startsWith('/auth/login') || ruta.startsWith('/auth/registro') || ruta.startsWith('/auth/yo');

  if (respuesta.status === 401 && !esRutaPublicaAuth) {
    authCallbacks.onUnauthorized(datos?.error?.codigo || 'TOKEN_EXPIRADO');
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
