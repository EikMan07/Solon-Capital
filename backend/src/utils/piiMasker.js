'use strict';

const CEDULA_JURIDICA_REGEX = /(?<!\d)(?:3-\d{3}-\d{6}|3\d{9})(?!\d)/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const CEDULA_FISICA_REGEX = /(?<!\d)[1-9]-?\d{4}-?\d{4}(?!\d)/g;
const TELEFONO_CR_REGEX = /(?<!\d)(?:\+?506[\s-]?)?[245678]\d{3}[\s-]?\d{4}(?!\d)/g;

function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Enmascara PII textual preservando intactas las cedulas juridicas (3-XXX-XXXXXX o 3XXXXXXXXX)
 * necesarias para consultar al Ministerio de Hacienda.
 */
function enmascararPii(texto, { nombreUsuario } = {}) {
  if (texto === null || texto === undefined) {
    return '';
  }

  let resultado = typeof texto === 'string' ? texto : String(texto);
  if (!resultado) {
    return '';
  }

  // 1. Proteger cedulas juridicas de 10 digitos antes de aplicar mascaras numericas.
  const cedulasJuridicas = [];
  resultado = resultado.replace(CEDULA_JURIDICA_REGEX, (match) => {
    const indice = cedulasJuridicas.length;
    cedulasJuridicas.push(match);
    return `\u0000CEDJUR_${indice}\u0000`;
  });

  // 2. Redactar correos electronicos.
  resultado = resultado.replace(EMAIL_REGEX, '[EMAIL]');

  // 3. Redactar cedulas fisicas costarricenses de 9 digitos.
  resultado = resultado.replace(CEDULA_FISICA_REGEX, '[CEDULA_FISICA]');

  // 4. Redactar telefonos de Costa Rica (+506 opcional + 8 digitos iniciando en 2,4,5,6,7,8).
  resultado = resultado.replace(TELEFONO_CR_REGEX, '[TELEFONO]');

  // 5. Redactar el nombre del usuario activo si se provee.
  if (typeof nombreUsuario === 'string' && nombreUsuario.trim().length >= 2) {
    const patronNombre = escaparRegex(nombreUsuario.trim()).replace(/\s+/g, '\\s+');
    resultado = resultado.replace(new RegExp(patronNombre, 'gi'), '[NOMBRE]');
  }

  // 6. Restaurar cedulas juridicas intactas.
  if (cedulasJuridicas.length > 0) {
    resultado = resultado.replace(/\u0000CEDJUR_(\d+)\u0000/g, (_, idx) => cedulasJuridicas[Number(idx)]);
  }

  return resultado;
}

/**
 * Aplica enmascaramiento PII recursivo a strings, arreglos y objetos planos.
 */
function enmascararObjetoPii(valor, opciones = {}, vistos = new WeakSet()) {
  if (valor === null || valor === undefined) {
    return valor;
  }
  if (typeof valor === 'string') {
    return enmascararPii(valor, opciones);
  }
  if (typeof valor !== 'object') {
    return valor;
  }
  if (valor instanceof Date) {
    return valor;
  }
  if (vistos.has(valor)) {
    return '[CIRCULAR]';
  }
  vistos.add(valor);

  if (Array.isArray(valor)) {
    return valor.map((item) => enmascararObjetoPii(item, opciones, vistos));
  }

  const limpio = {};
  for (const clave of Object.keys(valor)) {
    limpio[clave] = enmascararObjetoPii(valor[clave], opciones, vistos);
  }
  return limpio;
}

module.exports = {
  enmascararPii,
  enmascararObjetoPii,
};
