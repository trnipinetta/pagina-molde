function notFound(_req, res) {
  res.status(404).json({ error: 'Ruta no encontrada' });
}
function errorHandler(err, _req, res, _next) {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.status ? err.message : 'Error interno del servidor'
  });
}

module.exports = { errorHandler, notFound };
