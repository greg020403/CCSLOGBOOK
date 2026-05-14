//SCRIPT.JS


import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getFirestore, collection, getDocs, query, orderBy, deleteDoc, doc, setDoc, getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, setPersistence, browserSessionPersistence } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyBLxFIINzE7h3qY9oOEQXUKq2swoGT0P40",
  authDomain: "logbook-system-d9872.firebaseapp.com",
  databaseURL: "https://logbook-system-d9872-default-rtdb.firebaseio.com",
  projectId: "logbook-system-d9872",
  storageBucket: "logbook-system-d9872.firebasestorage.app",
  messagingSenderId: "80738821727",
  appId: "1:80738821727:web:953baa058457152958ddea",
  measurementId: "G-W7DP8M96Z2"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// ============================================================
// DATE RANGE FILTER — with Firebase save/load/clear
// Collection: adminSettings / Document: dateFilter
// ============================================================
let activeDateRange = null; // { start: Date, end: Date, startStr, endStr, label }

// Expose to window for access in inline scripts (like feedback modal in index.html)
Object.defineProperty(window, 'activeDateRange', {
  get() { return activeDateRange; },
  set(val) { activeDateRange = val; }
});

const FILTER_REF = () => doc(db, "adminSettings", "dateFilter");
const LOCAL_FILTER_KEY = 'adminDateRangeFilter';

function saveFilterStateLocally(startStr, endStr, label = '') {
  try {
    localStorage.setItem(LOCAL_FILTER_KEY, JSON.stringify({ startStr, endStr, label }));
  } catch (error) {
    console.warn('Could not save local filter state:', error);
  }
}

function loadLocalFilterState() {
  try {
    const stored = localStorage.getItem(LOCAL_FILTER_KEY);
    if (!stored) return false;
    const parsed = JSON.parse(stored);
    if (!parsed.startStr || !parsed.endStr) return false;
    const start = new Date(parsed.startStr);
    const end = new Date(parsed.endStr);
    end.setHours(23, 59, 59, 999);
    activeDateRange = { start, end, startStr: parsed.startStr, endStr: parsed.endStr, label: parsed.label || '' };
    applyFilterBanner();
    return true;
  } catch (error) {
    console.warn('Could not restore local filter state:', error);
    return false;
  }
}

function clearLocalFilterState() {
  try {
    localStorage.removeItem(LOCAL_FILTER_KEY);
  } catch (error) {
    console.warn('Could not clear local filter state:', error);
  }
}

// ── Helper: apply banner UI from activeDateRange ──
function applyFilterBanner() {
  const banner = document.getElementById('activeFilterBanner');
  const label  = document.getElementById('filterRangeLabel');
  if (!banner || !label) return;
  if (!activeDateRange) { banner.style.display = 'none'; return; }
  const months = ['','January','February','March','April','May','June','July','August','September','October','November','December'];
  const fmtMonth = (str) => {
    const [y, m] = str.split('-');
    return `${months[parseInt(m)]} ${y}`;
  };
  label.textContent    = `${fmtMonth(activeDateRange.startStr)} – ${fmtMonth(activeDateRange.endStr)}`;
  banner.style.display = 'flex';
}

// ── Load saved filter from Firebase on admin login ──
async function loadSavedFilter() {
  loadLocalFilterState();
  try {
    const snap = await getDoc(FILTER_REF());
    if (snap.exists()) {
      const data = snap.data();
      if (!data.startStr || !data.endStr) return;
      const start = new Date(data.startStr);
      const end   = new Date(data.endStr);
      end.setHours(23, 59, 59, 999);
      activeDateRange = { start, end, startStr: data.startStr, endStr: data.endStr, label: data.label || '' };
      applyFilterBanner();
    }
  } catch (err) {
    console.warn("Could not load saved filter:", err);
  }
}

// ── Save filter to Firebase ──
async function saveFilterToFirebase(startStr, endStr, label = '') {
  try {
    await setDoc(FILTER_REF(), { startStr, endStr, label, savedAt: serverTimestamp() });
  } catch (err) {
    console.warn("Could not save filter to Firebase:", err);
  }
}

// ── Clear filter from Firebase ──
async function clearFilterFromFirebase() {
  try {
    await deleteDoc(FILTER_REF());
  } catch (err) {
    console.warn("Could not clear filter from Firebase:", err);
  }
}

// ── PRESET DURATION BUTTONS ──
window.applyPreset = (days) => {
  const end   = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (days - 1));

  const fmt      = (d) => d.toISOString().split('T')[0];
  const startStr = fmt(start);
  const endStr   = fmt(end);

  document.getElementById('filterStartDate').value = startStr;
  document.getElementById('filterEndDate').value   = endStr;
  updateDatePreview();

 // Reset all preset buttons to unselected state first
['preset1','preset7','preset30','preset90','preset365'].forEach(id => {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.style.background  = '#111';
  btn.style.color       = '#fff';
  btn.style.borderColor = 'rgba(255,255,255,0.08)';
});
  const activeId = { 1:'preset1', 7:'preset7', 30:'preset30', 90:'preset90', 365:'preset365' }[days];
  if (activeId) {
    const activeBtn = document.getElementById(activeId);
    if (activeBtn) {
      activeBtn.style.background  = '#0277bd';
      activeBtn.style.color       = '#ffffff';
      activeBtn.style.borderColor = '#4fc3f7';
    }
  }
  document.getElementById('dateRangeError').textContent = '';
};

