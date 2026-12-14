// ====== PRINT FUNCTIONS ======
function printClassLayout() {
  // Se si sta sfogliando una disposizione passata si stampa quella.
  const overlay = document.getElementById('seatingHistoryOverlay');
  const showingHistory = overlay && overlay.classList.contains('active');
  const chart = showingHistory ? overlay : document.getElementById('seatingChart');
  if (!chart) return;
  // Clona il seating chart
  const clone = chart.cloneNode(true);
  if (showingHistory) {
    clone.style.position = 'relative';
    clone.style.inset = 'auto';
    clone.style.height = (chart.scrollHeight) + 'px';
  }
  // Rimuovi bottoni e controlli
  clone.querySelectorAll('button, .selection-box').forEach(el => el.remove());
  // Prepara contenuto per stampa
  const style = document.createElement('style');
  style.textContent = `@media print { body { margin: 0; } .student-seat, .teacher-desk { box-shadow: none !important; } }`;
  const win = window.open('', '', 'width=900,height=1200');
  win.document.write('<html><head><title>Stampa Layout Classe</title>');
  win.document.write('<link rel="stylesheet" href="style.css">');
  win.document.write(style.outerHTML);
  win.document.write('</head><body>');
  win.document.write('<h2>Layout Classe</h2>');
  win.document.write(clone.outerHTML);
  win.document.write('</body></html>');
  win.document.close();
  win.focus();
  setTimeout(() => { win.print(); win.close(); }, 500);
}

function printClassroomLayout() {
  const chart = document.getElementById('classroomEditorChart');
  if (!chart) return;
  // Clona il chart
  const clone = chart.cloneNode(true);
  // Rimuovi bottoni, nomi studenti
  clone.querySelectorAll('button, .selection-box, .student-name').forEach(el => el.remove());
  // Prepara contenuto per stampa
  const style = document.createElement('style');
  style.textContent = `@media print { body { margin: 0; } .student-seat, .teacher-desk { box-shadow: none !important; } }`;
  const win = window.open('', '', 'width=900,height=1200');
  win.document.write('<html><head><title>Stampa Layout Banchi</title>');
  win.document.write('<link rel="stylesheet" href="style.css">');
  win.document.write(style.outerHTML);
  win.document.write('</head><body>');
  win.document.write('<h2>Layout Banchi</h2>');
  win.document.write(clone.outerHTML);
  win.document.write('</body></html>');
  win.document.close();
  win.focus();
  setTimeout(() => { win.print(); win.close(); }, 500);
}
// Chiudi modale generica
function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
}
// ===== EDIT CLASS MODAL (rinomina classe + elenco alunni) =====
function showEditClassModal() {
  const modal = document.getElementById('editClassModal');
  if (!currentClassId) return;
  const cls = classes.find(c => c.id === currentClassId);
  if (!cls) return;
  document.getElementById('editClassNameInput').value = cls.name;
  renderEditClassColorSwatches();
  // Ordina studenti per cognome
  let students = [...cls.students];
  students.sort((a, b) => {
    const aSurname = (a.fullName || '').split(' ')[0].toLowerCase();
    const bSurname = (b.fullName || '').split(' ')[0].toLowerCase();
    if (aSurname < bSurname) return -1;
    if (aSurname > bSurname) return 1;
    return 0;
  });
  // Genera tabella
  let html = '<table class="student-table" style="width:100%; border-collapse:collapse;">';
  html += '<thead><tr><th style="width:40px;">#</th><th>Surname</th><th>Name</th><th></th></tr></thead><tbody>';
  students.forEach((s, i) => {
    const parts = (s.fullName || '').split(' ');
    const surname = parts[0] || '';
    const name = parts.slice(1).join(' ') || '';
    html += `<tr>
      <td style="text-align:center;">${i+1}</td>
      <td><input type="text" class="student-surname" value="${surname}" data-idx="${i}" style="width:90%;"></td>
      <td><input type="text" class="student-name" value="${name}" data-idx="${i}" style="width:90%;"></td>
      <td><button class="btn btn-small btn-danger" onclick="removeStudentRow(${i})">×</button></td>
    </tr>`;
  });
  html += '</tbody></table>';
  document.getElementById('studentTableContainer').innerHTML = html;
  modal.classList.add('active');
  // Gestione aggiunta riga
  document.getElementById('addStudentBtn').onclick = function() {
    addStudentRow();
  };
  // Gestione salvataggio
  document.getElementById('saveStudentListBtn').onclick = function() {
    saveEditClassModal();
  };
}

// ===== COLORE CLASSE (spostato qui da Teacher Registro: da qui in poi è
// l'UNICO punto dove si sceglie, condiviso — users/{uid}/grading/settings/
// classColors — con Teacher Registro e Panoramica Prof, che continuano a
// leggerlo in sola lettura come già facevano. =====
const CLASS_COLOR_PALETTE = ['#f08080', '#f4a460', '#ffd700', '#98fb98', '#6495ed', '#ba55d3'];

function renderEditClassColorSwatches() {
  const container = document.getElementById('editClassColorSwatches');
  if (!container || !currentClassId) return;
  const current = (classColors[currentClassId] || '').toLowerCase();

  container.innerHTML = '';

  CLASS_COLOR_PALETTE.forEach(color => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'color-swatch' + (current === color.toLowerCase() ? ' selected' : '');
    sw.style.background = color;
    sw.title = color;
    // Uno swatch fisso è una scelta già "definitiva": nessun trascinamento
    // in corso, quindi si può ridisegnare/salvare subito.
    sw.onclick = () => selectClassColor(color, { commit: true });
    container.appendChild(sw);
  });

  // Pallino arcobaleno: cliccandolo si apre il selettore colore nativo per
  // crearne uno personalizzato (l'input è invisibile ma sovrapposto al
  // pallino, così il click ci arriva comunque). Stesso pattern di Teacher Registro.
  //
  // IMPORTANTE: mentre il popup nativo del colore è aperto, questo <input>
  // non va MAI ricreato/rimosso dal DOM — il browser lo chiuderebbe
  // all'istante. Per questo 'input' (che scatta a ogni trascinamento nel
  // selettore) chiama selectClassColor in modalità "solo anteprima"
  // (commit: false), che NON tocca questo elemento; solo 'change' (quando
  // la scelta è confermata e il popup si è già chiuso da solo) fa il
  // salvataggio vero e ridisegna gli swatch.
  const customWrapper = document.createElement('div');
  customWrapper.className = 'color-custom-wrapper';
  customWrapper.title = 'Crea un colore personalizzato';
  const customDot = document.createElement('span');
  customDot.className = 'color-custom-dot';
  customWrapper.appendChild(customDot);
  const customInput = document.createElement('input');
  customInput.type = 'color';
  customInput.className = 'color-custom-input';
  customInput.value = classColors[currentClassId] || '#cccccc';
  customInput.oninput = (e) => selectClassColor(e.target.value, { commit: false });
  customInput.onchange = (e) => selectClassColor(e.target.value, { commit: true });
  customWrapper.appendChild(customInput);
  container.appendChild(customWrapper);

  updateEditClassColorPreview();
}

// Aggiorna SOLO il pallino di anteprima grande e l'etichetta esadecimale,
// senza toccare il resto della modale (in particolare senza ricreare
// l'<input type="color">). È la funzione da chiamare durante il
// trascinamento nel selettore nativo: un feedback immediato senza
// interrompere il popup che l'utente sta ancora usando.
function updateEditClassColorPreview() {
  const preview = document.getElementById('editClassColorPreview');
  const hexLabel = document.getElementById('editClassColorHex');
  const cls = classes.find(c => c.id === currentClassId);
  const hex = classColors[currentClassId] || '';

  if (preview) {
    preview.style.background = hex || 'transparent';
    preview.textContent = (cls && cls.name ? cls.name.charAt(0) : '?').toUpperCase();
  }
  if (hexLabel) hexLabel.textContent = hex ? hex.toUpperCase() : '';
}

// commit: false -> anteprima "al volo" mentre si trascina nel selettore
// nativo (nessun ridisegno degli swatch, nessun salvataggio su Firebase).
// commit: true (default) -> scelta definitiva: ridisegna gli swatch e
// salva davvero.
function selectClassColor(hex, opts = {}) {
  if (!currentClassId) return;
  const commit = opts.commit !== false;

  // Aggiorna subito la cache locale e l'anteprima per un feedback immediato.
  classColors[currentClassId] = hex;
  updateEditClassColorPreview();
  const classNameEl = document.getElementById('className');
  if (classNameEl && currentClassId) {
    classNameEl.style.borderLeft = `6px solid ${hex}`;
    classNameEl.style.paddingLeft = '12px';
  }

  if (!commit) return;

  renderEditClassColorSwatches();
  renderClassList();
  saveClassColor(currentClassId, hex);
}

async function saveClassColor(classId, hex) {
  try {
    const userRef = window.firebaseRef(window.firebaseDb, 'users/' + window.currentUser.uid);
    // IMPORTANTE: update() con una chiave "a percorso" (non set() sull'intero
    // nodo utente), così scriviamo solo questo colore senza toccare il resto
    // di "grading" (voti, verifiche...) di Teacher Registro.
    await window.firebaseUpdate(userRef, {
      ['grading/settings/classColors/' + classId]: hex
    });
    if (typeof showSyncIndicator === 'function') showSyncIndicator('✓ Colore classe aggiornato');
  } catch (error) {
    console.error('Errore salvataggio colore classe:', error);
    if (typeof showSyncIndicator === 'function') showSyncIndicator('❌ Errore salvataggio colore', false);
  }
}

function addStudentRow() {
  const table = document.querySelector('#studentTableContainer tbody');
  const idx = table.rows.length;
  const tr = document.createElement('tr');
  tr.innerHTML = `<td style="text-align:center;">${idx+1}</td>
    <td><input type="text" class="student-surname" value="" data-idx="${idx}" style="width:90%;"></td>
    <td><input type="text" class="student-name" value="" data-idx="${idx}" style="width:90%;"></td>
    <td><button class="btn btn-small btn-danger" onclick="removeStudentRow(${idx})">×</button></td>`;
  table.appendChild(tr);
}

function removeStudentRow(idx) {
  const table = document.querySelector('#studentTableContainer tbody');
  if (table && table.rows[idx]) table.deleteRow(idx);
  // Rinumera le righe
  Array.from(table.rows).forEach((row, i) => {
    row.cells[0].textContent = i+1;
    row.querySelectorAll('input').forEach(inp => inp.setAttribute('data-idx', i));
    row.cells[3].querySelector('button').setAttribute('onclick', `removeStudentRow(${i})`);
  });
}

function saveEditClassModal() {
  if (!currentClassId) return;
  const cls = classes.find(c => c.id === currentClassId);
  if (!cls) return;
  // Nome classe
  const newName = document.getElementById('editClassNameInput').value.trim();
  if (newName) cls.name = newName;
  // Elenco alunni
  const table = document.querySelector('#studentTableContainer tbody');
  const newStudents = [];
  Array.from(table.rows).forEach(row => {
    const surname = row.querySelector('.student-surname').value.trim();
    const name = row.querySelector('.student-name').value.trim();
    if (surname && name) {
      newStudents.push({
        fullName: surname + ' ' + name,
        displayName: name + ' ' + surname.charAt(0) + '.'
      });
    }
  });
  // Ordina per cognome
  newStudents.sort((a, b) => {
    const aSurname = (a.fullName || '').split(' ')[0].toLowerCase();
    const bSurname = (b.fullName || '').split(' ')[0].toLowerCase();
    if (aSurname < bSurname) return -1;
    if (aSurname > bSurname) return 1;
    return 0;
  });
  cls.students = newStudents;
  document.getElementById('className').textContent = cls.name;
  debouncedSave();
  closeModal('editClassModal');
  renderClassList();
  renderSeatingChart();
}
// ========== GRADES BUTTON ========== 
document.addEventListener('DOMContentLoaded', function() {
  const gradesBtn = document.getElementById('gradesBtn');
  if (gradesBtn) {
    gradesBtn.addEventListener('click', function() {
      window.open('https://paolafatigato.github.io/RegistroTeacher/', '_blank');
    });
  }
  const newYearBtn = document.getElementById('newYearBtn');
  if (newYearBtn) {
    newYearBtn.addEventListener('click', startNewSchoolYear);
  }
  const schoolYearsCountSelect = document.getElementById('schoolYearsCountSelect');
  if (schoolYearsCountSelect) {
    schoolYearsCountSelect.addEventListener('change', (e) => {
      saveSchoolYearsCount(parseInt(e.target.value, 10) || 3);
    });
  }
  // ⚙️ Menu impostazioni: Anni scuola / Inizio anno nuovo / Logout
  const settingsMenuBtn = document.getElementById('settingsMenuBtn');
  const settingsDropdown = document.getElementById('settingsDropdown');
  if (settingsMenuBtn && settingsDropdown) {
    settingsMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      settingsDropdown.classList.toggle('active');
    });
    settingsDropdown.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', () => {
      settingsDropdown.classList.remove('active');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') settingsDropdown.classList.remove('active');
    });
  }

  // Riordino trascinabile per le card di classi e aule (vedi enableCardReorder).
  enableCardReorder('classList', '.class-card', () => classes);
  enableCardReorder('classroomList', '.classroom-card', () => classrooms);
});
function createRandomGroupsBySize() {
  const input = document.getElementById('numPerGroupInput');
  let size = parseInt(input.value);
  if (isNaN(size) || size < 2) size = 2;
  const cls = classes.find(c => c.id === currentClassId);
  if (!cls || !Array.isArray(cls.students) || cls.students.length === 0) {
    document.getElementById('groupResults').innerHTML = '<p style="color:red">Nessuno studente nella classe.</p>';
    return;
  }
  // Copia e mescola gli studenti
  const students = [...cls.students];
  for (let i = students.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [students[i], students[j]] = [students[j], students[i]];
  }
  // Crea i gruppi da size persone (tieni oggetti, non solo stringhe)
  const groups = [];
  for (let i = 0; i < students.length; i += size) {
    groups.push(students.slice(i, i + size));
  }
  _lastGroups = groups;
  // Mostra i risultati
  let html = '';
  groups.forEach((group, i) => {
    const names = group.map(s => s.displayName || s.fullName).join(', ');
    html += `<div style="margin-bottom:10px;"><strong>Gruppo ${i + 1}:</strong> ${names}</div>`;
  });
  html += _arrangeBtn();
  document.getElementById('groupResults').innerHTML = html;
}
function createRandomGroupsFromInput() {
  const input = document.getElementById('numGroupsInput');
  let num = parseInt(input.value);
  if (isNaN(num) || num < 2) num = 2;
  createRandomGroups(num);
}
// Data structure
let classes = [];
let classrooms = [];
let currentClassId = null;
// Colori delle classi: arrivano da Teacher Registro (users/{uid}/grading/settings/classColors)
// Qui sono SOLO lettura: chi li imposta è Teacher Registro, Classroom Manager li mostra soltanto.
let classColors = {};
// Numero di anni del ciclo scolastico (3 = medie, 5 = superiori, ...): determina
// a quale numero le classi vengono archiviate invece che promosse. Impostato
// dal docente, salvato su users/{uid}/settings/schoolYearsCount.
let schoolYearsCount = 3;

// Deep-link da Teacher Registro: es. ?classId=123 oppure ?classId=123&action=students
// Serve per "portare l'utente su Classroom Manager" già sulla classe/azione giusta,
// dato che qui è la base per aggiungere/modificare classi e alunni.
const _deepLinkParams = new URLSearchParams(window.location.search);
const _deepLinkClassId = _deepLinkParams.get('classId');
const _deepLinkAction = _deepLinkParams.get('action');
let _deepLinkHandled = false;

function handleDeepLinkAfterLoad() {
  if (_deepLinkHandled) return;
  if (_deepLinkAction === 'newclass') {
    _deepLinkHandled = true;
    showAddClassModal();
    return;
  }
  if (_deepLinkClassId && classes.some(c => c.id === _deepLinkClassId)) {
    _deepLinkHandled = true;
    openClass(_deepLinkClassId);
    if (_deepLinkAction === 'students' || _deepLinkAction === 'rename') {
      showEditClassModal();
    }
  }
}
let _lastGroups = []; // ultimo set di gruppi creati, usato da arrangeGroupsOnSeats()
let currentClassroomId = null;
let isDragging = false;
let dragElement = null;
let offsetX = 0;
let offsetY = 0;
let editMode = false;
let studentMode = false;
let draggedStudentName = null;
let draggedFromSeat = null;
let selectedSeats = new Set();
let isSelecting = false;
let selectionStart = null;
let selectionBoxEl = null;
let selectionChartEl = null;
let dragGroupData = null;
let dragStartPoint = null;
let dragChartEl = null;

// ===== SEATING HISTORY: stato del browser dello storico disposizioni =====
let _seatingHistoryTimeline = [];
let _seatingHistoryIndex = 0;
let _seatingHistoryClassroomId = null;

// ========== UI FUNCTIONS ==========

function showLoginUI() {
  document.getElementById('loginPage').classList.remove('hidden');
  document.getElementById('homePage').classList.add('hidden');
  document.getElementById('classPage').classList.add('hidden');
  document.getElementById('classroomEditorPage').classList.add('hidden');
}

function showLoggedInUI(user) {
  document.getElementById('loginPage').classList.add('hidden');
  document.getElementById('homePage').classList.remove('hidden');
  document.getElementById('userAvatar').src = user.photoURL || '';
  document.getElementById('userName').textContent = user.displayName || user.email;
}

function showLoading(show) {
  document.getElementById('loadingIndicator').classList.toggle('hidden', !show);
  document.getElementById('mainContent').classList.toggle('hidden', show);
}

function showSyncIndicator(message, isSaving = false) {
  const indicator = document.getElementById('syncIndicator');
  indicator.textContent = message;
  indicator.classList.toggle('saving', isSaving);
  indicator.classList.add('show');
  setTimeout(() => indicator.classList.remove('show'), 2000);
}

