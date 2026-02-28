const express = require("express");
const routeur = express.Router();
const db = require("../config/db");

function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.query(sql, params, (err, result) => {
            if (err) return reject(err);
            resolve(result);
        });
    });
}

// page d'acceuil
routeur.get('/', async (req, res) => {
    try {
        const { recherche, statut, priorite } = req.query;

        let sql = 'SELECT *, DATE_FORMAT(date_limite, "%Y-%m-%d") as date_limite FROM tache WHERE 1=1';
        const params = [];

        if (recherche && recherche.trim() !== '') {
            sql += ' AND (titre LIKE ? OR description LIKE ?)';
            params.push(`%${recherche.trim()}%`, `%${recherche.trim()}%`);
        }

        if (statut && statut !== 'tous') {
            sql += ' AND statut = ?';
            params.push(statut);
        }

        if (priorite && priorite !== 'toutes') {
            sql += ' AND priorite = ?';
            params.push(priorite);
        }

        sql += ' ORDER BY date_limite ASC';

        const taches = await query(sql, params);

        // affichage des retards
        const aujourdhui = new Date();
        aujourdhui.setHours(0, 0, 0, 0);

        taches.forEach(tache => {
            const dateLimite = new Date(tache.date_limite);
            dateLimite.setHours(0, 0, 0, 0);
            tache.enRetard = (tache.statut !== 'termine' && dateLimite < aujourdhui);
        });

        res.render('index', {
            page: 'accueil',
            taches: taches,
            filtres: {
                recherche: recherche || '',
                statut: statut || 'tous',
                priorite: priorite || 'toutes'
            }
        });

    } catch (err) {
        console.error('Erreur page accueil:', err);
        res.status(500).send('Erreur serveur');
    }
});

// page d'ajout
routeur.get('/ajout', (req, res) => {
    res.render('index', { page: 'ajout' });
});

// traitement ajout
routeur.post('/ajout', async (req, res) => {
    try {
        const { titre, description, responsable, priorite, statut, dateLimite } = req.body;

        console.log('Données reçues:', { titre, description, responsable, priorite, statut, dateLimite });


        if (!titre || titre.trim() === '') {
            return res.status(400).send('Le titre est requis');
        }
        if (!responsable || responsable.trim() === '') {
            return res.status(400).send('Le responsable est requis');
        }
        if (!dateLimite) {
            return res.status(400).send('La date limite est requise');
        }

        const sql = `
            INSERT INTO tache (titre, description, responsable, priorite, statut, date_limite)
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        const params = [
            titre.trim(),
            description ? description.trim() : '',
            responsable.trim(),
            priorite || 'moyenne',
            statut || 'a faire',
            dateLimite
        ];

        const result = await query(sql, params);
        console.log('Tâche ajoutée - ID:', result.insertId, '| Responsable:', responsable.trim());

        res.redirect('/');

    } catch (err) {
        console.error('Erreur ajout tâche:', err);
        res.status(500).send('Erreur lors de l\'ajout: ' + err.message);
    }
});

// page modification
routeur.get('/modifier/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const resultats = await query('SELECT *, DATE_FORMAT(date_limite, "%Y-%m-%d") as date_limite FROM tache WHERE id = ?', [id]);

        if (resultats.length === 0) {
            return res.redirect('/');
        }

        const tache = resultats[0];

        if (tache.statut !== 'a faire' && tache.statut !== 'en cours') {
            return res.redirect('/');
        }

        res.render('index', { page: 'modifier', tache: tache });

    } catch (err) {
        console.error('Erreur page modification:', err);
        res.redirect('/');
    }
});

// traitement modification
routeur.post('/modifier/:id', (req, res) => {
    const { titre, description, responsable, priorite, statut, dateLimite } = req.body;
    const id = req.params.id;

    console.log('MODIFICATION - Responsable reçu:', responsable);

    const sql = "UPDATE tache SET titre = ?, description = ?, responsable = ?, priorite = ?, statut = ?, date_limite = ? WHERE id = ?";
    const params = [titre, description, responsable, priorite, statut, dateLimite, id];

    db.query(sql, params, (err, result) => {
        if (err) {
            console.log('Erreur SQL:', err);
            return res.status(500).send('Erreur');
        }
        console.log('Modification réussie');
        res.redirect('/');
    });
});

// changement de statut
routeur.get('/changer-statut/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const resultats = await query('SELECT statut FROM tache WHERE id = ?', [id]);

        if (resultats.length === 0) {
            return res.redirect('/');
        }

        const statutActuel = resultats[0].statut;
        let nouveauStatut = null;

        if (statutActuel === 'a faire') nouveauStatut = 'en cours';
        else if (statutActuel === 'en cours') nouveauStatut = 'termine';

        if (nouveauStatut) {
            await query('UPDATE tache SET statut = ? WHERE id = ?', [nouveauStatut, id]);
            console.log('Tâche #' + id + ' : ' + statutActuel + ' → ' + nouveauStatut);
        }

        res.redirect('/');

    } catch (err) {
        console.error('Erreur changement statut:', err);
        res.redirect('/');
    }
});

// supprimer tache
routeur.get('/supprimer/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        await query('DELETE FROM tache WHERE id = ?', [id]);
        console.log('Tâche #' + id + ' supprimée');
        res.redirect('/');
    } catch (err) {
        console.error('Erreur suppression:', err);
        res.redirect('/');
    }
});

// statistiques de la page tableau de bord
routeur.get('/tableau-de-bord', async (req, res) => {
    try {
        const [totalResult] = await query('SELECT COUNT(*) as total FROM tache');
        const [termineResult] = await query("SELECT COUNT(*) as termine FROM tache WHERE statut = 'termine'");
        const [retardResult] = await query("SELECT COUNT(*) as enRetard FROM tache WHERE statut != 'termine' AND date_limite < CURDATE()");

        const total = totalResult.total;
        const termine = termineResult.termine;
        const enRetard = retardResult.enRetard;
        const pourcentage = total > 0 ? ((termine / total) * 100).toFixed(1) : 0;

        console.log('Tableau de bord - Total:', total, '| Terminées:', termine, '| En retard:', enRetard);

        res.render('index', {
            page: 'tableau',
            total,
            termine,
            pourcentage,
            enRetard
        });

    } catch (err) {
        console.error('Erreur tableau de bord:', err);
        res.status(500).send('Erreur serveur');
    }
});

module.exports = routeur;