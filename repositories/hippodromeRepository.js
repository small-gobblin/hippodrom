const pool = require('../db');
const { AppError } = require('../utils/errors');

async function getDashboard() {
  const [horsesRes, stablesRes, racesRes, alertsRes] = await Promise.all([
    pool.query('SELECT COUNT(*)::INT AS count FROM horse WHERE is_active = TRUE'),
    pool.query('SELECT COALESCE(SUM(free_places), 0)::INT AS free_places, COALESCE(SUM(capacity), 0)::INT AS total_capacity FROM v_stable_occupancy'),
    pool.query(`SELECT r.race_id, r.race_title, TO_CHAR(r.race_date, 'YYYY-MM-DD') AS race_date,
                       TO_CHAR(r.start_time, 'HH24:MI') AS start_time, r.distance_meters, r.prize_fund, r.race_status
                  FROM race r WHERE r.race_status <> 'Завершен' ORDER BY r.race_date ASC LIMIT 5`),
    pool.query(`SELECT h.horse_id, h.horse_name, s.stable_code,
                       TO_CHAR(lv.valid_until, 'YYYY-MM-DD') AS valid_until, lv.is_admitted, lv.conclusion
                  FROM horse h
                  JOIN stable s ON s.stable_id = h.stable_id
                  LEFT JOIN LATERAL (
                    SELECT valid_until, is_admitted, conclusion
                      FROM vet_check vc WHERE vc.horse_id = h.horse_id
                     ORDER BY vc.check_date DESC, vc.check_id DESC LIMIT 1
                  ) lv ON TRUE
                 WHERE h.is_active = TRUE
                   AND (lv.is_admitted IS NOT TRUE OR lv.valid_until < CURRENT_DATE)`),
  ]);
  return {
    activeHorses: horsesRes.rows[0].count,
    freePlaces: stablesRes.rows[0].free_places,
    totalCapacity: stablesRes.rows[0].total_capacity,
    upcomingRaces: racesRes.rows,
    vetAlerts: alertsRes.rows,
  };
}

async function getRefs() {
  const [breeds, stables, tracks, owners, trainers, jockeys] = await Promise.all([
    pool.query('SELECT breed_id, breed_name FROM breed ORDER BY breed_name'),
    pool.query('SELECT stable_id, stable_code, capacity, status FROM stable ORDER BY stable_id'),
    pool.query('SELECT track_id, track_name, surface_type, length_meters FROM track ORDER BY track_id'),
    pool.query(`SELECT o.person_id, p.full_name, o.tax_id FROM owner o JOIN person p ON p.person_id = o.person_id ORDER BY p.full_name`),
    pool.query(`SELECT t.person_id, p.full_name, t.category FROM trainer t JOIN person p ON p.person_id = t.person_id ORDER BY p.full_name`),
    pool.query(`SELECT j.person_id, p.full_name, j.license_num, j.weight_kg, j.rating FROM jockey j JOIN person p ON p.person_id = j.person_id ORDER BY p.full_name`),
  ]);
  return {
    breeds: breeds.rows,
    stables: stables.rows,
    tracks: tracks.rows,
    owners: owners.rows,
    trainers: trainers.rows,
    jockeys: jockeys.rows,
  };
}

async function getHorses({ search = '', breedId = '', admitted = '' }) {
  const params = [];
  const conds = [];
  if (search) {
    params.push(`%${search}%`);
    conds.push(`h.horse_name ILIKE $${params.length}`);
  }
  if (breedId) {
    params.push(Number(breedId));
    conds.push(`h.breed_id = $${params.length}`);
  }
  if (admitted === 'true') {
    conds.push(`(lv.is_admitted = TRUE AND lv.valid_until >= CURRENT_DATE)`);
  } else if (admitted === 'false') {
    conds.push(`(lv.is_admitted IS NOT TRUE OR lv.valid_until < CURRENT_DATE)`);
  }
  const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const sql = `
    SELECT h.horse_id, h.horse_name, h.microchip_num, h.birth_year, h.gender, h.is_active,
           b.breed_name, s.stable_code, po.full_name AS owner_name, pt.full_name AS trainer_name,
           TO_CHAR(lv.valid_until, 'YYYY-MM-DD') AS vet_valid_until,
           COALESCE(lv.is_admitted = TRUE AND lv.valid_until >= CURRENT_DATE, FALSE) AS has_valid_vet
      FROM horse h
      JOIN breed b ON b.breed_id = h.breed_id
      JOIN stable s ON s.stable_id = h.stable_id
      JOIN person po ON po.person_id = h.owner_id
      JOIN person pt ON pt.person_id = h.trainer_id
      LEFT JOIN LATERAL (
        SELECT valid_until, is_admitted FROM vet_check vc
         WHERE vc.horse_id = h.horse_id ORDER BY vc.check_date DESC, vc.check_id DESC LIMIT 1
      ) lv ON TRUE
      ${whereSql}
     ORDER BY h.horse_id DESC;
  `;
  const res = await pool.query(sql, params);
  return res.rows;
}

