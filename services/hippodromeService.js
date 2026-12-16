const repo = require('../repositories/hippodromeRepository');
const { AppError } = require('../utils/errors');

module.exports = {
  getDashboard: () => repo.getDashboard(),
  getRefs: () => repo.getRefs(),
  getHorses: (q) => repo.getHorses(q),
  getHorseById: (id) => repo.getHorseById(Number(id)),
  createHorse: (d) => {
    if (!d.horse_name || !d.microchip_num) throw new AppError('Укажите кличку и номер микрочипа');
    return repo.createHorse(d);
  },
  createVetCheck: (horseId, d) => {
    if (!d.check_date || !d.valid_until) throw new AppError('Укажите даты осмотра и действия справки');
    return repo.createVetCheck(Number(horseId), d);
  },
  getStables: () => repo.getStables(),
  getTrainings: (q) => repo.getTrainings(q.date || ''),
  createTraining: (d) => {
    if (!d.horse_id || !d.jockey_id || !d.track_id || !d.start_time) throw new AppError('Заполните все поля тренировки');
    return repo.createTraining(d);
  },
  getRaces: () => repo.getRaces(),
  createRace: (d) => {
    if (!d.race_title || !d.race_date || !d.start_time) throw new AppError('Заполните название, дату и время заезда');
    return repo.createRace(d);
  },
  getRaceProtocol: (id) => repo.getRaceProtocol(Number(id)),
  createRaceEntry: (raceId, d) => {
    if (!d.horse_id || !d.jockey_id || !d.starting_box) throw new AppError('Выберите лошадь, жокея и бокс');
    return repo.createRaceEntry(Number(raceId), d);
  },
  closeRace: (raceId, d) => {
    if (!Array.isArray(d.results) || d.results.length === 0) throw new AppError('Нет участников для закрытия протокола');
    return repo.closeRace(Number(raceId), d.results);
  },
  getJockeyStats: () => repo.getJockeyStats(),
  createPerson: (d) => {
    if (!d.full_name || !d.birth_date || !d.phone) throw new AppError('Заполните ФИО, дату рождения и телефон');
    return repo.createPerson(d);
  },
};