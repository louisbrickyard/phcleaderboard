const leaderboardBody = document.getElementById('leaderboard-body');
const lastUpdated = document.getElementById('last-updated');
const searchInput = document.getElementById('search-input');
const exportBtn = document.getElementById('export-btn');
const fileInput = document.getElementById('file-input');
const onlineUrl = document.getElementById('online-url');
const loadUrlBtn = document.getElementById('load-url-btn');
const accountBtn = document.getElementById('account-btn');
const authPanel = document.getElementById('auth-panel');
const loginUsername = document.getElementById('login-username');
const loginPassword = document.getElementById('login-password');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const adminControls = document.getElementById('admin-controls');
const pageLabel = document.getElementById('page-label');
const notesText = document.getElementById('notes-text');

const initialRacers = Array(13).fill('');

let leaderboard = initialRacers.map((name) => ({
  name,
  rounds: [0, 0, 0, 0, 0, 0],
  total: 0,
  rank: 0,
}));

const savedStateKey = 'phc-leaderboard-state';
const savedSourceLabel = document.getElementById('saved-source');

function updateLastUpdated() {
  const now = new Date();
  lastUpdated.textContent = `Last updated: ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
}

function computeTotals() {
  leaderboard.forEach((entry) => {
    entry.total = entry.rounds.reduce((sum, value) => sum + Number(value || 0), 0);
  });
}

function sortAndRank() {
  leaderboard.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });

  let currentRank = 1;
  leaderboard.forEach((entry, index) => {
    if (index > 0 && entry.total === leaderboard[index - 1].total) {
      entry.rank = leaderboard[index - 1].rank;
    } else {
      entry.rank = currentRank;
    }
    currentRank += 1;
  });
}

function createRow(entry, index, adminMode) {
  const row = document.createElement('tr');

  const rankCell = document.createElement('td');
  rankCell.textContent = entry.rank;
  row.appendChild(rankCell);

  const nameCell = document.createElement('td');
  if (adminMode) {
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = entry.name;
    nameInput.dataset.rowIndex = index;
    nameInput.dataset.field = 'name';
    nameInput.className = 'name-input';
    nameCell.appendChild(nameInput);
  } else {
    nameCell.textContent = entry.name || 'Unnamed Racer';
  }
  row.appendChild(nameCell);

  entry.rounds.forEach((roundValue, roundIndex) => {
    const valueCell = document.createElement('td');
    if (adminMode) {
      const scoreInput = document.createElement('input');
      scoreInput.type = 'number';
      scoreInput.min = '0';
      scoreInput.max = '999';
      scoreInput.value = roundValue;
      scoreInput.dataset.rowIndex = index;
      scoreInput.dataset.roundIndex = roundIndex;
      scoreInput.className = 'round-input';
      valueCell.appendChild(scoreInput);
    } else {
      valueCell.textContent = roundValue;
    }
    row.appendChild(valueCell);
  });

  const totalCell = document.createElement('td');
  totalCell.textContent = entry.total;
  row.appendChild(totalCell);

  return row;
}

let searchQuery = '';

function renderLeaderboard() {
  computeTotals();
  sortAndRank();
  leaderboardBody.innerHTML = '';

  const filtered = leaderboard.filter((entry) => {
    if (!searchQuery.trim()) return true;
    return String(entry.name || '').toLowerCase().includes(searchQuery.toLowerCase());
  });

  const adminMode = isAdminLoggedIn();
  filtered.forEach((entry, index) => {
    leaderboardBody.appendChild(createRow(entry, index, adminMode));
  });

  updateLastUpdated();
}

function saveBoardState(source = '') {
  const savedState = {
    leaderboard,
    savedAt: new Date().toISOString(),
    source,
  };
  localStorage.setItem(savedStateKey, JSON.stringify(savedState));
  updateSavedSource(source);
}

function loadSavedBoardState() {
  const saved = localStorage.getItem(savedStateKey);
  if (!saved) return false;

  try {
    const state = JSON.parse(saved);
    if (!Array.isArray(state.leaderboard) || state.leaderboard.length === 0) {
      return false;
    }

    leaderboard = state.leaderboard.map((entry) => ({
      name: String(entry.name || '').trim() || 'Unnamed Racer',
      rounds: Array.isArray(entry.rounds)
        ? entry.rounds.map((value) => (Number.isNaN(Number(value)) ? 0 : Number(value)))
        : [0, 0, 0, 0, 0, 0],
      total: Number(entry.total) || 0,
      rank: Number(entry.rank) || 0,
    }));

    updateSavedSource(state.source || 'restored from previous session');
    return true;
  } catch (error) {
    console.warn('Unable to load saved leaderboard state:', error);
    return false;
  }
}

function updateSavedSource(source) {
  if (!savedSourceLabel) return;
  if (!source) {
    savedSourceLabel.textContent = '';
    return;
  }
  const label = source === 'local-upload'
    ? 'Restored from last uploaded file'
    : source === 'online-upload'
    ? 'Restored from last online file'
    : source === 'manual-change'
    ? 'Recent changes saved locally'
    : source;
  savedSourceLabel.textContent = label;
}

function isAdminLoggedIn() {
  return localStorage.getItem(adminSessionKey) === 'true';
}

function showVisitorView() {
  adminControls.classList.add('hidden');
  pageLabel.textContent = 'Visitor View';
  notesText.textContent = 'Visitor view is read-only and shows the latest saved leaderboard data.';
  authPanel.classList.add('hidden');
  accountBtn.classList.remove('hidden');
}

function showAdminView() {
  adminControls.classList.remove('hidden');
  pageLabel.textContent = 'Admin Mode';
  notesText.textContent = 'You are signed in as admin. Upload files and update scores here.';
  authPanel.classList.add('hidden');
  accountBtn.classList.add('hidden');
}

function openLoginPanel() {
  authPanel.classList.remove('hidden');
  loginUsername.focus();
}

function loginAdmin() {
  let savedAdmin = localStorage.getItem(adminCredentialsKey);
  if (!savedAdmin) {
    localStorage.setItem(adminCredentialsKey, JSON.stringify(defaultAdminCredentials));
    savedAdmin = JSON.stringify(defaultAdminCredentials);
  }

  const { username, password } = JSON.parse(savedAdmin);
  if (loginUsername.value.trim() === username && loginPassword.value === password) {
    localStorage.setItem(adminSessionKey, 'true');
    showAdminView();
    renderLeaderboard();
  } else {
    alert('Invalid admin credentials.');
  }
}

function logoutAdmin() {
  localStorage.removeItem(adminSessionKey);
  showVisitorView();
  renderLeaderboard();
}

function updateEntry(event) {
  const target = event.target;
  const rowIndex = Number(target.dataset.rowIndex);
  if (Number.isNaN(rowIndex) || !leaderboard[rowIndex]) return;

  if (target.dataset.field === 'name') {
    leaderboard[rowIndex].name = target.value.trim();
  }

  const roundIndex = Number(target.dataset.roundIndex);
  if (!Number.isNaN(roundIndex) && roundIndex >= 0) {
    leaderboard[rowIndex].rounds[roundIndex] = Number(target.value || 0);
  }

  renderLeaderboard();
  saveBoardState('manual-change');
}


function handleSearchInput(event) {
  searchQuery = event.target.value;
  renderLeaderboard();
}

function exportCsv() {
  const headers = ['Rank', "Racer's Name", 'Round 1', 'Round 2', 'Round 3', 'Round 4', 'Round 5', 'Round 6', 'Total'];
  const rows = [headers.join(',')];

  leaderboard.forEach((entry) => {
    const values = [entry.rank, `"${entry.name.replace(/"/g, '""')}"`, ...entry.rounds, entry.total];
    rows.push(values.join(','));
  });

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'phc-leaderboard.csv';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function normalizeHeader(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[^a-z0-9 ]/g, '');
}

