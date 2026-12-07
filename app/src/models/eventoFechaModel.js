const { DataTypes } = require('sequelize');
const { sequelize } = require('../db.js');
const Eventos = require('./eventoModel.js');

// Cada fecha de una gira (o de un evento con varias fechas): día, hora, lugar, ciudad y entradas.
const EventoFecha = sequelize.define('EventoFecha', {
  id_fecha: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  id_evento: {
    type: DataTypes.INTEGER(8).UNSIGNED,
    allowNull: false
  },
  fecha: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  hora: {
    type: DataTypes.TIME,
    allowNull: true
  },
  lugar: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  ciudad: {
    type: DataTypes.STRING(120),
    allowNull: true
  },
  url_entradas: {
    type: DataTypes.STRING(500),
    allowNull: true
  }
}, {
  tableName: 'evento_fechas',
  timestamps: false
});

Eventos.hasMany(EventoFecha, { as: 'fechas', foreignKey: 'id_evento', onDelete: 'CASCADE' });
EventoFecha.belongsTo(Eventos, { foreignKey: 'id_evento' });

module.exports = EventoFecha;