window.updateDatePreview = () => {
  const preview = document.getElementById('dateRangePreview');
  const errEl = document.getElementById('dateRangeError');
  const startStr = document.getElementById('filterStartDate').value;
  const endStr = document.getElementById('filterEndDate').value;
  errEl.textContent = '';
  
  // Clear all preset highlights when user manually edits dates
  ['preset1','preset7','preset30','preset90','preset365'].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.style.background  = '#111';
    btn.style.color       = '#fff';
    btn.style.borderColor = 'rgba(255,255,255,0.08)';
  });
  
  if (!startStr || !endStr) {
    preview.textContent = startStr || endStr ? 'Select both start and end date.' : 'Select start and end date.';
    return;
  }

  const start = new Date(startStr);
  const end = new Date(endStr);
  if (isNaN(start) || isNaN(end)) {
    preview.textContent = 'Invalid date selection.';
    return;
  }
  if (start > end) {
    preview.textContent = 'Start date must come before end date.';
    return;
  }
  preview.textContent = `Selected range: ${start.toLocaleDateString(undefined, { year:'numeric', month:'short', day:'numeric' })} — ${end.toLocaleDateString(undefined, { year:'numeric', month:'short', day:'numeric' })}`;
};

window.openDateRangeModal = () => {
  document.getElementById('dateRangeError').textContent = '';
  document.getElementById('filterStartDate').value = '';
  document.getElementById('filterEndDate').value   = '';
  updateDatePreview();

  ['preset1','preset7','preset30','preset90','preset365'].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.style.background  = '#111';
    btn.style.color       = '#fff';
    btn.style.borderColor = 'rgba(255,255,255,0.08)';
  });

  if (activeDateRange) {
    document.getElementById('filterStartDate').value = activeDateRange.startStr;
    document.getElementById('filterEndDate').value   = activeDateRange.endStr;
    updateDatePreview();
  }
  openModal('dateRangeModal');
};

window.closeDateRangeModal = () => {
  closeModal_animated('dateRangeModal');
};

window.applyDateRangeFilter = async () => {
  const errEl = document.getElementById('dateRangeError');
  const startStr = document.getElementById('filterStartDate').value;
  const endStr = document.getElementById('filterEndDate').value;
  if (!startStr || !endStr) {
    errEl.textContent = 'Piliin ang Start Date at End Date.';
    return;
  }

  const start = new Date(startStr);
  const end = new Date(endStr);
  if (isNaN(start) || isNaN(end)) {
    errEl.textContent = 'Invalid date selection.';
    return;
  }
  end.setHours(23, 59, 59, 999);

  if (start > end) {
    errEl.textContent = 'Ang Start ay hindi dapat later kaysa End.';
    return;
  }

  activeDateRange = { start, end, startStr, endStr };
  applyFilterBanner();
  saveFilterStateLocally(startStr, endStr);

  await saveFilterToFirebase(startStr, endStr);
  closeModal_animated('dateRangeModal', () => {
    loadLogs();
  });
};

window.clearDateRangeFilter = async () => {
  activeDateRange = null;
  clearLocalFilterState();
  document.getElementById('filterStartDate').value = '';
  document.getElementById('filterEndDate').value = '';
  updateDatePreview();
  applyFilterBanner();
  await clearFilterFromFirebase();

  allModalLogs = [];
  ['modalSearchBar', 'filterDate', 'filterPerson', 'filterPurpose'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  loadLogs();
};

// Helper: filter logs array by activeDateRange
function applyRangeToLogs(logs) {
  if (!activeDateRange) return logs;
  return logs.filter(entry => {
    const data = entry.data || entry; // works for both {id, data} and plain data objects
    let ts = null;
    if ((data.date && data.date !== 'undefined') && (data.time && data.time !== 'undefined')) {
      ts = new Date(data.date + ' ' + data.time);
    } else if (data.createdAt?.seconds) {
      ts = new Date(data.createdAt.seconds * 1000);
    }
    if (!ts || isNaN(ts)) return false;
    return ts >= activeDateRange.start && ts <= activeDateRange.end;
  });
}

// ── Apply date range filter to feedback responses ──
function applyRangeToFeedback(feedbackDocs) {
  if (!activeDateRange) return feedbackDocs;
  return feedbackDocs.filter(doc => {
    const data = doc.data();
    let ts = null;
    if (data.submittedAt?.seconds) {
      ts = new Date(data.submittedAt.seconds * 1000);
    }
    if (!ts || isNaN(ts)) return false;
    return ts >= activeDateRange.start && ts <= activeDateRange.end;
  });
}

// ============================================================
// Uses CSS class "modal-visible" (defined in index.html <style>)
// to trigger opacity + scale transitions on visibility-based modals
// ============================================================
function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.visibility = 'visible';
  // Small delay so the browser registers visibility before adding class
  requestAnimationFrame(() => {
    requestAnimationFrame(() => el.classList.add('modal-visible'));
  });
}

function closeModal_animated(id, callback) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('modal-visible');
  setTimeout(() => {
    el.style.visibility = 'hidden';
    if (callback) callback();
  }, 260); // matches transition duration
}

// --- 1. REALTIME CLOCK ---
function updateClock() {
  const now = new Date();
  const clockElement = document.getElementById("realtime-clock");
  const dateElement = document.getElementById("realtime-date");
  if (clockElement) clockElement.textContent = now.toLocaleTimeString();
  if (dateElement) dateElement.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}
setInterval(updateClock, 1000);
updateClock();

// --- 2. ON PAGE LOAD: Show QR Section or restore Admin Dashboard ---
window.addEventListener('DOMContentLoaded', () => {
  const userView = document.getElementById('visitor-form-section');
  const adminView = document.getElementById('admin-only-section');
  
  // Check if admin session was saved
  if (localStorage.getItem('userRole') === 'admin') {
    if (userView) userView.style.display = 'none';
    if (adminView) adminView.style.display = 'block';
    document.getElementById('adminLoginBtn').style.display = 'none';
    document.getElementById('logoutBtn').style.display = 'inline-block';
    loadLocalFilterState();
    loadSavedFilter().then(() => loadLogs());
  } else {
    if (userView) userView.style.display = 'block';
    if (adminView) adminView.style.display = 'none';
    generateQR();
  }
});

