document.addEventListener("DOMContentLoaded", () => {
  // --- STATE MANAGEMENT ---
  let racers = []; // Holds processed racer objects
  let currentUser = localStorage.getItem("phc_admin_user") || null;

  // --- DOM ELEMENTS ---
  const accountBtn = document.getElementById("account-btn");
  const authPanel = document.getElementById("auth-panel");
  const createAccountBox = document.getElementById("create-account-box");
  const loginBox = document.getElementById("login-box");
  const adminControls = document.getElementById("admin-controls");
  const leaderboardBody = document.getElementById("leaderboard-body");
  const searchInput = document.getElementById("search-input");

  // Auth Inputs & Actions
  const createUsernameInput = document.getElementById("create-username");
  const createPasswordInput = document.getElementById("create-password");
  const createPasswordConfirmInput = document.getElementById("create-password-confirm");
  const createAccountBtn = document.getElementById("create-account-btn");

  const loginUsernameInput = document.getElementById("login-username");
  const loginPasswordInput = document.getElementById("login-password");
  const loginBtn = document.getElementById("login-btn");
  const logoutBtn = document.getElementById("logout-btn");

  const currentPasswordInput = document.getElementById("current-password");
  const newUsernameInput = document.getElementById("new-username");
  const newPasswordInput = document.getElementById("new-password");
  const confirmPasswordInput = document.getElementById("confirm-password");
  const changeCredentialsBtn = document.getElementById("change-credentials-btn");

  // Admin Tool Inputs
  const fileInput = document.getElementById("file-input");
  const onlineUrlInput = document.getElementById("online-url");
  const loadUrlBtn = document.getElementById("load-url-btn");
  const exportBtn = document.getElementById("export-btn");

  // --- INITIALIZATION ---
  init();

  function init() {
    updateAuthUI();
    loadStoredData();
    setupEventListeners();
  }

  // --- AUTHENTICATION FLOW ---
  function updateAuthUI() {
    if (currentUser) {
      accountBtn.textContent = `LOGOUT (${currentUser})`;
      adminControls.classList.remove("hidden");
      authPanel.classList.add("hidden");
    } else {
      accountBtn.textContent = "ADMIN LOGIN";
      adminControls.classList.add("hidden");
    }
  }

  function toggleAuthPanel() {
    if (currentUser) {
      logout();
      return;
    }

    const hasAdminAccount = Boolean(localStorage.getItem("phc_admin_username"));

    if (hasAdminAccount) {
      loginBox.classList.remove("hidden");
      createAccountBox.classList.add("hidden");
    } else {
      createAccountBox.classList.remove("hidden");
      loginBox.classList.add("hidden");
    }

    authPanel.classList.toggle("hidden");
  }

  function createAdminAccount() {
    const username = createUsernameInput.value.trim();
    const password = createPasswordInput.value;
    const confirmPassword = createPasswordConfirmInput.value;

    if (!username || !password) return alert("Please fill in all fields.");
    if (password !== confirmPassword) return alert("Passwords do not match.");

    localStorage.setItem("phc_admin_username", username);
    localStorage.setItem("phc_admin_password", password);

    alert("Admin account created successfully! Please log in.");
    
    // Clear inputs
    createUsernameInput.value = "";
    createPasswordInput.value = "";
    createPasswordConfirmInput.value = "";
    
    createAccountBox.classList.add("hidden");
    loginBox.classList.remove("hidden");
  }

  function login() {
    const username = loginUsernameInput.value.trim();
    const password = loginPasswordInput.value;

    const storedUser = localStorage.getItem("phc_admin_username");
    const storedPass = localStorage.getItem("phc_admin_password");

    if (username === storedUser && password === storedPass) {
      currentUser = username;
      localStorage.setItem("phc_admin_user", username);
      
      loginUsernameInput.value = "";
      loginPasswordInput.value = "";
      updateAuthUI();
    } else {
      alert("Invalid username or password.");
    }
  }

  function logout() {
    currentUser = null;
    localStorage.removeItem("phc_admin_user");
    authPanel.classList.add("hidden");
    updateAuthUI();
  }

  function changeCredentials() {
    const currentPass = currentPasswordInput.value;
    const newUsername = newUsernameInput.value.trim();
    const newPass = newPasswordInput.value;
    const confirmPass = confirmPasswordInput.value;

    const storedPass = localStorage.getItem("phc_admin_password");

    if (currentPass !== storedPass) return alert("Incorrect current password.");
    if (newPass && newPass !== confirmPass) return alert("New passwords do not match.");

    if (newUsername) localStorage.setItem("phc_admin_username", newUsername);
    if (newPass) localStorage.setItem("phc_admin_password", newPass);

    alert("Credentials updated successfully!");
    
    currentPasswordInput.value = "";
    newUsernameInput.value = "";
    newPasswordInput.value = "";
    confirmPasswordInput.value = "";

    if (newUsername) {
      currentUser = newUsername;
      localStorage.setItem("phc_admin_user", newUsername);
    }
    updateAuthUI();
  }

  // --- DATA PARSING & PROCESSING ---

  // Helper to extract numeric values matching flexible column headers
  function getRoundValue(row, roundNumber) {
    const keys = Object.keys(row);
    const pattern = new RegExp(`(round|r)[_\\s]*0*${roundNumber}$`, "i");
    const match = keys.find(k => pattern.test(k.trim()));
    const val = match ? parseFloat(row[match]) : 0;
    return isNaN(val) ? 0 : val;
  }

  function getRacerName(row) {
    const keys = Object.keys(row);
    const nameKey = keys.find(k => /name|racer|driver/i.test(k.trim())) || keys[0];
    return row[nameKey] ? String(row[nameKey]).trim() : "Unknown Racer";
  }

  function parseAndRenderSheet(workbook) {
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rawData = XLSX.utils.sheet_to_json(worksheet, { defval: 0 });

    if (!rawData || rawData.length === 0) {
      return alert("The selected sheet appears to be empty.");
    }

    racers = rawData.map(row => {
      const name = getRacerName(row);
      const r1 = getRoundValue(row, 1);
      const r2 = getRoundValue(row, 2);
      const r3 = getRoundValue(row, 3);
      const r4 = getRoundValue(row, 4);
      const r5 = getRoundValue(row, 5);
      const r6 = getRoundValue(row, 6);

      const total = r1 + r2 + r3 + r4 + r5 + r6;
      const bestRound = Math.max(r1, r2, r3, r4, r5, r6);

      return { name, r1, r2, r3, r4, r5, r6, total, bestRound };
    });

    // Sort descending by Total Points, breaking ties using highest single round score
    racers.sort((a, b) => b.total - a.total || b.bestRound - a.bestRound);

    // Attach static rank position after sorting
    racers.forEach((r, idx) => (r.rank = idx + 1));

    localStorage.setItem("phc_leaderboard_data", JSON.stringify(racers));
    renderLeaderboard(racers);
  }

  function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        parseAndRenderSheet(workbook);
      } catch (err) {
        alert("Failed to parse file: " + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleUrlLoad() {
    const url = onlineUrlInput.value.trim();
    if (!url) return alert("Please enter a valid URL.");

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      
      const arrayBuffer = await response.arrayBuffer();
      const workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: "array" });
      parseAndRenderSheet(workbook);
      onlineUrlInput.value = "";
    } catch (err) {
      alert("Error loading file: Ensure the URL is accessible and allows CORS headers.\n\nDetails: " + err.message);
    }
  }

  function loadStoredData() {
    const stored = localStorage.getItem("phc_leaderboard_data");
    if (stored) {
      try {
        racers = JSON.parse(stored);
        renderLeaderboard(racers);
      } catch (err) {
        console.error("Failed to parse stored leaderboard data:", err);
      }
    }
  }

  // --- RENDER & FILTERING ---
  function renderLeaderboard(data) {
    leaderboardBody.innerHTML = "";

    if (!data || data.length === 0) {
      leaderboardBody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center; padding: 2rem; color: #888;">
            No racer data available. Upload an Excel or CSV file to get started.
          </td>
        </tr>`;
      return;
    }

    const fragment = document.createDocumentFragment();

    data.forEach(racer => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>#${racer.rank}</strong></td>
        <td><strong>${escapeHTML(racer.name)}</strong></td>
        <td>${racer.r1}</td>
        <td>${racer.r2}</td>
        <td>${racer.r3}</td>
        <td>${racer.r4}</td>
        <td>${racer.r5}</td>
        <td>${racer.r6}</td>
        <td><strong>${racer.total}</strong></td>
      `;
      fragment.appendChild(tr);
    });

    leaderboardBody.appendChild(fragment);
  }

  function handleSearch() {
    const term = searchInput.value.toLowerCase().trim();
    if (!term) {
      renderLeaderboard(racers);
      return;
    }

    const filtered = racers.filter(racer => racer.name.toLowerCase().includes(term));
    renderLeaderboard(filtered);
  }

  function exportCSV() {
    if (!racers || racers.length === 0) return alert("No leaderboard data to export.");

    const exportData = racers.map(r => ({
      Rank: r.rank,
      "Racer's Name": r.name,
      "Round 1": r.r1,
      "Round 2": r.r2,
      "Round 3": r.r3,
      "Round 4": r.r4,
      "Round 5": r.r5,
      "Round 6": r.r6,
      Total: r.total
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Leaderboard");
    XLSX.writeFile(workbook, "phc_leaderboard.csv");
  }

  // --- UTILITIES & EVENT LISTENERS ---
  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, match => {
      const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
      return map[match];
    });
  }

  function setupEventListeners() {
    accountBtn.addEventListener("click", toggleAuthPanel);
    createAccountBtn.addEventListener("click", createAdminAccount);
    loginBtn.addEventListener("click", login);
    logoutBtn.addEventListener("click", logout);
    changeCredentialsBtn.addEventListener("click", changeCredentials);

    fileInput.addEventListener("change", handleFileUpload);
    loadUrlBtn.addEventListener("click", handleUrlLoad);
    exportBtn.addEventListener("click", exportCSV);

    searchInput.addEventListener("input", handleSearch);
  }
});