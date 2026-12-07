// Lógica de los tipos de evento y de las fechas de las giras, sin base de datos
// (probada en tests/eventoFechas.test.js con `npm test`).
//
// Tipos de evento:
//  - 'unico':     una fecha (o un intervalo corto con fecha_fin) en un lugar.
//  - 'temporada': exposiciones y similares, abiertas durante semanas o meses (fecha y fecha_fin
//                 obligatorias, horario en texto). En la agenda no ocupan cada día del calendario.
//  - 'gira':      varias fechas, cada una con su lugar y su ciudad (tabla evento_fechas).

const TIPOS = ['unico', 'temporada', 'gira'];
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

const texto = (v, max) => (v == null ? '' : String(v)).trim().slice(0, max);

/** El tipo del evento; cualquier valor desconocido o vacío es 'unico'. */
function normalizarTipo(tipo) {
  return TIPOS.includes(tipo) ? tipo : 'unico';
}

/**
 * Valida y normaliza las fechas de una gira. Acepta un array o el JSON de un array (en los
 * formularios multipart llega como texto). Devuelve { fechas, errores }; las fechas, ordenadas.
 */
function parsearFechas(entrada) {
  let lista = entrada;
  if (typeof entrada === 'string') {
    try {
      lista = JSON.parse(entrada || '[]');
    } catch {
      return { fechas: [], errores: ['Las fechas de la gira no tienen un formato válido'] };
    }
  }
  if (!Array.isArray(lista)) return { fechas: [], errores: ['Las fechas de la gira deben ser una lista'] };
  if (lista.length > 100) return { fechas: [], errores: ['Una gira admite como máximo 100 fechas'] };

  const errores = [];
  const fechas = lista.map((f, i) => {
    const n = i + 1;
    const fecha = texto(f?.fecha, 10);
    const hora = texto(f?.hora, 8) || null;
    const lugar = texto(f?.lugar, 255);
    const ciudad = texto(f?.ciudad, 120) || null;
    const url = texto(f?.url_entradas, 500) || null;
    if (!FECHA.test(fecha) || isNaN(Date.parse(fecha))) errores.push(`Fecha ${n}: falta la fecha o no es válida`);
    if (hora && !HORA.test(hora)) errores.push(`Fecha ${n}: la hora debe tener el formato HH:mm`);
    if (!lugar) errores.push(`Fecha ${n}: falta el lugar`);
    if (url && !/^https?:\/\//i.test(url)) errores.push(`Fecha ${n}: el enlace de entradas debe empezar por http:// o https://`);
    return { fecha, hora: hora ? hora.slice(0, 5) : null, lugar, ciudad, url_entradas: url };
  });
  fechas.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? '').localeCompare(b.hora ?? ''));
  return { fechas, errores };
}

/** «Barcelona, Madrid y Valencia»; con más de 4 ciudades, «Barcelona, Madrid, Valencia y 3 más». */
function listaCiudades(ciudades) {
  const unicas = [...new Set(ciudades.filter(Boolean))];
  if (!unicas.length) return '';
  if (unicas.length === 1) return unicas[0];
  if (unicas.length > 4) return `${unicas.slice(0, 3).join(', ')} y ${unicas.length - 3} más`;
  return `${unicas.slice(0, -1).join(', ')} y ${unicas[unicas.length - 1]}`;
}

/**
 * Los campos del evento que se deducen de las fechas de una gira: primera y última fecha, hora de
 * la primera y un resumen de las ciudades (o de los lugares) para la columna «ubicacion».
 */
function resumenGira(fechas) {
  if (!fechas.length) return null;
  const primera = fechas[0];
  const ultima = fechas[fechas.length - 1];
  return {
    fecha: primera.fecha,
    fecha_fin: ultima.fecha !== primera.fecha ? ultima.fecha : null,
    hora_inicio: primera.hora,
    ubicacion: (listaCiudades(fechas.map(f => f.ciudad)) || listaCiudades(fechas.map(f => f.lugar))).slice(0, 255),
  };
}

/**
 * Prepara los datos de un evento según su tipo. Devuelve { datos, fechas } o { error }.
 *  - unico: fecha (y fecha_fin opcional), hora de inicio y lugar obligatorios.
 *  - temporada: fecha y fecha_fin obligatorias; horario en texto; la hora es opcional.
 *  - gira: lista de fechas obligatoria; fecha, fecha_fin, hora y ubicación se deducen de ella.
 */
function prepararDatos(body) {
  const tipo = normalizarTipo(body.tipo);
  const entrada = body.entrada;
  if (entrada === 'Pago' && (!body.precio || Number(body.precio) <= 0)) {
    return { error: 'Debe proporcionar un precio válido cuando el evento tiene un costo', codigo: -62 };
  }
  const base = {
    tipo,
    titulo: body.titulo,
    descripcion: body.descripcion,
    color: body.color,
    entrada,
    precio: entrada === 'Pago' ? body.precio : null,
    horario: null,
  };

  if (tipo === 'gira') {
    const { fechas, errores } = parsearFechas(body.fechas);
    if (errores.length) return { error: errores.join('. ') };
    if (!fechas.length) return { error: 'Añade al menos una fecha a la gira' };
    const resumen = resumenGira(fechas);
    const ubicacion = (body.ubicacion ?? '').trim() || resumen.ubicacion;
    return { datos: { ...base, ...resumen, ubicacion, hora_fin: null }, fechas };
  }

  if (!body.ubicacion || !String(body.ubicacion).trim()) return { error: 'El lugar es obligatorio' };

  if (tipo === 'temporada') {
    if (!body.fecha_fin) return { error: 'Una temporada necesita fecha de fin' };
    if (body.fecha_fin < body.fecha) return { error: 'La fecha de fin no puede ser anterior a la de inicio' };
    return {
      datos: {
        ...base,
        fecha: body.fecha,
        fecha_fin: body.fecha_fin,
        hora_inicio: body.hora_inicio || null,
        hora_fin: body.hora_fin || null,
        horario: (body.horario ?? '').trim().slice(0, 120) || null,
        ubicacion: body.ubicacion,
      },
      fechas: [],
    };
  }

  if (!body.hora_inicio) return { error: 'La hora del evento es obligatoria' };
  if (body.fecha_fin && body.fecha_fin < body.fecha) return { error: 'La fecha de fin no puede ser anterior a la de inicio' };
  return {
    datos: {
      ...base,
      fecha: body.fecha,
      fecha_fin: body.fecha_fin || null,
      hora_inicio: body.hora_inicio,
      hora_fin: body.hora_fin || null,
      ubicacion: body.ubicacion,
    },
    fechas: [],
  };
}

module.exports = { TIPOS, normalizarTipo, parsearFechas, resumenGira, listaCiudades, prepararDatos };