async function getHorseById(horseId) {
  const horseRes = await pool.query(
    `SELECT h.*, b.breed_name, s.stable_code, po.full_name AS owner_name, pt.full_name AS trainer_name
       FROM horse h
       JOIN breed b ON b.breed_id = h.breed_id
       JOIN stable s ON s.stable_id = h.stable_id
       JOIN person po ON po.person_id = h.owner_id
       JOIN person pt ON pt.person_id = h.trainer_id
      WHERE h.horse_id = $1`,
    [horseId]
  );
  if (horseRes.rows.length === 0) throw new AppError('Лошадь не найдена', 404);
  const vetRes = await pool.query(
    `SELECT check_id, TO_CHAR(check_date, 'YYYY-MM-DD') AS check_date,
            TO_CHAR(valid_until, 'YYYY-MM-DD') AS valid_until, is_admitted, conclusion
       FROM vet_check WHERE horse_id = $1 ORDER BY check_date DESC, check_id DESC`,
    [horseId]
  );
  return { ...horseRes.rows[0], vet_checks: vetRes.rows };
}

async function createHorse(d) {
  const res = await pool.query(
    `INSERT INTO horse (horse_name, microchip_num, birth_year, gender, breed_id, owner_id, trainer_id, stable_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [d.horse_name, d.microchip_num, Number(d.birth_year), d.gender, Number(d.breed_id), Number(d.owner_id), Number(d.trainer_id), Number(d.stable_id)]
  );
  return res.rows[0];
}

async function createVetCheck(horseId, d) {
  const res = await pool.query(
    `INSERT INTO vet_check (horse_id, check_date, valid_until, is_admitted, conclusion)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [horseId, d.check_date, d.valid_until, Boolean(d.is_admitted), d.conclusion || 'Без отклонений']
  );
  return res.rows[0];
}

async function getStables() {
  const res = await pool.query('SELECT * FROM v_stable_occupancy');
  return res.rows;
}

async function getTrainings(date = '') {
  const params = [];
  let whereSql = '';
  if (date) {
    params.push(date);
    whereSql = `WHERE ts.start_time::DATE = $1::DATE`;
  }
  const res = await pool.query(
    `SELECT ts.slot_id, h.horse_name, p.full_name AS jockey_name, t.track_name,
            TO_CHAR(ts.start_time, 'YYYY-MM-DD HH24:MI') AS start_time, ts.duration_min
       FROM training_slot ts
       JOIN horse h ON h.horse_id = ts.horse_id
       JOIN person p ON p.person_id = ts.jockey_id
       JOIN track t ON t.track_id = ts.track_id
       ${whereSql}
      ORDER BY ts.start_time DESC`,
    params
  );
  return res.rows;
}

