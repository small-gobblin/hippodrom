const express = require('express');
const ctrl = require('../controllers/hippodromeController');

const router = express.Router();

router.get('/dashboard', ctrl.getDashboard);
router.get('/refs', ctrl.getRefs);

router.get('/horses', ctrl.getHorses);
router.post('/horses', ctrl.createHorse);
router.get('/horses/:id', ctrl.getHorseById);
router.post('/horses/:id/vet-checks', ctrl.createVetCheck);

router.get('/stables', ctrl.getStables);
router.get('/trainings', ctrl.getTrainings);
router.post('/trainings', ctrl.createTraining);

router.get('/races', ctrl.getRaces);
router.post('/races', ctrl.createRace);
router.get('/races/:id/protocol', ctrl.getRaceProtocol);
router.post('/races/:id/entries', ctrl.createRaceEntry);
router.post('/races/:id/close', ctrl.closeRace);

router.get('/analytics/jockeys', ctrl.getJockeyStats);
router.post('/persons', ctrl.createPerson);

module.exports = router;
