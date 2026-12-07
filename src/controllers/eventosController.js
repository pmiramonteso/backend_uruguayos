const moment = require('moment');
const { validationResult } = require('express-validator');
const { sequelize } = require('../db');
const Eventos = require('../models/eventoModel');
const EventoFecha = require('../models/eventoFechaModel');
const { prepararDatos } = require('../utils/eventoFechas');

const hora = h => (h ? moment(h, 'HH:mm:ss').format('HH:mm') : null);

// Formato de salida de un evento: fechas AAAA-MM-DD, horas HH:mm y, en las giras, sus fechas ordenadas
const formatear = evento => {
  const e = evento.toJSON();
  return {
    ...e,
    tipo: e.tipo || 'unico',
    fecha: moment(e.fecha).format('YYYY-MM-DD'),
    fecha_fin: e.fecha_fin ? moment(e.fecha_fin).format('YYYY-MM-DD') : null,
    hora_inicio: hora(e.hora_inicio),
    hora_fin: hora(e.hora_fin),
    fechas: (e.fechas ?? [])
      .map(f => ({ ...f, fecha: moment(f.fecha).format('YYYY-MM-DD'), hora: hora(f.hora) }))
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? '').localeCompare(b.hora ?? '')),
  };
};

const conFechas = { include: [{ model: EventoFecha, as: 'fechas' }] };

const erroresValidacion = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return true;
  }
  return false;
};

// Obtener todos los eventos
const getEventos = async (req, res) => {
  try {
    if (erroresValidacion(req, res)) return;
    let eventos;
    try {
      eventos = await Eventos.findAll(conFechas);
    } catch (error) {
      // Si la tabla de fechas aún no existe (base de datos sin poner al día), los eventos sin fechas
      console.error('Eventos sin fechas de gira:', error.message);
      eventos = await Eventos.findAll();
    }
    res.status(200).json({
      code: 1,
      message: 'Eventos Listados',
      data: eventos.map(formatear)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: -100,
      message: 'Ha ocurrido un error al obtener los eventos',
    });
  }
};

// Obtener un evento por ID
const getEventoById = async (req, res) => {
  try {
    if (erroresValidacion(req, res)) return;
    const evento = await Eventos.findByPk(req.params.id, conFechas);
    if (!evento) {
      return res.status(404).json({
        code: -6,
        message: 'Evento no encontrado'
      });
    }
    res.status(200).json({
      code: 1,
      message: 'Detalle del Evento',
      data: formatear(evento)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: -100,
      message: 'Ha ocurrido un error al obtener el evento'
    });
  }
};

// Agregar un evento
const addEvento = async (req, res) => {
  try {
    if (erroresValidacion(req, res)) return;
    const { datos, fechas, error, codigo } = prepararDatos(req.body);
    if (error) return res.status(400).json({ code: codigo ?? -61, message: error });

    const id = await sequelize.transaction(async transaction => {
      const evento = await Eventos.create({ ...datos, photo: req.file ? req.file.filename : null }, { transaction });
      if (fechas.length) {
        await EventoFecha.bulkCreate(fechas.map(f => ({ ...f, id_evento: evento.id_evento })), { transaction });
      }
      return evento.id_evento;
    });

    res.status(200).json({
      code: 1,
      message: 'Evento agregado con éxito',
      data: formatear(await Eventos.findByPk(id, conFechas))
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: -100,
      message: 'Ha ocurrido un error al añadir el evento'
    });
  }
};

// Actualizar un evento
const updateEvento = async (req, res) => {
  try {
    if (erroresValidacion(req, res)) return;
    const { id } = req.params;
    const evento = await Eventos.findByPk(id);
    if (!evento) {
      return res.status(404).json({
        code: -3,
        message: 'Evento no encontrado'
      });
    }
    const { datos, fechas, error, codigo } = prepararDatos(req.body);
    if (error) return res.status(400).json({ code: codigo ?? -61, message: error });

    await sequelize.transaction(async transaction => {
      // La foto solo cambia si llega una nueva; si no, se conserva (antes se borraba al editar)
      evento.set({ ...datos, ...(req.file ? { photo: req.file.filename } : {}) });
      await evento.save({ transaction });
      // Las fechas de la gira se sustituyen enteras; en los demás tipos no hay
      await EventoFecha.destroy({ where: { id_evento: evento.id_evento }, transaction });
      if (fechas.length) {
        await EventoFecha.bulkCreate(fechas.map(f => ({ ...f, id_evento: evento.id_evento })), { transaction });
      }
    });

    res.status(200).json({
      code: 1,
      message: 'Evento actualizado con éxito',
      data: formatear(await Eventos.findByPk(id, conFechas))
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: -100,
      message: 'Ha ocurrido un error al actualizar el evento'
    });
  }
};

// Eliminar un evento (sus fechas se borran en cascada)
const deleteEvento = async (req, res) => {
  try {
    if (erroresValidacion(req, res)) return;
    const deletedEvento = await Eventos.destroy({ where: { id_evento: req.params.id } });
    if (!deletedEvento) {
      return res.status(404).json({
        code: -100,
        message: 'Evento no encontrado'
      });
    }
    res.status(200).json({
      code: 1,
      message: 'Evento eliminado con éxito'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: -100,
      message: 'Ha ocurrido un error al eliminar el evento'
    });
  }
};

module.exports = {
  getEventos,
  getEventoById,
  addEvento,
  updateEvento,
  deleteEvento
};
