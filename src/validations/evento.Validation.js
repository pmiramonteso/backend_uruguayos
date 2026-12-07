const { body } = require('express-validator');

// En las giras, la fecha, la hora y el lugar se deducen de la lista de fechas (src/utils/eventoFechas.js)
const noEsGira = body('tipo').not().equals('gira');

const eventoValidator = [
    body('tipo')
        .optional()
        .isIn(['unico', 'temporada', 'gira'])
        .withMessage("El tipo debe ser 'unico', 'temporada' o 'gira'"),

    body('horario')
        .optional({ nullable: true })
        .isString()
        .isLength({ max: 120 })
        .withMessage('El horario no debe superar los 120 caracteres'),

    body("titulo")
        .exists()
        .withMessage("El título del evento es obligatorio")
        .isString()
        .withMessage("El título debe ser una cadena de texto")
        .isLength({ min: 5 })
        .withMessage("El título debe tener al menos 5 caracteres"),
    
    body("descripcion")
        .exists()
        .isString()
        .withMessage("La descripción debe ser una cadena de texto"),

    body("fecha")
        .if(noEsGira)
        .exists()
        .withMessage("La fecha del evento es obligatoria")
        .isISO8601()
        .withMessage("La fecha debe tener un formato válido (YYYY-MM-DD)"),

    body("fecha_fin")
        .optional({ nullable: true })
        .customSanitizer(value => value === '' ? null : value)
        .isISO8601()
        .withMessage("La fecha debe tener un formato válido (YYYY-MM-DD)"),

    // Obligatoria solo en los eventos de fecha única: lo comprueba el controlador
    body("hora_inicio")
        .optional({ nullable: true, checkFalsy: true })
        .matches(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/)
        .withMessage("La hora debe tener un formato válido (HH:mm o HH:mm:ss)"),

    body("hora_fin")
        .optional({ nullable: true })
        .customSanitizer(value => value === '' ? null : value)
        .matches(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/)
        .withMessage("La hora debe tener un formato válido (HH:mm o HH:mm:ss)"),

    body("color")
        .optional()
        .isString()
        .withMessage("El color debe ser una cadena de texto")
        .isIn(['pastelVioleta', 'pastelIndigo', 'pastelBlue', 'pastelGreen', 'pastelYellow', 'pastelOrange', 'pastelRed'])
        .withMessage("El color debe ser uno de los siguientes: 'pastelVioleta', 'pastelIndigo','pastelBlue', 'pastelGreen', 'pastelYellow', 'pastelOrange', 'pastelRed'"),

    body("entrada")
        .exists()
        .withMessage("La entrada es obligatoria")
        .isString()
        .withMessage("La entrada debe ser una cadena de texto")
        .isIn(['Gratuito', 'Pago'])
        .withMessage("La entrada debe ser 'Gratuito' o 'Pago'"),

    body("precio")
        .optional()
        .isFloat({ min: 0 })
        .withMessage("El precio debe ser un número positivo"),
    
    body("ubicacion")
        .if(noEsGira)
        .exists()
        .isString()
        .withMessage("La ubicación debe ser una cadena de texto"),
        
    body("photo")
    .optional()
    .isString()
    .withMessage("La imagen debe ser una cadena de texto (URL o nombre de archivo)")
    .isLength({ max: 255 })
    .withMessage("La URL de la imagen no debe exceder los 255 caracteres"),
];

module.exports = {
    eventoValidator
};