/** Aggiorna il valore mostrato nel selettore "Anni scuola" in base a schoolYearsCount. */
function updateSchoolYearsCountSelect() {
  const select = document.getElementById('schoolYearsCountSelect');
  if (!select) return;
  select.value = String(schoolYearsCount);
}

/** Salva su Firebase il numero di anni scelto dal docente (users/{uid}/settings/schoolYearsCount). */
async function saveSchoolYearsCount(value) {
  schoolYearsCount = value;
  if (!window.currentUser || !window.firebaseDb || !window.firebaseRef || !window.firebaseUpdate) return;
  try {
    const userRef = window.firebaseRef(window.firebaseDb, 'users/' + window.currentUser.uid);
    await window.firebaseUpdate(userRef, { 'settings/schoolYearsCount': value });
    showSyncIndicator('✓ Anni scuola aggiornati');
  } catch (error) {
    console.error('Errore salvataggio anni scuola:', error);
    showSyncIndicator('❌ Errore salvataggio', false);
  }
}

// ========== FIREBASE DATA FUNCTIONS ==========

/**
 * Ripara i dati corrotti: classi senza "id", studenti senza fullName/displayName.
 * Idempotente: se i dati sono già corretti non cambia nulla.
 */
function normalizeLoadedData(rawClasses) {
  const arr = Array.isArray(rawClasses)
    ? rawClasses
    : Object.values(rawClasses || {});

  return arr.filter(Boolean).map((cls, idx) => {
    // Ripristina id della classe se mancante
    if (!cls.id) {
      cls.id = Date.now().toString() + idx;
    }

    // Normalizza studenti
    const rawStudents = Array.isArray(cls.students)
      ? cls.students
      : Object.values(cls.students || {});

    cls.students = rawStudents.filter(Boolean).map(s => {
      // Già corretto
      if (s.fullName && s.displayName) return s;

      // Corrotto: ha solo "name" (es. "Mario R.") → lo usiamo come entrambi
      const nameVal = s.name || s.fullName || s.displayName || '';
      return {
        fullName: nameVal,
        displayName: nameVal
      };
    });

    return cls;
  });
}

function loadUserData(userId) {
  showLoading(true);
  
  const userRef = window.firebaseRef(window.firebaseDb, 'users/' + userId);
  
  window.firebaseOnValue(userRef, (snapshot) => {
    const data = snapshot.val();
    
    if (data) {
      classes    = normalizeLoadedData(data.classes || []);
      classrooms = Array.isArray(data.classrooms)
        ? data.classrooms
        : Object.values(data.classrooms || {});
      // I colori delle classi vengono impostati in Teacher Registro e vivono in
      // users/{uid}/grading/settings/classColors: li leggiamo qui in sola lettura,
      // dallo stesso nodo utente già osservato, così restano sempre allineati.
      classColors = (data.grading && data.grading.settings && data.grading.settings.classColors) || {};
      // Numero di anni della scuola (3 = medie, 5 = superiori...): impostazione
      // propria di Classroom Manager, in users/{uid}/settings/schoolYearsCount.
      schoolYearsCount = (data.settings && Number(data.settings.schoolYearsCount)) || 3;
    } else {
      classes = [];
      classrooms = [];
      classColors = {};
      schoolYearsCount = 3;
    }
    
    renderClassList();
    renderClassroomList();
    updateSchoolYearsCountSelect();
    showLoading(false);
    handleDeepLinkAfterLoad();
  }, (error) => {
    console.error('Error loading data:', error);
    showLoading(false);
    alert('Error loading data. Please refresh the page.');
  });
}

async function saveToFirebase() {
  if (!window.currentUser) return;
  
  showSyncIndicator('💾 Saving...', true);
  
  try {
    const userRef = window.firebaseRef(window.firebaseDb, 'users/' + window.currentUser.uid);
    // IMPORTANTE: usiamo update() e non set(). set() sovrascriverebbe l'INTERO nodo
    // users/{uid}, cancellando "grading" (voti, verifiche, colori classi... di
    // Teacher Registro) ogni volta che qui si salva una classe o un'aula.
    // update() invece scrive solo le chiavi indicate, lasciando intatto il resto.
    await window.firebaseUpdate(userRef, {
      classes: classes,
      classrooms: classrooms,
      lastUpdated: new Date().toISOString()
    });
    showSyncIndicator('✓ Saved!', false);
  } catch (error) {
    console.error('Error saving:', error);
    showSyncIndicator('❌ Save failed', false);
  }
}

// ========== INIZIO ANNO NUOVO ==========

/**
 * Legge il numero iniziale nel nome di una classe (es. "1A" -> 1, "2 B" -> 2).
 * Ritorna null se il nome non inizia con un numero.
 */
function parseClassYearNumber(name) {
  const match = /^\s*(\d+)/.exec(name || '');
  return match ? parseInt(match[1], 10) : null;
}

/** Sostituisce SOLO il numero iniziale del nome classe, lasciando il resto invariato. */
function promoteClassName(name, newYearNumber) {
  return (name || '').replace(/^(\s*)(\d+)/, `$1${newYearNumber}`);
}

/** Etichetta anno scolastico corrente, es. "2026/2027". */
function computeSchoolYearLabel() {
  const now = new Date();
  const y = now.getFullYear();
  const startYear = now.getMonth() >= 7 ? y : y - 1; // da agosto in poi = inizio nuovo anno
  return `${startYear}/${startYear + 1}`;
}

/**
 * Inizio anno nuovo (durata del ciclo configurabile in "⚙️ Anni scuola",
 * variabile schoolYearsCount — 3 per le medie, 5 per le superiori, ecc.):
 * - le classi che iniziano per un numero < schoolYearsCount vengono promosse
 *   di un anno (es. con 5 anni: "1A"→"2A", "4B"→"5B")
 * - le classi che iniziano proprio per schoolYearsCount vengono archiviate
 *   (fine ciclo: con 5 anni succede alle "5ª", non alle "3ª")
 * - tutte le verifiche attuali (Teacher Registro) vengono archiviate e la
 *   lista verifiche riparte vuota; le verifiche archiviate restano
 *   selezionabili come modello per le nuove.
 * Nulla viene cancellato: le classi archiviate e le verifiche archiviate
 * restano salvate su Firebase (users/{uid}/archivedClasses e
 * users/{uid}/grading/archivedTests).
 */
async function startNewSchoolYear() {
  if (!window.currentUser || !window.firebaseDb || !window.firebaseRef || !window.firebaseUpdate || !window.firebaseOnValue) {
    alert('Devi essere connessa per avviare un nuovo anno scolastico.');
    return;
  }
  if (!classes.length) {
    alert('Non ci sono classi da promuovere.');
    return;
  }

  const promoted = [];
  const archived = [];
  const unrecognized = [];

  classes.forEach(cls => {
    const yearNum = parseClassYearNumber(cls.name);
    if (yearNum && yearNum > 0 && yearNum < schoolYearsCount) {
      promoted.push({ cls, newName: promoteClassName(cls.name, yearNum + 1) });
    } else if (yearNum === schoolYearsCount) {
      archived.push(cls);
    } else {
      unrecognized.push(cls);
    }
  });

  let summary = `📚 Inizio anno nuovo (ciclo di ${schoolYearsCount} anni) — riepilogo:\n\n`;
  promoted.forEach(p => { summary += `• ${p.cls.name} → ${p.newName}\n`; });
  archived.forEach(c => { summary += `• ${c.name} → ARCHIVIATA (fine ciclo)\n`; });
  if (unrecognized.length) {
    summary += `\n⚠️ Nome non riconosciuto (non inizia per un numero da 1 a ${schoolYearsCount}), lasciate invariate:\n`;
    unrecognized.forEach(c => { summary += `• ${c.name}\n`; });
  }
  summary += '\nVerranno inoltre archiviate TUTTE le verifiche attuali di Teacher Registro ' +
    '(resteranno disponibili come modello per le nuove verifiche).\n\nProcedere?';

  if (!confirm(summary)) return;

  showSyncIndicator('⏳ Avvio nuovo anno scolastico...', true);

  try {
    const userRef = window.firebaseRef(window.firebaseDb, 'users/' + window.currentUser.uid);

    // Lettura fresca (non dalla cache locale) per non perdere archivi già esistenti
    const snapshot = await new Promise((resolve, reject) => {
      window.firebaseOnValue(userRef, (s) => resolve(s), (e) => reject(e), { onlyOnce: true });
    });
    const data = snapshot.val() || {};

    // Ricalcola su dati freschi appena letti (non sulla cache locale) così la
    // scrittura è sempre coerente con quello che c'è davvero su Firebase.
    const freshClasses = normalizeLoadedData(data.classes || []);
    const promotedIds = new Map(promoted.map(p => [p.cls.id, p.newName]));
    const archivedIds = new Set(archived.map(c => c.id));

    const existingArchivedClasses = Array.isArray(data.archivedClasses)
      ? data.archivedClasses
      : Object.values(data.archivedClasses || {});
    const existingArchivedTests = (data.grading && Array.isArray(data.grading.archivedTests))
      ? data.grading.archivedTests
      : Object.values((data.grading && data.grading.archivedTests) || {});
    const currentTests = (data.grading && Array.isArray(data.grading.tests))
      ? data.grading.tests
      : Object.values((data.grading && data.grading.tests) || {});

    const archivedAt = new Date().toISOString();
    const schoolYearLabel = computeSchoolYearLabel();

    const newClasses = freshClasses
      .filter(c => !archivedIds.has(c.id))
      .map(c => (promotedIds.has(c.id) ? { ...c, name: promotedIds.get(c.id) } : c));

    const newArchivedClasses = [
      ...existingArchivedClasses,
      ...freshClasses
        .filter(c => archivedIds.has(c.id))
        .map(c => ({ ...c, archivedAt, schoolYearLabel })),
    ];

    // Anno (1/2/3...) di ogni classe PRIMA della promozione: serve per sapere,
    // in Teacher Registro, a quale anno appartenevano le verifiche archiviate
    // (per raggrupparle nel selettore "riusa da archiviata").
    const classYearById = {};
    freshClasses.forEach(c => {
      const yn = parseClassYearNumber(c.name);
      if (yn) classYearById[c.id] = yn;
    });

    const newArchivedTests = [
      ...existingArchivedTests,
      ...currentTests.map(t => {
        const yearLevels = Array.from(new Set(
          (t.classIds || [])
            .map(cid => classYearById[cid])
            .filter(Boolean)
        )).sort((a, b) => a - b);
        return { ...t, archivedAt, schoolYearLabel, yearLevels };
      }),
    ];

    // update() con percorsi multipli: tocca solo classes, archivedClasses e i
    // due campi sotto "grading" indicati, senza toccare il resto di grading
    // (voti, impostazioni, colori...) né "classrooms".
    const updates = {
      classes: newClasses,
      archivedClasses: newArchivedClasses,
      'grading/tests': [],
      'grading/archivedTests': newArchivedTests,
      lastUpdated: archivedAt,
    };

    await window.firebaseUpdate(userRef, updates);
    showSyncIndicator('✅ Nuovo anno avviato!', false);
    alert('Fatto! Classi promosse/archiviate e verifiche archiviate su Teacher Registro.');
  } catch (err) {
    console.error('Errore avvio nuovo anno:', err);
    showSyncIndicator('❌ Errore', false);
    alert("Si è verificato un errore durante l'avvio del nuovo anno: " + err.message);
  }
}

// Debounced save
let saveTimeout = null;
function debouncedSave() {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    saveToFirebase();
    // Salva anche le classi in localStorage per grades.html
    try {
      localStorage.setItem('classroomManagerClasses', JSON.stringify(classes));
    } catch (e) { console.error('LocalStorage sync error:', e); }
  }, 500);
}

// ========== CLASS FUNCTIONS ==========

function parseStudents(input) {
  return input
    .split(',')
    .map(s => s.trim())
    .filter(s => s.length > 0)
    .map(s => {
      const parts = s.split(' ').filter(p => p.length > 0);
      if (parts.length >= 2) {
        const surname = parts[0];
        const name = parts.slice(1).join(' ');
        return {
          fullName: `${surname} ${name}`,
          displayName: `${name} ${surname.charAt(0)}.`
        };
      }
      return { fullName: s, displayName: s };
    });
}

function showAddClassModal() {
  document.getElementById('addClassModal').classList.add('active');
}

function addClass() {
  const className = document.getElementById('classNameInput').value.trim();
  const studentsInput = document.getElementById('studentsInput').value.trim();

  if (!className) {
    alert('Please enter a class name');
    return;
  }

  const students = parseStudents(studentsInput);

  const newClass = {
    id: Date.now().toString(),
    name: className,
    students: students,
    seating: null,
    seatingByClassroom: {},
    selectedClassroomId: null
  };

  classes.push(newClass);
  debouncedSave();
  renderClassList();
  
  document.getElementById('classNameInput').value = '';
  document.getElementById('studentsInput').value = '';
  closeModal('addClassModal');
}

function deleteClass(classId) {
  if (!confirm('Delete this class?')) return;
  classes = classes.filter(c => c.id !== classId);
  debouncedSave();
  renderClassList();
}

// ========== RIORDINO CARD (classi e aule) ==========
// Uso i Pointer Events (non il drag&drop nativo HTML5, che su touch/tablet
// spesso non funziona) così lo stesso codice gestisce mouse e dito. Il
// trascinamento parte solo dall'apposita "impugnatura" (drag-handle), mai
// dal resto della card, per non interferire col click che apre classe/aula.
const DRAG_HANDLE_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="8" cy="6" r="2"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/><circle cx="16" cy="18" r="2"/></svg>';

// getDataArray è una funzione (non l'array direttamente!) perché "classes"
// e "classrooms" vengono RIASSEGNATI a ogni sincronizzazione Firebase
// (classes = normalizeLoadedData(...)): catturare il riferimento una volta
// sola all'avvio significherebbe riordinare, poco dopo, un array ormai
// abbandonato. Chiamando getDataArray() solo al rilascio del trascinamento
// si legge sempre il riferimento realmente in uso in quel momento.
function enableCardReorder(containerId, cardSelector, getDataArray) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.drag-handle');
    if (!handle) return;
    const draggedEl = handle.closest(cardSelector);
    if (!draggedEl) return;

    e.preventDefault();
    draggedEl.classList.add('dragging');

    const onMove = (ev) => {
      const siblings = [...container.querySelectorAll(cardSelector)].filter(el => el !== draggedEl);
      let closest = null;
      let closestDist = Infinity;
      siblings.forEach(sib => {
        const box = sib.getBoundingClientRect();
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height / 2;
        const dist = Math.hypot(ev.clientX - cx, ev.clientY - cy);
        if (dist < closestDist) { closestDist = dist; closest = { el: sib, cx }; }
      });
      if (closest) {
        if (ev.clientX < closest.cx) {
          container.insertBefore(draggedEl, closest.el);
        } else {
          container.insertBefore(draggedEl, closest.el.nextSibling);
        }
      }
    };

    const onUp = () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      draggedEl.classList.remove('dragging');

      // Ricostruisce l'array nel nuovo ordine del DOM, mutando lo STESSO
      // riferimento (mai riassegnato con "="), così resta valido ovunque
      // altrove nel codice lo si referenzi.
      const dataArray = getDataArray();
      const orderedIds = [...container.querySelectorAll(cardSelector)].map(el => el.dataset.id);
      const reordered = orderedIds
        .map(id => dataArray.find(item => item.id === id))
        .filter(Boolean);
      dataArray.length = 0;
      dataArray.push(...reordered);

      debouncedSave();
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
  });
}

function renderClassList() {
  const container = document.getElementById('classList');
  container.innerHTML = '';

  classes.forEach(cls => {
    const card = document.createElement('div');
    card.className = 'class-card';
    card.dataset.id = cls.id;

    const classroomName = cls.selectedClassroomId
      ? classrooms.find(c => c.id === cls.selectedClassroomId)?.name || 'Not selected'
      : 'Not selected';

    // Colore classe: stesso colore impostato in Teacher Registro
    const color = classColors[cls.id];
    if (color) {
      card.style.borderTop = `6px solid ${color}`;
    }

    card.innerHTML = `
      <span class="drag-handle" title="Trascina per riordinare">${DRAG_HANDLE_SVG}</span>
      <button class="delete-btn" onclick="event.stopPropagation(); deleteClass('${cls.id}')">×</button>
      <h3>${cls.name}</h3>
      <p>${cls.students.length} students</p>
      <p style="font-size: 0.85em; margin-top: 8px;">📍 ${classroomName}</p>
    `;

    card.onclick = () => openClass(cls.id);
    container.appendChild(card);
  });
}

function openClass(classId) {
  currentClassId = classId;
  const cls = classes.find(c => c.id === classId);
  
  document.getElementById('homePage').classList.add('hidden');
  document.getElementById('classPage').classList.remove('hidden');
  const classNameEl = document.getElementById('className');
  classNameEl.textContent = cls.name;
  const clsColor = classColors[cls.id];
  classNameEl.style.borderLeft = clsColor ? `6px solid ${clsColor}` : '';
  classNameEl.style.paddingLeft = clsColor ? '12px' : '';
  
  if (cls.selectedClassroomId) {
    const classroom = classrooms.find(c => c.id === cls.selectedClassroomId);
    document.getElementById('currentClassroomName').textContent = classroom ? classroom.name : 'Not selected';
  } else {
    document.getElementById('currentClassroomName').textContent = 'Not selected';
  }
  
  renderSeatingChart();
}

function showHomePage() {
  if (!confirmLeaveUnsavedSeating()) return;
  document.getElementById('classPage').classList.add('hidden');
  document.getElementById('homePage').classList.remove('hidden');
  currentClassId = null;
}

// ========== CLASSROOM FUNCTIONS ==========

function showAddClassroomModal() {
  document.getElementById('addClassroomModal').classList.add('active');
}