// --- 3. QR CODE GENERATION ---
function generateQR() {
  const container = document.getElementById("qrcode-container");
  if (!container) {
    console.error("QR container not found!");
    return;
  }

  container.innerHTML = "";
  const firebaseURL = "https://logbook-system-d9872.web.app/feedbackform.html?auth=true";
  console.log("QR URL:", firebaseURL);

  // Wait for QRCode library to be available (fixes module timing issue)
  function tryGenerate(attempts) {
    if (typeof QRCode !== 'undefined') {
      new QRCode(container, {
        text: firebaseURL,
        width: 250,
        height: 250,
        correctLevel: QRCode.CorrectLevel.H
      });
      console.log("QR generated successfully!");
    } else if (attempts > 0) {
      console.warn("QRCode library not ready, retrying...");
      setTimeout(() => tryGenerate(attempts - 1), 100);
    } else {
      console.error("QRCode library failed to load!");
    }
  }

  tryGenerate(10);
}

// --- 4. ADMIN LOGIN ---
window.openAdminLogin = () => {
  openModal('adminLoginModal');
  setPersistence(auth, browserSessionPersistence).catch(() => {});
};

window.closeAdminLogin = () => {
  closeModal_animated('adminLoginModal', () => {
    document.getElementById('adminLoginError').textContent = '';
  });
};

window.submitAdminLogin = async () => {
  const user = document.getElementById('adminUsername').value.trim();
  const pass = document.getElementById('adminPassword').value;

  if (!user || !pass) {
    document.getElementById('adminLoginError').textContent = 'Please enter username and password.';
    return;
  }

  if (!user.toLowerCase().includes('admin')) {
    document.getElementById('adminLoginError').textContent = 'Access denied. Admin accounts only.';
    return;
  }

  try {
    const virtualEmail = user.toLowerCase() + "@logbook.com";
    await signInWithEmailAndPassword(auth, virtualEmail, pass);
    localStorage.setItem('userRole', 'admin');
    closeAdminLogin();
    // Small delay so close animation plays before dashboard appears
    setTimeout(() => {
      showAdminDashboard();
      document.getElementById('adminLoginBtn').style.display = 'none';
      document.getElementById('logoutBtn').style.display = 'inline-block';
    }, 260);
  } catch (error) {
    document.getElementById('adminLoginError').textContent = 'Maling Username o Password!';
  }
};

// --- 5. SHOW ADMIN DASHBOARD ---
function showAdminDashboard() {
  const userView = document.getElementById('visitor-form-section');
  const adminView = document.getElementById('admin-only-section');
  if (userView) userView.style.display = 'none';
  if (adminView) {
    adminView.style.display = 'block';
    adminView.style.animation = 'none';
    requestAnimationFrame(() => {
      adminView.style.animation = 'fadeSlideIn 0.4s ease both';
    });
  }
  // ✅ Load saved filter from Firebase first, then load logs
  loadSavedFilter().then(() => loadLogs());
}

// --- 6. LOAD LOGS WITH PAGINATION & ROW NUMBERS ---
const ROWS_PER_PAGE = 10;
let allLogs = [];
let currentPage = 1;
let personNameMap = {};
let personNameMapLoaded = false;

async function loadPersonNameMap() {
  if (personNameMapLoaded) return;
  try {
    const snapshot = await getDocs(collection(db, 'personToVisit'));
    personNameMap = {};
    snapshot.forEach(docSnap => {
      const data = docSnap.data();
      const getValue = (...names) => {
        for (const name of names) {
          const value = data[name];
          if (value !== undefined && value !== null) {
            const str = value.toString().trim();
            if (str) return str;
          }
        }
        return '';
      };
      const normalizeNamePart = value => value.toString().trim().replace(/\s+/g, ' ');
      const buildFullName = () => {
        const firstName = normalizeNamePart(getValue('First Name', 'FirstName', 'First name', 'firstName', 'first_name', 'Fname', 'fname'));
        const middleName = normalizeNamePart(getValue('MiddleName', 'Middle Name', 'Middle name', 'middleName', 'middle_name'));
        const lastName = normalizeNamePart(getValue('Last Name', 'LastName', 'Last name', 'lastName', 'last_name', 'Lname', 'lname'));
        return [firstName, middleName, lastName].filter(Boolean).join(' ');
      };

      let fullName = getValue('Full Name', 'FullName', 'fullName', 'full name', 'displayName', 'DisplayName');
      if (!fullName) fullName = buildFullName();
      if (!fullName) fullName = getValue('Name', 'name', 'FullName', 'displayName', 'DisplayName');
      if (!fullName) {
        fullName = docSnap.id
          .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
          .replace(/_/g, ' ')
          .replace(/\b\w/g, c => c.toUpperCase());
      }
      personNameMap[docSnap.id] = fullName;
    });
  } catch (error) {
    console.warn('Could not load person name map:', error);
  } finally {
    personNameMapLoaded = true;
  }
}

const getPersonLabel = (id) => {
  if (!id) return '—';
  return personNameMap[id] || id;
};

