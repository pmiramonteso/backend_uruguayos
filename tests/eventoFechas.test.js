const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizarTipo, parsearFechas, resumenGira, listaCiudades } = require('../src/utils/eventoFechas');

test('normalizarTipo: los desconocidos o vacíos son «unico»', () => {
  assert.equal(normalizarTipo('gira'), 'gira');
  assert.equal(normalizarTipo('temporada'), 'temporada');
  assert.equal(normalizarTipo(undefined), 'unico');
  assert.equal(normalizarTipo('otra cosa'), 'unico');
});

test('parsearFechas: acepta el JSON de un formulario, limpia y ordena', () => {
  const { fechas, errores } = parsearFechas(JSON.stringify([
    { fecha: '2027-03-10', hora: '21:00:00', lugar: ' Sala Apolo ', ciudad: 'Barcelona', url_entradas: 'https://entradas.example/bcn' },
    { fecha: '2027-03-05', lugar: 'Sala But', ciudad: 'Madrid' },
  ]));
  assert.deepEqual(errores, []);
  assert.deepEqual(fechas.map(f => f.ciudad), ['Madrid', 'Barcelona']);
  assert.equal(fechas[1].hora, '21:00');
  assert.equal(fechas[1].lugar, 'Sala Apolo');
  assert.equal(fechas[0].hora, null);
  assert.equal(fechas[0].url_entradas, null);
});

test('parsearFechas: avisa de cada fecha con datos que faltan o no valen', () => {
  const { errores } = parsearFechas([
    { fecha: '2027-13-40', lugar: 'X' },
    { fecha: '2027-03-01', lugar: '' },
    { fecha: '2027-03-02', lugar: 'Y', hora: '25:00' },
    { fecha: '2027-03-03', lugar: 'Z', url_entradas: 'entradas.example' },
  ]);
  assert.equal(errores.length, 4);
  assert.match(errores[0], /^Fecha 1/);
  assert.match(errores[1], /falta el lugar/);
  assert.match(errores[2], /HH:mm/);
  assert.match(errores[3], /http/);
});

test('parsearFechas: JSON roto o algo que no es una lista', () => {
  assert.equal(parsearFechas('{no es json').errores.length, 1);
  assert.equal(parsearFechas('{"a":1}').errores.length, 1);
  assert.deepEqual(parsearFechas('').fechas, []);
});

test('resumenGira: primera y última fecha, hora de la primera y ciudades', () => {
  const { fechas } = parsearFechas([
    { fecha: '2027-03-10', lugar: 'Sala Apolo', ciudad: 'Barcelona' },
    { fecha: '2027-03-05', hora: '20:30', lugar: 'Sala But', ciudad: 'Madrid' },
    { fecha: '2027-03-12', lugar: 'Loco Club', ciudad: 'Valencia' },
    { fecha: '2027-03-13', lugar: 'Loco Club', ciudad: 'Valencia' },
  ]);
  assert.deepEqual(resumenGira(fechas), {
    fecha: '2027-03-05',
    fecha_fin: '2027-03-13',
    hora_inicio: '20:30',
    ubicacion: 'Madrid, Barcelona y Valencia',
  });
  assert.equal(resumenGira([]), null);
});

test('resumenGira: una sola fecha no tiene fecha_fin; sin ciudades usa los lugares', () => {
  const { fechas } = parsearFechas([{ fecha: '2027-05-01', lugar: 'Casal de la Verneda' }]);
  assert.deepEqual(resumenGira(fechas), { fecha: '2027-05-01', fecha_fin: null, hora_inicio: null, ubicacion: 'Casal de la Verneda' });
});

test('listaCiudades: con más de cuatro ciudades las resume', () => {
  assert.equal(listaCiudades(['A', 'B', 'C', 'D', 'E', 'F']), 'A, B, C y 3 más');
  assert.equal(listaCiudades(['A', 'A', 'B']), 'A y B');
});

const { prepararDatos } = require('../src/utils/eventoFechas');
const comun = { titulo: 'Evento de prueba', descripcion: 'Descripción', color: 'pastelBlue', entrada: 'Gratuito' };

test('prepararDatos (unico): exige hora y lugar; sin tipo es único', () => {
  assert.match(prepararDatos({ ...comun, fecha: '2027-01-10', ubicacion: 'Barcelona' }).error, /hora/);
  assert.match(prepararDatos({ ...comun, fecha: '2027-01-10', hora_inicio: '20:00' }).error, /lugar/);
  const { datos, fechas } = prepararDatos({ ...comun, fecha: '2027-01-10', hora_inicio: '20:00', ubicacion: 'Barcelona', fecha_fin: '' });
  assert.equal(datos.tipo, 'unico');
  assert.equal(datos.fecha_fin, null);
  assert.deepEqual(fechas, []);
});

test('prepararDatos (temporada): exige fecha de fin posterior; la hora es opcional', () => {
  const base = { ...comun, tipo: 'temporada', fecha: '2027-01-10', ubicacion: 'Museo' };
  assert.match(prepararDatos(base).error, /fecha de fin/);
  assert.match(prepararDatos({ ...base, fecha_fin: '2027-01-01' }).error, /anterior/);
  const { datos } = prepararDatos({ ...base, fecha_fin: '2027-04-30', horario: ' Mar–Dom, 10–20 h ' });
  assert.equal(datos.hora_inicio, null);
  assert.equal(datos.horario, 'Mar–Dom, 10–20 h');
});

test('prepararDatos (gira): deduce fechas y ubicación de la lista', () => {
  assert.match(prepararDatos({ ...comun, tipo: 'gira', fechas: '[]' }).error, /al menos una fecha/);
  const { datos, fechas } = prepararDatos({
    ...comun, tipo: 'gira', fechas: JSON.stringify([
      { fecha: '2027-05-03', lugar: 'Sala Apolo', ciudad: 'Barcelona' },
      { fecha: '2027-05-01', hora: '21:00', lugar: 'La Riviera', ciudad: 'Madrid' },
    ]),
  });
  assert.equal(fechas.length, 2);
  assert.equal(datos.fecha, '2027-05-01');
  assert.equal(datos.fecha_fin, '2027-05-03');
  assert.equal(datos.hora_inicio, '21:00');
  assert.equal(datos.ubicacion, 'Madrid y Barcelona');
});

test('prepararDatos: entrada de pago sin precio', () => {
  const r = prepararDatos({ ...comun, entrada: 'Pago', fecha: '2027-01-10', hora_inicio: '20:00', ubicacion: 'X' });
  assert.equal(r.codigo, -62);
});