// ---- Generatori di disposizione banchi ----
// Ogni funzione restituisce { desks:[{id,x,y}], teacherDesk:{x,y} } per un
// dato numero di alunni. È solo il punto di partenza: ogni banco resta
// trascinabile a piacere da "Edit Desks".
const DESK_W = 120;
const DESK_H = 80;
const TEACHER_DESK_W = 240;
const TEACHER_DESK_H = 90;

// Sul cellulare banchi e cattedra si rimpiccioliscono, ma le distanze si
// riducono nella STESSA proporzione: i banchi che si toccavano a piena
// scala continuano a toccarsi. Applicato a posizione E dimensione insieme
// (mai in CSS puro), così restano proporzionali punto per punto.
const MOBILE_SCALE_BREAKPOINT = 640;
const MOBILE_DESK_SCALE = 0.72;
function getDeskScale() {
  return window.innerWidth <= MOBILE_SCALE_BREAKPOINT ? MOBILE_DESK_SCALE : 1;
}

function layoutGrid(numDesks) {
  const cols = Math.ceil(Math.sqrt(numDesks));
  const desks = [];
  for (let i = 0; i < numDesks; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    desks.push({ id: `desk_${i}`, x: col * 150 + 50, y: row * 100 + 50 });
  }
  const layoutWidth = cols * 150;
  const teacherDesk = { x: Math.max(20, (layoutWidth / 2) - (TEACHER_DESK_W / 2)), y: 20 };
  return { desks, teacherDesk };
}

// Banchi a coppie, su 3 file (colonne) — es. screenshot di riferimento
function layoutPairs(numDesks) {
  const PAIR_GAP = 8;
  const COL_GAP = 60;
  const ROW_GAP = 30;
  const TOP_MARGIN = 130;
  const LEFT_MARGIN = 50;
  const COLS = 3;

  const pairWidth = DESK_W * 2 + PAIR_GAP;
  const colStride = pairWidth + COL_GAP;
  const rowStride = DESK_H + ROW_GAP;

  const numPairs = Math.ceil(numDesks / 2);
  const desks = [];
  let idx = 0;
  for (let p = 0; p < numPairs; p++) {
    const row = Math.floor(p / COLS);
    const col = p % COLS;
    const pairX = LEFT_MARGIN + col * colStride;
    const pairY = TOP_MARGIN + row * rowStride;
    desks.push({ id: `desk_${idx}`, x: pairX, y: pairY }); idx++;
    if (idx < numDesks) {
      desks.push({ id: `desk_${idx}`, x: pairX + DESK_W + PAIR_GAP, y: pairY }); idx++;
    }
  }

  const colsUsed = Math.min(COLS, numPairs) || 1;
  const layoutWidth = colsUsed * pairWidth + (colsUsed - 1) * COL_GAP;
  const teacherDesk = { x: LEFT_MARGIN + layoutWidth / 2 - TEACHER_DESK_W / 2, y: 20 };
  return { desks, teacherDesk };
}

// Banchi a gruppi da 4 (isole 2x2), 3 gruppi per fila
function layoutGroups4(numDesks) {
  const INNER_GAP = 8;
  const GROUP_GAP = 70;
  const ROW_GAP = 40;
  const TOP_MARGIN = 130;
  const LEFT_MARGIN = 50;
  const GROUPS_PER_ROW = 3;

  const clusterW = DESK_W * 2 + INNER_GAP;
  const clusterH = DESK_H * 2 + INNER_GAP;
  const colStride = clusterW + GROUP_GAP;
  const rowStride = clusterH + ROW_GAP;

  const numGroups = Math.ceil(numDesks / 4);
  const desks = [];
  let idx = 0;
  for (let g = 0; g < numGroups; g++) {
    const row = Math.floor(g / GROUPS_PER_ROW);
    const col = g % GROUPS_PER_ROW;
    const gx = LEFT_MARGIN + col * colStride;
    const gy = TOP_MARGIN + row * rowStride;
    const offsets = [
      [0, 0], [DESK_W + INNER_GAP, 0],
      [0, DESK_H + INNER_GAP], [DESK_W + INNER_GAP, DESK_H + INNER_GAP]
    ];
    for (let k = 0; k < 4 && idx < numDesks; k++) {
      desks.push({ id: `desk_${idx}`, x: gx + offsets[k][0], y: gy + offsets[k][1] });
      idx++;
    }
  }

  const groupsUsed = Math.min(GROUPS_PER_ROW, numGroups) || 1;
  const layoutWidth = groupsUsed * clusterW + (groupsUsed - 1) * GROUP_GAP;
  const teacherDesk = { x: LEFT_MARGIN + layoutWidth / 2 - TEACHER_DESK_W / 2, y: 20 };
  return { desks, teacherDesk };
}

// Ferro di cavallo: banchi lungo tre lati (sinistra, basso, destra), aperto
// verso la cattedra in alto. Se non entrano tutti sul perimetro, quelli in
// più formano una doppia fila al centro, nello spazio aperto della "U".
function layoutHorseshoe(numDesks) {
  const GAP_V = DESK_H + 20;
  const GAP_H = DESK_W + 20;
  const TOP_MARGIN = 130;
  const LEFT_X = 50;
  const SIDE_CAP = 5;    // banchi massimi per lato verticale
  const BOTTOM_CAP = 6;  // banchi massimi sulla fila in basso
  const MID_GAP = 50;    // spazio fra i due banchi della doppia fila centrale
  const PERIMETER_CAP = SIDE_CAP * 2 + BOTTOM_CAP;

  let leftCount, rightCount, bottomCount, middleCount;

  if (numDesks <= PERIMETER_CAP) {
    // Pochi banchi: stanno tutti sul perimetro (stesse proporzioni di prima)
    leftCount = Math.max(1, Math.round(numDesks * 0.25));
    rightCount = Math.max(1, Math.round(numDesks * 0.25));
    bottomCount = numDesks - leftCount - rightCount;
    if (bottomCount < 1) {
      leftCount = Math.floor((numDesks - 1) / 2);
      rightCount = numDesks - 1 - leftCount;
      bottomCount = 1;
    }
    middleCount = 0;
  } else {
    // Troppi banchi per il solo perimetro: perimetro al massimo, il resto
    // forma una doppia fila al centro
    leftCount = SIDE_CAP;
    rightCount = SIDE_CAP;
    bottomCount = BOTTOM_CAP;
    middleCount = numDesks - leftCount - rightCount - bottomCount;
  }

  const middlePairs = Math.ceil(middleCount / 2);
  const rows = Math.max(leftCount, rightCount, middlePairs);
  const bottomY = TOP_MARGIN + rows * GAP_V;

  const desks = [];
  let idx = 0;

  // Lato sinistro, dall'alto in basso
  for (let i = 0; i < leftCount; i++) {
    desks.push({ id: `desk_${idx}`, x: LEFT_X, y: TOP_MARGIN + i * GAP_V }); idx++;
  }

  // Fila in basso, da sinistra a destra
  for (let i = 0; i < bottomCount; i++) {
    desks.push({ id: `desk_${idx}`, x: LEFT_X + i * GAP_H, y: bottomY }); idx++;
  }
  const rightX = LEFT_X + (bottomCount - 1) * GAP_H;

  // Lato destro, dal basso in alto (specchio del sinistro)
  for (let i = 0; i < rightCount; i++) {
    desks.push({ id: `desk_${idx}`, x: rightX, y: bottomY - (i + 1) * GAP_V }); idx++;
  }

  // Doppia fila al centro, nello spazio aperto della "U"
  if (middleCount > 0) {
    const innerLeft = LEFT_X + DESK_W;
    const midCenterX = (innerLeft + rightX) / 2;
    const leftDeskX = midCenterX - DESK_W - MID_GAP / 2;
    const rightDeskX = midCenterX + MID_GAP / 2;

    let placed = 0;
    for (let p = 0; p < middlePairs && placed < middleCount; p++) {
      const y = TOP_MARGIN + p * GAP_V;
      desks.push({ id: `desk_${idx}`, x: leftDeskX, y }); idx++; placed++;
      if (placed < middleCount) {
        desks.push({ id: `desk_${idx}`, x: rightDeskX, y }); idx++; placed++;
      }
    }
  }

  const layoutWidth = (rightX + DESK_W) - LEFT_X;
  const teacherDesk = { x: LEFT_X + layoutWidth / 2 - TEACHER_DESK_W / 2, y: 20 };
  return { desks, teacherDesk };
}

function generateDeskLayout(numDesks, layoutType) {
  switch (layoutType) {
    case 'pairs': return layoutPairs(numDesks);
    case 'groups4': return layoutGroups4(numDesks);
    case 'horseshoe': return layoutHorseshoe(numDesks);
    case 'grid':
    default: return layoutGrid(numDesks);
  }
}

function addClassroom() {
  const name = document.getElementById('classroomNameInput').value.trim();
  const numDesks = parseInt(document.getElementById('classroomDesksInput').value);
  const layoutSelect = document.getElementById('classroomLayoutSelect');
  const layoutType = layoutSelect ? layoutSelect.value : 'grid';

  if (!name) {
    alert('Please enter a classroom name');
    return;
  }
  if (!numDesks || numDesks < 1) {
    alert('Please enter a valid number of students');
    return;
  }

  const { desks, teacherDesk } = generateDeskLayout(numDesks, layoutType);

  const newClassroom = {
    id: Date.now().toString(),
    name: name,
    desks: desks,
    teacherDesk: teacherDesk
  };

  classrooms.push(newClassroom);
  debouncedSave();
  renderClassroomList();
  
  document.getElementById('classroomNameInput').value = '';
  document.getElementById('classroomDesksInput').value = '20';
  if (layoutSelect) layoutSelect.value = 'grid';
  closeModal('addClassroomModal');
}
function deleteClassroom(classroomId) {
  if (!confirm('Delete this classroom?')) return;
  
  classrooms = classrooms.filter(c => c.id !== classroomId);
  
  classes.forEach(cls => {
    if (cls.seatingByClassroom && cls.seatingByClassroom[classroomId]) {
      delete cls.seatingByClassroom[classroomId];
    }
    if (cls.selectedClassroomId === classroomId) {
      cls.selectedClassroomId = null;
      cls.seating = null;
    }
  });
  
  debouncedSave();
  renderClassroomList();
  renderClassList();
}

// Miniatura in trasparenza della disposizione banchi (cattedra + banchi),
// scalata in percentuale sul riquadro della card.
function buildClassroomPreview(classroom) {
  const items = (classroom.desks || []).map(d => ({ x: d.x, y: d.y, w: DESK_W, h: DESK_H, t: 0 }));
  const td = classroom.teacherDesk;
  if (td && Number.isFinite(td.x) && Number.isFinite(td.y)) {
    items.push({ x: td.x, y: td.y, w: TEACHER_DESK_W, h: TEACHER_DESK_H, t: 1 });
  }
  const valid = items.filter(i => Number.isFinite(i.x) && Number.isFinite(i.y));
  if (!valid.length) return '';

  const minX = Math.min(...valid.map(i => i.x));
  const minY = Math.min(...valid.map(i => i.y));
  const maxX = Math.max(...valid.map(i => i.x + i.w));
  const maxY = Math.max(...valid.map(i => i.y + i.h));
  const W = maxX - minX, H = maxY - minY;

  const rects = valid.map(i =>
    `<rect class="cr-desk${i.t ? ' cr-teacher' : ''}" x="${i.x - minX}" y="${i.y - minY}" width="${i.w}" height="${i.h}" rx="10"/>`
  ).join('');
  return `<svg class="classroom-preview" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${rects}</svg>`;
}

function renderClassroomList() {
  const container = document.getElementById('classroomList');
  container.innerHTML = '';

  classrooms.forEach(classroom => {
    const card = document.createElement('div');
    card.className = 'classroom-card';
    card.dataset.id = classroom.id;

    card.innerHTML = `
      ${buildClassroomPreview(classroom)}
      <span class="drag-handle" title="Trascina per riordinare">${DRAG_HANDLE_SVG}</span>
      <button class="delete-btn" onclick="event.stopPropagation(); deleteClassroom('${classroom.id}')">×</button>
      <h3>${classroom.name}</h3>
      <p>${classroom.desks.length} desks</p>
    `;

    card.onclick = () => openClassroomEditor(classroom.id);
    container.appendChild(card);
  });
}

function showSelectClassroomModal() {
  const modal = document.getElementById('selectClassroomModal');
  const list = document.getElementById('selectClassroomList');
  list.innerHTML = '';
  
  if (classrooms.length === 0) {
    list.innerHTML = '<p style="color: #8a8a8a; text-align: center;">No classrooms available. Create one first!</p>';
  } else {
    classrooms.forEach(classroom => {
      const btn = document.createElement('button');
      btn.className = 'btn btn-secondary';
      btn.style.width = '100%';
      btn.style.marginBottom = '10px';
      btn.textContent = `${classroom.name} (${classroom.desks.length} desks)`;
      btn.onclick = () => selectClassroom(classroom.id);
      list.appendChild(btn);
    });
  }
  
  modal.classList.add('active');
}

function selectClassroom(classroomId) {
  const cls = classes.find(c => c.id === currentClassId);
  ensureSeatingByClassroom(cls);

  // Cambiando aula la disposizione non salvata a video andrebbe persa.
  // Le disposizioni SALVATE delle altre aule restano invece nello storico
  // della classe (vedi getSeatingTimeline), non serve copiarle qui.
  if (cls.selectedClassroomId !== classroomId && !confirmLeaveUnsavedSeating()) return;

  cls.selectedClassroomId = classroomId;

  debouncedSave();
  closeModal('selectClassroomModal');
  
  const classroom = classrooms.find(c => c.id === classroomId);
  document.getElementById('currentClassroomName').textContent = classroom.name;
  renderSeatingChart();
}

// ========== CLASSROOM EDITOR ==========

// ========== GRUPPI (CASUALI + INTELLIGENTI PER LIVELLO) ==========

function showGroupModal() {
  document.getElementById('groupResults').innerHTML = '';
  _gradingDataPromise = null; // forza rilettura fresca dei voti ad ogni apertura
  const strategySelect = document.getElementById('groupStrategySelect');
  const basisSelect = document.getElementById('groupBasisSelect');
  if (strategySelect) strategySelect.value = 'random';
  if (basisSelect) basisSelect.value = 'average';
  document.getElementById('groupBasisBox').style.display = 'none';
  document.getElementById('groupTestBox').style.display = 'none';
  document.getElementById('groupModal').classList.add('active');
}

/** Mostra/nasconde il box "Base di calcolo" in base alla strategia scelta. */
function onGroupStrategyChange() {
  const strategy = document.getElementById('groupStrategySelect')?.value || 'random';
  const basisBox = document.getElementById('groupBasisBox');
  const isLevelBased = strategy === 'homogeneous' || strategy === 'heterogeneous';
  basisBox.style.display = isLevelBased ? 'block' : 'none';
  if (isLevelBased) {
    onGroupBasisChange(); // aggiorna anche l'eventuale select delle verifiche
  }
}

/** Mostra/nasconde il selettore della verifica specifica e ne popola le opzioni. */
function onGroupBasisChange() {
  const basis = document.getElementById('groupBasisSelect')?.value || 'average';
  const testBox = document.getElementById('groupTestBox');
  if (basis !== 'specific') {
    testBox.style.display = 'none';
    return;
  }
  testBox.style.display = 'block';
  _populateGroupTestSelect();
}

function createRandomGroups(numGroups) {
  const cls = classes.find(c => c.id === currentClassId);
  if (!cls || !Array.isArray(cls.students) || cls.students.length === 0) {
    document.getElementById('groupResults').innerHTML = '<p style="color:red">Nessuno studente nella classe.</p>';
    return;
  }
  const students = [...cls.students];
  for (let i = students.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [students[i], students[j]] = [students[j], students[i]];
  }
  // Mantieni oggetti studente (non solo stringhe) per arrangeGroupsOnSeats
  const groups = Array.from({ length: numGroups }, () => []);
  students.forEach((student, idx) => {
    groups[idx % numGroups].push(student);
  });
  _lastGroups = groups;
  let html = '';
  groups.forEach((group, i) => {
    const names = group.map(s => s.displayName || s.fullName).join(', ');
    html += `<div style="margin-bottom:10px;"><strong>Gruppo ${i + 1}:</strong> ${names}</div>`;
  });
  html += _arrangeBtn();
  document.getElementById('groupResults').innerHTML = html;
}

// ── Lettura voti da Firebase (read-only, nessuna scrittura) ──────────────────

/**
 * Legge /users/{uid}/grading/ dal database Firebase condiviso.
 * Usa onlyOnce: true → nessun listener persistente, solo una lettura.
 * Non scrive nulla, non modifica niente.
 */
async function loadGradingData() {
  if (!window.currentUser || !window.firebaseDb || !window.firebaseRef || !window.firebaseOnValue) {
    return null;
  }
  return new Promise((resolve, reject) => {
    const ref = window.firebaseRef(window.firebaseDb, `users/${window.currentUser.uid}/grading`);
    window.firebaseOnValue(
      ref,
      (snapshot) => resolve(snapshot.val()),
      (err) => reject(err),
      { onlyOnce: true }
    );
  });
}

// ── Calcolo media studente (replica fedele di app.js getStudentAverage) ──────

