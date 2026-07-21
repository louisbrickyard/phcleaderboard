const leaderboardBody = document.getElementById('leaderboard-body');
const lastUpdated = document.getElementById('last-updated');

const savedStateKey = 'phc-leaderboard-state';
let leaderboard = [];

function updateLastUpdated() {
  const now = new Date();
  lastUpdated.textContent = `Last updated: ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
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

function renderLeaderboard() {
  leaderboardBody.innerHTML = '';
  leaderboard.forEach((entry) => {
    const row = document.createElement('tr');
    const rankCell = document.createElement('td');
    rankCell.textContent = entry.rank;
    row.appendChild(rankCell);

    const nameCell = document.createElement('td');
    nameCell.textContent = entry.name || '';
    row.appendChild(nameCell);

    entry.rounds.forEach((roundValue) => {
      const valueCell = document.createElement('td');
      valueCell.textContent = roundValue;
      row.appendChild(valueCell);
    });

    const totalCell = document.createElement('td');
    totalCell.textContent = entry.total;
    row.appendChild(totalCell);

    leaderboardBody.appendChild(row);
  });
  updateLastUpdated();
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

if (!loadSavedBoard()) {
  leaderboard = Array(13).fill('').map(() => ({ name: '', rounds: [0, 0, 0, 0, 0, 0], total: 0, rank: 0 }));
}

sortAndRank();
renderLeaderboard();
