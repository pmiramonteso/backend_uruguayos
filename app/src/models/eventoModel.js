const { DataTypes } = require('sequelize');
const { sequelize } = require('../db.js');

const Eventos = sequelize.define('Eventos', {
  id_evento: {
    type: DataTypes.INTEGER(8).UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  // 'unico' | 'temporada' | 'gira' (ver src/utils/eventoFechas.js)
  tipo: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'unico',
    validate: { isIn: [['unico', 'temporada', 'gira']] }
  },
  titulo: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  fecha: {
    type: DataTypes.DATE,
    allowNull: false
  },
  fecha_fin: {
    type: DataTypes.DATE,
    allowNull: true
  },
  // Opcional en las temporadas (exposiciones), que usan «horario»
  hora_inicio: {
    type: DataTypes.TIME,
    allowNull: true
  },
  hora_fin: {
    type: DataTypes.TIME,
    allowNull: true
  },
  color: {
    type: DataTypes.STRING,
    allowNull: true,
    validate: {
      isIn: [['pastelVioleta', 'pastelIndigo', 'pastelBlue', 'pastelGreen', 'pastelYellow', 'pastelOrange', 'pastelRed']]
    }
  },
  entrada: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'Gratuito', // Valor por defecto si no se proporciona
    validate: {
      isIn: [['Gratuito', 'Pago', 'No disponible']] // Valores posibles
    }
  },
  precio: {
    type: DataTypes.DECIMAL,
    allowNull: true, // Solo se proporciona si 'entrada' es 'Pago'
    validate: {
      isDecimal: true, 
      min: 0 // El precio debe ser mayor o igual a 0
    }
  },
  ubicacion: {
    type:DataTypes.STRING,
    allowNull: false
},
photo: {
  type: DataTypes.STRING(255),
  allowNull: true,
},
// Horario en texto de las temporadas, p. ej. «Mar–Dom, 10–20 h»
horario: {
  type: DataTypes.STRING(120),
  allowNull: true,
}
}, 
{
  tableName: 'eventos',
  timestamps: true
});

module.exports = Eventos;
