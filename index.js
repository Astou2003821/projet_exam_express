const express = require("express");
const path = require('path');
const tachesRoutes = require('./route/taches_route');

const app = express();

// Configuration ejs
app.set('view engine', 'ejs');
app.set('views', './page');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use('/', tachesRoutes);

app.listen(3001, () => {
    console.log("Serveur démarré sur le port 3001");
});