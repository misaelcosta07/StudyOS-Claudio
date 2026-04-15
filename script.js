/* ════════════════════════════════════════════
   StudyOS — script.js
   Lógica principal: localStorage, UI, Pomodoro
════════════════════════════════════════════ */

'use strict';

// ═══════════════════════════════════════════
//  CONSTANTS & CONFIG
// ═══════════════════════════════════════════

const DAYS = ['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'];
const DAY_SHORT = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];

const COLORS = [
  '#c5f135','#63dc85','#105ddae1','#ffb952','#eb123eec',
  '#a78bfa','#2dd4bf','#f97316','#e879f9','#be5767',
  '#34d399','#60a5fa','#fbbf24','#f472b6','#818cf8'
];

const EMOJIS = ['📚','⚖️','🧮','📝','🗺️','🔬','💻','📊','🏛️','⚡',
                '🎯','📖','✏️','🔍','💡','🌐','📐','🧠','🏆','🚀',
                '🚓', '🐍', '☕', '🐧'];

const MOTIVATIONAL = [
  '"O sucesso é a soma de pequenos esforços repetidos dia após dia."',
  '"Disciplina é escolher entre o que você quer agora e o que você quer mais."',
  '"Cada página virada é um passo mais perto da aprovação."',
  '"A aprovação não vem por acaso, vem por mérito e dedicação."',
  '"Hoje você está construindo o seu futuro. Continue!"',
  '"Estude como se dependesse só de você. Acredite como se dependesse de Deus."',
  '"O candidato aprovado não é o mais inteligente, é o mais consistente."',
  '"Não existe atalho. Existe estudo, revisão e persistência."',
];

const POMO_MODES = { focus: 25*60, short: 5*60, long: 15*60 };

// ═══════════════════════════════════════════
//  STORAGE HELPERS
// ═══════════════════════════════════════════

const DB = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem('studyos_' + key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('studyos_' + key, JSON.stringify(value)); } catch {}
  }
};

// ═══════════════════════════════════════════
//  APP STATE
// ═══════════════════════════════════════════

let state = {
  subjects:    DB.get('subjects', []),
  blocks:      DB.get('blocks', []),
  sessions:    DB.get('sessions', []),   // pomodoro sessions
  currentPage: 'dashboard',
  blockFilter: 'all',

  // editing
  editingBlockId:   null,
  editingSubjectId: null,
  copySourceDay:    null,

  // pomodoro
  pomodoro: {
    mode:      'focus',
    running:   false,
    timeLeft:  POMO_MODES.focus,
    interval:  null,
    count:     0,   // sessions completed today
    subjectId: null,
  },

  // ui
  selectedColor: COLORS[0],
  selectedEmoji: EMOJIS[0],
};

function save() {
  DB.set('subjects', state.subjects);
  DB.set('blocks',   state.blocks);
  DB.set('sessions', state.sessions);
}

// ═══════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  // seed default subjects if empty
  if (!state.subjects.length) {
    state.subjects = [
      { id: uid(), name: 'Português',        color: '#63a0ff', emoji: '📝', goalHours: 10, studiedSeconds: 0 },
      { id: uid(), name: 'Direito Const.',   color: '#a78bfa', emoji: '⚖️', goalHours: 12, studiedSeconds: 0 },
      { id: uid(), name: 'Matemática',       color: '#ffb952', emoji: '🧮', goalHours: 8,  studiedSeconds: 0 },
      { id: uid(), name: 'Legislação',       color: '#63dc85', emoji: '🏛️', goalHours: 10, studiedSeconds: 0 },
      { id: uid(), name: 'Informática',      color: '#2dd4bf', emoji: '💻', goalHours: 6,  studiedSeconds: 0 },
    ];
    save();
  }

  setTodayDate();
  setMotivational();
  buildColorGrid();
  buildEmojiGrid();
  renderAll();
  navigate('dashboard');
});

// ═══════════════════════════════════════════
//  NAVIGATION
// ═══════════════════════════════════════════

