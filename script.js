const leaderboardBody = document.getElementById('leaderboard-body');
const lastUpdated = document.getElementById('last-updated');
const searchInput = document.getElementById('search-input');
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
  notesText.textContent = 'You are signed in as admin. Update scores here.';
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


leaderboardBody.addEventListener('input', updateEntry);
accountBtn.addEventListener('click', openLoginPanel);
searchInput.addEventListener('input', handleSearchInput);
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
