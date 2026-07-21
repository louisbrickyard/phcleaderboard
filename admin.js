const leaderboardBody = document.getElementById('leaderboard-body');
const exportBtn = document.getElementById('export-btn');
const fileInput = document.getElementById('file-input');
const onlineUrl = document.getElementById('online-url');
const loadUrlBtn = document.getElementById('load-url-btn');
const searchInput = document.getElementById('search-input');
const logoutBtn = document.getElementById('logout-btn');
const accountBtn = document.getElementById('account-btn');

const createAccountBox = document.getElementById('create-account-box');
const loginBox = document.getElementById('login-box');
const authPanel = document.getElementById('auth-panel');
const adminControls = document.getElementById('admin-controls');
const adminDashboard = document.getElementById('admin-dashboard');

const createUsername = document.getElementById('create-username');
const createPassword = document.getElementById('create-password');
const createPasswordConfirm = document.getElementById('create-password-confirm');
const createAccountBtn = document.getElementById('create-account-btn');
const loginUsername = document.getElementById('login-username');
const loginPassword = document.getElementById('login-password');
const loginBtn = document.getElementById('login-btn');

const savedStateKey = 'phc-leaderboard-state';
const adminCredentialsKey = 'phc-leaderboard-admin';
const adminSessionKey = 'phc-leaderboard-admin-session';
const defaultAdminCredentials = { username: 'admin', password: 'admin123' };

let leaderboard = Array(13).fill('').map(() => ({ name: '', rounds: [0, 0, 0, 0, 0, 0], total: 0, rank: 0 }));
let searchQuery = '';

function computeTotals() {
  leaderboard.forEach((entry) => {
    entry.total = entry.rounds.reduce((sum, value) => sum + Number(value || 0), 0);
  });
}

function sortAndRank() {
  leaderboard.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    return String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' });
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

function createRow(entry, index) {
  const row = document.createElement('tr');

  const rankCell = document.createElement('td');
  rankCell.textContent = entry.rank;
  row.appendChild(rankCell);

  const nameCell = document.createElement('td');
  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.value = entry.name;
  nameInput.dataset.rowIndex = index;
  nameInput.dataset.field = 'name';
  nameInput.className = 'name-input';
  nameCell.appendChild(nameInput);
  row.appendChild(nameCell);

  entry.rounds.forEach((roundValue, roundIndex) => {
    const valueCell = document.createElement('td');
    const scoreInput = document.createElement('input');
    scoreInput.type = 'number';
    scoreInput.min = '0';
    scoreInput.max = '999';
    scoreInput.value = roundValue;
    scoreInput.dataset.rowIndex = index;
    scoreInput.dataset.roundIndex = roundIndex;
    scoreInput.className = 'round-input';
    valueCell.appendChild(scoreInput);
    row.appendChild(valueCell);
  });

  const totalCell = document.createElement('td');
  totalCell.textContent = entry.total;
  row.appendChild(totalCell);

  return row;
}

function renderLeaderboard() {
  computeTotals();
  sortAndRank();

  leaderboardBody.innerHTML = '';

  const filtered = leaderboard.filter((entry) => {
    if (!searchQuery.trim()) return true;
    return String(entry.name || '').toLowerCase().includes(searchQuery.toLowerCase());
  });

  filtered.forEach((entry, index) => leaderboardBody.appendChild(createRow(entry, index)));
}

function openLoginPanel() {
  authPanel.classList.remove('hidden');
  createAccountBox.classList.add('hidden');
  loginBox.classList.remove('hidden');
  loginUsername.focus();
}

function saveBoardState() {
  const savedState = { leaderboard, timestamp: new Date().toISOString() };
  localStorage.setItem(savedStateKey, JSON.stringify(savedState));
}

function loadSavedBoard() {
  const saved = localStorage.getItem(savedStateKey);
  if (!saved) return false;

  try {
    const state = JSON.parse(saved);
    if (!Array.isArray(state.leaderboard)) return false;

    leaderboard = state.leaderboard.map((entry) => ({
      name: String(entry.name || ''),
      rounds: Array.isArray(entry.rounds) ? entry.rounds.map((value) => Number(value) || 0) : [0, 0, 0, 0, 0, 0],
      total: Number(entry.total) || 0,
      rank: Number(entry.rank) || 0,
    }));
    return true;
  } catch {
    return false;
  }
}

function createAdminAccount() {
  const username = createUsername.value.trim();
  const password = createPassword.value;
  const confirm = createPasswordConfirm.value;

  if (!username || !password) {
    alert('Enter both username and password.');
    return;
  }

  if (password !== confirm) {
    alert('Passwords do not match.');
    return;
  }

  localStorage.setItem(adminCredentialsKey, JSON.stringify({ username, password }));
  alert('Admin account created. Please login now.');
  createAccountBox.classList.add('hidden');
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
    showAdminDashboard();
  } else {
    alert('Invalid admin credentials.');
  }
}

