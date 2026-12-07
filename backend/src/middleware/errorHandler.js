const { validationDetails } = require('../utils/validationMessages');

function errorHandler(error, _req, res, _next) {
  if (error.name === 'ZodError' && Array.isArray(error.issues)) {
    error.status = 400;
    error.details = validationDetails(error, _req.body);
    error.publicMessage = [...new Set(error.details.issues.map(issue => issue.message))].join(' ');
  }
  if (error.type === 'entity.parse.failed') {
    error.status = 400;
    error.publicMessage = 'No pudimos leer los datos enviados. Actualiza la página e intenta completar el formulario de nuevo.';
  }
  if (error.type === 'entity.too.large') {
    error.status = 413;
    error.publicMessage = 'El archivo o los datos enviados superan el tamaño permitido. Reduce el tamaño e inténtalo de nuevo.';
  }
  if(error.code==='P0001' && /^(Pensé en ti|Programa gratuito)/.test(error.message||''))error.status=403;
  const status = error.status || 500;
  if (status >= 500) {
    console.error(error);
  }

  res.status(status).json({
    error: {
      message: error.publicMessage || (status >= 500
        ? "No pudimos completar la operación por un problema del sistema. Inténtalo de nuevo en unos minutos."
        : error.message || "No pudimos completar la operación. Inténtalo de nuevo."),
      details: status >= 500 ? undefined : error.details,
    },
  });
}

module.exports = { errorHandler };