function _parseNum(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

/**
 * Calcola il voto finale (0-10) di uno studente per un test, dato il grading snapshot.
 * fullName è la chiave usata da entrambi i sistemi (es. "Rossi Mario").
 */
function _computeFinalScore(studentId, test, gradingScores, gradingTestVersions, gradingChecks) {
  const allScores = gradingScores?.[studentId];
  if (!allScores || !allScores[test.id]) return null;
  const testScores = allScores[test.id];

  // Versione assegnata allo studente, o prima disponibile
  const versionId = gradingTestVersions?.[studentId]?.[test.id];
  const versions = test.versions || [];
  const version = (versionId ? versions.find(v => v.id === versionId) : null) || versions[0];
  if (!version) return null;

  const sections = version.sections || [];
  let weightedSum = 0;
  let weightedMaxSum = 0;

  sections.forEach(section => {
    const sectionScores = testScores[section.id];
    if (!sectionScores) return;

    const subsections = section.subsections || [];
    let sectionScore = 0;

    if (subsections.length > 0) {
      // Calcola totalWeight e totalMax delle sottosezioni
      let totalWeight = 0, totalMax = 0;
      subsections.forEach(sub => {
        totalWeight += _parseNum(sub.weight) ?? 1;
        totalMax    += _parseNum(sub.max)    ?? 0;
      });
      if (totalWeight <= 0 || totalMax <= 0) return;

      const fallbackPerSub = totalMax / subsections.length;
      let weightedRatioSum = 0;
      subsections.forEach(sub => {
        const val = _parseNum(sectionScores.subsections?.[sub.id]) ?? 0;
        const m   = (_parseNum(sub.max) !== null) ? _parseNum(sub.max) : fallbackPerSub;
        const w   = _parseNum(sub.weight) ?? 1;
        if (m > 0 && w > 0) weightedRatioSum += (val / m) * w;
      });
      sectionScore = (weightedRatioSum / totalWeight) * totalMax;

      // weight e max della sezione = somma delle sottosezioni
      const sWeight = subsections.reduce((s, sub) => s + (_parseNum(sub.weight) ?? 1), 0);
      const sMax    = subsections.reduce((s, sub) => s + (_parseNum(sub.max)    ?? 0), 0);
      if (sWeight > 0 && sMax > 0) {
        weightedSum    += sectionScore * sWeight;
        weightedMaxSum += sMax * sWeight;
      }
    } else {
      // Sezione diretta (senza sottosezioni)
      sectionScore = _parseNum(sectionScores.direct) ?? 0;
      const sWeight = _parseNum(section.weight) ?? 1;
      const sMax    = _parseNum(section.max)    ?? 0;
      if (sWeight > 0 && sMax > 0) {
        weightedSum    += sectionScore * sWeight;
        weightedMaxSum += sMax * sWeight;
      }
    }
  });

  if (weightedMaxSum === 0) return null;
  const baseScore = (weightedSum * 10) / weightedMaxSum;

  // Bonus/malus della spunta ⌛ impostato in Teacher Registro (stessa regola):
  // conta solo se lo studente ha la spunta E almeno un voto inserito.
  const bonus = Number(test.checkBonus) || 0;
  if (bonus !== 0 && gradingChecks?.[studentId]?.[test.id]?.checked) {
    const hasAnyScore = sections.some(section => {
      const s = testScores[section.id];
      if (!s) return false;
      return (section.subsections || []).length > 0
        ? section.subsections.some(sub => _parseNum(s.subsections?.[sub.id]) !== null)
        : _parseNum(s.direct) !== null;
    });
    if (hasAnyScore) return Math.min(10, Math.max(0, baseScore + bonus));
  }
  return baseScore;
}

/**
 * Calcola la media generale (0-10) di uno studente su tutti i test.
 * Esclude voti <= 2 (assenti/non svolti) e le verifiche archiviate (cambio
 * anno scolastico / cambio quadrimestre), come fa app.js.
 */
function computeStudentAverage(fullName, gradingData) {
  if (!gradingData?.tests || !gradingData?.scores) return null;
  if (!gradingData.scores[fullName]) return null; // nessun voto registrato

  const activeTests = gradingData.tests.filter(test => !test.archived);
  const finals = activeTests
    .map(test => _computeFinalScore(fullName, test, gradingData.scores, gradingData.testVersions, gradingData.checks))
    .filter(v => v !== null && v > 2);

  if (finals.length === 0) return null;
  return finals.reduce((a, b) => a + b, 0) / finals.length;
}

/**
 * Calcola il voto (0-10) di uno studente su UNA specifica verifica.
 * Stessa esclusione di computeStudentAverage: voti <= 2 (assenti/non svolti) → null.
 */
function computeStudentScoreForTest(fullName, testId, gradingData) {
  if (!gradingData?.tests || !gradingData?.scores || !testId) return null;
  if (!gradingData.scores[fullName]) return null;
  const test = gradingData.tests.find(t => t.id === testId);
  if (!test) return null;
  const score = _computeFinalScore(fullName, test, gradingData.scores, gradingData.testVersions, gradingData.checks);
  return (score !== null && score > 2) ? score : null;
}

// ── Cache voti Firebase (evita letture ripetute durante la stessa sessione del modal) ─

let _gradingDataPromise = null;

function _getGradingData() {
  if (!_gradingDataPromise) {
    _gradingDataPromise = loadGradingData();
  }
  return _gradingDataPromise;
}

/**
 * Popola il <select id="groupTestSelect"> con le verifiche che hanno almeno
 * un voto per la classe corrente, così l'insegnante può scegliere su quale
 * verifica basare i gruppi (es. per un lavoro/progetto specifico).
 */
async function _populateGroupTestSelect() {
  const select = document.getElementById('groupTestSelect');
  const cls = classes.find(c => c.id === currentClassId);
  if (!select || !cls?.students?.length) return;

  select.innerHTML = '<option value="">⏳ Caricamento verifiche…</option>';
  try {
    const gradingData = await _getGradingData();
    const tests = (gradingData?.tests || []).filter(test =>
      cls.students.some(s =>
        _computeFinalScore(s.fullName, test, gradingData.scores, gradingData.testVersions, gradingData.checks) !== null
      )
    );

    if (tests.length === 0) {
      select.innerHTML = '<option value="">Nessuna verifica con voti per questa classe</option>';
      return;
    }

    select.innerHTML = tests
      .map(t => `<option value="${t.id}">${(t.title || 'Verifica senza titolo').replace(/</g, '&lt;')}</option>`)
      .join('');
  } catch (e) {
    select.innerHTML = '<option value="">⚠️ Errore caricamento verifiche</option>';
  }
}

/**
 * Costruisce la mappa {fullName -> voto} da usare per il raggruppamento,
 * in base alla scelta "Media di tutte le verifiche" oppure "Verifica specifica".
 * Ritorna anche un'etichetta descrittiva per il render.
 */
function _buildGradeMap(cls, gradingData) {
  const basis = document.getElementById('groupBasisSelect')?.value || 'average';
  const gradeMap = {};

  if (basis === 'specific') {
    const testId = document.getElementById('groupTestSelect')?.value || '';
    const test = gradingData?.tests?.find(t => t.id === testId);
    cls.students.forEach(s => {
      gradeMap[s.fullName] = computeStudentScoreForTest(s.fullName, testId, gradingData);
    });
    return { gradeMap, basisLabel: test ? `verifica "${test.title || 'senza titolo'}"` : 'verifica specifica' };
  }

  cls.students.forEach(s => {
    gradeMap[s.fullName] = computeStudentAverage(s.fullName, gradingData);
  });
  return { gradeMap, basisLabel: 'media di tutte le verifiche' };
}

// ── Badge colore per livello ──────────────────────────────────────────────────

function _gradeLevel(avg) {
  if (avg === null || avg === undefined) return { emoji: '❓', color: '#9e9e9e', label: '—' };
  if (avg >= 8.5) return { emoji: '🟢', color: '#2e7d32', label: avg.toFixed(1) };
  if (avg >= 7)   return { emoji: '🟩', color: '#388e3c', label: avg.toFixed(1) };
  if (avg >= 6)   return { emoji: '🟡', color: '#f57f17', label: avg.toFixed(1) };
  return             { emoji: '🔴', color: '#c62828', label: avg.toFixed(1) };
}

// ── Algoritmi di raggruppamento ───────────────────────────────────────────────

/**
 * Gruppi OMOGENEI: stessi livelli insieme.
 * Ordina per voto decrescente, poi distribuisce in blocchi consecutivi.
 */
function _makeHomogeneous(students, numGroups, gradeMap) {
  const sorted = [...students].sort((a, b) => {
    const ga = gradeMap[a.fullName] ?? -1;
    const gb = gradeMap[b.fullName] ?? -1;
    return gb - ga;
  });
  const size = Math.ceil(sorted.length / numGroups);
  const groups = [];
  for (let i = 0; i < sorted.length; i += size) {
    groups.push(sorted.slice(i, i + size));
  }
  return groups;
}

/**
 * Gruppi ETEROGENEI: livelli misti con variazione ad ogni chiamata.
 * 1. Ordina per voto e divide in "livelli" di numGroups studenti ciascuno
 *    (es. 26 studenti, 13 gruppi → livello alto: i 13 migliori, livello basso: i 13 peggiori).
 * 2. Mescola casualmente ogni livello → risultato diverso ad ogni click.
 * 3. Assegna livello[t][i] → gruppo[i]: ogni gruppo riceve uno studente per livello
 *    → nessun gruppo con soli bravissimi né soli scarsissimi.
 */
function _makeHeterogeneous(students, numGroups, gradeMap) {
  const sorted = [...students].sort((a, b) => {
    const ga = gradeMap[a.fullName] ?? -1;
    const gb = gradeMap[b.fullName] ?? -1;
    return gb - ga;
  });

  // Taglia in livelli di numGroups studenti (uno slot per gruppo)
  const tiers = [];
  for (let i = 0; i < sorted.length; i += numGroups) {
    const tier = sorted.slice(i, i + numGroups);
    // Fisher-Yates shuffle dentro ogni livello
    for (let j = tier.length - 1; j > 0; j--) {
      const k = Math.floor(Math.random() * (j + 1));
      [tier[j], tier[k]] = [tier[k], tier[j]];
    }
    tiers.push(tier);
  }

  // tier[t][i] → gruppo[i]: ogni gruppo riceve un rappresentante per livello
  const groups = Array.from({ length: numGroups }, () => []);
  tiers.forEach(tier => {
    tier.forEach((s, i) => groups[i].push(s));
  });

  return groups.filter(g => g.length > 0);
}

// ── Render risultati con badge ────────────────────────────────────────────────

/** HTML del bottone "Disponi sui banchi" condiviso da tutti i render */
function _arrangeBtn() {
  return `<button
    onclick="arrangeGroupsOnSeats()"
    style="margin-top:14px;display:inline-flex;align-items:center;gap:8px;
      padding:10px 20px;border-radius:20px;border:none;cursor:pointer;font-weight:700;
      font-size:.95em;background:linear-gradient(135deg,var(--classroom-violet),var(--classroom-violet-dark));color:white;
      box-shadow:0 4px 12px rgba(102,126,234,.35);transition:transform .2s,box-shadow .2s;"
    onmouseover="this.style.transform='scale(1.05)'"
    onmouseout="this.style.transform='scale(1)'">
    📐 Disponi sui banchi
  </button>`;
}

function _renderSmartGroups(groups, gradeMap, strategy, basisLabel) {
  // Salva i gruppi per arrangeGroupsOnSeats()
  _lastGroups = groups;

  const labels = {
    homogeneous:  '📊 Gruppi Omogenei — stesso livello',
    heterogeneous:'🔀 Gruppi Eterogenei — livelli misti',
  };
  let html = `<p style="font-size:.85em;color:var(--glaucous);margin-bottom:2px;font-weight:600;">
    ${labels[strategy] || strategy}
  </p>`;
  if (basisLabel) {
    html += `<p style="font-size:.78em;color:#888;margin-bottom:10px;">📐 Basato su: ${basisLabel}</p>`;
  }

  groups.forEach((group, i) => {
    html += `<div style="margin-bottom:12px;padding:10px 12px;border-radius:12px;
      background:rgba(109,134,200,0.06);border:1.5px solid rgba(109,134,200,0.25);">
      <strong style="color:var(--glaucous-dark);font-size:.95em;">Gruppo ${i + 1}</strong>
      <div style="margin-top:7px;display:flex;flex-wrap:wrap;gap:6px;">`;

    group.forEach(s => {
      const avg = gradeMap[s.fullName];
      const lv  = _gradeLevel(avg);
      html += `<span style="display:inline-flex;align-items:center;gap:4px;
        padding:3px 9px;border-radius:20px;background:white;
        border:2px solid ${lv.color};font-size:.85em;white-space:nowrap;">
        <span>${lv.emoji}</span>
        <span style="font-weight:600;">${s.displayName || s.fullName}</span>
        <span style="color:${lv.color};font-weight:700;">${lv.label}</span>
      </span>`;
    });

    html += `</div></div>`;
  });

  // Legenda
  html += `<div style="margin-top:12px;font-size:.78em;color:#888;
    display:flex;gap:12px;flex-wrap:wrap;padding-top:8px;border-top:1px solid #eee;">
    <span>🟢 Ottimo ≥8.5</span>
    <span>🟩 Buono ≥7</span>
    <span>🟡 Sufficiente ≥6</span>
    <span>🔴 Insufficiente &lt;6</span>
    <span>❓ Nessun voto</span>
  </div>`;

  html += _arrangeBtn();

  document.getElementById('groupResults').innerHTML = html;
}

// ── Disponi gruppi sui banchi ─────────────────────────────────────────────────

/**
 * Assegna ogni gruppo a un cluster di banchi adiacenti nel seating chart.
 * Algoritmo greedy nearest-neighbor "adjacency-aware":
 *   1. Ordina i banchi top-left → bottom-right (selezione del "seme")
 *   2. Per ogni gruppo, prende il primo banco libero come seme
 *   3. Espande il cluster aggiungendo il banco libero con il COSTO minore
 *      rispetto a un qualsiasi banco già nel cluster, dove il costo
 *      NON è la semplice distanza euclidea centro-centro, ma tiene conto
 *      di come i banchi sono fisicamente disposti:
 *        • banchi ACCANTO che si toccano (stessa fila, bordi quasi a contatto)
 *          → costo minimo assoluto: sono trattati come un "banco doppio"
 *            e vengono sempre raggruppati per primi
 *        • banchi che si toccano in colonna (uno davanti, uno dietro)
 *          → nessun bonus: contano per la loro reale distanza, così un
 *            vicino di banco "accanto" viene sempre preferito a un vicino
 *            "avanti/dietro" anche se quest'ultimo è geometricamente più
 *            vicino al centro (è il bug segnalato: prima l'algoritmo
 *            confondeva vicinanza del centro con vicinanza fisica reale)
 *        • tutti gli altri banchi → normale distanza euclidea
 * Evidenzia i cluster con colori per 4 secondi, poi rimuove l'highlight.
 */
function arrangeGroupsOnSeats() {
  if (!_lastGroups?.length) {
    alert('Crea prima i gruppi!');
    return;
  }

  const chart = document.getElementById('seatingChart');
  if (!chart) { alert('Nessun layout visibile.'); return; }

  const seatEls = Array.from(chart.querySelectorAll('.student-seat'));
  if (!seatEls.length) {
    alert('Nessun banco trovato. Seleziona prima un\'aula per questa classe.');
    closeModal('groupModal');
    return;
  }

  // Build seat pool with positions (+ dimensioni reali per capire l'adiacenza fisica)
  const ROW_SNAP = 55; // pixel tolerance per raggruppare in righe
  let pool = seatEls.map(el => ({
    el,
    x: parseInt(el.style.left) || 0,
    y: parseInt(el.style.top)  || 0,
    w: el.offsetWidth  || 120, // larghezza reale del banco (fallback al default CSS)
    h: el.offsetHeight || 80,  // altezza reale del banco
    pos: seatElementPosition(el), // coordinate non scalate (per la storia dei vicini)
    name: '',
    group: -1,
    assigned: false
  }));

  // Sort: fila (y arrotondato) poi colonna (x) — per scegliere i semi in ordine naturale
  pool.sort((a, b) => {
    const rA = Math.round(a.y / ROW_SNAP);
    const rB = Math.round(b.y / ROW_SNAP);
    return rA !== rB ? rA - rB : a.x - b.x;
  });

  const totalStudents = _lastGroups.flat().length;
  if (pool.length < totalStudents) {
    if (!confirm(`⚠️ Banchi insufficienti: ${totalStudents} studenti, ${pool.length} banchi.\nProcedo assegnando quanti più studenti posso. Continuo?`)) return;
  }

  // ── Adiacenza fisica reale tra due banchi ─────────────────────────────────
  // Due banchi sono "accanto" (stesso banco doppio) solo se sono nella stessa
  // fila (le loro altezze si sovrappongono per più della metà) E il varco
  // orizzontale tra i bordi è piccolo, sotto SIDE_TOUCH_GAP. La soglia è
  // proporzionale alla dimensione del banco così funziona a qualunque scala/zoom.
  const SIDE_TOUCH_GAP = Math.min(pool[0]?.w || 120, pool[0]?.h || 80) * 0.3;

  function isSideBySide(a, b) {
    const vOverlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (vOverlap < Math.min(a.h, b.h) * 0.5) return false; // non sono nella stessa fila
    const hGap = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w);
    return hGap <= SIDE_TOUCH_GAP; // bordi quasi a contatto → banchi veri "accanto"
  }

  // Costo di vicinanza usato dal nearest-neighbor: i banchi realmente accanto
  // ottengono un costo drasticamente ridotto, così vincono sempre il confronto
  // anche contro un banco davanti/dietro geometricamente più vicino al centro.
  const neighborCost = (a, b) => {
    const centerDist = Math.hypot(
      (a.x + a.w / 2) - (b.x + b.w / 2),
      (a.y + a.h / 2) - (b.y + b.h / 2)
    );
    return isSideBySide(a, b) ? centerDist * 0.01 : centerDist;
  };

  // Palette colori gruppi
  const COLORS = [
    '#667eea','#48bb78','#ed8936','#e53e3e','#9f7aea',
    '#38b2ac','#d69e2e','#e91e63','#00bcd4','#8bc34a'
  ];

  const assignedSeats = []; // per rimuovere highlight dopo 4s

  _lastGroups.forEach((group, gIdx) => {
    if (!group.length) return;
    const color = COLORS[gIdx % COLORS.length];

    // Seed: primo banco libero nell'ordine naturale
    const seed = pool.find(s => !s.assigned);
    if (!seed) return;
    seed.assigned = true;
    const cluster = [seed];

    // Espandi il cluster con nearest-neighbor "adjacency-aware"
    for (let k = 1; k < group.length; k++) {
      let bestCost = Infinity, bestSeat = null;
      pool.forEach(s => {
        if (s.assigned) return;
        // Costo dal banco libero al più vicino già nel cluster
        // (banchi accanto = quasi gratis, il resto = distanza reale)
        const c = Math.min(...cluster.map(seat => neighborCost(seat, s)));
        if (c < bestCost) { bestCost = c; bestSeat = s; }
      });
      if (!bestSeat) break;
      bestSeat.assigned = true;
      cluster.push(bestSeat);
    }

    // Assegna nomi (scritti nel DOM dopo l'ottimizzazione dei vicini) e colora
    cluster.forEach((seat, sIdx) => {
      const student = group[sIdx];
      if (!student) return;
      const nameEl = seat.el.querySelector('.student-name');
      if (!nameEl) return;

      seat.name = student.displayName || student.fullName || student;
      seat.group = gIdx;

      // Highlight con colore gruppo
      seat.el.style.transition = 'border-color .3s, box-shadow .3s';
      seat.el.style.borderColor = color;
      seat.el.style.boxShadow   = `0 0 0 3px ${color}66, 0 4px 14px ${color}55`;

      assignedSeats.push(seat.el);
    });
  });

  // Evita di rimettere vicini chi lo era nelle ultime disposizioni: i
  // cambi avvengono solo tra studenti dello stesso gruppo, quindi i gruppi
  // restano uguali e cambia solo chi sta accanto a chi dentro il cluster.
  const cls = classes.find(c => c.id === currentClassId);
  const forbidden = getRecentNeighborPairs(cls, cls && cls.selectedClassroomId);
  if (forbidden.size) {
    const names = pool.map(s => s.name);
    const adj = buildSeatAdjacency(pool.map(s => s.pos));
    warnRepeatedNeighbors(reduceNeighborConflicts(names, adj, forbidden, (i, j) => pool[i].group === pool[j].group));
    pool.forEach((s, i) => { s.name = names[i]; });
  }

  // Scrive i nomi nei banchi assegnati
  pool.forEach(s => {
    if (!s.assigned || !s.name) return;
    const nameEl = s.el.querySelector('.student-name');
    if (!nameEl) return;
    nameEl.textContent = s.name;
    nameEl.dataset.name = s.name;
    s.el.classList.remove('empty');
  });

  // Svuota i banchi rimasti liberi
  pool.forEach(s => {
    if (s.assigned) return;
    const nameEl = s.el.querySelector('.student-name');
    if (!nameEl) return;
    nameEl.textContent = 'Empty';
    nameEl.dataset.name = '';
    s.el.classList.add('empty');
    s.el.style.borderColor = '';
    s.el.style.boxShadow   = '';
  });

  // Rimuovi l'highlight dopo 4 secondi
  setTimeout(() => {
    assignedSeats.forEach(el => {
      el.style.borderColor = '';
      el.style.boxShadow   = '';
    });
  }, 4000);

  closeModal('groupModal');
  showSyncIndicator('📐 Gruppi disposti sui banchi!', false);
  scheduleSeatingAutosave();
}