async function loadLogs() {
  const counter = document.getElementById("totalCount");
  try {
    await loadPersonNameMap();
    const q = query(collection(db, "visitorLogbook"), orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    allLogs = [];
    snapshot.forEach(docSnap => {
      allLogs.push({ id: docSnap.id, data: docSnap.data() });
    });
    // Apply date range filter if active
    const filteredLogs = applyRangeToLogs(allLogs);

    if (counter) {
      counter.style.animation = 'none';
      counter.textContent = activeDateRange
        ? `${filteredLogs.length} / ${allLogs.length}`
        : allLogs.length;
      requestAnimationFrame(() => {
        counter.style.animation = 'countPop 0.4s cubic-bezier(0.34,1.56,0.64,1) both';
      });
    }
    currentPage = 1;
    renderPage(currentPage, filteredLogs);
  } catch (err) {
    console.error("Error loading logs:", err);
  }
}

function renderPage(page, logsToRender) {
  const logs = logsToRender || applyRangeToLogs(allLogs);
  const table = document.getElementById("logTable");
  if (!table) return;

  const totalPages = Math.ceil(logs.length / ROWS_PER_PAGE);
  const start = (page - 1) * ROWS_PER_PAGE;
  const end = Math.min(start + ROWS_PER_PAGE, logs.length);
  const pageData = logs.slice(start, end);

  table.innerHTML = "";
  pageData.forEach((entry, i) => {
    const rowNum = start + i + 1;
    const data = entry.data;

    let displayDate = data.date && data.date !== 'undefined' ? data.date : '—';
    let displayTime = data.time && data.time !== 'undefined' ? data.time : '—';
    if ((displayDate === '—' || displayTime === '—') && data.createdAt?.seconds) {
      const ts = new Date(data.createdAt.seconds * 1000);
      if (displayDate === '—') displayDate = ts.toLocaleDateString();
      if (displayTime === '—') displayTime = ts.toLocaleTimeString();
    }

    table.innerHTML += `<tr style="opacity:0; animation: rowFadeIn 0.3s ease ${i * 0.04}s forwards;">
      <td style="text-align:center; font-weight:bold; color:#ff9800;">${rowNum}</td>
      <td>${displayDate}</td>
      <td>${displayTime}</td>
      <td><strong>${data.visitorName.toUpperCase()}</strong></td>
      <td>${getPersonLabel(data.personToVisit)}</td>
      <td>${data.purpose || '—'}</td>
      <td><img src="${data.signature}" width="80" style="background:white; border-radius:4px;"></td>
      <td><button onclick="window.deleteEntry('${entry.id}')" style="background:#ff4444; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer; transition: background 0.2s ease, transform 0.15s ease, box-shadow 0.2s ease;">Delete</button></td>
    </tr>`;
  });

  renderPagination(page, totalPages, logs);
}

function renderPagination(page, totalPages, logs) {
  let container = document.getElementById("paginationContainer");
  if (!container) {
    container = document.createElement("div");
    container.id = "paginationContainer";
    container.style.cssText = "display:flex; justify-content:center; align-items:center; gap:6px; margin:20px 0; flex-wrap:wrap;";
    const adminSection = document.getElementById("admin-only-section");
    if (adminSection) adminSection.appendChild(container);
  }

  container.innerHTML = "";
  if (totalPages <= 1) return;

  const btnStyle = (active) =>
    `padding:8px 14px; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:13px;
     background:${active ? '#ff9800' : 'rgba(255,255,255,0.1)'}; 
     color:${active ? 'white' : '#ccc'};
     box-shadow: ${active ? '0 3px 8px rgba(255,152,0,0.4)' : 'none'};
     transition: background 0.18s ease, color 0.18s ease, transform 0.15s ease, box-shadow 0.18s ease;`;

  const prevBtn = document.createElement("button");
  prevBtn.textContent = "← Prev";
  prevBtn.style.cssText = btnStyle(false);
  prevBtn.disabled = page === 1;
  prevBtn.style.opacity = page === 1 ? "0.4" : "1";
  prevBtn.onmouseenter = function() { if (!this.disabled) this.style.transform = 'translateY(-2px)'; };
  prevBtn.onmouseleave = function() { this.style.transform = ''; };
  prevBtn.onclick = () => { currentPage--; renderPage(currentPage, logs); };
  container.appendChild(prevBtn);

  let startP = Math.max(1, page - 2);
  let endP = Math.min(totalPages, page + 2);
  if (endP - startP < 4) {
    if (startP === 1) endP = Math.min(totalPages, startP + 4);
    else startP = Math.max(1, endP - 4);
  }

  if (startP > 1) {
    const dots = document.createElement("span");
    dots.textContent = "...";
    dots.style.color = "#aaa";
    container.appendChild(dots);
  }

  for (let p = startP; p <= endP; p++) {
    const btn = document.createElement("button");
    btn.textContent = p;
    btn.style.cssText = btnStyle(p === page);
    btn.onmouseenter = function() { this.style.transform = 'translateY(-2px)'; this.style.filter = 'brightness(1.15)'; };
    btn.onmouseleave = function() { this.style.transform = ''; this.style.filter = ''; };
    btn.onclick = ((pg) => () => { currentPage = pg; renderPage(currentPage, logs); })(p);
    container.appendChild(btn);
  }

  if (endP < totalPages) {
    const dots = document.createElement("span");
    dots.textContent = "...";
    dots.style.color = "#aaa";
    container.appendChild(dots);
  }

  const nextBtn = document.createElement("button");
  nextBtn.textContent = "Next →";
  nextBtn.style.cssText = btnStyle(false);
  nextBtn.disabled = page === totalPages;
  nextBtn.style.opacity = page === totalPages ? "0.4" : "1";
  nextBtn.onmouseenter = function() { if (!this.disabled) this.style.transform = 'translateY(-2px)'; };
  nextBtn.onmouseleave = function() { this.style.transform = ''; };
  nextBtn.onclick = () => { currentPage++; renderPage(currentPage, logs); };
  container.appendChild(nextBtn);

  const info = document.createElement("span");
  info.textContent = `Page ${page} of ${totalPages}`;
  info.style.cssText = "color:#aaa; font-size:12px; margin-left:8px;";
  container.appendChild(info);
}

// --- 7. VIEW ALL ENTRIES MODAL ---
let allModalLogs = [];

window.viewAllEntries = async () => {
  const modal = document.getElementById('viewAllModal');
  const modalTable = document.getElementById('modalLogTable');
  if (!modal || !modalTable) return;

  // Lock body + admin section scroll — modal lang ang mag-scroll
  document.body.classList.add('modal-open');
  document.documentElement.style.overflow = 'hidden';

  // Fade-in for .modal class modals (display:none based)
  modal.style.opacity = '0';
  modal.style.transition = 'opacity 0.25s ease';
  modal.style.display = 'flex';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => { modal.style.opacity = '1'; });
  });

  modalTable.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#aaa;">Loading...</td></tr>';

  try {
    await loadPersonNameMap();
    const q = query(collection(db, "visitorLogbook"), orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    allModalLogs = [];
    snapshot.forEach(docSnap => { allModalLogs.push(docSnap.data()); });
    // Apply date range filter if active
    const filteredModalLogs = applyRangeToLogs(allModalLogs.map(d => ({ data: d }))).map(e => e.data);
    populateModalFilters(allModalLogs);
    renderModalTable(filteredModalLogs);
    // Show filter note in modal if active
    const countEl = document.getElementById('modalResultCount');
    if (activeDateRange && countEl) {
      const fmt = (s) => new Date(s + 'T00:00:00').toLocaleDateString('en-PH', { month:'short', day:'numeric', year:'numeric' });
      document.getElementById('modalResultCount').insertAdjacentHTML('afterend',
        `<span id="modalRangeNote" style="color:#4fc3f7; font-size:11px; margin-left:8px;">
          (filtered: ${fmt(activeDateRange.startStr)} – ${fmt(activeDateRange.endStr)})
        </span>`
      );
    }
  } catch (err) {
    modalTable.innerHTML = `<tr><td colspan="7" style="color:red; text-align:center;">Error loading records.</td></tr>`;
  }
};

