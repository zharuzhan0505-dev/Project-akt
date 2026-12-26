// CHEMBASE: интерактивті функциялар
const menuButton = document.querySelector('.menu-btn');
const nav = document.querySelector('.nav');
if (menuButton && nav) menuButton.addEventListener('click', () => nav.classList.toggle('open'));

// Supabase REST: сауалнама мен іздеу оқиғаларын ортақ серверлік базаға жібереді.
const dbConfig = window.HIMBAZA_CONFIG || {};
const dbReady = /^https:\/\/.+\.supabase\.co$/.test(dbConfig.SUPABASE_URL || '') &&
  (dbConfig.SUPABASE_ANON_KEY || '').length > 20 && !String(dbConfig.SUPABASE_URL).includes('YOUR-PROJECT');
async function dbRequest(path, options = {}) {
  if (!dbReady) throw new Error('Серверлік база әлі бапталмаған. config.js файлына Supabase URL және anon key енгізіңіз.');
  const response = await fetch(`${dbConfig.SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: dbConfig.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${dbConfig.SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Сервер қатесі (${response.status}). ${detail.slice(0, 180)}`);
  }
  if (response.status === 204 || options.method === 'POST') return null;
  return response.json();
}

const searchBtn = document.getElementById('searchBtn');
if (searchBtn) {
  const select = document.getElementById('compoundSelect');
  const status = document.getElementById('apiStatus');
  const result = document.getElementById('compoundResult');
  const safeNames = new Set(['Water', 'Glucose', 'Sodium chloride', 'Citric acid', 'Sucrose', 'Sodium bicarbonate', 'Calcium carbonate', 'Carbon dioxide', 'Oxygen', 'Nitrogen', 'Acetic acid', 'Urea']);
  searchBtn.addEventListener('click', async () => {
    const name = select.value;
    if (!safeNames.has(name)) return;
    searchBtn.disabled = true;
    searchBtn.textContent = 'Жүктелуде…';
    status.textContent = 'PubChem деректер базасына сұраныс жіберілді…';
    result.classList.add('hidden');
    try {
      const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(name)}/property/MolecularFormula,MolecularWeight/JSON`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Дерек уақытша қолжетімсіз. Кейін қайталап көріңіз.');
      const data = await response.json();
      const item = data?.PropertyTable?.Properties?.[0];
      if (!item) throw new Error('Бұл атау бойынша нәтиже табылмады.');
      const cid = item.CID ?? '—';
      const formula = item.MolecularFormula ?? '—';
      const mass = item.MolecularWeight ?? '—';
      result.innerHTML = `<div class="result-item"><span>PUBCHEM CID</span><b>${cid}</b></div><div class="result-item"><span>МОЛЕКУЛАЛЫҚ ФОРМУЛА</span><b>${formula}</b></div><div class="result-item"><span>МОЛЕКУЛАЛЫҚ МАССА</span><b>${mass} г/моль</b></div>`;
      result.classList.remove('hidden');
      status.textContent = 'Дерек сәтті алынды. Нәтижені PubChem жазбасымен салыстырып тексеріңіз.';
      try {
        await dbRequest('chemical_searches', { method: 'POST', body: JSON.stringify({
          compound_name: name, cid: Number(cid) || null, molecular_formula: String(formula), molecular_weight: Number(mass) || null
        }) });
        status.textContent += ' Іздеу нәтижесі ортақ серверлік базаға жіберілді.';
      } catch (saveError) {
        status.textContent += ' Ескерту: іздеу орындалды, бірақ серверге сақтау мүмкін болмады. ' + saveError.message;
      }
    } catch (error) {
      status.textContent = error.message + ' Интернет байланысын және PubChem қызметін тексеріңіз.';
    } finally {
      searchBtn.disabled = false;
      searchBtn.textContent = 'PubChem-нен іздеу ↗';
    }
  });
}

const surveyForm = document.getElementById('surveyForm');
if (surveyForm) {
  const output = document.getElementById('surveyResult');
  const key = 'himbaza_survey_submitted';
  const submitButton = surveyForm.querySelector('button[type="submit"]');
  const summary = document.getElementById('surveySummary');
  async function loadSurveySummary() {
    if (!summary) return;
    try {
      const rows = await dbRequest('survey_summary?select=choice,votes&order=choice.asc');
      if (!rows.length) { summary.textContent = 'Әзірге дауыс жоқ. Бірінші болып дауыс беріңіз!'; return; }
      summary.innerHTML = '<b>Барлық келушілердің ортақ нәтижесі:</b><ul>' + rows.map(r => `<li>${String(r.choice)} — ${Number(r.votes)} дауыс</li>`).join('') + '</ul>';
    } catch (e) { summary.textContent = 'Ортақ статистиканы көру үшін сервер баптауларын тексеріңіз.'; }
  }
  if (localStorage.getItem(key)) {
    output.textContent = 'Бұл браузерден сауалнамаға жауап жіберілген. Рақмет!';
    if (submitButton) submitButton.disabled = true;
  }
  surveyForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const choice = new FormData(surveyForm).get('vote');
    if (!choice || submitButton?.disabled) return;
    if (submitButton) { submitButton.disabled = true; submitButton.textContent = 'Серверге жіберілуде…'; }
    try {
      await dbRequest('survey_votes', { method: 'POST', body: JSON.stringify({ choice }) });
      localStorage.setItem(key, '1');
      output.textContent = `Рақмет! «${choice}» жауабы ортақ серверлік базаға сәтті сақталды.`;
      await loadSurveySummary();
    } catch (error) {
      output.textContent = 'Жауап серверге жіберілмеді. Интернет пен Supabase баптауын тексеріңіз. ' + error.message;
      if (submitButton) { submitButton.disabled = false; submitButton.textContent = 'Қайта жіберу'; }
    }
  });
  loadSurveySummary();
}

const saveButton = document.getElementById('saveChecks');
if (saveButton) {
  saveButton.addEventListener('click', () => {
    const rows = [...document.querySelectorAll('.table-wrap table tbody tr')].slice(0,4);
    const csv = [['№','Функция','Күтілетін нәтиже','Нақты нәтиже','Күйі'], ...rows.map((row,i) => {
      const cells = row.querySelectorAll('td');
      return [i+1, cells[1].textContent.trim(), cells[2].textContent.trim(), cells[3].querySelector('input')?.value || '', cells[4].querySelector('select')?.value || ''];
    })].map(row => row.map(v => `"${String(v).replaceAll('"','""')}"`).join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], {type:'text/csv;charset=utf-8;'});
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'chembase-tekseru-kestesi.csv';
    link.click();
    URL.revokeObjectURL(link.href);
    const msg = document.getElementById('saveStatus');
    if (msg) msg.textContent = 'Тексеру кестесі CSV файл ретінде жүктелді.';
  });
}


// Зат мөлшерін есептеу: n = m / M
const moleButton = document.getElementById('calcMoles');
if (moleButton) {
  moleButton.addEventListener('click', () => {
    const mass = Number(document.getElementById('massInput').value);
    const molarMass = Number(document.getElementById('molarInput').value);
    const output = document.getElementById('moleResult');
    if (!(mass > 0) || !(molarMass > 0)) {
      output.textContent = 'Екі мән де нөлден үлкен сан болуы керек.';
      output.classList.add('error');
      return;
    }
    const amount = mass / molarMass;
    output.textContent = `Зат мөлшері: ${amount.toLocaleString('kk-KZ', {maximumFractionDigits: 5})} моль`;
    output.classList.remove('error');
  });
}
