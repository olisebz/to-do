// To-Do Logic
document.addEventListener('DOMContentLoaded', () => {
  const $ = (id) => document.getElementById(id);

  // Elements
  const todoInput = $('todo-input');
  const todoCategory = $('todo-category');
  const todoPriority = $('todo-priority');
  const todoDate = $('todo-date');
  const todoList = $('todo-list');
  const errorElement = $('container-error');
  const tasksLeftElement = $('tasks-left');
  const searchInput = $('search-input');
  const filterCategory = $('filter-category');
  const sortSelect = $('sort-select');
  const toast = $('toast');
  const toastMsg = $('toast-msg');
  const helpDialog = $('help-dialog');
  const menuToggle = $('menu-toggle');
  const menuList = $('menu-list');

  const PRIORITY_RANK = { high: 0, medium: 1, low: 2, none: 3 };
  const PRIORITY_LABEL = { high: 'High', medium: 'Medium', low: 'Low' };

  // State
  let todos = loadTodos();
  const view = JSON.parse(localStorage.getItem('todo-view') || '{}');
  let statusFilter = view.status || 'all';
  let categoryFilter = view.category || 'all';
  let sortMode = view.sort || 'manual';
  let searchTerm = '';
  let lastDeleted = null; // { items: [{todo, index}], timer }
  let justAddedId = null;
  let dragId = null;
  let errorTimer = null;
  let wasAllDone = todos.length > 0 && todos.every(t => t.done);

  filterCategory.value = categoryFilter;
  sortSelect.value = sortMode;

  // ---------- Persistence ----------
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function normalize(t) {
    return {
      id: t.id || uid(),
      text: String(t.text || '').trim(),
      done: !!t.done,
      dueDate: t.dueDate || null,
      category: t.category || 'Other',
      priority: PRIORITY_RANK[t.priority] !== undefined ? t.priority : 'none',
      createdAt: t.createdAt || Date.now(),
    };
  }

  function loadTodos() {
    try {
      const raw = JSON.parse(localStorage.getItem('todos') || '[]');
      return Array.isArray(raw) ? raw.map(normalize).filter(t => t.text) : [];
    } catch {
      return [];
    }
  }

  function save() {
    localStorage.setItem('todos', JSON.stringify(todos));
  }

  function saveView() {
    localStorage.setItem('todo-view', JSON.stringify({
      status: statusFilter, category: categoryFilter, sort: sortMode,
    }));
  }

  function commit() {
    save();
    render();
  }

  // ---------- Helpers ----------
  function todayStart() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function dueInfo(dueDate) {
    if (!dueDate) return null;
    const date = new Date(dueDate + 'T00:00:00');
    const diff = Math.round((date - todayStart()) / 86400000);
    const formatted = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    if (diff < 0) {
      const n = -diff;
      return { cls: 'overdue', text: `Due: ${formatted} (${n} day${n > 1 ? 's' : ''} overdue)` };
    }
    if (diff === 0) return { cls: 'today', text: 'Due: Today' };
    if (diff === 1) return { cls: 'soon', text: 'Due: Tomorrow' };
    if (diff < 7) return { cls: 'soon', text: `Due: ${date.toLocaleDateString('en-US', { weekday: 'long' })} (in ${diff} days)` };
    return { cls: '', text: `Due: ${formatted}` };
  }

  function showError(msg) {
    errorElement.textContent = msg;
    clearTimeout(errorTimer);
    if (msg) errorTimer = setTimeout(() => { errorElement.textContent = ''; }, 3000);
  }

  function visibleTodos() {
    const term = searchTerm.toLowerCase();
    let list = todos.filter(t =>
      (statusFilter === 'all' || (statusFilter === 'done' ? t.done : !t.done)) &&
      (categoryFilter === 'all' || t.category === categoryFilter) &&
      (!term || t.text.toLowerCase().includes(term) || t.category.toLowerCase().includes(term))
    );

    const byDue = (a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    };

    if (sortMode === 'due') list = [...list].sort(byDue);
    else if (sortMode === 'priority') list = [...list].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || byDue(a, b));
    else if (sortMode === 'created') list = [...list].sort((a, b) => b.createdAt - a.createdAt);
    else if (sortMode === 'alpha') list = [...list].sort((a, b) => a.text.localeCompare(b.text, undefined, { sensitivity: 'base' }));

    return list;
  }

  // ---------- Rendering ----------
  function render() {
    const list = visibleTodos();
    todoList.innerHTML = '';
    todoList.classList.toggle('sortable', sortMode === 'manual');

    if (list.length === 0) {
      const msg = document.createElement('li');
      msg.className = 'empty-message';
      if (todos.length === 0) msg.textContent = 'No tasks yet. Add one above!';
      else if (searchTerm) msg.textContent = `No tasks match “${searchTerm}”.`;
      else if (statusFilter === 'done') msg.textContent = 'Nothing completed yet. You got this!';
      else if (statusFilter === 'active') msg.textContent = '🎉 All caught up!';
      else msg.textContent = 'No tasks in this category.';
      todoList.appendChild(msg);
    } else {
      const frag = document.createDocumentFragment();
      list.forEach(t => frag.appendChild(renderItem(t)));
      todoList.appendChild(frag);
    }

    justAddedId = null;
    updateStats();
    document.querySelectorAll('.seg-btn').forEach(b => {
      const active = b.dataset.status === statusFilter;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active);
    });
  }

  function renderItem(t) {
    const li = document.createElement('li');
    li.className = `todo-li priority-${t.priority}`;
    if (t.id === justAddedId) li.classList.add('new');
    li.dataset.id = t.id;
    li.draggable = sortMode === 'manual';

    const checkboxWrapper = document.createElement('div');
    checkboxWrapper.className = 'checkbox-wrapper';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = t.done;
    checkbox.setAttribute('aria-label', `Mark "${t.text}" as ${t.done ? 'not done' : 'done'}`);
    checkbox.addEventListener('change', () => {
      t.done = checkbox.checked;
      commit();
    });
    checkboxWrapper.appendChild(checkbox);

    const textContainer = document.createElement('div');
    textContainer.className = 'todo-text' + (t.done ? ' todo-done' : '');

    const headerRow = document.createElement('div');
    headerRow.className = 'todo-header-row';

    const taskName = document.createElement('div');
    taskName.className = 'todo-task-name';
    taskName.textContent = t.text;
    taskName.title = 'Double-click to edit';
    taskName.addEventListener('dblclick', () => startEdit(t, taskName));

    const categoryBadge = document.createElement('span');
    categoryBadge.className = `category-badge cat-${t.category.toLowerCase()}`;
    categoryBadge.textContent = t.category;

    headerRow.append(taskName, categoryBadge);

    if (PRIORITY_LABEL[t.priority]) {
      const p = document.createElement('span');
      p.className = `priority-badge ${t.priority}`;
      p.textContent = PRIORITY_LABEL[t.priority];
      headerRow.appendChild(p);
    }
    textContainer.appendChild(headerRow);

    const due = dueInfo(t.dueDate);
    if (due) {
      const dueEl = document.createElement('div');
      dueEl.className = 'todo-due-date ' + (t.done ? '' : due.cls);
      dueEl.textContent = due.text;
      textContainer.appendChild(dueEl);
    }

    const editBtn = document.createElement('button');
    editBtn.className = 'item-btn edit-btn';
    editBtn.setAttribute('aria-label', 'Edit task');
    editBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';
    editBtn.addEventListener('click', () => startEdit(t, taskName));

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'item-btn delete-btn';
    deleteBtn.setAttribute('aria-label', 'Delete task');
    deleteBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
    deleteBtn.addEventListener('click', () => removeTodos([t.id], li ? [li] : []));

    li.append(checkboxWrapper, textContainer, editBtn, deleteBtn);
    return li;
  }

  function updateStats() {
    const total = todos.length;
    const done = todos.filter(t => t.done).length;
    const left = total - done;
    const overdue = todos.filter(t => !t.done && dueInfo(t.dueDate)?.cls === 'overdue').length;

    tasksLeftElement.textContent = `${left} task${left !== 1 ? 's' : ''} left` + (overdue ? ` · ${overdue} overdue` : '');
    tasksLeftElement.classList.toggle('has-overdue', overdue > 0);

    const pct = total ? Math.round((done / total) * 100) : 0;
    $('progress-bar').style.width = pct + '%';
    $('progress').setAttribute('aria-valuenow', pct);
    $('progress-label').textContent = total ? `${done} of ${total} done · ${pct}%` : '';

    const allDone = total > 0 && left === 0;
    if (allDone && !wasAllDone) celebrate();
    wasAllDone = allDone;

    document.title = left ? `(${left}) To-Do List` : 'To-Do List';
  }

  // ---------- Actions ----------
  function addTodo() {
    const text = todoInput.value.trim();
    if (!text) {
      showError('Please enter a task!');
      todoInput.focus();
      return;
    }

    const t = normalize({
      text,
      category: todoCategory.value,
      priority: todoPriority.value,
      dueDate: todoDate.value || null,
    });
    todos.push(t);
    justAddedId = t.id;

    // Make sure the new task is visible
    if (statusFilter === 'done') statusFilter = 'all';
    if (categoryFilter !== 'all' && categoryFilter !== t.category) {
      categoryFilter = 'all';
      filterCategory.value = 'all';
    }
    if (searchTerm) { searchTerm = ''; searchInput.value = ''; }
    saveView();
    commit();

    todoInput.value = '';
    todoDate.value = '';
    todoPriority.value = 'none';
    autoGrow();
    showError('');
    todoInput.focus();
  }

  function removeTodos(ids, elements = []) {
    if (!ids.length) return;
    const items = [];
    ids.forEach(id => {
      const index = todos.findIndex(t => t.id === id);
      if (index !== -1) items.push({ todo: todos[index], index });
    });
    items.sort((a, b) => a.index - b.index);

    const finish = () => {
      const set = new Set(ids);
      todos = todos.filter(t => !set.has(t.id));
      commit();
      showUndo(items);
    };

    if (elements.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      elements.forEach(el => el.classList.add('removing'));
      setTimeout(finish, 280);
    } else {
      finish();
    }
  }

  function showUndo(items) {
    if (lastDeleted) clearTimeout(lastDeleted.timer);
    const n = items.length;
    toastMsg.textContent = n === 1 ? `Deleted “${truncate(items[0].todo.text, 28)}”` : `Deleted ${n} tasks`;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add('show'));
    lastDeleted = { items, timer: setTimeout(hideToast, 6000) };
  }

  function hideToast() {
    toast.classList.remove('show');
    setTimeout(() => { if (!toast.classList.contains('show')) toast.hidden = true; }, 250);
    if (lastDeleted) clearTimeout(lastDeleted.timer);
    lastDeleted = null;
  }

  function undoDelete() {
    if (!lastDeleted) return;
    // Re-insert at original positions (ascending order keeps indices valid)
    lastDeleted.items.forEach(({ todo, index }) => {
      todos.splice(Math.min(index, todos.length), 0, todo);
    });
    hideToast();
    commit();
  }

  function truncate(s, n) {
    const one = s.replace(/\s+/g, ' ');
    return one.length > n ? one.slice(0, n - 1) + '…' : one;
  }

  function startEdit(t, el) {
    if (el.isContentEditable) return;
    const original = t.text;
    const li = el.closest('.todo-li');
    li.draggable = false;
    li.classList.add('editing');
    el.contentEditable = 'true';
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);

    let finished = false;
    const finish = (saveIt) => {
      if (finished) return;
      finished = true;
      const value = el.innerText.trim();
      if (saveIt && value && value !== original) {
        t.text = value;
        save();
      }
      render();
    };

    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
    });
    el.addEventListener('blur', () => finish(true), { once: true });
  }

  function setAll(done) {
    let changed = false;
    // Only affect tasks currently visible, so filters behave intuitively
    visibleTodos().forEach(t => {
      if (t.done !== done) { t.done = done; changed = true; }
    });
    if (changed) commit();
  }

  function clearCompleted() {
    const ids = todos.filter(t => t.done).map(t => t.id);
    if (!ids.length) return;
    const els = ids.map(id => todoList.querySelector(`[data-id="${id}"]`)).filter(Boolean);
    removeTodos(ids, els);
  }

  // ---------- Import / Export ----------
  function exportTodos() {
    const blob = new Blob([JSON.stringify(todos, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `todos-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importTodos(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data)) throw new Error('not an array');
        const existing = new Set(todos.map(t => t.id));
        const incoming = data.map(normalize).filter(t => t.text && !existing.has(t.id));
        todos.push(...incoming);
        commit();
        showError('');
        flash(`Imported ${incoming.length} task${incoming.length !== 1 ? 's' : ''}`);
      } catch {
        showError('That file is not a valid task export.');
      }
    };
    reader.readAsText(file);
  }

  function flash(msg) {
    errorElement.classList.add('info');
    showError(msg);
    setTimeout(() => errorElement.classList.remove('info'), 3000);
  }

  // ---------- Drag & drop reordering ----------
  todoList.addEventListener('dragstart', (e) => {
    const li = e.target.closest('.todo-li');
    if (!li || sortMode !== 'manual') return;
    dragId = li.dataset.id;
    li.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
  });

  todoList.addEventListener('dragover', (e) => {
    if (!dragId) return;
    e.preventDefault();
    const dragging = todoList.querySelector('.dragging');
    const after = [...todoList.querySelectorAll('.todo-li:not(.dragging)')].find(el => {
      const r = el.getBoundingClientRect();
      return e.clientY < r.top + r.height / 2;
    });
    if (after) todoList.insertBefore(dragging, after);
    else todoList.appendChild(dragging);
  });

  todoList.addEventListener('dragend', () => {
    if (!dragId) return;
    // Rebuild order: visible items take the slots they previously occupied
    const newVisibleOrder = [...todoList.querySelectorAll('.todo-li')].map(el => el.dataset.id);
    const visibleSet = new Set(newVisibleOrder);
    const byId = new Map(todos.map(t => [t.id, t]));
    let k = 0;
    todos = todos.map(t => (visibleSet.has(t.id) ? byId.get(newVisibleOrder[k++]) : t));
    dragId = null;
    commit();
  });

  // ---------- Celebration ----------
  function celebrate() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#059669', '#10B981', '#f59e0b', '#3b82f6', '#ec4899', '#8b5cf6'];
    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    for (let i = 0; i < 80; i++) {
      const p = document.createElement('span');
      p.className = 'confetti';
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = Math.random() * 0.4 + 's';
      p.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
      p.style.setProperty('--drift', (Math.random() * 200 - 100) + 'px');
      p.style.setProperty('--spin', (Math.random() * 720 - 360) + 'deg');
      layer.appendChild(p);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 3500);
  }

  // ---------- Theme ----------
  function toggleTheme() {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
  }

  // ---------- Input auto-grow ----------
  function autoGrow() {
    todoInput.style.height = 'auto';
    todoInput.style.height = Math.min(todoInput.scrollHeight + 4, 200) + 'px';
  }

  // ---------- Event listeners ----------
  $('todo-button').addEventListener('click', addTodo);
  $('todo-clear').addEventListener('click', clearCompleted);
  $('todo-checkall').addEventListener('click', () => setAll(true));
  $('todo-entcheck').addEventListener('click', () => setAll(false));
  $('theme-toggle').addEventListener('click', toggleTheme);
  $('help-toggle').addEventListener('click', () => helpDialog.showModal());
  $('toast-undo').addEventListener('click', undoDelete);

  todoInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      addTodo();
    }
  });
  todoInput.addEventListener('input', autoGrow);

  searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value.trim();
    render();
  });

  filterCategory.addEventListener('change', () => {
    categoryFilter = filterCategory.value;
    saveView();
    render();
  });

  sortSelect.addEventListener('change', () => {
    sortMode = sortSelect.value;
    saveView();
    render();
  });

  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      statusFilter = btn.dataset.status;
      saveView();
      render();
    });
  });

  menuToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = menuList.hidden;
    menuList.hidden = !open;
    menuToggle.setAttribute('aria-expanded', open);
  });
  document.addEventListener('click', () => {
    menuList.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
  });
  $('export-btn').addEventListener('click', exportTodos);
  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', (e) => {
    if (e.target.files[0]) importTodos(e.target.files[0]);
    e.target.value = '';
  });

  // Global keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = e.target.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing && lastDeleted) {
      e.preventDefault();
      undoDelete();
      return;
    }

    if (e.key === 'Escape') {
      if (document.activeElement === searchInput && searchInput.value) {
        searchInput.value = '';
        searchTerm = '';
        render();
      } else if (typing) {
        e.target.blur();
      }
      menuList.hidden = true;
      return;
    }

    if (typing || e.ctrlKey || e.metaKey || e.altKey || helpDialog.open) return;

    switch (e.key) {
      case '/': e.preventDefault(); searchInput.focus(); break;
      case 'n': case 'N': e.preventDefault(); todoInput.focus(); break;
      case 'd': case 'D': toggleTheme(); break;
      case '?': helpDialog.showModal(); break;
      case '1': case '2': case '3':
        statusFilter = ['all', 'active', 'done'][Number(e.key) - 1];
        saveView();
        render();
        break;
    }
  });

  // Keep "Today"/"Overdue" labels fresh if the tab stays open past midnight
  function updateDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    $('date-display').textContent = new Date().toLocaleDateString('en-US', options);
  }
  let lastDay = new Date().toDateString();
  setInterval(() => {
    const now = new Date().toDateString();
    if (now !== lastDay) {
      lastDay = now;
      updateDate();
      render();
    }
  }, 60000);

  // Sync across tabs
  window.addEventListener('storage', (e) => {
    if (e.key === 'todos') {
      todos = loadTodos();
      render();
    } else if (e.key === 'theme' && e.newValue) {
      document.documentElement.dataset.theme = e.newValue;
    }
  });

  // Initialize
  save(); // persists migrated data (ids, priority) for older saves
  updateDate();
  render();
});
