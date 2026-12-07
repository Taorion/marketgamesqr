function badRequest(message, details) {
  const error = new Error(message);
  error.status = 400;
  error.details = details;
  return error;
}

function unauthorized(message = "Inicia sesión para continuar.") {
  const error = new Error(message);
  error.status = 401;
  return error;
}

function forbidden(message = "Tu cuenta no tiene permiso para realizar esta acción.", details) {
  const error = new Error(message);
  error.status = 403;
  error.details = details;
  return error;
}

function notFound(message = "No encontramos este registro. Actualiza la lista y selecciónalo de nuevo.") {
  const error = new Error(message);
  error.status = 404;
  return error;
}

function tooManyRequests(message = "Has realizado varios intentos seguidos. Espera un momento antes de volver a intentar.") {
  const error = new Error(message);
  error.status = 429;
  return error;
}

module.exports = { badRequest, unauthorized, forbidden, notFound, tooManyRequests };