function populateModalFilters(logs) {
  const dates    = [...new Set(logs.map(d => d.date))].sort().reverse();
  const personIds = [...new Set(logs.map(d => d.personToVisit))].sort();
  const persons  = personIds.map(id => ({ id, label: getPersonLabel(id) }));
  const purposes = [...new Set(logs.map(d => d.purpose))].sort();

  const fill = (id, values) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const first = sel.options[0].outerHTML;
    sel.innerHTML = first;
    values.forEach(v => {
      const opt = document.createElement('option');
      if (typeof v === 'object') {
        opt.value = v.id;
        opt.textContent = v.label;
      } else {
        opt.value = v;
        opt.textContent = v;
      }
      sel.appendChild(opt);
    });
  };

  fill('filterDate', dates);
  fill('filterPerson', persons);
  fill('filterPurpose', purposes);
}

// ── MODAL PAGINATION STATE ──
let modalCurrentPage  = 1;
let modalPerPage      = 10;
let modalFilteredLogs = [];

function renderModalTable(logs) {
  modalFilteredLogs = logs;
  modalCurrentPage  = 1;
  renderModalPage();
}

function renderModalPage() {
  const modalTable = document.getElementById('modalLogTable');
  const countEl    = document.getElementById('modalResultCount');
  if (!modalTable) return;

  const logs       = modalFilteredLogs;
  const totalPages = Math.ceil(logs.length / modalPerPage);
  const start      = (modalCurrentPage - 1) * modalPerPage;
  const end        = Math.min(start + modalPerPage, logs.length);
  const pageData   = logs.slice(start, end);

  modalTable.innerHTML = '';

  if (logs.length === 0) {
    modalTable.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#aaa; padding:20px;">No records found.</td></tr>';
    if (countEl) countEl.textContent = '0';
    renderModalPagination(0, 1);
    return;
  }

  pageData.forEach((data, i) => {
    const globalIdx = start + i;
    let displayDate = data.date && data.date !== 'undefined' ? data.date : '—';
    let displayTime = data.time && data.time !== 'undefined' ? data.time : '—';
    if ((displayDate === '—' || displayTime === '—') && data.createdAt?.seconds) {
      const ts = new Date(data.createdAt.seconds * 1000);
      if (displayDate === '—') displayDate = ts.toLocaleDateString();
      if (displayTime === '—') displayTime = ts.toLocaleTimeString();
    }

    modalTable.innerHTML += `<tr style="opacity:0; animation: rowFadeIn 0.25s ease ${i * 0.03}s forwards;">
      <td style="text-align:center; font-weight:bold; color:#ff9800;">${globalIdx + 1}</td>
      <td>${displayDate}</td>
      <td>${displayTime}</td>
      <td><strong>${data.visitorName.toUpperCase()}</strong></td>
      <td>${getPersonLabel(data.personToVisit)}</td>
      <td>${data.purpose || '—'}</td>
      <td><img src="${data.signature}" width="80" style="background:white; border-radius:4px;"></td>
    </tr>`;
  });

  if (countEl) countEl.textContent = logs.length;
  renderModalPagination(logs.length, totalPages);
}