async function createTraining(d) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const overlap = await client.query(
      `SELECT slot_id FROM training_slot
        WHERE (horse_id = $1 OR jockey_id = $2)
          AND start_time < ($3::timestamp + ($4 || ' minutes')::interval)
          AND (start_time + (duration_min || ' minutes')::interval) > $3::timestamp
        LIMIT 1`,
      [Number(d.horse_id), Number(d.jockey_id), d.start_time, Number(d.duration_min)]
    );
    if (overlap.rows.length > 0) {
      throw new AppError('Выбранная лошадь или жокей уже заняты в этот временной интервал', 409);
    }
    const res = await client.query(
      `INSERT INTO training_slot (horse_id, jockey_id, track_id, start_time, duration_min)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [Number(d.horse_id), Number(d.jockey_id), Number(d.track_id), d.start_time, Number(d.duration_min)]
    );
    await client.query('COMMIT');
    return res.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getRaces() {
  const res = await pool.query(
    `SELECT r.race_id, r.race_title, TO_CHAR(r.race_date, 'YYYY-MM-DD') AS race_date,
            TO_CHAR(r.start_time, 'HH24:MI') AS start_time, r.distance_meters, r.prize_fund, r.race_status,
            t.track_name, COUNT(en.entry_id)::INT AS entries_count
       FROM race r
       JOIN track t ON t.track_id = r.track_id
       LEFT JOIN race_entry en ON en.race_id = r.race_id
      GROUP BY r.race_id, t.track_name
      ORDER BY r.race_date DESC, r.race_id DESC`
  );
  return res.rows;
}

async function createRace(d) {
  const res = await pool.query(
    `INSERT INTO race (track_id, race_title, race_date, start_time, distance_meters, prize_fund)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [Number(d.track_id), d.race_title, d.race_date, d.start_time, Number(d.distance_meters), Number(d.prize_fund)]
  );
  return res.rows[0];
}

async function getRaceProtocol(raceId) {
  const raceRes = await pool.query(
    `SELECT r.race_id, r.race_title, TO_CHAR(r.race_date, 'YYYY-MM-DD') AS race_date,
            TO_CHAR(r.start_time, 'HH24:MI') AS start_time, r.distance_meters, r.prize_fund, r.race_status, t.track_name
       FROM race r JOIN track t ON t.track_id = r.track_id WHERE r.race_id = $1`,
    [raceId]
  );
  if (raceRes.rows.length === 0) throw new AppError('Заезд не найден', 404);
  const entriesRes = await pool.query('SELECT * FROM v_race_protocol WHERE race_id = $1', [raceId]);
  return { race: raceRes.rows[0], entries: entriesRes.rows };
}

async function createRaceEntry(raceId, d) {
  const res = await pool.query(
    `INSERT INTO race_entry (race_id, horse_id, jockey_id, starting_box, load_weight_kg)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [raceId, Number(d.horse_id), Number(d.jockey_id), Number(d.starting_box), Number(d.load_weight_kg)]
  );
  return res.rows[0];
}

async function closeRace(raceId, results) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const item of results) {
      const place = item.entry_status === 'Финишировала' && item.finish_place ? Number(item.finish_place) : null;
      const timeSec = item.entry_status === 'Финишировала' && item.finish_time_sec ? Number(item.finish_time_sec) : null;
      await client.query(
        `UPDATE race_entry
            SET finish_place = $1, finish_time_sec = $2, entry_status = $3
          WHERE entry_id = $4 AND race_id = $5`,
        [place, timeSec, item.entry_status, Number(item.entry_id), raceId]
      );
    }
    await client.query('CALL sp_close_race($1)', [raceId]);
    await client.query('COMMIT');
    return await getRaceProtocol(raceId);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getJockeyStats() {
  const res = await pool.query('SELECT * FROM v_jockey_stats');
  return res.rows;
}

async function createPerson(d) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const pRes = await client.query(
      `INSERT INTO person (full_name, birth_date, phone, person_type)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [d.full_name, d.birth_date, d.phone, d.person_type]
    );
    const pid = pRes.rows[0].person_id;
    if (d.person_type === 'jockey') {
      await client.query('INSERT INTO jockey (person_id, license_num, weight_kg) VALUES ($1, $2, $3)', [pid, d.license_num, Number(d.weight_kg)]);
    } else if (d.person_type === 'trainer') {
      await client.query('INSERT INTO trainer (person_id, category, experience_years) VALUES ($1, $2, $3)', [pid, d.category || 'Базовая', Number(d.experience_years || 0)]);
    } else if (d.person_type === 'owner') {
      await client.query('INSERT INTO owner (person_id, tax_id) VALUES ($1, $2)', [pid, d.tax_id]);
    }
    await client.query('COMMIT');
    return pRes.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  getDashboard, getRefs, getHorses, getHorseById, createHorse, createVetCheck,
  getStables, getTrainings, createTraining, getRaces, createRace,
  getRaceProtocol, createRaceEntry, closeRace, getJockeyStats, createPerson,
};