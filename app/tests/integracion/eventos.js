// Prueba de integración de los eventos contra la API arrancada y su MySQL (la ejecuta el CI).
// Crea una administradora de prueba, firma su token y recorre: crear una gira con varias fechas,
// leerla, convertirla en temporada (sus fechas desaparecen), crear un evento de fecha única y
// borrar (las fechas se borran en cascada). Sale con código 1 al primer fallo.
//
// Uso: API=http://localhost:3000 node tests/integracion/eventos.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
const jwt = require('jsonwebtoken');
const { sequelize } = require('../../src/db');
const User = require('../../src/models/userModel');
const EventoFecha = require('../../src/models/eventoFechaModel');

const API = process.env.API || 'http://localhost:3000';
let fallos = 0;
const comprobar = (condicion, texto) => {
  console.log(`${condicion ? 'OK  ' : 'FALLO'} ${texto}`);
  if (!condicion) fallos++;
};

async function peticion(metodo, ruta, token, campos) {
  const opciones = { method: metodo, headers: token ? { Authorization: `Bearer ${token}` } : {} };
  if (campos) {
    // Como el panel: multipart (puede llevar foto), con las fechas de la gira en JSON
    const datos = new FormData();
    for (const [k, v] of Object.entries(campos)) datos.append(k, typeof v === 'string' ? v : JSON.stringify(v));
    opciones.body = datos;
  }
  const r = await fetch(`${API}${ruta}`, opciones);
  return { status: r.status, cuerpo: await r.json().catch(() => null) };
}

(async () => {
  await sequelize.authenticate();
  const [admin] = await User.findOrCreate({
    where: { email: 'ci-admin@example.com' },
    defaults: { nombre: 'CI', apellidos: 'Admin', email: 'ci-admin@example.com', password: 'x'.repeat(60), roles: 'admin' },
  });
  const token = jwt.sign({ id_user: admin.id_user }, process.env.JWT_SECRET, { expiresIn: '10m' });
  const comun = { titulo: 'Gira de prueba CI', descripcion: 'Prueba de integración', color: 'pastelRed', entrada: 'Gratuito' };

  // Sin token no se puede crear
  comprobar((await peticion('POST', '/api/eventos', null, { ...comun, tipo: 'gira' })).status === 401, 'crear sin token -> 401');

  // Gira con tres fechas en dos ciudades, desordenadas
  const creada = await peticion('POST', '/api/eventos', token, {
    ...comun,
    tipo: 'gira',
    fechas: [
      { fecha: '2030-05-10', hora: '21:00', lugar: 'Sala Apolo', ciudad: 'Barcelona', url_entradas: 'https://entradas.example/bcn' },
      { fecha: '2030-05-03', hora: '20:30', lugar: 'La Riviera', ciudad: 'Madrid' },
      { fecha: '2030-05-11', lugar: 'Sala Apolo', ciudad: 'Barcelona' },
    ],
  });
  comprobar(creada.status === 200, `crear gira -> ${creada.status} ${creada.cuerpo?.message ?? ''}`);
  const gira = creada.cuerpo?.data;
  comprobar(gira?.tipo === 'gira' && gira?.fechas?.length === 3, 'la gira tiene 3 fechas');
  comprobar(gira?.fecha === '2030-05-03' && gira?.fecha_fin === '2030-05-11', 'fecha y fecha_fin deducidas de las fechas');
  comprobar(gira?.ubicacion === 'Madrid y Barcelona', `ubicación resumida: «${gira?.ubicacion}»`);
  comprobar(gira?.fechas?.[0]?.ciudad === 'Madrid' && gira?.fechas?.[0]?.hora === '20:30', 'fechas ordenadas y con hora HH:mm');

  // Gira sin fechas o con una fecha sin lugar
  const malas = await peticion('POST', '/api/eventos', token, { ...comun, tipo: 'gira', fechas: [{ fecha: '2030-06-01', lugar: '' }] });
  comprobar(malas.status === 400 && /lugar/.test(malas.cuerpo?.message ?? ''), 'fecha sin lugar -> 400 con explicación');

  // El listado incluye las fechas
  const lista = await peticion('GET', '/api/eventos');
  const enLista = lista.cuerpo?.data?.find(e => e.id_evento === gira?.id_evento);
  comprobar(enLista?.fechas?.length === 3, 'GET /api/eventos incluye las fechas de la gira');

  // Convertirla en temporada: las fechas de la gira desaparecen
  const editada = await peticion('PATCH', `/api/eventos/${gira?.id_evento}`, token, {
    ...comun, tipo: 'temporada', fecha: '2030-04-01', fecha_fin: '2030-07-31', horario: 'Mar–Dom, 10–20 h', ubicacion: 'Museo de prueba',
  });
  comprobar(editada.status === 200, `editar a temporada -> ${editada.status} ${editada.cuerpo?.message ?? ''}`);
  comprobar(editada.cuerpo?.data?.tipo === 'temporada' && editada.cuerpo?.data?.fechas?.length === 0, 'la temporada no tiene fechas de gira');
  comprobar(editada.cuerpo?.data?.horario === 'Mar–Dom, 10–20 h' && editada.cuerpo?.data?.hora_inicio === null, 'horario guardado y sin hora');

  // Evento de fecha única (como los de siempre)
  const unico = await peticion('POST', '/api/eventos', token, {
    ...comun, titulo: 'Peña de prueba CI', fecha: '2030-08-15', hora_inicio: '19:00', ubicacion: 'Casal',
  });
  comprobar(unico.status === 200 && unico.cuerpo?.data?.tipo === 'unico', 'crear evento de fecha única (sin tipo)');

  // Borrar: las fechas se van en cascada
  const otraGira = await peticion('POST', '/api/eventos', token, {
    ...comun, tipo: 'gira', fechas: [{ fecha: '2030-09-01', lugar: 'Sala', ciudad: 'Valencia' }],
  });
  const idOtra = otraGira.cuerpo?.data?.id_evento;
  await peticion('DELETE', `/api/eventos/${idOtra}`, token);
  comprobar((await EventoFecha.count({ where: { id_evento: idOtra } })) === 0, 'al borrar la gira se borran sus fechas');
  for (const id of [gira?.id_evento, unico.cuerpo?.data?.id_evento]) if (id) await peticion('DELETE', `/api/eventos/${id}`, token);

  await sequelize.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallidas` : '\nTodo correcto');
  process.exit(fallos ? 1 : 0);
})().catch(err => {
  console.error(err);
  process.exit(1);
});
