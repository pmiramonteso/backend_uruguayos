// Cambios de la base de datos que la app necesita y que se aplican solos al arrancar si faltan.
// Solo añaden (columnas, tablas) o relajan una restricción: nunca borran ni modifican datos.
// Cada paso comprueba antes si ya está hecho, así que es seguro ejecutarlo en cada arranque.
// El SQL equivalente, por si se quiere aplicar a mano, está en migrations/.

async function asegurarEsquema(sequelize) {
  const qi = sequelize.getQueryInterface();
  const hechos = [];

  // Tipos de evento (fecha única, temporada, gira) y fechas de las giras (2026-12-07)
  const eventos = await qi.describeTable('eventos');
  if (!eventos.tipo) {
    await sequelize.query("ALTER TABLE `eventos` ADD COLUMN `tipo` varchar(20) NOT NULL DEFAULT 'unico' AFTER `id_evento`");
    hechos.push('eventos.tipo');
  }
  if (!eventos.horario) {
    await sequelize.query('ALTER TABLE `eventos` ADD COLUMN `horario` varchar(120) DEFAULT NULL AFTER `photo`');
    hechos.push('eventos.horario');
  }
  if (eventos.hora_inicio && eventos.hora_inicio.allowNull === false) {
    await sequelize.query('ALTER TABLE `eventos` MODIFY `hora_inicio` time DEFAULT NULL');
    hechos.push('eventos.hora_inicio opcional');
  }
  const tablas = (await qi.showAllTables()).map(t => (typeof t === 'string' ? t : t.tableName));
  if (!tablas.includes('evento_fechas')) {
    await sequelize.query(`CREATE TABLE IF NOT EXISTS \`evento_fechas\` (
      \`id_fecha\` int UNSIGNED NOT NULL AUTO_INCREMENT,
      \`id_evento\` int(8) UNSIGNED NOT NULL,
      \`fecha\` date NOT NULL,
      \`hora\` time DEFAULT NULL,
      \`lugar\` varchar(255) NOT NULL,
      \`ciudad\` varchar(120) DEFAULT NULL,
      \`url_entradas\` varchar(500) DEFAULT NULL,
      PRIMARY KEY (\`id_fecha\`),
      KEY \`idx_evento_fechas_evento\` (\`id_evento\`),
      CONSTRAINT \`fk_evento_fechas_evento\` FOREIGN KEY (\`id_evento\`) REFERENCES \`eventos\` (\`id_evento\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`);
    hechos.push('tabla evento_fechas');
  }

  if (hechos.length) console.log('Base de datos puesta al día:', hechos.join(', '));
}

module.exports = { asegurarEsquema };
