const api = {
  listForDate: (date) => fetch(`/api/todos?date=${date}`).then(r => r.json()),
  add: (text, date) => fetch('/api/todos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, date }) }).then(r => r.json()),
  toggle: (id) => fetch(`/api/todos/${id}`, { method: 'PUT' }).then(r => r.json()),
  del: (id) => fetch(`/api/todos/${id}`, { method: 'DELETE' }),
  dates: () => fetch('/api/todos/dates').then(r => r.json())
};

const $input = document.getElementById('todo-input');
const $add = document.getElementById('add-btn');
const $list = document.getElementById('todos');
const $todosSection = document.getElementById('todos-section');
const $todosTitle = document.getElementById('todos-title');
const $todoControls = document.getElementById('todo-controls');

const $calendar = document.getElementById('calendar');
const $monthLabel = document.getElementById('month-label');
const $prev = document.getElementById('prev-month');
const $next = document.getElementById('next-month');
const $yearSelect = document.getElementById('year-select');

let today = new Date();
let viewYear = today.getFullYear();
let viewMonth = today.getMonth(); // 0-11
let selectedDate = null; // YYYY-MM-DD
let datesWithTodos = new Set();

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e }

function pad(n){return n<10?'0'+n:''+n}
function isoDate(y,m,d){return `${y}-${pad(m)}-${pad(d)}`}
function monthLabel(y,m){return new Date(y,m,1).toLocaleString(undefined,{month:'long',year:'numeric'})}

function isPastDate(dt){
  const a = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const b = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return a < b;
}

async function fetchDates() {
  try {
    const arr = await api.dates();
    datesWithTodos = new Set(arr);
  } catch (err) { console.error(err) }
}

function populateYearSelect(){
  if (!$yearSelect) return;
  const startYear = 1990;
  const endYear = today.getFullYear() + 10;
  $yearSelect.innerHTML = '';
  for (let i = startYear; i <= endYear; i++){
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = String(i);
    $yearSelect.appendChild(opt);
  }
  // Clamp viewYear into range
  if (viewYear < startYear) viewYear = startYear;
  if (viewYear > endYear) viewYear = endYear;
  $yearSelect.value = String(viewYear);
}

function clearSelectedClass(){
  $calendar.querySelectorAll('.day.selected').forEach(el=>el.classList.remove('selected'));
}

