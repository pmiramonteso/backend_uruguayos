-- Tipos de evento (fecha única, temporada, gira) y fechas de las giras.
-- El backend lo aplica solo al arrancar (src/esquema.js) si falta algo; este archivo es por si se
-- prefiere aplicarlo a mano (phpMyAdmin). Solo añade: no borra ni cambia datos existentes.

ALTER TABLE `eventos`
  ADD COLUMN `tipo` varchar(20) NOT NULL DEFAULT 'unico' AFTER `id_evento`,
  ADD COLUMN `horario` varchar(120) DEFAULT NULL AFTER `photo`,
  MODIFY `hora_inicio` time DEFAULT NULL;

CREATE TABLE IF NOT EXISTS `evento_fechas` (
  `id_fecha` int UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_evento` int(8) UNSIGNED NOT NULL,
  `fecha` date NOT NULL,
  `hora` time DEFAULT NULL,
  `lugar` varchar(255) NOT NULL,
  `ciudad` varchar(120) DEFAULT NULL,
  `url_entradas` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`id_fecha`),
  KEY `idx_evento_fechas_evento` (`id_evento`),
  CONSTRAINT `fk_evento_fechas_evento` FOREIGN KEY (`id_evento`) REFERENCES `eventos` (`id_evento`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