// ── Entry point: bottoni del modal ────────────────────────────────────────────

/** Ritorna un messaggio di errore se manca la selezione della verifica specifica, altrimenti null. */
function _validateGroupBasis() {
  const basis = document.getElementById('groupBasisSelect')?.value || 'average';
  if (basis !== 'specific') return null;
  const testId = document.getElementById('groupTestSelect')?.value;
  if (!testId) return '<p style="color:red">Seleziona prima una verifica specifica su cui basare i gruppi.</p>';
  return null;
}

async function createSmartGroupsFromInput() {
  const strategy = document.getElementById('groupStrategySelect')?.value || 'random';
  if (strategy === 'random') { createRandomGroupsFromInput(); return; }

  const numGroups = Math.max(2, parseInt(document.getElementById('numGroupsInput').value) || 2);
  const cls = classes.find(c => c.id === currentClassId);
  if (!cls?.students?.length) {
    document.getElementById('groupResults').innerHTML = '<p style="color:red">Nessuno studente nella classe.</p>';
    return;
  }
  const basisError = _validateGroupBasis();
  if (basisError) {
    document.getElementById('groupResults').innerHTML = basisError;
    return;
  }

  document.getElementById('groupResults').innerHTML =
    '<p style="color:var(--glaucous);font-style:italic;">⏳ Caricamento voti da Firebase…</p>';

  try {
    const gradingData = await _getGradingData();
    const { gradeMap, basisLabel } = _buildGradeMap(cls, gradingData);
    const groups = strategy === 'homogeneous'
      ? _makeHomogeneous(cls.students, numGroups, gradeMap)
      : _makeHeterogeneous(cls.students, numGroups, gradeMap);
    _renderSmartGroups(groups, gradeMap, strategy, basisLabel);
  } catch (e) {
    document.getElementById('groupResults').innerHTML =
      `<p style="color:red">⚠️ Errore caricamento voti: ${e.message}</p>`;
  }
}

async function createSmartGroupsBySize() {
  const strategy = document.getElementById('groupStrategySelect')?.value || 'random';
  if (strategy === 'random') { createRandomGroupsBySize(); return; }

  const size = Math.max(2, parseInt(document.getElementById('numPerGroupInput').value) || 4);
  const cls = classes.find(c => c.id === currentClassId);
  if (!cls?.students?.length) {
    document.getElementById('groupResults').innerHTML = '<p style="color:red">Nessuno studente nella classe.</p>';
    return;
  }

  const basisError = _validateGroupBasis();
  if (basisError) {
    document.getElementById('groupResults').innerHTML = basisError;
    return;
  }

  const numGroups = Math.ceil(cls.students.length / size);
  document.getElementById('groupResults').innerHTML =
    '<p style="color:var(--glaucous);font-style:italic;">⏳ Caricamento voti da Firebase…</p>';

  try {
    const gradingData = await _getGradingData();
    const { gradeMap, basisLabel } = _buildGradeMap(cls, gradingData);
    const groups = strategy === 'homogeneous'
      ? _makeHomogeneous(cls.students, numGroups, gradeMap)
      : _makeHeterogeneous(cls.students, numGroups, gradeMap);
    _renderSmartGroups(groups, gradeMap, strategy, basisLabel);
  } catch (e) {
    document.getElementById('groupResults').innerHTML =
      `<p style="color:red">⚠️ Errore caricamento voti: ${e.message}</p>`;
  }
}
function openClassroomEditor(classroomId) {
  currentClassroomId = classroomId;
  const classroom = classrooms.find(c => c.id === classroomId);
  
  document.getElementById('homePage').classList.add('hidden');
  document.getElementById('classroomEditorPage').classList.remove('hidden');
  document.getElementById('editorClassroomName').textContent = classroom.name;
  
  renderClassroomEditor();
}

function exitClassroomEditor() {
  document.getElementById('classroomEditorPage').classList.add('hidden');
  document.getElementById('homePage').classList.remove('hidden');
  currentClassroomId = null;
}

function renderClassroomEditor() {
  const classroom = classrooms.find(c => c.id === currentClassroomId);
  const chart = document.getElementById('classroomEditorChart');
  chart.innerHTML = '';
  clearSeatSelection();

  if (!chart.dataset.selectionReady) {
    chart.addEventListener('mousedown', (e) => {
      if (e.target.closest('.student-seat') || e.target.closest('.teacher-desk')) return;
      startSelection(e, chart);
    });
    chart.dataset.selectionReady = 'true';
  }

  const teacherDesk = getTeacherDesk(classroom);
  const teacherDeskEl = createTeacherDeskElement(teacherDesk.x, teacherDesk.y, true);
  teacherDeskEl.addEventListener('mousedown', (e) => startDragClassroomDesk(e, teacherDeskEl));
  chart.appendChild(teacherDeskEl);

  classroom.desks.forEach((desk, index) => {
    const deskEl = document.createElement('div');
    deskEl.className = 'student-seat edit-mode';
    const scale = getDeskScale();
    deskEl.style.left = (desk.x * scale) + 'px';
    deskEl.style.top = (desk.y * scale) + 'px';
    if (scale !== 1) {
      deskEl.style.width = (DESK_W * scale) + 'px';
      deskEl.style.height = (DESK_H * scale) + 'px';
    }
    deskEl.dataset.deskId = desk.id;

    const label = document.createElement('div');
    label.className = 'student-name';
    label.textContent = `Desk ${index + 1}`;
    deskEl.appendChild(label);
    
    deskEl.addEventListener('mousedown', (e) => handleDeskPointerDown(e, deskEl, chart));
    chart.appendChild(deskEl);
  });

  updateChartHeight(chart);
}

function startDragClassroomDesk(e, deskEl) {
  isDragging = true;
  dragElement = deskEl;
  dragElement.classList.add('dragging');
  dragChartEl = document.getElementById('classroomEditorChart');
  dragGroupData = null;
  dragStartPoint = null;
  
  const rect = dragElement.getBoundingClientRect();
  offsetX = e.clientX - rect.left;
  offsetY = e.clientY - rect.top;
  
  document.addEventListener('mousemove', dragClassroomDesk);
  document.addEventListener('mouseup', stopDragClassroomDesk);
}

function dragClassroomDesk(e) {
  if (!isDragging) return;
  const chartRect = dragChartEl.getBoundingClientRect();
  dragElement.style.left = Math.max(0, e.clientX - chartRect.left - offsetX) + 'px';
  dragElement.style.top = Math.max(0, e.clientY - chartRect.top - offsetY) + 'px';
  updateChartHeight(dragChartEl);
}

function stopDragClassroomDesk() {
  if (dragElement) dragElement.classList.remove('dragging');
  isDragging = false;
  dragElement = null;
  if (dragChartEl) updateChartHeight(dragChartEl);
  dragChartEl = null;
  dragGroupData = null;
  dragStartPoint = null;
  document.removeEventListener('mousemove', dragClassroomDesk);
  document.removeEventListener('mouseup', stopDragClassroomDesk);
}

function saveClassroomLayout() {
  const classroom = classrooms.find(c => c.id === currentClassroomId);
  const desks = Array.from(document.querySelectorAll('#classroomEditorChart .student-seat'));
  const scale = getDeskScale();

  const teacherDeskEl = document.querySelector('#classroomEditorChart .teacher-desk');
  if (teacherDeskEl) {
    classroom.teacherDesk = {
      x: Math.round(parseInt(teacherDeskEl.style.left) / scale),
      y: Math.round(parseInt(teacherDeskEl.style.top) / scale)
    };
  }
  
  classroom.desks = desks.map(desk => ({
    id: desk.dataset.deskId,
    x: Math.round(parseInt(desk.style.left) / scale),
    y: Math.round(parseInt(desk.style.top) / scale)
  }));
  
  debouncedSave();
  alert('Classroom layout saved!');
}

// ========== SEATING CHART ==========

const CHART_MIN_HEIGHT = 500;
const CHART_MAX_HEIGHT = 900;
const CHART_PADDING = 60;

function updateChartHeight(chart) {
  if (!chart) return;
  const elements = chart.querySelectorAll('.student-seat, .teacher-desk');
  if (elements.length === 0) {
    chart.style.height = '';
    chart.style.paddingBottom = '';
    return;
  }

  let maxBottom = 0;
  elements.forEach(el => {
    const top = parseInt(el.style.top) || 0;
    const height = el.offsetHeight || 0;
    maxBottom = Math.max(maxBottom, top + height);
  });

  const desired = Math.max(CHART_MIN_HEIGHT, maxBottom + CHART_PADDING);

  if (desired <= CHART_MAX_HEIGHT) {
    chart.style.height = desired + 'px';
    chart.style.paddingBottom = '';
    return;
  }

  chart.style.height = CHART_MAX_HEIGHT + 'px';
  chart.style.paddingBottom = (desired - CHART_MAX_HEIGHT) + 'px';
}

function getTeacherDesk(classroom) {
  if (classroom.teacherDesk && Number.isFinite(classroom.teacherDesk.x) && Number.isFinite(classroom.teacherDesk.y)) {
    return classroom.teacherDesk;
  }

  const deskCount = classroom.desks?.length || 0;
  const cols = Math.max(1, Math.ceil(Math.sqrt(deskCount || 1)));
  const layoutWidth = cols * 150;
  return {
    x: Math.max(20, (layoutWidth / 2) - 120),
    y: 20
  };
}

function createTeacherDeskElement(x, y, isEditable = false) {
  const desk = document.createElement('div');
  desk.className = 'teacher-desk';
  if (isEditable) desk.classList.add('edit-mode');
  const scale = getDeskScale();
  desk.style.left = (x * scale) + 'px';
  desk.style.top = (y * scale) + 'px';
  if (scale !== 1) {
    desk.style.width = (TEACHER_DESK_W * scale) + 'px';
    desk.style.height = (TEACHER_DESK_H * scale) + 'px';
  }

  const label = document.createElement('div');
  label.className = 'teacher-desk-label';
  label.textContent = 'Teacher Desk';
  desk.appendChild(label);

  return desk;
}

function ensureSeatingByClassroom(cls) {
  if (!cls) return;
  if (!cls.seatingByClassroom || typeof cls.seatingByClassroom !== 'object') {
    cls.seatingByClassroom = {};
  }

  if (cls.seating && cls.selectedClassroomId && !cls.seatingByClassroom[cls.selectedClassroomId]) {
    cls.seatingByClassroom[cls.selectedClassroomId] = cls.seating;
    // Il campo legacy va svuotato subito dopo la migrazione: se resta
    // valorizzato, viene ri-copiato (con storico azzerato) in QUALSIASI
    // nuova aula assegnata in seguito alla classe, "spegnendo" la freccia
    // indietro dello storico per quell'aula (bug: freccia visibile ma
    // disabilitata anche con storico multi-giorno reale su un'altra aula).
    cls.seating = null;
  }
}

function renderSeatingChart() {
  const cls = classes.find(c => c.id === currentClassId);
  const chart = document.getElementById('seatingChart');
  chart.innerHTML = '';
  clearSeatSelection();

  // Contorno dei banchi dello stesso colore della classe (impostato in Teacher Registro)
  const seatColor = cls ? classColors[cls.id] : null;
  if (seatColor) {
    chart.style.setProperty('--seat-class-color', seatColor);
  } else {
    chart.style.removeProperty('--seat-class-color');
  }

  ensureSeatingByClassroom(cls);

  if (!chart.dataset.selectionReady) {
    chart.addEventListener('mousedown', (e) => {
      if (!editMode) return;
      if (e.target.closest('.student-seat') || e.target.closest('.teacher-desk')) return;
      startSelection(e, chart);
    });
    chart.dataset.selectionReady = 'true';
  }

  editMode = false;
  studentMode = false;
  updateModeButtons();

  if (!cls.selectedClassroomId) {
    chart.innerHTML = '<div style="text-align: center; padding: 50px; color: #8a8a8a;"><h3>No classroom selected</h3><p>Please select a classroom to view the seating chart.</p></div>';
    chart.style.height = '';
    chart.style.paddingBottom = '';
    resetSeatingHistoryView(null, null);
    return;
  }

  const classroom = classrooms.find(c => c.id === cls.selectedClassroomId);
  if (!classroom) {
    chart.innerHTML = '<div style="text-align: center; padding: 50px; color: #A30B37;"><h3>Classroom not found</h3></div>';
    chart.style.height = '';
    chart.style.paddingBottom = '';
    resetSeatingHistoryView(null, null);
    return;
  }

  const teacherDesk = getTeacherDesk(classroom);
  chart.appendChild(createTeacherDeskElement(teacherDesk.x, teacherDesk.y));

  const savedSeating = cls.seatingByClassroom?.[cls.selectedClassroomId] || null;

  if (savedSeating && savedSeating.length > 0) {
    // Banchi nelle posizioni salvate con la disposizione (se spostati con
    // "Edit Desks"), non in quelle di partenza dell'aula.
    normalizeSeatingForRoom(savedSeating, classroom).forEach((seat, index) => {
      createSeatElement(seat.displayName, seat.x, seat.y, index, seat.deskId);
    });
  } else {
    const shuffled = [...cls.students].sort(() => Math.random() - 0.5);
    classroom.desks.forEach((desk, index) => {
      createSeatElement(shuffled[index]?.displayName || '', desk.x, desk.y, index, desk.id);
    });
  }

  updateChartHeight(chart);
  resetSeatingHistoryView(cls, cls.selectedClassroomId);
}

function createSeatElement(displayName, x, y, index, deskId) {
  const seat = document.createElement('div');
  seat.className = 'student-seat';
  const scale = getDeskScale();
  seat.style.left = (x * scale) + 'px';
  seat.style.top = (y * scale) + 'px';
  if (scale !== 1) {
    seat.style.width = (DESK_W * scale) + 'px';
    seat.style.height = (DESK_H * scale) + 'px';
  }
  seat.dataset.index = index;
  seat.dataset.deskId = deskId;
  // Coordinate di origine: vedi seatElementPosition.
  seat.dataset.x = x;
  seat.dataset.y = y;
  seat.dataset.renderLeft = seat.style.left;
  seat.dataset.renderTop = seat.style.top;

  const isEmpty = !displayName;
  if (isEmpty) seat.classList.add('empty');
  
  const nameEl = document.createElement('div');
  nameEl.className = 'student-name';
  nameEl.textContent = isEmpty ? 'Empty' : displayName;
  nameEl.dataset.name = displayName || '';
  seat.appendChild(nameEl);
  
  seat.addEventListener('mousedown', (e) => {
    if (editMode && e.target === seat) handleDeskPointerDown(e, seat, document.getElementById('seatingChart'));
  });
  
  nameEl.addEventListener('mousedown', (e) => {
    if (studentMode && !isEmpty) {
      e.stopPropagation();
      startDragStudent(e, seat, nameEl);
    }
  });
  
  document.getElementById('seatingChart').appendChild(seat);
}