function renderModalPagination(total, totalPages) {
  const btnsContainer = document.getElementById('modalPaginationBtns');
  const pageInfo      = document.getElementById('modalPageInfo');
  if (!btnsContainer) return;

  btnsContainer.innerHTML = '';

  const start = (modalCurrentPage - 1) * modalPerPage + 1;
  const end   = Math.min(modalCurrentPage * modalPerPage, total);
  if (pageInfo) pageInfo.textContent = total > 0 ? `${start}–${end} of ${total}` : '0 records';

  if (totalPages <= 1) return;

  const btnStyle = (active, disabled = false) =>
    `padding:6px 12px; border-radius:6px; border:none; cursor:${disabled ? 'not-allowed' : 'pointer'}; font-weight:bold; font-size:13px;
     background:${active ? '#ff9800' : 'rgba(255,255,255,0.1)'};
     color:${active ? 'white' : '#ccc'};
     box-shadow:${active ? '0 3px 8px rgba(255,152,0,0.4)' : 'none'};
     opacity:${disabled ? '0.4' : '1'};
     transition: background 0.18s ease, color 0.18s ease, transform 0.15s ease;`;

  // Prev
  const prev = document.createElement('button');
  prev.textContent = '← Prev';
  prev.style.cssText = btnStyle(false, modalCurrentPage === 1);
  prev.disabled = modalCurrentPage === 1;
  prev.onclick = () => { modalCurrentPage--; renderModalPage(); };
  btnsContainer.appendChild(prev);

  // Page numbers with ellipsis
  const makePageRange = () => {
    const range = [];
    if (totalPages <= 6) {
      for (let i = 1; i <= totalPages; i++) range.push(i);
    } else {
      range.push(1);
      if (modalCurrentPage > 3) range.push('...');
      for (let i = Math.max(2, modalCurrentPage - 1); i <= Math.min(totalPages - 1, modalCurrentPage + 1); i++) range.push(i);
      if (modalCurrentPage < totalPages - 2) range.push('...');
      range.push(totalPages);
    }
    return range;
  };

  makePageRange().forEach(p => {
    const btn = document.createElement('button');
    btn.textContent = p;
    if (p === '...') {
      btn.style.cssText = 'padding:6px 8px; border:none; background:transparent; color:#aaa; cursor:default; font-size:13px;';
      btn.disabled = true;
    } else {
      btn.style.cssText = btnStyle(p === modalCurrentPage);
      btn.onmouseenter = function() { if (!this.disabled) this.style.transform = 'translateY(-2px)'; };
      btn.onmouseleave = function() { this.style.transform = ''; };
      btn.onclick = ((pg) => () => { modalCurrentPage = pg; renderModalPage(); })(p);
    }
    btnsContainer.appendChild(btn);
  });

  // Next
  const next = document.createElement('button');
  next.textContent = 'Next →';
  next.style.cssText = btnStyle(false, modalCurrentPage === totalPages);
  next.disabled = modalCurrentPage === totalPages;
  next.onclick = () => { modalCurrentPage++; renderModalPage(); };
  btnsContainer.appendChild(next);
}

window.changeModalPerPage = () => {
  const sel = document.getElementById('modalPerPage');
  if (sel) modalPerPage = parseInt(sel.value);
  modalCurrentPage = 1;
  renderModalPage();
};

window.applyModalFilters = () => {
  const search  = (document.getElementById('modalSearchBar')?.value || '').toLowerCase();
  const date    = document.getElementById('filterDate')?.value || '';
  const person  = document.getElementById('filterPerson')?.value || '';
  const purpose = document.getElementById('filterPurpose')?.value || '';

  const filtered = allModalLogs.filter(d => {
    const matchSearch = !search ||
      d.visitorName.toLowerCase().includes(search) ||
      (d.personToVisit || '').toLowerCase().includes(search) ||
      (d.purpose || '').toLowerCase().includes(search);
    const matchDate    = !date    || d.date === date;
    const matchPerson  = !person  || d.personToVisit === person;
    const matchPurpose = !purpose || d.purpose === purpose;
    return matchSearch && matchDate && matchPerson && matchPurpose;
  });

  renderModalTable(filtered);
};

window.clearModalFilters = () => {
  const fields = ['modalSearchBar', 'filterDate', 'filterPerson', 'filterPurpose'];
  fields.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  renderModalTable(allModalLogs);
};

window.closeModal = () => {
  const modal = document.getElementById('viewAllModal');
  if (!modal) return;
  modal.style.opacity = '0';
  setTimeout(() => {
    modal.style.display = 'none';
    // Unlock body + admin section scroll
    document.body.classList.remove('modal-open');
    document.documentElement.style.overflow = '';
  }, 250);
};

document.addEventListener('DOMContentLoaded', () => {
  const searchBar = document.getElementById('modalSearchBar');
  if (searchBar) {
    searchBar.addEventListener('input', () => applyModalFilters());
  }

  // Inject row fade-in keyframe if not already present
  if (!document.getElementById('rowFadeInStyle')) {
    const style = document.createElement('style');
    style.id = 'rowFadeInStyle';
    style.textContent = `
      @keyframes rowFadeIn {
        from { opacity: 0; transform: translateY(6px); }
        to   { opacity: 1; transform: translateY(0); }
      }
    `;
    document.head.appendChild(style);
  }
});

// --- 8. EXPORT TO EXCEL ---
window.exportToExcel = () => {
  openModal('exportModal');
};