function navigate(page) {
  state.currentPage = page;

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  document.getElementById('page-' + page)?.classList.add('active');
  document.querySelector(`[data-page="${page}"]`)?.classList.add('active');

  renderAll();

  // close sidebar on mobile
  document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ═══════════════════════════════════════════
//  RENDER ALL
// ═══════════════════════════════════════════

function renderAll() {
  renderDashboard();
  renderBlocks();
  renderWeek();
  renderSubjects();
  renderPomoSubjectSelect();
  renderPomoSessions();
}

// ═══════════════════════════════════════════
//  DASHBOARD
// ═══════════════════════════════════════════

function setTodayDate() {
  const now = new Date();
  const opts = { weekday:'long', year:'numeric', month:'long', day:'numeric' };
  document.getElementById('todayDate').textContent = now.toLocaleDateString('pt-BR', opts);
}

function setMotivational() {
  const msg = MOTIVATIONAL[new Date().getDay() % MOTIVATIONAL.length];
  document.getElementById('motivationalMsg').textContent = msg;
}

function getTodayDayIndex() {
  // JS: 0=Sun, map to our 0=Mon..6=Sun
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
}

function renderDashboard() {
  const todayIdx = getTodayDayIndex();
  const todayBlocks = state.blocks.filter(b => b.day == todayIdx);

  // hours studied (from sessions today)
  const todayStr = todayDateStr();
  const todaySessions = state.sessions.filter(s => s.date === todayStr);
  const totalSecs = todaySessions.reduce((a, s) => a + s.duration, 0);
  document.getElementById('statHours').textContent = fmtDuration(totalSecs);

  // unique subjects today
  const uniqueSubjs = [...new Set(todayBlocks.map(b => b.subjectId))].filter(Boolean);
  document.getElementById('statSubjects').textContent = uniqueSubjs.length;

  // done blocks
  const done = todayBlocks.filter(b => b.status === 'concluído').length;
  document.getElementById('statDone').textContent = done;

  // progress
  const pct = todayBlocks.length ? Math.round(done / todayBlocks.length * 100) : 0;
  document.getElementById('statProgress').textContent = pct + '%';

  // progress bar
  document.getElementById('dailyProgressBar').style.width = pct + '%';
  document.getElementById('progressBadge').textContent = `${done} / ${todayBlocks.length} blocos`;
  document.getElementById('progressPct').textContent = pct + '%';

  // blocks list
  const container = document.getElementById('dashBlocks');
  if (!todayBlocks.length) {
    container.innerHTML = `<div class="empty-state"><p>Nenhum bloco planejado para hoje.<br>Vá em Planejamento para adicionar.</p></div>`;
  } else {
    container.innerHTML = todayBlocks.slice(0,5).map(b => {
      const subj = getSubject(b.subjectId);
      const color = subj?.color || '#6b6b80';
      const statusClass = statusToClass(b.status);
      return `
        <div class="dash-block">
          <div class="dash-block-dot" style="background:${color}"></div>
          <div class="dash-block-info">
            <div class="dash-block-subject">${subj?.name || 'Sem matéria'}</div>
            <div class="dash-block-meta">${b.start} – ${b.end} · ${b.type}</div>
          </div>
          <span class="status-chip ${statusClass}">${b.status}</span>
        </div>`;
    }).join('');
    if (todayBlocks.length > 5) {
      container.innerHTML += `<div style="text-align:center;margin-top:.5rem;font-size:.82rem;color:var(--text-muted)">+${todayBlocks.length-5} blocos</div>`;
    }
  }

  // subject bars
  renderSubjectBars();
}

function renderSubjectBars() {
  const container = document.getElementById('subjectBars');
  if (!state.subjects.length) { container.innerHTML = ''; return; }

  const maxSecs = Math.max(...state.subjects.map(s => s.studiedSeconds || 0), 1);
  container.innerHTML = state.subjects.map(s => {
    const pct = Math.round((s.studiedSeconds || 0) / maxSecs * 100);
    return `
      <div class="subject-bar-row">
        <div class="subject-bar-label">
          <span>${s.emoji}</span>
          <span>${s.name}</span>
        </div>
        <div class="subject-bar-track">
          <div class="subject-bar-fill" style="width:${pct}%;background:${s.color}"></div>
        </div>
        <span class="subject-bar-time">${fmtDuration(s.studiedSeconds || 0)}</span>
      </div>`;
  }).join('');
}

// ═══════════════════════════════════════════
//  BLOCKS (PLANNER)
// ═══════════════════════════════════════════

function renderBlocks() {
  const container = document.getElementById('blocksList');
  let blocks = [...state.blocks].sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    return a.start.localeCompare(b.start);
  });

  if (state.blockFilter !== 'all') {
    blocks = blocks.filter(b => b.status === state.blockFilter);
  }

  if (!blocks.length) {
    container.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        <p>Nenhum bloco encontrado.<br>Clique em "Novo Bloco" para começar.</p>
      </div>`;
    return;
  }

  container.innerHTML = blocks.map(b => blockHTML(b)).join('');
}

function blockHTML(b) {
  const subj = getSubject(b.subjectId);
  const color = subj?.color || '#6b6b80';
  const statusClass = statusToClass(b.status);
  const isDone = b.status === 'concluído';
  return `
    <div class="block-item ${isDone ? 'done' : ''}" id="block-${b.id}">
      <div class="block-color-bar" style="background:${color}"></div>
      <div class="block-time">${b.start}<br>${b.end}</div>
      <div class="block-body">
        <div class="block-subject">${subj?.name || 'Sem matéria'}</div>
        <div class="block-meta">
          <span class="type-badge" style="color:${color}">${b.type}</span>
          <span class="status-chip ${statusClass}" onclick="cycleStatus('${b.id}')">${b.status}</span>
          <span style="font-size:.75rem;color:var(--text-muted)">${DAYS[b.day]?.slice(0,3) || ''}</span>
        </div>
        ${b.notes ? `<div class="block-notes">${b.notes}</div>` : ''}
      </div>
      <div class="block-actions">
        <button class="action-btn success-btn" onclick="markDone('${b.id}')" title="Marcar concluído">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
        <button class="action-btn" onclick="openBlockModal('${b.id}')" title="Editar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="action-btn danger" onclick="deleteBlock('${b.id}')" title="Excluir">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
        </button>
      </div>
    </div>`;
}

function filterBlocks(filter, btn) {
  state.blockFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderBlocks();
}

function cycleStatus(id) {
  const b = state.blocks.find(b => b.id === id);
  if (!b) return;
  const cycle = ['pendente','em andamento','concluído'];
  const next = cycle[(cycle.indexOf(b.status) + 1) % cycle.length];
  b.status = next;
  save();
  renderAll();
  toast(`Status: ${next}`, 'info');
}

function markDone(id) {
  const b = state.blocks.find(b => b.id === id);
  if (!b) return;
  b.status = 'concluído';
  save();
  const el = document.getElementById('block-' + id);
  if (el) { el.classList.add('done'); }
  renderAll();
  toast('Bloco concluído! 🎉', 'success');
}

function deleteBlock(id) {
  if (!confirm('Excluir este bloco?')) return;
  state.blocks = state.blocks.filter(b => b.id !== id);
  save();
  renderAll();
  toast('Bloco removido', 'info');
}

// ─── Block Modal ───

function openBlockModal(id = null) {
  state.editingBlockId = id;
  populateBlockSubjectSelect();

  const today = getTodayDayIndex();

  if (id) {
    const b = state.blocks.find(b => b.id === id);
    document.getElementById('blockModalTitle').textContent = 'Editar Bloco';
    document.getElementById('blockStart').value   = b.start;
    document.getElementById('blockEnd').value     = b.end;
    document.getElementById('blockSubject').value = b.subjectId;
    document.getElementById('blockType').value    = b.type;
    document.getElementById('blockStatus').value  = b.status;
    document.getElementById('blockDay').value     = b.day;
    document.getElementById('blockNotes').value   = b.notes || '';
  } else {
    document.getElementById('blockModalTitle').textContent = 'Novo Bloco';
    document.getElementById('blockStart').value   = '08:00';
    document.getElementById('blockEnd').value     = '10:00';
    document.getElementById('blockType').value    = 'teoria';
    document.getElementById('blockStatus').value  = 'pendente';
    document.getElementById('blockDay').value     = today;
    document.getElementById('blockNotes').value   = '';
    if (state.subjects.length) document.getElementById('blockSubject').value = state.subjects[0].id;
  }

  openModal('blockModal');
}

function populateBlockSubjectSelect() {
  const sel = document.getElementById('blockSubject');
  sel.innerHTML = state.subjects.map(s =>
    `<option value="${s.id}">${s.emoji} ${s.name}</option>`
  ).join('');
}

function saveBlock() {
  const start   = document.getElementById('blockStart').value;
  const end     = document.getElementById('blockEnd').value;
  const subjId  = document.getElementById('blockSubject').value;
  const type    = document.getElementById('blockType').value;
  const status  = document.getElementById('blockStatus').value;
  const day     = parseInt(document.getElementById('blockDay').value);
  const notes   = document.getElementById('blockNotes').value.trim();

  if (!start || !end) { toast('Preencha o horário!', 'error'); return; }
  if (start >= end)   { toast('Horário inválido!', 'error'); return; }

  if (state.editingBlockId) {
    const b = state.blocks.find(b => b.id === state.editingBlockId);
    Object.assign(b, { start, end, subjectId: subjId, type, status, day, notes });
  } else {
    state.blocks.push({ id: uid(), start, end, subjectId: subjId, type, status, day, notes });
  }

  save();
  closeModal('blockModal');
  renderAll();
  toast(state.editingBlockId ? 'Bloco atualizado!' : 'Bloco criado!', 'success');
  state.editingBlockId = null;
}

// ═══════════════════════════════════════════
//  WEEK
// ═══════════════════════════════════════════

function renderWeek() {
  const container = document.getElementById('weekGrid');
  const todayIdx  = getTodayDayIndex();

  // weekly progress
  const total = state.blocks.length;
  const done  = state.blocks.filter(b => b.status === 'concluído').length;
  const pct   = total ? Math.round(done / total * 100) : 0;
  document.getElementById('weekProgressBar').style.width = pct + '%';
  document.getElementById('weekProgressBadge').textContent = pct + '%';

  container.innerHTML = DAYS.map((day, idx) => {
    const dayBlocks = state.blocks.filter(b => b.day == idx)
      .sort((a, b) => a.start.localeCompare(b.start));
    const isToday = idx === todayIdx;

    return `
      <div class="week-day-card ${isToday ? 'today' : ''}">
        <div class="week-day-header">
          <span class="week-day-name">${DAY_SHORT[idx]}</span>
          <span class="week-day-count">${dayBlocks.length} blocos</span>
        </div>
        <div class="week-day-blocks">
          ${dayBlocks.length
            ? dayBlocks.map(b => weekBlockMini(b)).join('')
            : `<div class="week-empty">Sem blocos</div>`
          }
        </div>
        <div class="week-day-footer">
          <button class="week-copy-btn" onclick="openCopyModal(${idx})">Copiar rotina →</button>
        </div>
      </div>`;
  }).join('');
}

function weekBlockMini(b) {
  const subj  = getSubject(b.subjectId);
  const color = subj?.color || '#6b6b80';
  return `
    <div class="week-block-mini" onclick="openBlockModal('${b.id}')">
      <div class="week-block-dot" style="background:${color}"></div>
      <div class="week-block-text">
        <div class="week-block-subj">${subj?.name || '—'}</div>
        <div class="week-block-time">${b.start} – ${b.end}</div>
      </div>
    </div>`;
}

// ─── Copy Day ───

function openCopyModal(sourceDay) {
  state.copySourceDay = sourceDay;
  const grid = document.getElementById('dayCopyGrid');
  grid.innerHTML = DAYS.map((day, idx) => {
    if (idx === sourceDay) return '';
    return `
      <label class="day-check" id="dayCheck-${idx}">
        <input type="checkbox" value="${idx}" onchange="toggleDayCheck(${idx}, this)">
        ${day}
      </label>`;
  }).join('');
  openModal('copyModal');
}

function toggleDayCheck(idx, input) {
  document.getElementById('dayCheck-' + idx)?.classList.toggle('checked', input.checked);
}

function confirmCopy() {
  const checked = [...document.querySelectorAll('#dayCopyGrid input:checked')].map(i => parseInt(i.value));
  if (!checked.length) { toast('Selecione ao menos um dia', 'error'); return; }

  const sourceBlocks = state.blocks.filter(b => b.day == state.copySourceDay);
  checked.forEach(targetDay => {
    sourceBlocks.forEach(b => {
      // avoid duplicates
      const exists = state.blocks.some(x => x.day == targetDay && x.start === b.start && x.subjectId === b.subjectId);
      if (!exists) {
        state.blocks.push({ ...b, id: uid(), day: targetDay, status: 'pendente' });
      }
    });
  });

  save();
  closeModal('copyModal');
  renderAll();
  toast(`Rotina copiada para ${checked.length} dia(s)!`, 'success');
}

// ═══════════════════════════════════════════
//  SUBJECTS
// ═══════════════════════════════════════════

function renderSubjects() {
  const container = document.getElementById('subjectsList');
  if (!state.subjects.length) {
    container.innerHTML = `<div class="empty-state"><p>Nenhuma matéria cadastrada.</p></div>`;
    return;
  }
  container.innerHTML = state.subjects.map(s => subjectCardHTML(s)).join('');
}

function subjectCardHTML(s) {
  const goalSecs  = (s.goalHours || 10) * 3600;
  const studied   = s.studiedSeconds || 0;
  const pct       = Math.min(Math.round(studied / goalSecs * 100), 100);
  const blockCount = state.blocks.filter(b => b.subjectId === s.id).length;

  return `
    <div class="subject-card">
      <div class="subject-card-header">
        <span class="subject-emoji">${s.emoji}</span>
        <div>
          <div class="subject-card-name">${s.name}</div>
          <div class="subject-card-goal">${blockCount} blocos · Meta: ${s.goalHours}h/sem</div>
        </div>
      </div>
      <div class="subject-card-body">
        <div class="subject-card-time" style="color:${s.color}">${fmtDuration(studied)}</div>
        <div class="subject-goal-bar">
          <div class="subject-goal-fill" style="width:${pct}%;background:${s.color}"></div>
        </div>
        <div class="subject-goal-label">${pct}% da meta semanal</div>
      </div>
      <div class="subject-card-footer">
        <button class="btn-ghost" onclick="openSubjectModal('${s.id}')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          Editar
        </button>
        <button class="btn-ghost" style="color:var(--pink);border-color:var(--pink)" onclick="deleteSubject('${s.id}')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M9 6V4h6v2"/></svg>
          Excluir
        </button>
      </div>
    </div>`;
}

function buildColorGrid() {
  const grid = document.getElementById('colorGrid');
  grid.innerHTML = COLORS.map(c => `
    <div class="color-swatch ${c === state.selectedColor ? 'selected' : ''}"
      style="background:${c}"
      onclick="selectColor('${c}', this)">
    </div>`).join('');
}

function buildEmojiGrid() {
  const grid = document.getElementById('emojiGrid');
  grid.innerHTML = EMOJIS.map(e => `
    <button class="emoji-btn ${e === state.selectedEmoji ? 'selected' : ''}"
      onclick="selectEmoji('${e}', this)">${e}</button>`).join('');
}

function selectColor(color, el) {
  state.selectedColor = color;
  document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
  el.classList.add('selected');
}

function selectEmoji(emoji, el) {
  state.selectedEmoji = emoji;
  document.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
  el.classList.add('selected');
}

function openSubjectModal(id = null) {
  state.editingSubjectId = id;
  // reset selections
  state.selectedColor = COLORS[0];
  state.selectedEmoji = EMOJIS[0];
  buildColorGrid();
  buildEmojiGrid();

  if (id) {
    const s = state.subjects.find(s => s.id === id);
    document.getElementById('subjectModalTitle').textContent = 'Editar Matéria';
    document.getElementById('subjectName').value  = s.name;
    document.getElementById('subjectGoal').value  = s.goalHours || 10;
    state.selectedColor = s.color;
    state.selectedEmoji = s.emoji;
    buildColorGrid();
    buildEmojiGrid();
  } else {
    document.getElementById('subjectModalTitle').textContent = 'Nova Matéria';
    document.getElementById('subjectName').value  = '';
    document.getElementById('subjectGoal').value  = 10;
  }

  openModal('subjectModal');
}

function saveSubject() {
  const name = document.getElementById('subjectName').value.trim();
  const goal = parseInt(document.getElementById('subjectGoal').value) || 10;
  if (!name) { toast('Informe o nome da matéria', 'error'); return; }

  if (state.editingSubjectId) {
    const s = state.subjects.find(s => s.id === state.editingSubjectId);
    Object.assign(s, { name, color: state.selectedColor, emoji: state.selectedEmoji, goalHours: goal });
  } else {
    state.subjects.push({
      id: uid(), name,
      color: state.selectedColor,
      emoji: state.selectedEmoji,
      goalHours: goal,
      studiedSeconds: 0
    });
  }

  save();
  closeModal('subjectModal');
  renderAll();
  toast(state.editingSubjectId ? 'Matéria atualizada!' : 'Matéria criada!', 'success');
  state.editingSubjectId = null;
}

function deleteSubject(id) {
  if (!confirm('Excluir esta matéria? Os blocos associados perderão a referência.')) return;
  state.subjects = state.subjects.filter(s => s.id !== id);
  save();
  renderAll();
  toast('Matéria removida', 'info');
}

// ═══════════════════════════════════════════
//  POMODORO
// ═══════════════════════════════════════════

function renderPomoSubjectSelect() {
  const sel = document.getElementById('pomoSubjectSelect');
  sel.innerHTML = `<option value="">Nenhuma</option>` +
    state.subjects.map(s => `<option value="${s.id}">${s.emoji} ${s.name}</option>`).join('');
}

function renderPomoSessions() {
  const todayStr = todayDateStr();
  const sessions = state.sessions.filter(s => s.date === todayStr);
  const container = document.getElementById('pomoSessions');

  if (!sessions.length) {
    container.innerHTML = `<p style="color:var(--text-muted);font-size:.85rem;text-align:center;padding:.5rem">Nenhuma sessão hoje ainda.</p>`;
    return;
  }

  container.innerHTML = sessions.map(s => {
    const subj  = getSubject(s.subjectId);
    const color = subj?.color || '#6b6b80';
    return `
      <div class="pomo-session-item">
        <div class="pomo-session-dot" style="background:${color}"></div>
        <span class="pomo-session-name">${subj?.name || 'Geral'}</span>
        <span class="pomo-session-dur">${fmtDuration(s.duration)}</span>
      </div>`;
  }).join('');
}

function updatePomoDots() {
  const container = document.getElementById('pomoDots');
  container.innerHTML = Array.from({length: 4}, (_, i) =>
    `<div class="pomo-dot ${i < state.pomodoro.count ? 'filled' : ''}"></div>`
  ).join('');
}

function setPomoMode(mode, btn) {
  if (state.pomodoro.running) return;
  state.pomodoro.mode = mode;
  state.pomodoro.timeLeft = POMO_MODES[mode];
  document.querySelectorAll('.pomo-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');

  const colors = { focus: 'var(--accent)', short: 'var(--green)', long: 'var(--blue)' };
  document.querySelector('.ring-progress').style.stroke = colors[mode];

  updatePomoDisplay();
}

function togglePomodoro() {
  if (state.pomodoro.running) {
    pausePomodoro();
  } else {
    startPomodoro();
  }
}

function startPomodoro() {
  state.pomodoro.running = true;
  state.pomodoro._startTime = Date.now();

  const iconEl = document.getElementById('pomoIcon');
  iconEl.innerHTML = `<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>`;

  state.pomodoro.interval = setInterval(() => {
    state.pomodoro.timeLeft--;
    updatePomoDisplay();

    if (state.pomodoro.timeLeft <= 0) {
      completePomodoro();
    }
  }, 1000);
}

function pausePomodoro() {
  state.pomodoro.running = false;
  clearInterval(state.pomodoro.interval);

  const iconEl = document.getElementById('pomoIcon');
  iconEl.innerHTML = `<polygon points="5 3 19 12 5 21 5 3"/>`;
}

function resetPomodoro() {
  pausePomodoro();
  state.pomodoro.timeLeft = POMO_MODES[state.pomodoro.mode];
  updatePomoDisplay();
}

function skipPomodoro() {
  if (state.pomodoro.running) completePomodoro();
  else resetPomodoro();
}

function completePomodoro() {
  pausePomodoro();

  const duration = POMO_MODES[state.pomodoro.mode];
  const subjId   = document.getElementById('pomoSubjectSelect').value || null;

  if (state.pomodoro.mode === 'focus') {
    // record session
    state.sessions.push({
      id: uid(),
      date: todayDateStr(),
      subjectId: subjId,
      duration,
      time: new Date().toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit'})
    });

    // add time to subject
    if (subjId) {
      const s = state.subjects.find(s => s.id === subjId);
      if (s) s.studiedSeconds = (s.studiedSeconds || 0) + duration;
    }

    state.pomodoro.count = (state.pomodoro.count + 1) % 5;
    save();
    renderAll();
    toast('🍅 Pomodoro concluído! Ótimo trabalho!', 'success');
  } else {
    toast('Pausa finalizada! Hora de focar!', 'info');
  }

  state.pomodoro.timeLeft = POMO_MODES[state.pomodoro.mode];
  updatePomoDots();
  updatePomoDisplay();
}

function updatePomoDisplay() {
  const t = state.pomodoro.timeLeft;
  const total = POMO_MODES[state.pomodoro.mode];
  const mins  = Math.floor(t / 60).toString().padStart(2, '0');
  const secs  = (t % 60).toString().padStart(2, '0');

  document.getElementById('pomoTime').textContent = `${mins}:${secs}`;

  // ring progress (circumference = 2π×85 ≈ 534)
  const pct    = t / total;
  const offset = 534 * (1 - pct);
  document.getElementById('pomoRing').style.strokeDashoffset = offset;

  // label
  const labels = { focus: 'Hora de focar!', short: 'Descanse um pouco!', long: 'Pausa longa — recarregue!' };
  document.getElementById('pomoLabel').textContent = labels[state.pomodoro.mode];

  updatePomoDots();
}

// ═══════════════════════════════════════════
//  MODALS
// ═══════════════════════════════════════════

function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function closeOnOverlay(event, id) {
  if (event.target.id === id) closeModal(id);
}

// ═══════════════════════════════════════════
//  TOAST
// ═══════════════════════════════════════════

let toastTimer;
function toast(msg, type = 'info') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3000);
}

// ═══════════════════════════════════════════
//  UTILS
// ═══════════════════════════════════════════

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getSubject(id) {
  return state.subjects.find(s => s.id === id) || null;
}

function fmtDuration(secs) {
  if (!secs) return '0h 00m';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return `${h}h ${m.toString().padStart(2,'0')}m`;
}

function todayDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
}

function statusToClass(status) {
  const map = { 'pendente':'status-pendente', 'em andamento':'status-em-andamento', 'concluído':'status-concluido' };
  return map[status] || 'status-pendente';
}
