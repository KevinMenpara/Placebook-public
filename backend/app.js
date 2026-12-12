const fs = require('fs');
const cors = require('cors');
const express = require('express');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config();

const placesRoutes = require('./routes/places-routes');
const usersRoutes = require('./routes/users-routes');
const HttpError = require('./models/http-error');
const { mongoUrl } = require('./util/db');
const { serveImage } = require('./util/image-store');

const app = express();

app.use(bodyParser.json());

app.use(cors({
  origin: '*',
  allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization'],
  methods: ['GET', 'POST', 'PATCH', 'DELETE']
}));

app.use('/uploads/images', express.static(path.join('uploads', 'images')));
// Images not on disk (e.g. after a restart) come from MongoDB.
app.get('/uploads/images/:name', serveImage);

// Health check for the hosting platform.
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api/places', placesRoutes);
app.use('/api/users', usersRoutes);

app.use((req, res, next) => {
  const error = new HttpError('Could not find this route.', 404);
  throw error;
});

app.use((error, req, res, next) => {
  if (req.file) {
    fs.unlink(req.file.path, err => {
      console.log(err);
    });
  }
  if (res.headerSent) {
    return next(error);
  }
  res.status(error.code || 500);
  res.json({ message: error.message || 'An unknown error occurred!' });
});

const MONGO_URL = mongoUrl();

mongoose
  .connect(MONGO_URL, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    app.listen(process.env.PORT || 5000);
    console.log(`Connected to database; listening on port ${process.env.PORT || 5000}`);
  })
  .catch(err => {
    console.log(err);
  });
