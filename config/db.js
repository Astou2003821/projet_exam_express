const mysql = require('mysql2');
const db = mysql.createConnection({
    host: "localhost",
    user: 'root',
    password: '1808',
    database: 'Projet_Examen1'
});

db.connect(err => {
    if (err) {
        console.log('Erreur de connexion:', err);
        return;
    }
    console.log('Connecté à MySQL avec succès!');
});

module.exports = db;