function parseSheetData(rows) {
  if (!rows || rows.length < 2) return [];

  const headers = rows[0].map(normalizeHeader);
  const findIndex = (patterns) => {
    return headers.findIndex((header) => patterns.some((pattern) => header.includes(pattern)));
  };

  const mapping = {
    name: findIndex(['racer', 'name']),
    round1: findIndex(['round 1', 'round1', 'r1']),
    round2: findIndex(['round 2', 'round2', 'r2']),
    round3: findIndex(['round 3', 'round3', 'r3']),
    round4: findIndex(['round 4', 'round4', 'r4']),
    round5: findIndex(['round 5', 'round5', 'r5']),
    round6: findIndex(['round 6', 'round6', 'r6']),
    total: findIndex(['total', 'overall']),
  };

  const results = [];

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];
    if (!row) continue;

    const name = String(row[mapping.name] || row[1] || '').trim();

    const rounds = [
      Number(row[mapping.round1] || 0),
      Number(row[mapping.round2] || 0),
      Number(row[mapping.round3] || 0),
      Number(row[mapping.round4] || 0),
      Number(row[mapping.round5] || 0),
      Number(row[mapping.round6] || 0),
    ].map((value) => (Number.isNaN(value) ? 0 : value));

    const totalFromSheet = Number(row[mapping.total]);
    const calculatedTotal = rounds.reduce((sum, value) => sum + value, 0);
    const total = Number.isNaN(totalFromSheet) || !mapping.total ? calculatedTotal : totalFromSheet;

    results.push({
      name,
      rounds,
      total,
      rank: 0,
    });
  }

  return results;
}