// ========== EDIT MODE ==========

function toggleEditMode() {
  editMode = !editMode;
  studentMode = false;
  clearSeatSelection();
  stopSelection();
  updateModeButtons();
  updateSeatStyles();
}

function toggleStudentMode() {
  studentMode = !studentMode;
  editMode = false;
  clearSeatSelection();
  stopSelection();
  updateModeButtons();
  updateSeatStyles();
}

function updateModeButtons() {
  const editBtn = document.getElementById('editModeBtn');
  const studentBtn = document.getElementById('studentModeBtn');
  
  editBtn.style.background = editMode ? 'var(--goodgrade)' : 'linear-gradient(135deg, var(--classroom-violet) 0%, var(--classroom-violet-dark) 100%)';
  editBtn.textContent = editMode ? '✓ Editing Desks' : '🔧 Edit Desks';
  
  studentBtn.style.background = studentMode ? 'var(--goodgrade)' : 'linear-gradient(135deg, var(--classroom-violet) 0%, var(--classroom-violet-dark) 100%)';
  studentBtn.textContent = studentMode ? '✓ Moving Students' : '👥 Move Students';
}

function updateSeatStyles() {
  document.querySelectorAll('.student-seat').forEach(seat => {
    seat.classList.remove('edit-mode', 'student-mode');
    if (editMode) seat.classList.add('edit-mode');
    else if (studentMode) seat.classList.add('student-mode');
  });
}

// ========== MULTI-SELECTION HELPERS ===========

function clearSeatSelection() {
  selectedSeats.forEach(seat => seat.classList.remove('selected'));
  selectedSeats.clear();
}

function addSeatToSelection(seat) {
  selectedSeats.add(seat);
  seat.classList.add('selected');
}

function removeSeatFromSelection(seat) {
  selectedSeats.delete(seat);
  seat.classList.remove('selected');
}

function getRelativePoint(e, chart) {
  const rect = chart.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
}

function getSelectionRect(start, current) {
  const left = Math.min(start.x, current.x);
  const top = Math.min(start.y, current.y);
  const width = Math.abs(current.x - start.x);
  const height = Math.abs(current.y - start.y);
  return { left, top, width, height };
}

function ensureSelectionBox(chart) {
  if (!selectionBoxEl || selectionBoxEl.parentElement !== chart) {
    if (selectionBoxEl && selectionBoxEl.parentElement) {
      selectionBoxEl.parentElement.removeChild(selectionBoxEl);
    }
    selectionBoxEl = document.createElement('div');
    selectionBoxEl.className = 'selection-box';
    chart.appendChild(selectionBoxEl);
  }
}

function updateSelectionBox(rect) {
  if (!selectionBoxEl) return;
  selectionBoxEl.style.left = rect.left + 'px';
  selectionBoxEl.style.top = rect.top + 'px';
  selectionBoxEl.style.width = rect.width + 'px';
  selectionBoxEl.style.height = rect.height + 'px';
}

function rectsIntersect(a, b) {
  return !(b.left > a.left + a.width ||
           b.left + b.width < a.left ||
           b.top > a.top + a.height ||
           b.top + b.height < a.top);
}

function startSelection(e, chart) {
  if (e.button !== 0) return;
  isSelecting = true;
  selectionChartEl = chart;
  selectionStart = getRelativePoint(e, chart);
  ensureSelectionBox(chart);
  updateSelectionBox({ left: selectionStart.x, top: selectionStart.y, width: 0, height: 0 });
  clearSeatSelection();
  document.addEventListener('mousemove', onSelectionMove);
  document.addEventListener('mouseup', stopSelection);
}

function onSelectionMove(e) {
  if (!isSelecting || !selectionChartEl) return;
  const current = getRelativePoint(e, selectionChartEl);
  const rect = getSelectionRect(selectionStart, current);
  updateSelectionBox(rect);

  const chartRect = selectionChartEl.getBoundingClientRect();
  selectionChartEl.querySelectorAll('.student-seat').forEach(seat => {
    const seatRect = seat.getBoundingClientRect();
    const seatBox = {
      left: seatRect.left - chartRect.left,
      top: seatRect.top - chartRect.top,
      width: seatRect.width,
      height: seatRect.height
    };
    if (rectsIntersect(rect, seatBox)) addSeatToSelection(seat);
    else removeSeatFromSelection(seat);
  });
}

function stopSelection() {
  isSelecting = false;
  selectionStart = null;
  if (selectionBoxEl && selectionBoxEl.parentElement) {
    selectionBoxEl.parentElement.removeChild(selectionBoxEl);
  }
  selectionBoxEl = null;
  selectionChartEl = null;
  document.removeEventListener('mousemove', onSelectionMove);
  document.removeEventListener('mouseup', stopSelection);
}

function handleDeskPointerDown(e, seat, chart) {
  if (e.button !== 0) return;
  if (!editMode && chart.id === 'seatingChart') return;

  if (selectedSeats.has(seat)) {
    startDragDesk(e, seat, chart);
    return;
  }

  clearSeatSelection();
  addSeatToSelection(seat);
  startDragDesk(e, seat, chart);
}

// ========== DRAG DESK ==========

function startDragDesk(e, seat, chart) {
  if (chart.id === 'seatingChart' && !editMode) return;
  isDragging = true;
  dragChartEl = chart;

  if (selectedSeats.size > 1 && selectedSeats.has(seat)) {
    dragGroupData = Array.from(selectedSeats).map(s => ({
      el: s,
      startLeft: parseInt(s.style.left),
      startTop: parseInt(s.style.top)
    }));
    dragStartPoint = getRelativePoint(e, chart);
    selectedSeats.forEach(s => s.classList.add('dragging'));
    document.addEventListener('mousemove', dragDesk);
    document.addEventListener('mouseup', stopDragDesk);
    return;
  }

  dragGroupData = null;
  dragStartPoint = null;
  dragElement = seat;
  dragElement.classList.add('dragging');
  
  const rect = dragElement.getBoundingClientRect();
  offsetX = e.clientX - rect.left;
  offsetY = e.clientY - rect.top;
  
  document.addEventListener('mousemove', dragDesk);
  document.addEventListener('mouseup', stopDragDesk);
}

function dragDesk(e) {
  if (!isDragging) return;
  if (!dragChartEl) return;

  if (dragGroupData && dragStartPoint) {
    const current = getRelativePoint(e, dragChartEl);
    const dx = current.x - dragStartPoint.x;
    const dy = current.y - dragStartPoint.y;
    dragGroupData.forEach(item => {
      item.el.style.left = Math.max(0, item.startLeft + dx) + 'px';
      item.el.style.top = Math.max(0, item.startTop + dy) + 'px';
    });
    return;
  }

  const chartRect = dragChartEl.getBoundingClientRect();
  dragElement.style.left = Math.max(0, e.clientX - chartRect.left - offsetX) + 'px';
  dragElement.style.top = Math.max(0, e.clientY - chartRect.top - offsetY) + 'px';
  updateChartHeight(dragChartEl);
}

function stopDragDesk() {
  if (dragGroupData) {
    selectedSeats.forEach(s => s.classList.remove('dragging'));
  }
  if (dragElement) dragElement.classList.remove('dragging');
  isDragging = false;
  dragElement = null;
  dragGroupData = null;
  dragStartPoint = null;
  if (dragChartEl) updateChartHeight(dragChartEl);
  if (dragChartEl && dragChartEl.id === 'seatingChart') scheduleSeatingAutosave();
  dragChartEl = null;
  document.removeEventListener('mousemove', dragDesk);
  document.removeEventListener('mouseup', stopDragDesk);
}

// ========== DRAG STUDENT ==========

function startDragStudent(e, seat, nameEl) {
  if (!studentMode) return;
  
  draggedStudentName = nameEl.dataset.name;
  draggedFromSeat = seat;
  nameEl.classList.add('dragging-name');
  
  document.querySelectorAll('.student-seat').forEach(s => {
    if (s !== seat) s.classList.add('drop-target');
  });
  
  document.addEventListener('mousemove', dragStudentMove);
  document.addEventListener('mouseup', dropStudent);
}

function dragStudentMove(e) {}

function dropStudent(e) {
  if (!draggedStudentName) return;
  
  let targetSeat = null;
  document.querySelectorAll('.student-seat').forEach(seat => {
    const rect = seat.getBoundingClientRect();
    if (e.clientX >= rect.left && e.clientX <= rect.right &&
        e.clientY >= rect.top && e.clientY <= rect.bottom) {
      targetSeat = seat;
    }
  });
  
  if (targetSeat && targetSeat !== draggedFromSeat) {
    const targetName = targetSeat.querySelector('.student-name');
    const sourceName = draggedFromSeat.querySelector('.student-name');
    
    const tempName = targetName.dataset.name || '';
    const tempText = targetName.dataset.name ? targetName.textContent : '';
    
    targetName.dataset.name = sourceName.dataset.name;
    targetName.textContent = sourceName.textContent;
    
    sourceName.dataset.name = tempName;
    sourceName.textContent = tempName ? tempText : 'Empty';
    
    targetSeat.classList.toggle('empty', !targetName.dataset.name);
    draggedFromSeat.classList.toggle('empty', !sourceName.dataset.name);
    scheduleSeatingAutosave();
  }
  
  document.querySelectorAll('.student-seat').forEach(s => s.classList.remove('drop-target'));
  
  if (draggedFromSeat) {
    const nameEl = draggedFromSeat.querySelector('.student-name');
    if (nameEl) nameEl.classList.remove('dragging-name');
  }
  
  draggedStudentName = null;
  draggedFromSeat = null;
  
  document.removeEventListener('mousemove', dragStudentMove);
  document.removeEventListener('mouseup', dropStudent);
}

// ========== RANDOMIZE & SAVE ==========

// ---- Anti-ripetizione dei vicini ----
// Due studenti che sono stati "vicini di banco" (banchi affiancati, stessa
// fila) in una delle ultime RECENT_NEIGHBOR_ARRANGEMENTS disposizioni salvate
// di quest'aula non vengono rimessi vicini da Randomize / Crea Gruppi. Se
// erano vicini 3 o più disposizioni fa, va bene. Se il vincolo è impossibile
// da rispettare (poche combinazioni) si minimizzano le coppie ripetute.
const RECENT_NEIGHBOR_ARRANGEMENTS = 2;
const SEAT_SIDE_GAP = Math.min(DESK_W, DESK_H) * 0.3;

// a, b: {x, y} NON scalati (coordinate dell'aula)
function areDesksSideBySide(a, b) {
  const vOverlap = Math.min(a.y + DESK_H, b.y + DESK_H) - Math.max(a.y, b.y);
  if (vOverlap < DESK_H * 0.5) return false;
  const hGap = Math.max(a.x, b.x) - Math.min(a.x + DESK_W, b.x + DESK_W);
  return hGap <= SEAT_SIDE_GAP;
}

function neighborPairKey(a, b) {
  return a < b ? a + '\u0001' + b : b + '\u0001' + a;
}

// Set di coppie (chiave) di studenti vicini nelle ultime disposizioni dell'aula.
function getRecentNeighborPairs(cls, roomId) {
  const pairs = new Set();
  if (!cls || !roomId) return pairs;
  ensureSeatingHistory(cls);
  const classroom = classrooms.find(c => c.id === roomId);

  const arrangements = (Array.isArray(cls.seatingHistory[roomId]) ? cls.seatingHistory[roomId] : [])
    .slice()
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    .map(e => (Array.isArray(e.desks) && e.desks.length)
      ? e.desks
      : normalizeSeatingForRoom(e.seating, classroom));
  const current = cls.seatingByClassroom ? cls.seatingByClassroom[roomId] : null;
  if (Array.isArray(current) && current.length) arrangements.push(normalizeSeatingForRoom(current, classroom));

  arrangements.slice(-RECENT_NEIGHBOR_ARRANGEMENTS).forEach(desks => {
    const named = desks.filter(d => d.displayName && Number.isFinite(d.x) && Number.isFinite(d.y));
    for (let i = 0; i < named.length; i++) {
      for (let j = i + 1; j < named.length; j++) {
        if (areDesksSideBySide(named[i], named[j])) pairs.add(neighborPairKey(named[i].displayName, named[j].displayName));
      }
    }
  });
  return pairs;
}

// Per ogni banco (seatPositions[i] = {x, y} non scalati) la lista degli indici dei banchi affiancati.
function buildSeatAdjacency(seatPositions) {
  const adj = seatPositions.map(() => []);
  for (let i = 0; i < seatPositions.length; i++) {
    for (let j = i + 1; j < seatPositions.length; j++) {
      if (areDesksSideBySide(seatPositions[i], seatPositions[j])) { adj[i].push(j); adj[j].push(i); }
    }
  }
  return adj;
}

function countNeighborConflicts(names, adj, forbidden) {
  let n = 0;
  for (let i = 0; i < names.length; i++) {
    if (!names[i]) continue;
    for (const j of adj[i]) {
      if (j > i && names[j] && forbidden.has(neighborPairKey(names[i], names[j]))) n++;
    }
  }
  return n;
}

// Scambia nomi tra banchi (solo se canSwap(i, j)) finché non restano coppie
// vietate o i tentativi finiscono. Modifica `names` sul posto e ritorna le coppie vietate rimaste.
function reduceNeighborConflicts(names, adj, forbidden, canSwap) {
  let cost = countNeighborConflicts(names, adj, forbidden);
  for (let iter = 0; iter < 1500 && cost > 0; iter++) {
    const i = Math.floor(Math.random() * names.length);
    const j = Math.floor(Math.random() * names.length);
    if (i === j || names[i] === names[j] || !canSwap(i, j)) continue;
    [names[i], names[j]] = [names[j], names[i]];
    const c = countNeighborConflicts(names, adj, forbidden);
    if (c <= cost) cost = c;
    else [names[i], names[j]] = [names[j], names[i]];
  }
  return cost;
}

function warnRepeatedNeighbors(conflicts) {
  if (conflicts > 0) {
    showSyncIndicator(`⚠️ ${conflicts} coppia/e già vicine di recente non evitabili`, true);
  }
}

function randomizeSeating() {
  const seats = Array.from(document.querySelectorAll('.student-seat'));
  const studentNames = [];

  seats.forEach(seat => {
    const nameEl = seat.querySelector('.student-name');
    if (nameEl.dataset.name) studentNames.push(nameEl.dataset.name);
  });

  const cls = classes.find(c => c.id === currentClassId);
  const forbidden = getRecentNeighborPairs(cls, cls && cls.selectedClassroomId);
  let shuffled = [...studentNames].sort(() => Math.random() - 0.5);
  if (forbidden.size) {
    const adj = buildSeatAdjacency(seats.map(seatElementPosition));
    let best = null, bestCost = Infinity;
    for (let attempt = 0; attempt < 40 && bestCost > 0; attempt++) {
      const candidate = [...studentNames].sort(() => Math.random() - 0.5);
      const cost = reduceNeighborConflicts(candidate, adj, forbidden, (i, j) => i < candidate.length && j < candidate.length);
      if (cost < bestCost) { best = candidate; bestCost = cost; }
    }
    if (best) shuffled = best;
    warnRepeatedNeighbors(bestCost);
  }
  let i = 0;

  seats.forEach(seat => {
    const nameEl = seat.querySelector('.student-name');
    if (i < shuffled.length) {
      nameEl.textContent = shuffled[i];
      nameEl.dataset.name = shuffled[i];
      seat.classList.remove('empty');
      i++;
    } else {
      nameEl.textContent = 'Empty';
      nameEl.dataset.name = '';
      seat.classList.add('empty');
    }
  });
  scheduleSeatingAutosave();
}

// ========== SEATING HISTORY (storico disposizioni) ==========
// Ogni volta che una disposizione viene salvata ed è diversa dalla
// precedente, quest'ultima viene "chiusa" e archiviata in
// cls.seatingHistory[classroomId] — ANCHE se il salvataggio precedente era
// dello stesso giorno, così restano tutte verificabili nello storico; la
// nuova disposizione diventa quella "attuale", con data di inizio in
// cls.seatingCurrentStart[classroomId]. Le date sono calcolate in automatico
// ma restano sempre modificabili a mano (vedi updateSeatingHistoryDate più
// sotto). Le voci archiviate nello stesso giorno condividono startDate ed
// endDate: l'ordine cronologico tra loro è garantito da 'createdAt'.

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDaysISO(iso, days) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function ensureSeatingHistory(cls) {
  if (!cls) return;
  if (!cls.seatingHistory || typeof cls.seatingHistory !== 'object') {
    cls.seatingHistory = {};
  }
  if (!cls.seatingCurrentStart || typeof cls.seatingCurrentStart !== 'object') {
    cls.seatingCurrentStart = {};
  }
}

// Disposizione "completa" per un'aula: un elemento per ogni banco dell'aula,
// con la posizione salvata nella disposizione (i banchi spostati con
// "Edit Desks" nel piano della classe) o, se manca, quella dell'aula.
// È esattamente ciò che renderSeatingChart disegna a video.
function normalizeSeatingForRoom(seating, classroom) {
  if (!classroom || !Array.isArray(classroom.desks)) return seating || [];
  // A parità di id vince il PRIMO elemento: nelle disposizioni salvate da
  // vecchie versioni i doppioni successivi sono i banchi vuoti dell'editor
  // aule (vedi dropOverlappingEmptyDesks), non quelli veri.
  const byDesk = new Map();
  (seating || []).forEach(s => { if (!byDesk.has(s.deskId)) byDesk.set(s.deskId, s); });
  return classroom.desks.map(d => {
    const s = byDesk.get(d.id);
    return {
      deskId: d.id,
      x: s && Number.isFinite(s.x) ? s.x : d.x,
      y: s && Number.isFinite(s.y) ? s.y : d.y,
      displayName: (s && s.displayName) || ''
    };
  });
}