function logoutAdmin() {
  localStorage.removeItem(adminSessionKey);
  window.location.reload();
}

function isAdminLoggedIn() {
  return localStorage.getItem(adminSessionKey) === 'true';
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const extension = file.name.split('.').pop().toLowerCase();
  const reader = new FileReader();

  reader.onload = (e) => {
    const data = e.target.result;
    const workbook = extension === 'csv' ? XLSX.read(data, { type: 'string' }) : XLSX.read(data, { type: 'array' });
    loadWorkbook(workbook);
  };

  if (extension === 'csv') {
    reader.readAsText(file);
  } else {
    reader.readAsArrayBuffer(file);
  }
}

function handleLoadUrl() {
  const url = onlineUrl.value.trim();
  if (!url) {
    alert('Please paste a valid Excel or CSV URL.');
    return;
  }

  const fetchUrl = url;
  fetch(fetchUrl)
    .then((response) => {
      if (!response.ok) throw new Error('Unable to load file.');
      const lowerUrl = fetchUrl.toLowerCase();
      return lowerUrl.endsWith('.csv') ? response.text() : response.arrayBuffer();
    })
    .then((content) => {
      const type = typeof content === 'string' ? 'string' : 'array';
      const workbook = type === 'string' ? XLSX.read(content, { type: 'string' }) : XLSX.read(content, { type: 'array' });
      loadWorkbook(workbook);
    })
    .catch((error) => alert(error.message));
}

function loadWorkbook(workbook) {
  if (!workbook || workbook.SheetNames.length === 0) {
    alert('No sheet found in the uploaded file.');
    return;
  }

  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
  if (rows.length < 1) {
    alert('No data found.');
    return;
  }

  const header = rows[0].map((value) => String(value).trim().toLowerCase());
  const mapping = {
    name: header.findIndex((h) => h.includes('racer') || h.includes('name')),
    round1: header.findIndex((h) => h.includes('round 1') || h.includes('r1')),
    round2: header.findIndex((h) => h.includes('round 2') || h.includes('r2')),
    round3: header.findIndex((h) => h.includes('round 3') || h.includes('r3')),
    round4: header.findIndex((h) => h.includes('round 4') || h.includes('r4')),
    round5: header.findIndex((h) => h.includes('round 5') || h.includes('r5')),
    round6: header.findIndex((h) => h.includes('round 6') || h.includes('r6')),
  };

  leaderboard = rows.slice(1).map((row) => ({
    name: String(row[mapping.name] || '').trim(),
    rounds: [
      Number(row[mapping.round1] || 0),
      Number(row[mapping.round2] || 0),
      Number(row[mapping.round3] || 0),
      Number(row[mapping.round4] || 0),
      Number(row[mapping.round5] || 0),
      Number(row[mapping.round6] || 0),
    ].map((value) => Number.isNaN(value) ? 0 : value),
    total: 0,
    rank: 0,
  }));

  saveBoardState();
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
  saveBoardState();
}

function handleSearchInput(event) {
  searchQuery = event.target.value;
  renderLeaderboard();
}

function addRacerRow() {
  leaderboard.push({ name: '', rounds: [0, 0, 0, 0, 0, 0], total: 0, rank: 0 });
  renderLeaderboard();
  saveBoardState();
}

function exportCsv() {
  const headers = ['Rank', "Racer's Name", 'Round 1', 'Round 2', 'Round 3', 'Round 4', 'Round 5', 'Round 6', 'Total'];
  const rows = [headers.join(',')];
  leaderboard.forEach((entry) => {
    const values = [entry.rank, `"${entry.name.replace(/"/g, '""')}"`, ...entry.rounds, entry.total];
    rows.push(values.join(','));
  });
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'phc-leaderboard.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function showAdminDashboard() {
  authPanel.classList.add('hidden');
  adminControls.classList.remove('hidden');
  adminDashboard.classList.remove('hidden');
  const loaded = loadSavedBoard();
  if (!loaded) renderLeaderboard();
  else renderLeaderboard();
}

createAccountBtn.addEventListener('click', createAdminAccount);
loginBtn.addEventListener('click', loginAdmin);
logoutBtn.addEventListener('click', logoutAdmin);
accountBtn.addEventListener('click', openLoginPanel);
searchInput.addEventListener('input', handleSearchInput);
exportBtn.addEventListener('click', exportCsv);
fileInput.addEventListener('change', handleFileUpload);
loadUrlBtn.addEventListener('click', handleLoadUrl);
leaderboardBody.addEventListener('input', updateEntry);

if (isAdminLoggedIn()) {
  showAdminDashboard();
}
