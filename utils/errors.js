class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function mapDatabaseError(err) {
  if (err instanceof AppError) return err;
  if (err.code === 'P0001') {
    return new AppError(err.message, 400);
  }
  if (err.code === '23505') {
    const map = {
      uq_race_box: 'Этот стартовый бокс уже занят в выбранном заезде',
      uq_race_horse: 'Эта лошадь уже зарегистрирована в данном заезде',
      uq_race_jockey: 'Этот жокей уже участвует в данном заезде на другой лошади',
      horse_microchip_num_key: 'Лошадь с таким номером микрочипа уже зарегистрирована',
      person_phone_key: 'Участник с таким номером телефона уже существует',
      jockey_license_num_key: 'Жокей с таким номером лицензии уже существует',
      owner_tax_id_key: 'Владелец с таким ИНН уже зарегистрирован',
    };
    return new AppError(map[err.constraint] || 'Нарушение уникальности данных', 409);
  }
  if (err.code === '23514') {
    return new AppError('Введены некорректные значения (нарушено ограничение проверки в БД)', 400);
  }
  if (err.code === '23503') {
    return new AppError('Операция невозможна: имеются связанные записи', 409);
  }
  return new AppError(err.message || 'Внутренняя ошибка сервера', 500);
}

module.exports = { AppError, mapDatabaseError };