// Firma "chi siede su quale banco e dove si trova ogni banco", indipendente
// dall'ordine degli elementi: due disposizioni con la stessa firma sono
// considerate identiche. Anche spostare solo i banchi è una modifica.
function seatingSignature(seating, classroom) {
  return normalizeSeatingForRoom(seating, classroom)
    .map(s => `${s.deskId}@${Math.round(s.x)},${Math.round(s.y)}:${s.displayName || ''}`)
    .sort()
    .join('|');
}

// "Foto" dell'aula al momento dell'archiviazione: posizioni dei banchi (così
// come erano nel piano della classe) e della cattedra copiate nella voce di
// storico, così la disposizione resta visibile identica anche se poi l'aula
// viene modificata, rigenerata o cambiata.
function buildClassroomSnapshot(classroomId, seating) {
  const classroom = classrooms.find(c => c.id === classroomId);
  return {
    classroomName: classroom ? classroom.name : '',
    teacherDesk: classroom ? { ...getTeacherDesk(classroom) } : null,
    desks: classroom
      ? normalizeSeatingForRoom(seating, classroom).map(s => ({ id: s.deskId, x: s.x, y: s.y, displayName: s.displayName }))
      : null
  };
}

function archiveSeatingIfChanged(cls, classroomId, newSeating) {
  ensureSeatingHistory(cls);
  const prevSeating = cls.seatingByClassroom ? cls.seatingByClassroom[classroomId] : null;
  const today = todayISO();

  if (!prevSeating || prevSeating.length === 0) {
    if (!cls.seatingCurrentStart[classroomId]) cls.seatingCurrentStart[classroomId] = today;
    return;
  }

  const classroom = classrooms.find(c => c.id === classroomId);
  if (seatingSignature(prevSeating, classroom) === seatingSignature(newSeating, classroom)) {
    if (!cls.seatingCurrentStart[classroomId]) cls.seatingCurrentStart[classroomId] = today;
    return;
  }

  const startDate = cls.seatingCurrentStart[classroomId] || today;

  if (!Array.isArray(cls.seatingHistory[classroomId])) cls.seatingHistory[classroomId] = [];
  let endDate = addDaysISO(today, -1);
  if (endDate < startDate) endDate = startDate;

  cls.seatingHistory[classroomId].push({
    id: 'seat_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    seating: prevSeating,
    ...buildClassroomSnapshot(classroomId, prevSeating),
    startDate: startDate,
    endDate: endDate,
    createdAt: (cls.seatingCurrentCreatedAt && cls.seatingCurrentCreatedAt[classroomId]) || Date.now()
  });

  cls.seatingCurrentStart[classroomId] = today;
}

// Sequenza cronologica completa della CLASSE (non della sola aula): storico
// di tutte le aule + ultima disposizione salvata nelle altre aule + quella
// attuale. Così, cambiando aula, la freccia "indietro" mostra comunque la
// disposizione salvata prima del cambio, coi banchi della SUA aula.
function getSeatingTimeline(cls, classroomId) {
  ensureSeatingHistory(cls);
  const createdAtMap = cls.seatingCurrentCreatedAt || {};
  const timeline = [];

  Object.keys(cls.seatingHistory).forEach(roomId => {
    const list = Array.isArray(cls.seatingHistory[roomId]) ? cls.seatingHistory[roomId] : [];
    list.forEach(e => timeline.push({ ...e, isCurrent: false, classroomId: roomId }));
  });

  // Disposizioni salvate in aule diverse da quella attuale: restano le
  // "attuali" di quelle aule (si ritrovano tornandoci), qui in sola lettura.
  Object.keys(cls.seatingByClassroom || {}).forEach(roomId => {
    if (roomId === classroomId) return;
    const seating = cls.seatingByClassroom[roomId];
    if (!Array.isArray(seating) || !seating.some(s => s.displayName)) return;
    timeline.push({
      id: 'other_aula_' + roomId,
      seating,
      ...buildClassroomSnapshot(roomId, seating),
      startDate: cls.seatingCurrentStart[roomId] || '',
      endDate: null,
      createdAt: createdAtMap[roomId] || 0,
      isCurrent: false,
      readOnly: true,
      classroomId: roomId
    });
  });

  // A parità di startDate (più voci archiviate lo stesso giorno) l'ordine
  // reale è dato da createdAt, non affidabile ricavarlo dalla sola data.
  timeline.sort((a, b) => {
    const sa = a.startDate || '';
    const sb = b.startDate || '';
    if (sa !== sb) return sa < sb ? -1 : 1;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });

  const currentSeating = cls.seatingByClassroom ? cls.seatingByClassroom[classroomId] : null;
  if (currentSeating && currentSeating.length > 0) {
    timeline.push({
      id: 'current',
      seating: currentSeating,
      startDate: cls.seatingCurrentStart[classroomId] || todayISO(),
      endDate: null,
      isCurrent: true,
      classroomId
    });
  } else if (timeline.length) {
    // Aula mai salvata: la voce "attuale" è il chart a video (non salvato).
    // Senza di essa l'indice partirebbe sull'ultima disposizione passata
    // pur mostrando il chart vivo, e la freccia "indietro" la salterebbe.
    timeline.push({
      id: 'current',
      seating: [],
      startDate: todayISO(),
      endDate: null,
      isCurrent: true,
      readOnly: true,
      classroomId
    });
  }

  return timeline;
}

// Disposizione attualmente a video nel piano banchi (solo #seatingChart,
// mai l'editor delle aule né l'overlay dello storico).
function readLiveSeating() {
  return Array.from(document.querySelectorAll('#seatingChart .student-seat')).map(seat => ({
    displayName: seat.querySelector('.student-name')?.dataset.name || '',
    ...seatElementPosition(seat),
    deskId: seat.dataset.deskId
  }));
}

// Posizione (non scalata) di un banco a video. Se il banco non è stato
// spostato si riusano le coordinate da cui è stato disegnato: ricalcolarle
// da style.left con la scala mobile introdurrebbe arrotondamenti e una
// falsa "modifica non salvata".
function seatElementPosition(seat) {
  if (seat.dataset.renderLeft === seat.style.left && seat.dataset.renderTop === seat.style.top &&
      seat.dataset.x !== undefined && seat.dataset.y !== undefined) {
    return { x: Number(seat.dataset.x), y: Number(seat.dataset.y) };
  }
  const scale = getDeskScale();
  return {
    x: Math.round(parseInt(seat.style.left) / scale),
    y: Math.round(parseInt(seat.style.top) / scale)
  };
}

// true se a video c'è una disposizione diversa da quella salvata per l'aula
// selezionata (anche quella mescolata in automatico in un'aula mai salvata).
function hasUnsavedSeatingChanges() {
  const classPage = document.getElementById('classPage');
  if (!currentClassId || !classPage || classPage.classList.contains('hidden')) return false;
  const cls = classes.find(c => c.id === currentClassId);
  if (!cls || !cls.selectedClassroomId) return false;
  const live = readLiveSeating();
  if (!live.some(s => s.displayName)) return false;
  const saved = cls.seatingByClassroom ? cls.seatingByClassroom[cls.selectedClassroomId] : null;
  const classroom = classrooms.find(c => c.id === cls.selectedClassroomId);
  return seatingSignature(live, classroom) !== seatingSignature(saved, classroom);
}

function confirmLeaveUnsavedSeating() {
  // Un salvataggio automatico in attesa va fatto subito, prima di uscire.
  if (_seatingAutosaveTimer) autosaveSeating();
  if (!hasUnsavedSeatingChanges()) return true;
  return confirm('La disposizione dei banchi non è stata salvata.\nSei sicura di voler uscire senza salvare?');
}

window.addEventListener('beforeunload', (e) => {
  if (!hasUnsavedSeatingChanges()) return;
  e.preventDefault();
  e.returnValue = '';
});

function saveSeating() {
  const cls = classes.find(c => c.id === currentClassId);
  ensureSeatingByClassroom(cls);
  if (!cls.selectedClassroomId) {
    alert('Please select a classroom before saving the layout.');
    return;
  }

  const roomId = cls.selectedClassroomId;
  commitSeating(cls, roomId, readLiveSeating(), false);
  resetSeatingHistoryView(cls, roomId);
  alert('Seating layout saved!');
}

// Scrive una disposizione come "attuale" dell'aula, archiviando la precedente
// nello storico. Con auto = true (salvataggio automatico) una disposizione
// già salvata in automatico OGGI viene sovrascritta senza archiviarla: così
// le prove intermedie (mescola, sposta, gruppi...) non riempiono lo storico.
// Un salvataggio manuale, o il primo del giorno, archivia sempre la precedente.
function commitSeating(cls, roomId, newSeating, auto) {
  ensureSeatingByClassroom(cls);
  ensureSeatingHistory(cls);
  if (!cls.seatingCurrentAuto || typeof cls.seatingCurrentAuto !== 'object') cls.seatingCurrentAuto = {};
  if (!cls.seatingCurrentCreatedAt || typeof cls.seatingCurrentCreatedAt !== 'object') cls.seatingCurrentCreatedAt = {};

  const classroom = classrooms.find(c => c.id === roomId);
  const prev = cls.seatingByClassroom[roomId];
  const changed = seatingSignature(prev, classroom) !== seatingSignature(newSeating, classroom);
  const overwriteAuto = auto && prev && prev.length > 0 && cls.seatingCurrentAuto[roomId] === todayISO();

  if (!overwriteAuto) archiveSeatingIfChanged(cls, roomId, newSeating);

  cls.seatingByClassroom[roomId] = newSeating;
  if ((changed && !overwriteAuto) || !cls.seatingCurrentCreatedAt[roomId]) cls.seatingCurrentCreatedAt[roomId] = Date.now();
  if (auto) cls.seatingCurrentAuto[roomId] = todayISO();
  else delete cls.seatingCurrentAuto[roomId];
  // Vecchio fallback "ultima aula": sostituito dallo storico per classe.
  delete cls.priorAulaSnapshot;

  debouncedSave();
}

// ===== SALVATAGGIO AUTOMATICO della disposizione =====
// Dopo ogni modifica fatta dall'utente (mescola, sposta alunni o banchi,
// gruppi sui banchi) la disposizione a video viene salvata da sola dopo
// una breve pausa, con un avviso visibile. "Save Layout" resta per creare
// un punto di salvataggio che finisce sempre nello storico.
let _seatingAutosaveTimer = null;

function scheduleSeatingAutosave() {
  clearTimeout(_seatingAutosaveTimer);
  _seatingAutosaveTimer = setTimeout(autosaveSeating, 1500);
}

function autosaveSeating() {
  clearTimeout(_seatingAutosaveTimer);
  _seatingAutosaveTimer = null;
  const overlay = document.getElementById('seatingHistoryOverlay');
  if (overlay && overlay.classList.contains('active')) return;
  if (!hasUnsavedSeatingChanges()) return;
  const cls = classes.find(c => c.id === currentClassId);
  const roomId = cls.selectedClassroomId;
  commitSeating(cls, roomId, readLiveSeating(), true);
  resetSeatingHistoryView(cls, roomId);
  showSyncIndicator('💾 Disposizione salvata automaticamente', false);
}

// Ripristina una disposizione dello storico (stessa aula) come attuale.
// La disposizione che c'era prima, anche se mai salvata, viene archiviata:
// niente si perde, e si può sempre tornare indietro.
function restoreSeatingHistoryEntry() {
  const entry = _seatingHistoryTimeline[_seatingHistoryIndex];
  if (!entry || entry.isCurrent || entry.readOnly) return;
  const cls = classes.find(c => c.id === currentClassId);
  const roomId = _seatingHistoryClassroomId;
  if (!cls || !roomId || (entry.classroomId && entry.classroomId !== roomId)) return;

  if (!confirm('Ripristinare questa disposizione?\nQuella attuale verrà archiviata nello storico.')) return;

  clearTimeout(_seatingAutosaveTimer);
  // Disposizione a video non ancora salvata: la si mette prima al sicuro.
  if (hasUnsavedSeatingChanges()) commitSeating(cls, roomId, readLiveSeating(), true);

  const restored = JSON.parse(JSON.stringify(entry.seating || []));
  commitSeating(cls, roomId, restored, false);
  renderSeatingChart();
  showSyncIndicator('↩️ Disposizione ripristinata', false);
}

// ========== WHEEL ==========

// Rotazione attuale della ruota (radianti, senso orario): resta tra un giro
// e l'altro, così ogni giro riparte da dove si era fermato il precedente.
let wheelRotation = 0;
let wheelSpinning = false;

// Alunni esclusi dalla ruota (assenti ecc.): valgono per classe e solo per
// oggi, così domani tornano tutti dentro senza doverci pensare.
const WHEEL_OUT_KEY = 'classroomManagerWheelOut';

function readWheelOut() {
  try {
    const saved = JSON.parse(localStorage.getItem(WHEEL_OUT_KEY));
    if (saved && saved.date === new Date().toDateString()) return saved;
  } catch (e) { console.error('Wheel exclusions read error:', e); }
  return { date: new Date().toDateString(), classes: {} };
}

function getWheelOut() {
  return new Set(readWheelOut().classes[currentClassId] || []);
}

function setWheelOut(names) {
  const saved = readWheelOut();
  saved.classes[currentClassId] = [...names];
  try {
    localStorage.setItem(WHEEL_OUT_KEY, JSON.stringify(saved));
  } catch (e) { console.error('Wheel exclusions save error:', e); }
}

function getWheelStudents() {
  const cls = classes.find(c => c.id === currentClassId);
  const out = getWheelOut();
  return cls.students.filter(s => !out.has(s.fullName));
}

function renderWheelStudents() {
  const cls = classes.find(c => c.id === currentClassId);
  const out = getWheelOut();
  const list = document.getElementById('wheelStudents');
  list.textContent = '';

  cls.students.forEach(student => {
    const isIn = !out.has(student.fullName);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'wheel-chip' + (isIn ? '' : ' is-out');
    chip.textContent = student.displayName;
    chip.title = student.fullName;
    chip.setAttribute('aria-pressed', isIn);
    chip.disabled = wheelSpinning;
    chip.onclick = () => toggleWheelStudent(student);
    list.appendChild(chip);
  });

  const inCount = getWheelStudents().length;
  document.getElementById('wheelCount').textContent = `${inCount} of ${cls.students.length} on the wheel`;
  document.getElementById('wheelAllBack').hidden = inCount === cls.students.length;
}

function toggleWheelStudent(student) {
  if (wheelSpinning) return;
  const out = getWheelOut();
  if (out.has(student.fullName)) out.delete(student.fullName);
  else out.add(student.fullName);
  setWheelOut(out);
  refreshWheel();
}

// Quale spicchio c'è sotto il puntatore (null: centro o fuori dalla ruota).
function wheelStudentAt(event) {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left - canvas.clientLeft) * canvas.width / canvas.clientWidth - canvas.width / 2;
  const y = (event.clientY - rect.top - canvas.clientTop) * canvas.height / canvas.clientHeight - canvas.height / 2;
  const distance = Math.hypot(x, y);
  const students = classes.find(c => c.id === currentClassId).students;
  if (!students.length || distance < 30 || distance > 180) return null;

  const TWO_PI = 2 * Math.PI;
  const angle = (((Math.atan2(y, x) - wheelRotation) % TWO_PI) + TWO_PI) % TWO_PI;
  return students[Math.floor(angle / (TWO_PI / students.length))] || null;
}

function clickWheel(event) {
  const student = wheelStudentAt(event);
  if (student) toggleWheelStudent(student);
}

function hoverWheel(event) {
  const student = wheelSpinning ? null : wheelStudentAt(event);
  event.currentTarget.style.cursor = student ? 'pointer' : 'default';
  event.currentTarget.title = student ? student.fullName : '';
}

function includeAllOnWheel() {
  if (wheelSpinning) return;
  setWheelOut([]);
  refreshWheel();
}

function refreshWheel() {
  document.getElementById('wheelResult').textContent = '';
  renderWheelStudents();
  drawWheel(wheelRotation);
}

function showWheel() {
  document.getElementById('wheelModal').classList.add('active');
  if (!wheelSpinning) document.getElementById('wheelResult').textContent = '';
  renderWheelStudents();
  if (!wheelSpinning) drawWheel(wheelRotation);
}