window.confirmExport = async () => {
  closeModal_animated('exportModal');
  try {
    await loadPersonNameMap();
    const q = query(collection(db, "visitorLogbook"), orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return alert("No data to export.");

    let allRows = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data();
      allRows.push({ data });
    });

    // Apply date range filter
    const filtered = applyRangeToLogs(allRows);
    if (filtered.length === 0) return alert("Walang entries sa napiling date range.");

    const rows = [];
    filtered.forEach(entry => {
      const data = entry.data;
      let date = data.date && data.date !== 'undefined' ? data.date : '—';
      let time = data.time && data.time !== 'undefined' ? data.time : '—';
      if ((date === '—' || time === '—') && data.createdAt?.seconds) {
        const ts = new Date(data.createdAt.seconds * 1000);
        if (date === '—') date = ts.toLocaleDateString();
        if (time === '—') time = ts.toLocaleTimeString();
      }
      rows.push([date, time, (data.visitorName || '').toUpperCase(), getPersonLabel(data.personToVisit), data.purpose || '—']);
    });

    const ws = {};

    const setCell = (ref, value, style) => {
      ws[ref] = { v: value, t: typeof value === 'number' ? 'n' : 's', s: style };
    };

    const uniStyle = {
      font: { bold: true, sz: 14, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '1A3A5A' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: { top: { style: 'thin', color: { rgb: '1A3A5A' } }, bottom: { style: 'thin', color: { rgb: '1A3A5A' } }, left: { style: 'thin', color: { rgb: '1A3A5A' } }, right: { style: 'thin', color: { rgb: '1A3A5A' } } }
    };
    const collegeStyle = {
      font: { bold: true, sz: 12, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: 'E67E22' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: { top: { style: 'thin', color: { rgb: 'E67E22' } }, bottom: { style: 'thin', color: { rgb: 'E67E22' } }, left: { style: 'thin', color: { rgb: 'E67E22' } }, right: { style: 'thin', color: { rgb: 'E67E22' } } }
    };
    const officeStyle = {
      font: { bold: false, sz: 10, color: { rgb: '555555' } },
      fill: { fgColor: { rgb: 'F0F4F8' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: { top: { style: 'thin', color: { rgb: 'CCCCCC' } }, bottom: { style: 'thin', color: { rgb: 'CCCCCC' } }, left: { style: 'thin', color: { rgb: 'CCCCCC' } }, right: { style: 'thin', color: { rgb: 'CCCCCC' } } }
    };
    const dateInfoStyle = {
      font: { bold: false, sz: 9, color: { rgb: '777777' } },
      fill: { fgColor: { rgb: 'FFFFFF' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
    };
    const colHeaderStyle = {
      font: { bold: true, sz: 10, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '1A3A5A' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: { top: { style: 'thin', color: { rgb: '000000' } }, bottom: { style: 'thin', color: { rgb: '000000' } }, left: { style: 'thin', color: { rgb: '000000' } }, right: { style: 'thin', color: { rgb: '000000' } } }
    };

    const COLS = ['A','B','C','D','E','F'];

    setCell('A1', 'MINDORO STATE UNIVERSITY MAIN CAMPUS', uniStyle);
    for (let i = 1; i < 6; i++) setCell(COLS[i]+'1', '', uniStyle);
    setCell('A2', 'COLLEGE OF COMPUTER STUDIES', collegeStyle);
    for (let i = 1; i < 6; i++) setCell(COLS[i]+'2', '', collegeStyle);
    setCell('A3', 'CCS Faculty Office — Visitor Logbook', officeStyle);
    for (let i = 1; i < 6; i++) setCell(COLS[i]+'3', '', officeStyle);
    for (let i = 0; i < 6; i++) setCell(COLS[i]+'4', '', {});

    const rangeNote = activeDateRange
      ? `  |  Period: ${new Date(activeDateRange.startStr + 'T00:00:00').toLocaleDateString('en-PH', {year:'numeric',month:'long',day:'numeric'})} – ${new Date(activeDateRange.endStr + 'T00:00:00').toLocaleDateString('en-PH', {year:'numeric',month:'long',day:'numeric'})}`
      : '';
    const dateStr = `Date Printed: ${new Date().toLocaleDateString('en-PH', { year:'numeric', month:'long', day:'numeric' })}   |   Total Entries: ${rows.length}${rangeNote}`;
    setCell('A5', dateStr, dateInfoStyle);
    for (let i = 1; i < 6; i++) setCell(COLS[i]+'5', '', dateInfoStyle);
    for (let r = 6; r <= 7; r++) for (let i = 0; i < 6; i++) setCell(COLS[i]+r, '', {});

    const headers = ['#', 'DATE', 'TIME', 'VISITOR NAME', 'PERSON TO VISIT', 'PURPOSE'];
    headers.forEach((h, i) => setCell(COLS[i]+'8', h, colHeaderStyle));

    rows.forEach((row, i) => {
      const r = 9 + i;
      const isEven = i % 2 === 0;
      const dStyle = {
        fill: { fgColor: { rgb: isEven ? 'FFFFFF' : 'F2F2F2' } },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: { top: { style: 'thin', color: { rgb: 'CCCCCC' } }, bottom: { style: 'thin', color: { rgb: 'CCCCCC' } }, left: { style: 'thin', color: { rgb: 'CCCCCC' } }, right: { style: 'thin', color: { rgb: 'CCCCCC' } } }
      };
      setCell(COLS[0]+r, i+1, { ...dStyle, font: { bold: true } });
      row.forEach((val, c) => setCell(COLS[c+1]+r, val, dStyle));
    });

    ws['!ref'] = `A1:F${8 + rows.length}`;
    ws['!merges'] = [
      { s:{r:0,c:0}, e:{r:0,c:5} },
      { s:{r:1,c:0}, e:{r:1,c:5} },
      { s:{r:2,c:0}, e:{r:2,c:5} },
      { s:{r:3,c:0}, e:{r:3,c:5} },
      { s:{r:4,c:0}, e:{r:4,c:5} },
      { s:{r:5,c:0}, e:{r:5,c:5} },
      { s:{r:6,c:0}, e:{r:6,c:5} },
    ];
    ws['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 14 }, { wch: 28 }, { wch: 28 }, { wch: 32 }];
    ws['!rows'] = [
      { hpt: 28 }, { hpt: 22 }, { hpt: 16 }, { hpt: 6  },
      { hpt: 14 }, { hpt: 6  }, { hpt: 6  }, { hpt: 18 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Visitor Logbook');
    XLSX.writeFile(wb, 'CCS_Visitor_Logbook_Report.xlsx');

  } catch (error) {
    alert('Error exporting: ' + error.message);
  }
};

// --- 9. PRINT TO PDF ---
window.printPDF = async () => {
  try {
    await loadPersonNameMap();
    const q = query(collection(db, "visitorLogbook"), orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    const printWindow = window.open('', '_blank');

    let allEntries = [];
    snapshot.forEach(docSnap => allEntries.push({ data: docSnap.data() }));

    // Apply date range filter
    const filteredEntries = applyRangeToLogs(allEntries);
    if (filteredEntries.length === 0) return alert("Walang entries sa napiling date range.");

    let tableRows = '';
    let rowNum = 1;
    const rangeHeader = activeDateRange
      ? `Period: ${new Date(activeDateRange.startStr + 'T00:00:00').toLocaleDateString('en-PH', {year:'numeric',month:'long',day:'numeric'})} – ${new Date(activeDateRange.endStr + 'T00:00:00').toLocaleDateString('en-PH', {year:'numeric',month:'long',day:'numeric'})}`
      : 'All Records';

    filteredEntries.forEach(entry => {
      const data = entry.data;
      let displayDate = data.date && data.date !== 'undefined' ? data.date : '—';
      let displayTime = data.time && data.time !== 'undefined' ? data.time : '—';
      if ((displayDate === '—' || displayTime === '—') && data.createdAt?.seconds) {
        const ts = new Date(data.createdAt.seconds * 1000);
        if (displayDate === '—') displayDate = ts.toLocaleDateString();
        if (displayTime === '—') displayTime = ts.toLocaleTimeString();
      }
      const bgColor = rowNum % 2 === 0 ? '#f9f9f9' : '#ffffff';
      tableRows += `
        <tr style="background:${bgColor};">
          <td style="text-align:center;">${rowNum}</td>
          <td style="text-align:center;">${displayDate}</td>
          <td style="text-align:center;">${displayTime}</td>
          <td>${(data.visitorName || '').toUpperCase()}</td>
          <td>${getPersonLabel(data.personToVisit)}</td>
          <td>${data.purpose || '—'}</td>
          <td style="text-align:center;"><img src="${data.signature}" style="width:80px; height:35px; object-fit:contain; background:white;"></td>
        </tr>
      `;
      rowNum++;
    });

    printWindow.document.write(`
      <html>
      <head>
        <title>Visitor Logbook Report</title>
        <style>
          @page { size: landscape; margin: 15mm; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: Arial, sans-serif; padding: 10px; }
          .report-header { text-align: center; margin-bottom: 14px; border-bottom: 2px solid #e67e22; padding-bottom: 10px; }
          .report-header h1 { font-size: 15px; color: #1a3a5a; letter-spacing: 1px; text-transform: uppercase; }
          .report-header p  { font-size: 10px; color: #666; margin-top: 3px; }
          .report-header .range-badge { display:inline-block; margin-top:6px; background:#1a3a5a; color:white; padding:3px 10px; border-radius:20px; font-size:10px; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
          thead tr { background-color: #1a3a5a; color: white; }
          th { padding: 8px 10px; text-align: center; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; border: 1px solid #1a3a5a; white-space: nowrap; }
          td { padding: 7px 10px; border: 1px solid #ddd; color: #333; vertical-align: middle; }
          col.col-no   { width: 4%; }
          col.col-date { width: 9%; }
          col.col-time { width: 10%; }
          col.col-name { width: 20%; }
          col.col-visit{ width: 18%; }
          col.col-purp { width: 22%; }
          col.col-sig  { width: 17%; }
          .print-date { font-size: 9px; color: #999; text-align: right; margin-bottom: 6px; }
        </style>
      </head>
      <body>
        <div class="print-date">Printed: ${new Date().toLocaleString()}</div>
        <div class="report-header">
          <h1>Mindoro State University — College of Computer Studies</h1>
          <p>Visitor Logbook Report — CCS Faculty Office</p>
          <div class="range-badge"> ${rangeHeader} &nbsp;|&nbsp; Total: ${filteredEntries.length} entries</div>
        </div>
        <table>
          <colgroup>
            <col class="col-no"><col class="col-date"><col class="col-time">
            <col class="col-name"><col class="col-visit"><col class="col-purp"><col class="col-sig">
          </colgroup>
          <thead>
            <tr>
              <th>#</th><th>Date</th><th>Time</th>
              <th>Visitor Name</th><th>Person to Visit</th><th>Purpose</th><th>Signature</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
        <script>window.onload = function() { window.print(); };<\/script>
      </body>
      </html>
    `);
    printWindow.document.close();
  } catch (err) {
    alert("Error printing PDF.");
  }
};

// --- 10. LOGOUT ---
window.logout = () => {
  openModal('logoutModal');
  
  const logoutYes = document.getElementById('logoutYes');
  const logoutNo = document.getElementById('logoutNo');
  
  // Clear previous listeners to avoid duplicate calls
  logoutYes.onclick = () => {
    closeModal_animated('logoutModal', () => {
      performLogout();
    });
  };
  
  logoutNo.onclick = () => {
    closeModal_animated('logoutModal');
  };
};

// Helper function to perform the actual logout
function performLogout() {
  signOut(auth).then(() => {
    localStorage.clear();
    const userView = document.getElementById('visitor-form-section');
    const adminView = document.getElementById('admin-only-section');
    if (adminView) {
      adminView.style.opacity = '0';
      adminView.style.transition = 'opacity 0.25s ease';
      setTimeout(() => {
        adminView.style.display = 'none';
        adminView.style.opacity = '';
        adminView.style.transition = '';
        if (userView) userView.style.display = 'block';
      }, 250);
    } else {
      if (userView) userView.style.display = 'block';
    }
    document.getElementById('adminLoginBtn').style.display = 'inline-block';
    document.getElementById('logoutBtn').style.display = 'none';
  });
}

// --- 11. DELETE ENTRY ---
window.deleteEntry = (id) => {
  const modal = document.getElementById('confirmModal');
  if (!modal) {
    if (confirm("Are you sure you want to delete this entry?")) {
      deleteDoc(doc(db, "visitorLogbook", id)).then(() => loadLogs());
    }
    return;
  }

  openModal('confirmModal');

  document.getElementById('confirmYes').onclick = async () => {
    closeModal_animated('confirmModal', async () => {
      await deleteDoc(doc(db, "visitorLogbook", id));
      await loadLogs();
      const filtered = applyRangeToLogs(allLogs);
      const totalPages = Math.ceil(filtered.length / ROWS_PER_PAGE);
      if (currentPage > totalPages && totalPages > 0) currentPage = totalPages;
      renderPage(currentPage, filtered);
    });
  };

  document.getElementById('confirmNo').onclick = () => {
    closeModal_animated('confirmModal');
  };
};