function renderCalendar(year, month) {
  $calendar.innerHTML = '';
  $monthLabel.textContent = monthLabel(year, month);
  if ($yearSelect) $yearSelect.value = String(year);

  // day names
  const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  dayNames.forEach(dn => { const dnEl = el('div','day-name',dn); $calendar.appendChild(dnEl); });

  const first = new Date(year, month, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(year, month+1, 0).getDate();

  // previous month tail
  const prevDays = startDay;
  const prevMonth = month === 0 ? 11 : month-1;
  const prevYear = month === 0 ? year-1 : year;
  const daysInPrev = new Date(prevYear, prevMonth+1, 0).getDate();

  // total cells (6 rows x 7 columns)
  const totalCells = 42;
  for (let i=0;i<totalCells;i++){
    const cell = el('div','day');
    const dayNum = i - prevDays + 1;

    let cellDate;
    if (i < prevDays) {
      // prev month
      const d = daysInPrev - (prevDays - 1) + i;
      cell.classList.add('dim');
      cellDate = new Date(prevYear, prevMonth, d);
    } else if (dayNum > daysInMonth) {
      // next month
      const d = dayNum - daysInMonth;
      const nextMonth = month === 11 ? 0 : month+1;
      const nextYear = month === 11 ? year+1 : year;
      cell.classList.add('dim');
      cellDate = new Date(nextYear, nextMonth, d);
    } else {
      // current month
      cellDate = new Date(year, month, dayNum);
    }

    const y = cellDate.getFullYear();
    const m = cellDate.getMonth()+1;
    const d = cellDate.getDate();
    const iso = isoDate(y,m,d);

    const num = el('div','date-num',String(d));
    cell.appendChild(num);

    // dot if todos
    if (datesWithTodos.has(iso)){
      const dot = el('div','dot');
      cell.appendChild(dot);
    }

    // today highlight
    const tIso = isoDate(today.getFullYear(), today.getMonth()+1, today.getDate());
    if (iso === tIso) cell.classList.add('today');

    cell.dataset.date = iso;
    if (!isPastDate(cellDate)) {
      cell.addEventListener('click', () => selectDate(iso));
    } else {
      cell.classList.add('disabled');
      cell.title = 'Past dates are disabled';
    }

    $calendar.appendChild(cell);
  }

  // if selectedDate is in this view, mark it
  if (selectedDate) {
    const sel = $calendar.querySelector(`.day[data-date="${selectedDate}"]`);
    if (sel) sel.classList.add('selected');
  }
}

async function selectDate(iso) {
  selectedDate = iso;
  clearSelectedClass();
  const elSel = $calendar.querySelector(`.day[data-date="${iso}"]`);
  if (elSel) elSel.classList.add('selected');
  // show todos section
  $todosSection.classList.remove('hidden');
  $todoControls.classList.remove('hidden');
  const dt = new Date(iso + 'T00:00:00');
  $todosTitle.textContent = `Todos for ${dt.toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'})}`;
  await loadTodosForDate(iso);
}

async function loadTodosForDate(iso) {
  $list.innerHTML = '';
  try {
    const todos = await api.listForDate(iso);
    if (!Array.isArray(todos) || todos.length === 0) {
      const note = el('div','muted','No todos for this day.');
      $list.appendChild(note);
      return;
    }
    todos.forEach(t => $list.appendChild(renderTodo(t)));
  } catch (err) { console.error(err) }
}

function renderTodo(todo) {
  const li = el('li','todo');
  const left = el('div','left');
  const chk = document.createElement('input');
  chk.type = 'checkbox';
  chk.checked = !!todo.completed;
  chk.addEventListener('change', async () => {
    try {
      await api.toggle(todo.id);
      await refreshAfterChange();
    } catch (err) { console.error(err) }
  });
  const txt = el('div','text',todo.text);
  if (todo.completed) txt.classList.add('completed');
  left.appendChild(chk);
  left.appendChild(txt);

  const actions = el('div','actions');
  const del = el('button','del-btn','Delete');
  del.addEventListener('click', async () => {
    try {
      await api.del(todo.id);
      await refreshAfterChange();
    } catch (err) { console.error(err) }
  });
  actions.appendChild(del);

  li.appendChild(left);
  li.appendChild(actions);
  return li;
}

async function refreshAfterChange(){
  await fetchDates();
  renderCalendar(viewYear, viewMonth);
  if (selectedDate) await loadTodosForDate(selectedDate);
}

$add.addEventListener('click', async () => {
  const text = $input.value.trim();
  if (!text || !selectedDate) return;
  try {
    await api.add(text, selectedDate);
    $input.value = '';
    await refreshAfterChange();
  } catch (err) { console.error(err) }
});

$input.addEventListener('keydown', (e) => { if (e.key === 'Enter') $add.click() });

$prev.addEventListener('click', () => {
  if (viewMonth === 0) { viewMonth = 11; viewYear -= 1; } else viewMonth -= 1;
  renderCalendar(viewYear, viewMonth);
});

$next.addEventListener('click', () => {
  if (viewMonth === 11) { viewMonth = 0; viewYear += 1; } else viewMonth += 1;
  renderCalendar(viewYear, viewMonth);
});

document.addEventListener('DOMContentLoaded', async () => {
  await fetchDates();
  populateYearSelect(today.getFullYear());
  renderCalendar(viewYear, viewMonth);
  if ($yearSelect) {
    $yearSelect.addEventListener('change', (e) => {
      const v = Number($yearSelect.value);
      if (!isNaN(v)) {
        viewYear = v;
        renderCalendar(viewYear, viewMonth);
      }
    });
  }
});