function drawWheel(rotation = 0, highlightIndex = -1) {
  const canvas = document.getElementById('wheelCanvas');
  const ctx = canvas.getContext('2d');
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const radius = 180;
  
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  const students = classes.find(c => c.id === currentClassId).students;
  const out = getWheelOut();
  if (!students.length) return;
  
  const sliceAngle = (2 * Math.PI) / students.length;

  // Palette della ruota letta dai design token condivisi con Registro,
  // così uno spostamento della palette nel CSS si riflette anche qui.
  const rootStyle = getComputedStyle(document.documentElement);
  const wheelColors = [
    rootStyle.getPropertyValue('--glaucous').trim() || '#6D86C8',
    rootStyle.getPropertyValue('--flame-orange').trim() || '#FE5007',
    rootStyle.getPropertyValue('--classroom-violet-dark').trim() || '#764ba2',
    rootStyle.getPropertyValue('--classroom-violet').trim() || '#667eea'
  ];

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(rotation);

  students.forEach((student, i) => {
    const isOut = out.has(student.fullName);
    ctx.fillStyle = isOut ? '#d6d6de' : wheelColors[i % wheelColors.length];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, i * sliceAngle, (i + 1) * sliceAngle);
    ctx.closePath();
    ctx.fill();

    // Spicchio estratto evidenziato a ruota ferma
    if (i === highlightIndex) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fill();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    ctx.save();
    ctx.rotate(i * sliceAngle + sliceAngle / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = isOut ? '#77778a' : 'white';
    ctx.font = 'bold 14px Arial';
    ctx.fillText(student.displayName, radius - 20, 5);
    if (isOut) {
      const width = ctx.measureText(student.displayName).width;
      ctx.fillRect(radius - 20 - width, 0, width, 1.5);
    }
    ctx.restore();
  });

  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();

  // Freccia fissa in alto (non gira con la ruota): indica lo studente estratto.
  ctx.beginPath();
  ctx.moveTo(centerX - 16, 2);
  ctx.lineTo(centerX + 16, 2);
  ctx.lineTo(centerX, 46);
  ctx.closePath();
  ctx.fillStyle = '#222';
  ctx.fill();
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function spinWheel() {
  const students = classes.find(c => c.id === currentClassId).students;
  const present = getWheelStudents();

  if (!present.length || wheelSpinning) return;
  wheelSpinning = true;
  renderWheelStudents(); // durante il giro i nomi non si toccano

  // Prima si estrae lo studente, poi si calcola di quanto girare perché la
  // ruota si fermi col SUO spicchio sotto la freccia (in alto, -90°): così
  // chi esce è proprio quello su cui la ruota si è fermata.
  const TWO_PI = 2 * Math.PI;
  const sliceAngle = TWO_PI / students.length;
  const winner = present[Math.floor(Math.random() * present.length)];
  const winnerIndex = students.indexOf(winner);
  const jitter = (Math.random() - 0.5) * sliceAngle * 0.7; // non sempre al centro esatto
  const targetAngle = -Math.PI / 2 - (winnerIndex + 0.5) * sliceAngle + jitter;
  const startRotation = wheelRotation;
  const delta = (((targetAngle - startRotation) % TWO_PI) + TWO_PI) % TWO_PI;
  const totalRotation = (5 + Math.floor(Math.random() * 3)) * TWO_PI + delta;

  const spinDuration = 4000;
  const startTime = Date.now();

  document.getElementById('wheelResult').textContent = 'Spinning...';

  function animate() {
    const progress = Math.min((Date.now() - startTime) / spinDuration, 1);
    wheelRotation = startRotation + (1 - Math.pow(1 - progress, 3)) * totalRotation;

    if (progress < 1) {
      drawWheel(wheelRotation);
      requestAnimationFrame(animate);
    } else {
      wheelRotation = ((wheelRotation % TWO_PI) + TWO_PI) % TWO_PI;
      drawWheel(wheelRotation, winnerIndex);
      wheelSpinning = false;
      renderWheelStudents();
      document.getElementById('wheelResult').textContent = `Selected: ${winner.displayName}`;
    }
  }
  
  animate();
}

// ========== MODAL ==========

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}

document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal') && e.target.classList.contains('active')) {
    e.target.classList.remove('active');
  }
});

// ========== SEATING HISTORY: data sopra e frecce laterali ==========
// N.B. l'anteprima delle disposizioni passate usa classi CSS dedicate
// (.seating-history-seat / .seating-history-desk), MAI .student-seat /
// .teacher-desk: quelle classi sono usate altrove con
// document.querySelectorAll('.student-seat') non ristretto al chart reale,
// quindi riusarle qui romperebbe randomizeSeating/saveSeating/drag&drop.
// L'anteprima è un overlay che copre #seatingChart (stesse posizioni dei
// banchi, presi da classroom.desks: non cambiano tra una disposizione e
// l'altra, solo l'assegnazione degli alunni ai banchi cambia).

// Ricalcola la timeline (storico + attuale) per l'aula indicata e si
// posiziona sulla disposizione attuale. Va richiamata ogni volta che il
// piano banchi viene ridisegnato da zero (apertura classe, cambio aula...).
function resetSeatingHistoryView(cls, classroomId) {
  hideSeatingHistoryOverlay();
  if (!cls || !classroomId) {
    _seatingHistoryTimeline = [];
    _seatingHistoryIndex = 0;
    _seatingHistoryClassroomId = null;
    updateSeatingHistoryBar();
    return;
  }
  _seatingHistoryClassroomId = classroomId;
  _seatingHistoryTimeline = getSeatingTimeline(cls, classroomId);
  _seatingHistoryIndex = _seatingHistoryTimeline.length - 1;
  updateSeatingHistoryBar();
}

function seatingHistoryStep(delta) {
  if (!_seatingHistoryTimeline.length) return;
  const newIndex = _seatingHistoryIndex + delta;
  if (newIndex < 0 || newIndex >= _seatingHistoryTimeline.length) return;

  _seatingHistoryIndex = newIndex;
  const entry = _seatingHistoryTimeline[_seatingHistoryIndex];

  if (entry.isCurrent) {
    hideSeatingHistoryOverlay();
  } else {
    showSeatingHistoryOverlay(entry);
  }

  updateSeatingHistoryBar();
}

function showSeatingHistoryOverlay(entry) {
  const overlay = document.getElementById('seatingHistoryOverlay');
  if (!overlay) return;
  overlay.innerHTML = '';

  // Le disposizioni di un'altra aula vanno disegnate con i banchi di
  // QUELL'aula, non con quelli dell'aula selezionata ora.
  const classroom = classrooms.find(c => c.id === (entry.classroomId || _seatingHistoryClassroomId));
  const cls = classes.find(c => c.id === currentClassId);
  const color = cls ? classColors[cls.id] : null;
  if (color) overlay.style.setProperty('--seat-class-color', color);
  else overlay.style.removeProperty('--seat-class-color');

  // Banchi da disegnare, dal più fedele al meno fedele:
  // 1) le posizioni registrate nella disposizione stessa al momento del
  //    salvataggio (= dove stavano davvero i banchi quella settimana, anche
  //    se spostati con "Edit Desks");
  // 2) la "foto" dell'aula salvata con la voce;
  // 3) i banchi attuali dell'aula (voci molto vecchie).
  const seating = entry.seating || [];
  let desks = null;
  let teacherDesk = entry.teacherDesk || null;
  if (seating.length && seating.every(s => Number.isFinite(s.x) && Number.isFinite(s.y))) {
    // Un solo banco per id: i doppioni sono i banchi dell'editor aule finiti
    // nel salvataggio (vedi dropOverlappingEmptyDesks), che nel DOM
    // venivano dopo quelli veri del piano della classe.
    const seen = new Set();
    desks = seating
      .filter(s => !s.deskId || (!seen.has(s.deskId) && seen.add(s.deskId)))
      .map(s => ({ x: s.x, y: s.y, name: s.displayName || '' }));
  } else if (Array.isArray(entry.desks) && entry.desks.length) {
    desks = entry.desks.map(d => ({ x: d.x, y: d.y, name: d.displayName || '' }));
  } else if (classroom) {
    const seatMap = new Map(seating.map(s => [s.deskId, s.displayName]));
    const matches = classroom.desks.some(d => seatMap.get(d.id));
    if (matches || !seating.some(s => s.displayName && Number.isFinite(s.x))) {
      desks = classroom.desks.map(d => ({ x: d.x, y: d.y, name: seatMap.get(d.id) || '' }));
    } else {
      desks = seating.filter(s => Number.isFinite(s.x)).map(s => ({ x: s.x, y: s.y, name: s.displayName || '' }));
    }
  }
  if (!teacherDesk && classroom) teacherDesk = getTeacherDesk(classroom);
  if (desks) desks = dropOverlappingEmptyDesks(desks);

  if (!desks) {
    overlay.innerHTML = '<div style="text-align:center;padding:40px;color:#8a8a8a;">Aula non trovata.</div>';
  } else {
    if (entry.classroomId && entry.classroomId !== _seatingHistoryClassroomId) {
      const roomName = (classroom && classroom.name) || entry.classroomName || '';
      const badge = document.createElement('div');
      badge.className = 'seating-history-other-aula-badge';
      badge.textContent = `Disposizione in "${roomName}"`;
      overlay.appendChild(badge);
    }

    if (!teacherDesk) teacherDesk = { x: 0, y: 0 };
    const scale = getDeskScale();
    const deskEl = document.createElement('div');
    deskEl.className = 'seating-history-desk';
    deskEl.style.left = (teacherDesk.x * scale) + 'px';
    deskEl.style.top = (teacherDesk.y * scale) + 'px';
    if (scale !== 1) {
      deskEl.style.width = (TEACHER_DESK_W * scale) + 'px';
      deskEl.style.height = (TEACHER_DESK_H * scale) + 'px';
    }
    const deskLabel = document.createElement('div');
    deskLabel.className = 'seating-history-desk-label';
    deskLabel.textContent = 'Teacher Desk';
    deskEl.appendChild(deskLabel);
    overlay.appendChild(deskEl);

    desks.forEach(desk => {
      const name = desk.name;
      const seat = document.createElement('div');
      seat.className = 'seating-history-seat' + (name ? '' : ' empty');
      seat.style.left = (desk.x * scale) + 'px';
      seat.style.top = (desk.y * scale) + 'px';
      if (scale !== 1) {
        seat.style.width = (DESK_W * scale) + 'px';
        seat.style.height = (DESK_H * scale) + 'px';
      }
      const nameEl = document.createElement('div');
      nameEl.className = 'seating-history-name';
      nameEl.textContent = name || 'Empty';
      seat.appendChild(nameEl);
      overlay.appendChild(seat);
    });
  }

  overlay.classList.add('active');
  overlay.parentElement?.classList.add('history-active');
  overlay.scrollTop = 0;
  overlay.scrollLeft = 0;

  // Una disposizione passata è in sola lettura: si escono dalle modalità
  // di modifica del piano attuale (che resta intatto, nascosto, sotto).
  if (editMode || studentMode) {
    editMode = false;
    studentMode = false;
    clearSeatSelection();
    stopSelection();
    updateModeButtons();
    updateSeatStyles();
  }
  setSeatingControlsEnabled(false);

  // Una disposizione di un'altra aula può essere più "lunga" del piano
  // attuale: allarga il chart quanto basta finché l'anteprima è aperta.
  const chart = document.getElementById('seatingChart');
  if (chart) {
    let maxBottom = 0;
    overlay.querySelectorAll('.seating-history-seat, .seating-history-desk').forEach(el => {
      maxBottom = Math.max(maxBottom, (parseInt(el.style.top) || 0) + (el.offsetHeight || 0));
    });
    chart.style.minHeight = maxBottom ? (maxBottom + CHART_PADDING) + 'px' : '';
  }
}

// Le disposizioni salvate da una vecchia versione di saveSeating (selettore
// '.student-seat' non ristretto a #seatingChart) contengono anche i banchi,
// tutti vuoti, dell'editor delle aule nascosto nella pagina, nelle posizioni
// originali dell'aula. Nell'anteprima un banco vuoto che si sovrappone a un
// banco occupato (o a un altro già disegnato) non è mai un banco reale: si
// scarta. Prima i banchi occupati, poi i vuoti, in ordine.
function dropOverlappingEmptyDesks(desks) {
  const overlaps = (a, b) =>
    // sovrapposizione reale dei rettangoli; i banchi che si toccano soltanto
    // (accostati a coppie/isole) non contano
    Math.abs(a.x - b.x) < DESK_W - 6 && Math.abs(a.y - b.y) < DESK_H - 6;
  const kept = desks.filter(d => d.name);
  desks.filter(d => !d.name).forEach(d => {
    if (!kept.some(k => overlaps(k, d))) kept.push(d);
  });
  return kept;
}

function hideSeatingHistoryOverlay() {
  const overlay = document.getElementById('seatingHistoryOverlay');
  if (overlay) {
    overlay.classList.remove('active');
    overlay.parentElement?.classList.remove('history-active');
    overlay.innerHTML = '';
  }
  const chart = document.getElementById('seatingChart');
  if (chart) chart.style.minHeight = '';
  setSeatingControlsEnabled(true);
}

// Mentre si sfoglia una disposizione passata, disabilita i pulsanti che
// modificherebbero il piano banchi "attuale" senza che l'utente lo veda
// (l'overlay lo nasconde alla vista, ma il chart vero resta sotto).
function setSeatingControlsEnabled(enabled) {
  ['editModeBtn', 'studentModeBtn', 'randomizeSeatingBtn', 'groupsBtn', 'saveSeatingBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.disabled = !enabled;
  });
}

// Aggiorna la data sopra il chart e lo stato (attiva/sbiadita) delle due
// frecce ai lati, in base a dove ci si trova nella timeline.
function updateSeatingHistoryBar() {
  const topbar = document.getElementById('seatingHistoryTopbar');
  const startInput = document.getElementById('seatingHistoryStartInput');
  const endInput = document.getElementById('seatingHistoryEndInput');
  const endWrap = document.getElementById('seatingHistoryEndWrap');
  const ongoingLabel = document.getElementById('seatingHistoryOngoingLabel');
  const prevBtn = document.getElementById('seatingHistoryPrevBtn');
  const nextBtn = document.getElementById('seatingHistoryNextBtn');
  if (!topbar || !startInput || !prevBtn || !nextBtn) return;

  if (!_seatingHistoryTimeline.length) {
    topbar.style.display = 'none';
    prevBtn.disabled = true;
    nextBtn.disabled = true;
    return;
  }

  topbar.style.display = '';

  const entry = _seatingHistoryTimeline[_seatingHistoryIndex];
  startInput.value = entry.startDate || '';

  const readonlyLabel = document.getElementById('seatingHistoryReadonlyLabel');
  if (entry.isCurrent) {
    endWrap.style.display = 'none';
    ongoingLabel.style.display = '';
    if (readonlyLabel) readonlyLabel.style.display = 'none';
  } else {
    endWrap.style.display = entry.endDate ? '' : 'none';
    ongoingLabel.style.display = 'none';
    if (readonlyLabel) readonlyLabel.style.display = '';
    endInput.value = entry.endDate || '';
  }

  prevBtn.disabled = (_seatingHistoryIndex === 0);
  nextBtn.disabled = (_seatingHistoryIndex === _seatingHistoryTimeline.length - 1);

  startInput.disabled = !!entry.readOnly;
  endInput.disabled = !!entry.readOnly;

  const deleteBtn = document.getElementById('seatingHistoryDeleteBtn');
  if (deleteBtn) {
    // Si può eliminare solo una disposizione PASSATA (mai quella attuale).
    // Display esplicito: con '' varrebbe il display:none del CSS.
    deleteBtn.style.display = entry.isCurrent ? 'none' : 'inline-block';
  }
  const restoreBtn = document.getElementById('seatingHistoryRestoreBtn');
  if (restoreBtn) {
    // Si ripristina solo una disposizione passata della stessa aula.
    const sameRoom = !entry.classroomId || entry.classroomId === _seatingHistoryClassroomId;
    restoreBtn.style.display = (!entry.isCurrent && !entry.readOnly && sameRoom) ? 'inline-block' : 'none';
  }
}

// Elimina la disposizione passata attualmente mostrata nello storico
// (es. una prova durata meno di un giorno, salvata per errore). La
// disposizione "attuale" non può mai essere eliminata da qui: per
// sostituirla basta salvare un nuovo piano banchi.
function deleteSeatingHistoryEntry() {
  const entry = _seatingHistoryTimeline[_seatingHistoryIndex];
  if (!entry || entry.isCurrent) return;

  if (!confirm('Eliminare questa disposizione passata? L\'operazione non è reversibile.')) return;

  const cls = classes.find(c => c.id === currentClassId);
  if (!cls || !_seatingHistoryClassroomId) return;
  ensureSeatingHistory(cls);

  const roomId = entry.classroomId || _seatingHistoryClassroomId;
  if (entry.id === 'other_aula_' + roomId) {
    // Ultima disposizione salvata in un'altra aula (vedi getSeatingTimeline):
    // eliminarla significa togliere la disposizione salvata di quell'aula.
    if (cls.seatingByClassroom) delete cls.seatingByClassroom[roomId];
    delete cls.seatingCurrentStart[roomId];
    if (cls.seatingCurrentCreatedAt) delete cls.seatingCurrentCreatedAt[roomId];
  } else {
    const list = cls.seatingHistory[roomId] || [];
    const idx = list.findIndex(e => e.id === entry.id);
    if (idx === -1) return;
    list.splice(idx, 1);
  }

  const oldIndex = _seatingHistoryIndex;
  debouncedSave();
  resetSeatingHistoryView(cls, _seatingHistoryClassroomId);

  // Si resta nello storico, sulla disposizione precedente a quella
  // eliminata (o sulla successiva se era la più vecchia).
  const target = Math.max(0, Math.min(oldIndex - 1, _seatingHistoryTimeline.length - 1));
  const targetEntry = _seatingHistoryTimeline[target];
  if (targetEntry && !targetEntry.isCurrent) {
    _seatingHistoryIndex = target;
    showSeatingHistoryOverlay(targetEntry);
    updateSeatingHistoryBar();
  }
}

// Modifica manuale della data di inizio/fine della disposizione mostrata.
// Le date restano comunque calcolate in automatico al momento del
// salvataggio, ma sono sempre correggibili a mano da qui.
function updateSeatingHistoryDate(field, value) {
  if (!value) return;
  const entry = _seatingHistoryTimeline[_seatingHistoryIndex];
  if (!entry || entry.readOnly) return;

  const cls = classes.find(c => c.id === currentClassId);
  if (!cls) return;
  ensureSeatingHistory(cls);

  const candidateStart = field === 'start' ? value : entry.startDate;
  const candidateEnd = entry.isCurrent ? null : (field === 'end' ? value : entry.endDate);

  if (!entry.isCurrent && candidateStart && candidateEnd && candidateStart > candidateEnd) {
    alert('La data di inizio non può essere successiva alla data di fine.');
    updateSeatingHistoryBar();
    return;
  }

  if (entry.isCurrent) {
    cls.seatingCurrentStart[_seatingHistoryClassroomId] = candidateStart;
    entry.startDate = candidateStart;
  } else {
    const list = cls.seatingHistory[entry.classroomId || _seatingHistoryClassroomId] || [];
    const idx = list.findIndex(e => e.id === entry.id);
    if (idx === -1) return;
    list[idx].startDate = candidateStart;
    list[idx].endDate = candidateEnd;
    entry.startDate = candidateStart;
    entry.endDate = candidateEnd;
  }

  debouncedSave();
  updateSeatingHistoryBar();
}