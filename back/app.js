const cors = require('cors');
const express = require('express');
const adminRoutes = require('./routes/admin.routes');
const routes = require('./routes');
const { errorHandler, notFound } = require('./middlewares/error.middleware');

const app = express();
const allowedOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin: allowedOrigin, credentials: true }));
app.use(express.json());
app.use('/api/admin', adminRoutes);
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