function loadWorkbook(workbook, source = '') {
  if (!workbook || workbook.SheetNames.length === 0) {
    alert('No sheet found in the uploaded file.');
    return;
  }

  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
  const parsed = parseSheetData(rows);

  if (parsed.length === 0) {
    alert('Could not parse a leaderboard from the selected file.');
    return;
  }

  leaderboard = parsed;
  renderLeaderboard();
  if (source) saveBoardState(source);
}

function parseFile(file) {
  const extension = file.name.split('.').pop().toLowerCase();
  const reader = new FileReader();

  reader.onload = (event) => {
    const data = event.target.result;

    if (extension === 'csv') {
      const workbook = XLSX.read(data, { type: 'string' });
      loadWorkbook(workbook, 'local-upload');
      return;
    }

    const workbook = XLSX.read(data, { type: 'array' });
    loadWorkbook(workbook, 'local-upload');
  };

  if (extension === 'csv') {
    reader.readAsText(file);
  } else {
    reader.readAsArrayBuffer(file);
  }
}

function getOnlineFileUrl(url) {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase();
    const lowerPath = parsed.pathname.toLowerCase();

    if (host === '1drv.ms') {
      return url;
    }

    if (host.endsWith('onedrive.live.com')) {
      const params = parsed.searchParams;
      const resid = params.get('resid');
      const authkey = params.get('authkey');
      const action = params.get('action');

      if (resid) {
        const direct = new URL('https://onedrive.live.com/download');
        direct.searchParams.set('resid', resid);
        if (authkey) direct.searchParams.set('authkey', authkey);
        if (action) direct.searchParams.set('action', action);
        return direct.toString();
      }

      if (lowerPath.includes('/download')) {
        return url;
      }

      if (lowerPath.includes('/redir') || lowerPath.includes('/embed') || lowerPath.includes('/view.aspx')) {
        const direct = new URL('https://onedrive.live.com/download');
        if (resid) direct.searchParams.set('resid', resid);
        if (authkey) direct.searchParams.set('authkey', authkey);
        return direct.toString();
      }
    }

    return url;
  } catch (error) {
    return url;
  }
}

function loadOnlineFile(url) {
  const fetchUrl = getOnlineFileUrl(url);
  fetch(fetchUrl, { redirect: 'follow' })
    .then((response) => {
      if (!response.ok) throw new Error(`Failed to load file: ${response.statusText}`);

      const lowerUrl = fetchUrl.toLowerCase();
      if (lowerUrl.endsWith('.csv')) {
        return response.text().then((text) => ({ type: 'csv', content: text }));
      }

      return response.arrayBuffer().then((buffer) => ({ type: 'xlsx', content: buffer }));
    })
    .then(({ type, content }) => {
      if (type === 'csv') {
        const workbook = XLSX.read(content, { type: 'string' });
        loadWorkbook(workbook, 'online-upload');
      } else {
        const workbook = XLSX.read(content, { type: 'array' });
        loadWorkbook(workbook, 'online-upload');
      }
    })
    .catch((error) => {
      alert(`Unable to load online file: ${error.message}`);
    });
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (file) {
    parseFile(file);
  }
}

function handleLoadUrl() {
  const url = onlineUrl.value.trim();
  if (!url) {
    alert('Please paste a valid Excel or CSV file URL.');
    return;
  }
  loadOnlineFile(url);
}

leaderboardBody.addEventListener('input', updateEntry);
accountBtn.addEventListener('click', openLoginPanel);
searchInput.addEventListener('input', handleSearchInput);
exportBtn.addEventListener('click', exportCsv);
fileInput.addEventListener('change', handleFileUpload);
loadUrlBtn.addEventListener('click', handleLoadUrl);
loginBtn.addEventListener('click', loginAdmin);
logoutBtn.addEventListener('click', logoutAdmin);

if (isAdminLoggedIn()) {
  showAdminView();
} else {
  showVisitorView();
}

if (!loadSavedBoardState()) {
  renderLeaderboard();
} else {
  renderLeaderboard();
}
