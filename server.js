require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const apiRouter = require('./routers/apiRouter');
const { mapDatabaseError } = require('./utils/errors');

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', apiRouter);

app.use((err, req, res, next) => {
  const mapped = mapDatabaseError(err);
  res.status(mapped.status).json({ error: mapped.message });
});

app.listen(PORT, () => {
  console.log(`Сервер ИС управления ипподромом запущен: http://localhost:${PORT}`);
});