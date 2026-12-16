const { useState, useEffect } = React;

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Ошибка HTTP ${res.status}`);
  }
  return data;
}

function App() {
  const [page, setPage] = useState('dashboard');
  const [refs, setRefs] = useState({ breeds: [], stables: [], tracks: [], owners: [], trainers: [], jockeys: [] });
  const [notice, setNotice] = useState(null);
  const [selectedHorseId, setSelectedHorseId] = useState(null);
  const [selectedRaceId, setSelectedRaceId] = useState(null);

  const showError = (err) => setNotice({ type: 'error', text: err.message || String(err) });
  const showSuccess = (text) => setNotice({ type: 'success', text });

  const loadRefs = async () => {
    try {
      setRefs(await apiRequest('/api/refs'));
    } catch (e) {
      showError(e);
    }
  };

  useEffect(() => { loadRefs(); }, []);

  const navTo = (target) => {
    setNotice(null);
    setSelectedHorseId(null);
    setSelectedRaceId(null);
    setPage(target);
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">ИС <span>ИППОДРОМ</span></div>
        <button className={`nav-btn ${page === 'dashboard' ? 'active' : ''}`} onClick={() => navTo('dashboard')}>Главная панель</button>
        <button className={`nav-btn ${page === 'horses' ? 'active' : ''}`} onClick={() => navTo('horses')}>Лошади и ветосмотры</button>
        <button className={`nav-btn ${page === 'facilities' ? 'active' : ''}`} onClick={() => navTo('facilities')}>Конюшни и дорожки</button>
        <button className={`nav-btn ${page === 'trainings' ? 'active' : ''}`} onClick={() => navTo('trainings')}>Расписание тренировок</button>
        <button className={`nav-btn ${page === 'races' ? 'active' : ''}`} onClick={() => navTo('races')}>Заезды и протоколы</button>
        <button className={`nav-btn ${page === 'analytics' ? 'active' : ''}`} onClick={() => navTo('analytics')}>Рейтинг и участники</button>
      </aside>

      <main className="main">
        {notice && (
          <div className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            <span>{notice.text}</span>
            <button className="btn btn-sm btn-secondary" onClick={() => setNotice(null)}>Закрыть</button>
          </div>
        )}

        {page === 'dashboard' && <DashboardPage onOpenRace={(id) => { setSelectedRaceId(id); setPage('races'); }} onOpenHorse={(id) => { setSelectedHorseId(id); setPage('horses'); }} showError={showError} />}
        {page === 'horses' && !selectedHorseId && <HorsesPage refs={refs} onOpenHorse={setSelectedHorseId} showError={showError} showSuccess={showSuccess} />}
        {page === 'horses' && selectedHorseId && <HorseDetailsPage horseId={selectedHorseId} onBack={() => setSelectedHorseId(null)} showError={showError} showSuccess={showSuccess} />}
        {page === 'facilities' && <FacilitiesPage refs={refs} showError={showError} />}
        {page === 'trainings' && <TrainingsPage refs={refs} showError={showError} showSuccess={showSuccess} />}
        {page === 'races' && !selectedRaceId && <RacesPage refs={refs} onOpenRace={setSelectedRaceId} showError={showError} showSuccess={showSuccess} />}
        {page === 'races' && selectedRaceId && <RaceProtocolPage raceId={selectedRaceId} refs={refs} onBack={() => setSelectedRaceId(null)} onUpdated={loadRefs} showError={showError} showSuccess={showSuccess} />}
        {page === 'analytics' && <AnalyticsPage onUpdated={loadRefs} showError={showError} showSuccess={showSuccess} />}
      </main>
    </div>
  );
}

function DashboardPage({ onOpenRace, onOpenHorse, showError }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    apiRequest('/api/dashboard').then(setData).catch(showError);
  }, []);
  if (!data) return <div className="panel">Загрузка сводки...</div>;

  return (
    <div>
      <h1 className="page-title">Главная панель диспетчера</h1>
      <div className="cards-grid">
        <div className="stat-card"><div className="stat-label">Активных лошадей</div><div className="stat-value">{data.activeHorses}</div></div>
        <div className="stat-card"><div className="stat-label">Свободных стойловых мест</div><div className="stat-value">{data.freePlaces} / {data.totalCapacity}</div></div>
        <div className="stat-card"><div className="stat-label">Открытых заездов</div><div className="stat-value">{data.upcomingRaces.length}</div></div>
        <div className="stat-card"><div className="stat-label">Без действующего допуска</div><div className="stat-value">{data.vetAlerts.length}</div></div>
      </div>

      <div className="panel">
        <h3>Ближайшие заезды</h3>
        <table>
          <thead><tr><th>Название</th><th>Дата</th><th>Время</th><th>Дистанция</th><th>Фонд</th><th>Статус</th><th></th></tr></thead>
          <tbody>
            {data.upcomingRaces.map(r => (
              <tr key={r.race_id}>
                <td>{r.race_title}</td><td>{r.race_date}</td><td>{r.start_time}</td><td>{r.distance_meters} м</td>
                <td>{Number(r.prize_fund).toLocaleString('ru-RU')} р.</td>
                <td><span className="badge badge-info">{r.race_status}</span></td>
                <td><button className="btn btn-sm btn-primary" onClick={() => onOpenRace(r.race_id)}>Протокол</button></td>
              </tr>
            ))}
            {data.upcomingRaces.length === 0 && <tr><td colSpan="7">Нет предстоящих заездов</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h3>Лошади без действующего ветеринарного допуска</h3>
        <table>
          <thead><tr><th>Кличка</th><th>Конюшня</th><th>Срок справки</th><th>Заключение</th><th></th></tr></thead>
          <tbody>
            {data.vetAlerts.map(a => (
              <tr key={a.horse_id}>
                <td>{a.horse_name}</td><td>{a.stable_code}</td><td>{a.valid_until || 'Нет осмотра'}</td>
                <td><span className="badge badge-err">{a.conclusion || 'Не допущена'}</span></td>
                <td><button className="btn btn-sm btn-secondary" onClick={() => onOpenHorse(a.horse_id)}>Оформить осмотр</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function HorsesPage({ refs, onOpenHorse, showError, showSuccess }) {
  const [horses, setHorses] = useState([]);
  const [search, setSearch] = useState('');
  const [breedId, setBreedId] = useState('');
  const [admitted, setAdmitted] = useState('');
  const [form, setForm] = useState({
    horse_name: '', microchip_num: '', birth_year: 2021, gender: 'Жеребец',
    breed_id: '', owner_id: '', trainer_id: '', stable_id: ''
  });

  const load = async () => {
    try {
      const qs = new URLSearchParams({ search, breedId, admitted }).toString();
      setHorses(await apiRequest(`/api/horses?${qs}`));
    } catch (e) { showError(e); }
  };

  useEffect(() => { load(); }, [search, breedId, admitted]);
  useEffect(() => {
    setForm(f => ({
      ...f,
      breed_id: f.breed_id || refs.breeds[0]?.breed_id || '',
      owner_id: f.owner_id || refs.owners[0]?.person_id || '',
      trainer_id: f.trainer_id || refs.trainers[0]?.person_id || '',
      stable_id: f.stable_id || refs.stables[0]?.stable_id || '',
    }));
  }, [refs]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/horses', { method: 'POST', body: JSON.stringify(form) });
      showSuccess(`Лошадь «${form.horse_name}» добавлена в базу`);
      setForm({ ...form, horse_name: '', microchip_num: '' });
      load();
    } catch (err) { showError(err); }
  };

  return (
    <div>
      <h1 className="page-title">Реестр лошадей и ветеринарных допусков</h1>
      <div className="panel">
        <h3>Фильтрация</h3>
        <div className="form-grid">
          <div className="field"><label>Кличка</label><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск по кличке..." /></div>
          <div className="field"><label>Порода</label>
            <select value={breedId} onChange={e => setBreedId(e.target.value)}>
              <option value="">Все породы</option>
              {refs.breeds.map(b => <option key={b.breed_id} value={b.breed_id}>{b.breed_name}</option>)}
            </select>
          </div>
          <div className="field"><label>Ветосмотр</label>
            <select value={admitted} onChange={e => setAdmitted(e.target.value)}>
              <option value="">Любой статус</option>
              <option value="true">Допущена</option>
              <option value="false">Нет допуска</option>
            </select>
          </div>
        </div>
      </div>

      <div className="panel">
        <h3>Добавить новую лошадь (проверка вместимости конюшни триггером)</h3>
        <form className="form-grid" onSubmit={handleAdd}>
          <div className="field"><label>Кличка</label><input required value={form.horse_name} onChange={e => setForm({ ...form, horse_name: e.target.value })} /></div>
          <div className="field"><label>№ микрочипа</label><input required value={form.microchip_num} onChange={e => setForm({ ...form, microchip_num: e.target.value })} /></div>
          <div className="field"><label>Год рождения</label><input type="number" required value={form.birth_year} onChange={e => setForm({ ...form, birth_year: e.target.value })} /></div>
          <div className="field"><label>Пол</label>
            <select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
              <option>Жеребец</option><option>Кобыла</option><option>Мерин</option>
            </select>
          </div>
          <div className="field"><label>Порода</label>
            <select value={form.breed_id} onChange={e => setForm({ ...form, breed_id: e.target.value })}>
              {refs.breeds.map(b => <option key={b.breed_id} value={b.breed_id}>{b.breed_name}</option>)}
            </select>
          </div>
          <div className="field"><label>Владелец</label>
            <select value={form.owner_id} onChange={e => setForm({ ...form, owner_id: e.target.value })}>
              {refs.owners.map(o => <option key={o.person_id} value={o.person_id}>{o.full_name}</option>)}
            </select>
          </div>
          <div className="field"><label>Тренер</label>
            <select value={form.trainer_id} onChange={e => setForm({ ...form, trainer_id: e.target.value })}>
              {refs.trainers.map(t => <option key={t.person_id} value={t.person_id}>{t.full_name}</option>)}
            </select>
          </div>
          <div className="field"><label>Конюшня</label>
            <select value={form.stable_id} onChange={e => setForm({ ...form, stable_id: e.target.value })}>
              {refs.stables.map(s => <option key={s.stable_id} value={s.stable_id}>{s.stable_code} ({s.status})</option>)}
            </select>
          </div>
          <button className="btn btn-primary" type="submit">+ Добавить лошадь</button>
        </form>
      </div>

      <div className="panel">
        <table>
          <thead><tr><th>Кличка</th><th>Микрочип</th><th>Порода</th><th>Конюшня</th><th>Тренер</th><th>Ветосмотр</th><th></th></tr></thead>
          <tbody>
            {horses.map(h => (
              <tr key={h.horse_id}>
                <td><b>{h.horse_name}</b> ({h.birth_year})</td>
                <td>{h.microchip_num}</td><td>{h.breed_name}</td><td>{h.stable_code}</td><td>{h.trainer_name}</td>
                <td>{h.has_valid_vet ? <span className="badge badge-ok">Допущена до {h.vet_valid_until}</span> : <span className="badge badge-err">Нет допуска</span>}</td>
                <td><button className="btn btn-sm btn-secondary" onClick={() => onOpenHorse(h.horse_id)}>Карточка</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function HorseDetailsPage({ horseId, onBack, showError, showSuccess }) {
  const [horse, setHorse] = useState(null);
  const today = new Date().toISOString().slice(0, 10);
  const [vet, setVet] = useState({ check_date: today, valid_until: today, is_admitted: true, conclusion: 'Клинически здоров, допущен' });

  const load = () => apiRequest(`/api/horses/${horseId}`).then(setHorse).catch(showError);
  useEffect(() => { load(); }, [horseId]);

  const addVet = async (e) => {
    e.preventDefault();
    try {
      await apiRequest(`/api/horses/${horseId}/vet-checks`, { method: 'POST', body: JSON.stringify(vet) });
      showSuccess('Акт ветеринарного осмотра сохранен');
      load();
    } catch (err) { showError(err); }
  };

  if (!horse) return <div className="panel">Загрузка карточки...</div>;
  return (
    <div>
      <button className="btn btn-secondary" style={{ marginBottom: 14 }} onClick={onBack}>← Назад к реестру</button>
      <div className="panel">
        <h3>Карточка лошади: {horse.horse_name}</h3>
        <p>Микрочип: <b>{horse.microchip_num}</b> | Порода: <b>{horse.breed_name}</b> | Пол: <b>{horse.gender}</b> | Год: <b>{horse.birth_year}</b></p>
        <p style={{ marginTop: 6 }}>Конюшня: <b>{horse.stable_code}</b> | Владелец: <b>{horse.owner_name}</b> | Тренер: <b>{horse.trainer_name}</b></p>
      </div>

      <div className="panel">
        <h3>Внести новый акт ветеринарного осмотра</h3>
        <form className="form-grid" onSubmit={addVet}>
          <div className="field"><label>Дата осмотра</label><input type="date" required value={vet.check_date} onChange={e => setVet({ ...vet, check_date: e.target.value })} /></div>
          <div className="field"><label>Действует до</label><input type="date" required value={vet.valid_until} onChange={e => setVet({ ...vet, valid_until: e.target.value })} /></div>
          <div className="field"><label>Допуск к стартам</label>
            <select value={String(vet.is_admitted)} onChange={e => setVet({ ...vet, is_admitted: e.target.value === 'true' })}>
              <option value="true">Допущена</option><option value="false">Медотвод (не допущена)</option>
            </select>
          </div>
          <div className="field"><label>Заключение</label><input required value={vet.conclusion} onChange={e => setVet({ ...vet, conclusion: e.target.value })} /></div>
          <button className="btn btn-primary" type="submit">Сохранить осмотр</button>
        </form>
      </div>

      <div className="panel">
        <h3>История ветеринарных осмотров</h3>
        <table>
          <thead><tr><th>Дата осмотра</th><th>Действует до</th><th>Статус</th><th>Заключение</th></tr></thead>
          <tbody>
            {horse.vet_checks.map(v => (
              <tr key={v.check_id}>
                <td>{v.check_date}</td><td>{v.valid_until}</td>
                <td>{v.is_admitted ? <span className="badge badge-ok">Допуск</span> : <span className="badge badge-err">Отказ</span>}</td>
                <td>{v.conclusion}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FacilitiesPage({ refs, showError }) {
  const [stables, setStables] = useState([]);
  useEffect(() => { apiRequest('/api/stables').then(setStables).catch(showError); }, []);

  return (
    <div>
      <h1 className="page-title">Конюшни и дорожки ипподрома</h1>
      <div className="panel">
        <h3>Заполненность конюшенного фонда (представление v_stable_occupancy)</h3>
        <table>
          <thead><tr><th>Конюшня</th><th>Статус</th><th>Занято</th><th>Свободно</th><th>Вместимость</th><th>Заполнение (%)</th></tr></thead>
          <tbody>
            {stables.map(s => (
              <tr key={s.stable_id}>
                <td><b>{s.stable_code}</b></td>
                <td><span className={`badge ${s.status === 'Работает' ? 'badge-ok' : 'badge-err'}`}>{s.status}</span></td>
                <td>{s.occupied_count}</td><td>{s.free_places}</td><td>{s.capacity}</td>
                <td>
                  <div className="progress-wrap"><div className={`progress-fill ${Number(s.occupancy_percent) >= 100 ? 'full' : ''}`} style={{ width: `${Math.min(100, Number(s.occupancy_percent))}%` }} /></div>
                  {s.occupancy_percent}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h3>Дорожки ипподрома</h3>
        <table>
          <thead><tr><th>Название</th><th>Тип покрытия</th><th>Длина круга</th></tr></thead>
          <tbody>
            {refs.tracks.map(t => (
              <tr key={t.track_id}><td><b>{t.track_name}</b></td><td>{t.surface_type}</td><td>{t.length_meters} м</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TrainingsPage({ refs, showError, showSuccess }) {
  const [slots, setSlots] = useState([]);
  const [horses, setHorses] = useState([]);
  const [filterDate, setFilterDate] = useState('');
  const [form, setForm] = useState({ horse_id: '', jockey_id: '', track_id: '', start_time: '', duration_min: 30 });

  const load = () => apiRequest(`/api/trainings?date=${filterDate}`).then(setSlots).catch(showError);
  useEffect(() => { load(); }, [filterDate]);
  useEffect(() => {
    apiRequest('/api/horses').then(hs => {
      setHorses(hs);
      setForm(f => ({
        ...f,
        horse_id: f.horse_id || hs[0]?.horse_id || '',
        jockey_id: f.jockey_id || refs.jockeys[0]?.person_id || '',
        track_id: f.track_id || refs.tracks[0]?.track_id || '',
      }));
    }).catch(showError);
  }, [refs]);

  const addSlot = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/trainings', { method: 'POST', body: JSON.stringify(form) });
      showSuccess('Тренировочный слот забронирован');
      load();
    } catch (err) { showError(err); }
  };

  return (
    <div>
      <h1 className="page-title">Расписание тренировок</h1>
      <div className="panel">
        <h3>Забронировать тренировку (с проверкой наложений времени)</h3>
        <form className="form-grid" onSubmit={addSlot}>
          <div className="field"><label>Лошадь</label>
            <select value={form.horse_id} onChange={e => setForm({ ...form, horse_id: e.target.value })}>
              {horses.map(h => <option key={h.horse_id} value={h.horse_id}>{h.horse_name}</option>)}
            </select>
          </div>
          <div className="field"><label>Жокей</label>
            <select value={form.jockey_id} onChange={e => setForm({ ...form, jockey_id: e.target.value })}>
              {refs.jockeys.map(j => <option key={j.person_id} value={j.person_id}>{j.full_name}</option>)}
            </select>
          </div>
          <div className="field"><label>Дорожка</label>
            <select value={form.track_id} onChange={e => setForm({ ...form, track_id: e.target.value })}>
              {refs.tracks.map(t => <option key={t.track_id} value={t.track_id}>{t.track_name}</option>)}
            </select>
          </div>
          <div className="field"><label>Дата и время начала</label><input type="datetime-local" required value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} /></div>
          <div className="field"><label>Длительность (мин)</label><input type="number" min="15" max="120" required value={form.duration_min} onChange={e => setForm({ ...form, duration_min: e.target.value })} /></div>
          <button className="btn btn-primary" type="submit">+ Забронировать</button>
        </form>
      </div>

      <div className="panel">
        <div className="row-actions" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>График занятий</h3>
          <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} />
          {filterDate && <button className="btn btn-sm btn-secondary" onClick={() => setFilterDate('')}>Сбросить дату</button>}
        </div>
        <table>
          <thead><tr><th>Начало</th><th>Длительность</th><th>Дорожка</th><th>Лошадь</th><th>Жокей</th></tr></thead>
          <tbody>
            {slots.map(s => (
              <tr key={s.slot_id}><td>{s.start_time}</td><td>{s.duration_min} мин</td><td>{s.track_name}</td><td><b>{s.horse_name}</b></td><td>{s.jockey_name}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RacesPage({ refs, onOpenRace, showError, showSuccess }) {
  const [races, setRaces] = useState([]);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ track_id: '', race_title: '', race_date: today, start_time: '15:00', distance_meters: 1600, prize_fund: 150000 });

  const load = () => apiRequest('/api/races').then(setRaces).catch(showError);
  useEffect(() => { load(); }, []);
  useEffect(() => { setForm(f => ({ ...f, track_id: f.track_id || refs.tracks[0]?.track_id || '' })); }, [refs]);

  const addRace = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/races', { method: 'POST', body: JSON.stringify(form) });
      showSuccess('Новый заезд создан');
      setForm({ ...form, race_title: '' });
      load();
    } catch (err) { showError(err); }
  };

  return (
    <div>
      <h1 className="page-title">Заезды и соревновательные протоколы</h1>
      <div className="panel">
        <h3>Создать заезд</h3>
        <form className="form-grid" onSubmit={addRace}>
          <div className="field"><label>Название заезда</label><input required value={form.race_title} onChange={e => setForm({ ...form, race_title: e.target.value })} placeholder="Например: Осенний приз" /></div>
          <div className="field"><label>Дорожка</label>
            <select value={form.track_id} onChange={e => setForm({ ...form, track_id: e.target.value })}>
              {refs.tracks.map(t => <option key={t.track_id} value={t.track_id}>{t.track_name}</option>)}
            </select>
          </div>
          <div className="field"><label>Дата</label><input type="date" required value={form.race_date} onChange={e => setForm({ ...form, race_date: e.target.value })} /></div>
          <div className="field"><label>Время старта</label><input type="time" required value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} /></div>
          <div className="field"><label>Дистанция (м)</label><input type="number" min="800" required value={form.distance_meters} onChange={e => setForm({ ...form, distance_meters: e.target.value })} /></div>
          <div className="field"><label>Призовой фонд (р.)</label><input type="number" min="0" required value={form.prize_fund} onChange={e => setForm({ ...form, prize_fund: e.target.value })} /></div>
          <button className="btn btn-primary" type="submit">+ Создать заезд</button>
        </form>
      </div>

      <div className="panel">
        <table>
          <thead><tr><th>Название</th><th>Дата и время</th><th>Дорожка</th><th>Дистанция</th><th>Призовой фонд</th><th>Заявок</th><th>Статус</th><th></th></tr></thead>
          <tbody>
            {races.map(r => (
              <tr key={r.race_id}>
                <td><b>{r.race_title}</b></td><td>{r.race_date} {r.start_time}</td><td>{r.track_name}</td>
                <td>{r.distance_meters} м</td><td>{Number(r.prize_fund).toLocaleString('ru-RU')} р.</td><td>{r.entries_count}</td>
                <td><span className={`badge ${r.race_status === 'Завершен' ? 'badge-ok' : 'badge-info'}`}>{r.race_status}</span></td>
                <td><button className="btn btn-sm btn-primary" onClick={() => onOpenRace(r.race_id)}>Открыть протокол</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RaceProtocolPage({ raceId, refs, onBack, onUpdated, showError, showSuccess }) {
  const [protocol, setProtocol] = useState(null);
  const [horses, setHorses] = useState([]);
  const [entryForm, setEntryForm] = useState({ horse_id: '', jockey_id: '', starting_box: 1, load_weight_kg: 58 });
  const [results, setResults] = useState({});

  const load = async () => {
    try {
      const data = await apiRequest(`/api/races/${raceId}/protocol`);
      setProtocol(data);
      const map = {};
      data.entries.forEach((en, idx) => {
        map[en.entry_id] = {
          entry_id: en.entry_id,
          finish_place: en.finish_place || idx + 1,
          finish_time_sec: en.finish_time_sec || (98 + idx * 0.8).toFixed(2),
          entry_status: en.entry_status === 'Заявлена' ? 'Финишировала' : en.entry_status,
        };
      });
      setResults(map);
    } catch (e) { showError(e); }
  };

  useEffect(() => { load(); }, [raceId]);
  useEffect(() => {
    apiRequest('/api/horses').then(hs => {
      setHorses(hs);
      setEntryForm(f => ({
        ...f,
        horse_id: f.horse_id || hs[0]?.horse_id || '',
        jockey_id: f.jockey_id || refs.jockeys[0]?.person_id || '',
      }));
    }).catch(showError);
  }, [refs]);

  const addEntry = async (e) => {
    e.preventDefault();
    try {
      await apiRequest(`/api/races/${raceId}/entries`, { method: 'POST', body: JSON.stringify(entryForm) });
      showSuccess('Участник зарегистрирован в стартовый лист');
      load();
    } catch (err) { showError(err); }
  };

  const closeProtocol = async () => {
    try {
      const payload = Object.values(results);
      await apiRequest(`/api/races/${raceId}/close`, { method: 'POST', body: JSON.stringify({ results: payload }) });
      showSuccess('Протокол заезда закрыт, призовые выплаты и рейтинг жокеев пересчитаны (sp_close_race)');
      load();
      onUpdated();
    } catch (err) { showError(err); }
  };

  if (!protocol) return <div className="panel">Загрузка протокола...</div>;
  const { race, entries } = protocol;
  const isClosed = race.race_status === 'Завершен';

  return (
    <div>
      <button className="btn btn-secondary" style={{ marginBottom: 14 }} onClick={onBack}>← Назад к заездам</button>
      <div className="panel">
        <div className="row-actions" style={{ justifyContent: 'space-between' }}>
          <div>
            <h3>{race.race_title} ({race.distance_meters} м)</h3>
            <p>Дата: <b>{race.race_date} {race.start_time}</b> | Дорожка: <b>{race.track_name}</b> | Фонд: <b>{Number(race.prize_fund).toLocaleString('ru-RU')} руб.</b></p>
          </div>
          <span className={`badge ${isClosed ? 'badge-ok' : 'badge-info'}`}>{race.race_status}</span>
        </div>
      </div>

      {!isClosed && (
        <div className="panel">
          <h3>Регистрация заявки на заезд (работает триггер проверки ветосмотра)</h3>
          <form className="form-grid" onSubmit={addEntry}>
            <div className="field"><label>Лошадь</label>
              <select value={entryForm.horse_id} onChange={e => setEntryForm({ ...entryForm, horse_id: e.target.value })}>
                {horses.map(h => <option key={h.horse_id} value={h.horse_id}>{h.horse_name} ({h.has_valid_vet ? 'Допуск OK' : 'НЕТ ДОПУСКА'})</option>)}
              </select>
            </div>
            <div className="field"><label>Жокей</label>
              <select value={entryForm.jockey_id} onChange={e => setEntryForm({ ...entryForm, jockey_id: e.target.value })}>
                {refs.jockeys.map(j => <option key={j.person_id} value={j.person_id}>{j.full_name}</option>)}
              </select>
            </div>
            <div className="field"><label>Стартовый бокс (1–16)</label><input type="number" min="1" max="16" required value={entryForm.starting_box} onChange={e => setEntryForm({ ...entryForm, starting_box: e.target.value })} /></div>
            <div className="field"><label>Вес нагрузки (кг)</label><input type="number" step="0.5" min="45" max="85" required value={entryForm.load_weight_kg} onChange={e => setEntryForm({ ...entryForm, load_weight_kg: e.target.value })} /></div>
            <button className="btn btn-primary" type="submit">+ Заявить в заезд</button>
          </form>
        </div>
      )}

      <div className="panel">
        <div className="row-actions" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>{isClosed ? 'Итоговый протокол заезда' : 'Стартовый лист и ввод финишных результатов'}</h3>
          {!isClosed && entries.length > 0 && (
            <button className="btn btn-warn" onClick={closeProtocol}>Закрыть протокол и рассчитать призовые</button>
          )}
        </div>
        <table>
          <thead><tr><th>Бокс</th><th>Лошадь</th><th>Порода</th><th>Жокей</th><th>Вес</th><th>Место</th><th>Время, сек</th><th>Статус</th><th>Выигрыш</th></tr></thead>
          <tbody>
            {entries.map(en => (
              <tr key={en.entry_id}>
                <td><b>{en.starting_box}</b></td><td>{en.horse_name}</td><td>{en.breed_name}</td><td>{en.jockey_name}</td><td>{en.load_weight_kg}</td>
                <td>
                  {isClosed ? (en.finish_place || '-') : (
                    <input type="number" min="1" style={{ width: 60 }} value={results[en.entry_id]?.finish_place || ''}
                      onChange={e => setResults({ ...results, [en.entry_id]: { ...results[en.entry_id], finish_place: e.target.value } })} />
                  )}
                </td>
                <td>
                  {isClosed ? (en.finish_time_sec || '-') : (
                    <input type="number" step="0.01" style={{ width: 80 }} value={results[en.entry_id]?.finish_time_sec || ''}
                      onChange={e => setResults({ ...results, [en.entry_id]: { ...results[en.entry_id], finish_time_sec: e.target.value } })} />
                  )}
                </td>
                <td>
                  {isClosed ? en.entry_status : (
                    <select value={results[en.entry_id]?.entry_status || 'Финишировала'}
                      onChange={e => setResults({ ...results, [en.entry_id]: { ...results[en.entry_id], entry_status: e.target.value } })}>
                      <option>Финишировала</option><option>Сошла</option><option>Дисквалифицирована</option>
                    </select>
                  )}
                </td>
                <td><b>{Number(en.prize_won).toLocaleString('ru-RU')} р.</b></td>
              </tr>
            ))}
            {entries.length === 0 && <tr><td colSpan="9">Заявок пока нет</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AnalyticsPage({ onUpdated, showError, showSuccess }) {
  const [stats, setStats] = useState([]);
  const [form, setForm] = useState({
    full_name: '', birth_date: '1997-01-15', phone: '', person_type: 'jockey',
    license_num: '', weight_kg: 55, category: 'Первая', experience_years: 5, tax_id: ''
  });

  const load = () => apiRequest('/api/analytics/jockeys').then(setStats).catch(showError);
  useEffect(() => { load(); }, []);

  const addPerson = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/persons', { method: 'POST', body: JSON.stringify(form) });
      showSuccess(`Участник «${form.full_name}» добавлен`);
      setForm({ ...form, full_name: '', phone: '', license_num: '', tax_id: '' });
      load();
      onUpdated();
    } catch (err) { showError(err); }
  };

  return (
    <div>
      <h1 className="page-title">Рейтинг жокеев и реестр участников</h1>
      <div className="panel">
        <h3>Статистика выступлений жокеев (представление v_jockey_stats)</h3>
        <table>
          <thead><tr><th>ФИО жокея</th><th>Лицензия</th><th>Вес, кг</th><th>Стартов</th><th>Побед (1 м.)</th><th>Призовых (2–3 м.)</th><th>Рейтинг</th><th>Выиграно</th></tr></thead>
          <tbody>
            {stats.map(j => (
              <tr key={j.person_id}>
                <td><b>{j.full_name}</b></td><td>{j.license_num}</td><td>{j.weight_kg}</td>
                <td>{j.total_starts}</td><td>{j.wins_first}</td><td>{j.podiums_2_3}</td>
                <td><span className="badge badge-info">{j.rating}</span></td>
                <td><b>{Number(j.total_prize_won).toLocaleString('ru-RU')} р.</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h3>Добавить нового участника (иерархия person → подтип)</h3>
        <form className="form-grid" onSubmit={addPerson}>
          <div className="field"><label>Роль</label>
            <select value={form.person_type} onChange={e => setForm({ ...form, person_type: e.target.value })}>
              <option value="jockey">Жокей</option><option value="trainer">Тренер</option><option value="owner">Владелец</option>
            </select>
          </div>
          <div className="field"><label>ФИО</label><input required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></div>
          <div className="field"><label>Дата рождения</label><input type="date" required value={form.birth_date} onChange={e => setForm({ ...form, birth_date: e.target.value })} /></div>
          <div className="field"><label>Телефон</label><input required placeholder="+7-900-000-00-00" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>

          {form.person_type === 'jockey' && <>
            <div className="field"><label>№ лицензии</label><input required value={form.license_num} onChange={e => setForm({ ...form, license_num: e.target.value })} /></div>
            <div className="field"><label>Вес (кг)</label><input type="number" step="0.5" min="42" max="90" required value={form.weight_kg} onChange={e => setForm({ ...form, weight_kg: e.target.value })} /></div>
          </>}
          {form.person_type === 'trainer' && <>
            <div className="field"><label>Категория</label><input required value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} /></div>
            <div className="field"><label>Стаж (лет)</label><input type="number" min="0" required value={form.experience_years} onChange={e => setForm({ ...form, experience_years: e.target.value })} /></div>
          </>}
          {form.person_type === 'owner' && (
            <div className="field"><label>ИНН / Реквизиты</label><input required value={form.tax_id} onChange={e => setForm({ ...form, tax_id: e.target.value })} /></div>
          )}
          <button className="btn btn-primary" type="submit">+ Добавить участника</button>
        </form>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);