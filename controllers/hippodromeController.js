const service = require('../services/hippodromeService');

const wrap = (fn) => async (req, res, next) => {
  try {
    const data = await fn(req);
    res.json(data);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboard: wrap(() => service.getDashboard()),
  getRefs: wrap(() => service.getRefs()),
  getHorses: wrap((req) => service.getHorses(req.query)),
  getHorseById: wrap((req) => service.getHorseById(req.params.id)),
  createHorse: async (req, res, next) => {
    try { res.status(201).json(await service.createHorse(req.body)); } catch (e) { next(e); }
  },
  createVetCheck: async (req, res, next) => {
    try { res.status(201).json(await service.createVetCheck(req.params.id, req.body)); } catch (e) { next(e); }
  },
  getStables: wrap(() => service.getStables()),
  getTrainings: wrap((req) => service.getTrainings(req.query)),
  createTraining: async (req, res, next) => {
    try { res.status(201).json(await service.createTraining(req.body)); } catch (e) { next(e); }
  },
  getRaces: wrap(() => service.getRaces()),
  createRace: async (req, res, next) => {
    try { res.status(201).json(await service.createRace(req.body)); } catch (e) { next(e); }
  },
  getRaceProtocol: wrap((req) => service.getRaceProtocol(req.params.id)),
  createRaceEntry: async (req, res, next) => {
    try { res.status(201).json(await service.createRaceEntry(req.params.id, req.body)); } catch (e) { next(e); }
  },
  closeRace: wrap((req) => service.closeRace(req.params.id, req.body)),
  getJockeyStats: wrap(() => service.getJockeyStats()),
  createPerson: async (req, res, next) => {
    try { res.status(201).json(await service.createPerson(req.body)); } catch (e) { next(e); }
  },
};