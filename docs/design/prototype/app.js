/**
 * Aether Productivity Suite — Interactive Prototype Engine
 * Architecture: Bento Grid + Soft UI Evolution + in-memory reactive state.
 * Everything here resets on page reload except the light/dark theme choice
 * (persisted to localStorage) — this is a static demo, not a real backend.
 */

// ============================================================
// 1. STATE STORE (INITIAL SEED DATA WITH SUBTASKS)
// ============================================================
const state = {
  theme: localStorage.getItem('aether-theme') || 'light',
  activeView: 'dashboard',
  sidebarCollapsed: false,
  priorityFilter: 'ALL',
  searchQuery: '',
  soundEnabled: true,
  selectedTaskIdForDetail: null,
  taskPendingDeleteId: null,

  // Kanban Tasks with Subtasks Checklist
  tasks: [
    {
      id: 'task-1',
      title: 'PostgreSQL Database Schema & Migrations',
      description: 'Define relational tables for users, tasks, pomodoros, and sync queues with parameterized index constraints.',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      estPomodoros: 4,
      completedPomodoros: 2,
      dueDate: '2026-10-25',
      subtasks: [
        { id: 'sub-1-1', title: 'Define users & auth credential tables', completed: true },
        { id: 'sub-1-2', title: 'Add foreign key indices on sync queues', completed: true },
        { id: 'sub-1-3', title: 'Write down-migration rollback script', completed: false },
        { id: 'sub-1-4', title: 'Seed development dataset via docker-compose', completed: false }
      ]
    },
    {
      id: 'task-2',
      title: 'Angular Signals & Dexie liveQuery Integration',
      description: 'Set up AetherLocalDB service with toSignal liveQuery for 0ms reactive UI state without spinner lag.',
      priority: 'HIGH',
      status: 'TODO',
      estPomodoros: 3,
      completedPomodoros: 0,
      dueDate: '2026-10-26',
      subtasks: [
        { id: 'sub-2-1', title: 'Install dexie & dexie-angular packages', completed: true },
        { id: 'sub-2-2', title: 'Implement toSignal liveQuery bridge', completed: false },
        { id: 'sub-2-3', title: 'Verify offline caching during disconnect', completed: false }
      ]
    },
    {
      id: 'task-3',
      title: 'Soft UI Bento Box Component Library',
      description: 'Implement modular bento cards, soft elevation drop shadows, and delicate hairline card borders.',
      priority: 'MEDIUM',
      status: 'DONE',
      estPomodoros: 3,
      completedPomodoros: 3,
      dueDate: '2026-10-24',
      subtasks: [
        { id: 'sub-3-1', title: 'Define Soft UI Level 0-3 elevation tokens', completed: true },
        { id: 'sub-3-2', title: 'Build asymmetrical bento grid layouts', completed: true },
        { id: 'sub-3-3', title: 'Audit contrast compliance against WCAG AAA', completed: true }
      ]
    },
    {
      id: 'task-4',
      title: 'JWT Bearer Authentication & Refresh Rotation',
      description: 'Secure Express auth routes with bcrypt hashing and HTTP-only cookie refresh mechanism.',
      priority: 'MEDIUM',
      status: 'TODO',
      estPomodoros: 2,
      completedPomodoros: 0,
      dueDate: '2026-10-27',
      subtasks: [
        { id: 'sub-4-1', title: 'Create auth.middleware.ts token guard', completed: false },
        { id: 'sub-4-2', title: 'Implement refresh token family rotation', completed: false }
      ]
    },
    {
      id: 'task-5',
      title: 'Ambient AI Copilot Drawer & Natural Language Parser',
      description: 'Build floating circular trigger with ambient breathing ring and conversational task decomposition.',
      priority: 'LOW',
      status: 'IN_PROGRESS',
      estPomodoros: 2,
      completedPomodoros: 1,
      dueDate: '2026-10-28',
      subtasks: [
        { id: 'sub-5-1', title: 'Construct floating FAB trigger with breathing pulse', completed: true },
        { id: 'sub-5-2', title: 'Build natural language regex intent extractor', completed: true },
        { id: 'sub-5-3', title: 'Connect AI subtask decomposition to task card', completed: true }
      ]
    }
  ],

  // Pomodoro State
  pomodoro: {
    mode: 'focus', // 'focus' | 'shortBreak' | 'longBreak'
    durations: {
      focus: 25 * 60,
      shortBreak: 5 * 60,
      longBreak: 15 * 60
    },
    remainingSeconds: 25 * 60,
    isRunning: false,
    intervalId: null,
    boundTaskId: 'task-1',
    completedToday: 4,
    // All-time completed focus intervals, independent of per-task budgets.
    // completedToday is included in this total (it is never added on top of
    // it elsewhere) — every render reads this one number, so the dashboard
    // and analytics can't drift apart or double-count.
    totalCompletedAllTime: 48,
    sessionCount: 1,
    goalPomodoros: 6
  },

  // Weekly Focus Analytics Data — the single source both the Bento mini chart
  // and the full Analytics histogram render from.
  weeklyData: [
    { day: 'Mon', label: 'Monday', hours: 3.0, pomodoros: 7 },
    { day: 'Tue', label: 'Tuesday', hours: 4.5, pomodoros: 11 },
    { day: 'Wed', label: 'Wednesday', hours: 5.0, pomodoros: 12 },
    { day: 'Thu', label: 'Thursday', hours: 3.8, pomodoros: 9 },
    { day: 'Fri', label: 'Friday', hours: 2.2, pomodoros: 5 },
    { day: 'Sat', label: 'Saturday', hours: 1.2, pomodoros: 3 },
    { day: 'Sun', label: 'Sunday', hours: 1.0, pomodoros: 2 }
  ],

  // Notepad State
  notes: [
    {
      id: 'note-1',
      title: 'System Architecture & Offline Sync',
      body: `## Architecture Strategy\n\nAether operates on a local-first zero-spinner paradigm.\n\n### Key Pillars\n- **Client Storage**: Dexie.js (IndexedDB \`AetherLocalDB\`)\n- **State Reactivity**: Angular Signals with \`toSignal(liveQuery(...))\`\n- **Backend Persistence**: Express.js REST API with PostgreSQL\n\n### Action Items\n- [ ] Finalize Docker compose file for PostgreSQL 16\n- [ ] Write integration test for dirty mutation synchronization queue\n- [ ] Audit WCAG AAA contrast in light and dark mode`,
      updatedAt: '10 mins ago'
    },
    {
      id: 'note-2',
      title: 'Bento Box & Soft UI Design Specs',
      body: `Reviewing reference specifications from brand.md:\n- Bento Box Grid: Asymmetric modular cards, generous padding, 16px/24px rounded corners.\n- Soft UI Evolution: Functional elevation shadows encoding Level 0 through Level 3.\n- Contrast-first: 4.5:1 text contrast and 3:1 interactive boundary minimums.`,
      updatedAt: '2 hours ago'
    }
  ],
  activeNoteId: 'note-1',

  // Copilot Drawer
  copilotOpen: false,

  // Calendar — month navigation isn't wired up yet (see initCalendar), so
  // this just labels the one demo month that's actually rendered.
  calendarMonthLabel: 'October 2026'
};

let lastFocusedBeforeOverlay = null;

// ============================================================
// 2. AUDIO SYNTHESIS ENGINE (ZERO ASSETS / NATIVE WEB AUDIO)
// ============================================================
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playAudioFeedback(type = 'click') {
  if (!state.soundEnabled) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'bell') {
      // Mindful Tibetan Singing Bowl chime (528Hz Solfeggio)
      [528, 1056, 1584].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        const vol = 0.12 / (idx + 1);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 2.0);
      });
    } else if (type === 'click') {
      // Tactile physical switch click
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.04);

      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (type === 'check') {
      // Uplifting checkbox sound
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  } catch (err) {
    // Audio context may be restricted before the first user gesture.
  }
}

// ============================================================
// 3. DOM INITIALIZATION & EVENT BINDINGS
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initSoundToggle();
  initNavigation();
  initProfileMenu();
  initGlobalSearch();
  initKeyboardShortcuts();
  initPomodoro();
  bindColumnDropZones();
  initArchiveCompletedButton();
  renderKanban();
  renderBentoDashboard();
  renderAnalytics();
  initNotepad();
  initCalendar();
  initCopilot();
  initTaskModal();
  initTaskDetailDrawer();
  initDeleteConfirmModal();
  initChartTooltips();

  if (window.lucide) {
    window.lucide.createIcons();
  }
});

// ============================================================
// 4. THEME CONTROLLER (LIGHT / DARK)
// ============================================================
function initTheme() {
  setTheme(state.theme, false);

  const lightBtn = document.getElementById('theme-light-btn');
  const darkBtn = document.getElementById('theme-dark-btn');

  lightBtn.addEventListener('click', () => {
    playAudioFeedback('click');
    setTheme('light');
  });

  darkBtn.addEventListener('click', () => {
    playAudioFeedback('click');
    setTheme('dark');
  });
}

function setTheme(themeName, notify = true) {
  state.theme = themeName;
  localStorage.setItem('aether-theme', themeName);
  document.documentElement.setAttribute('data-theme', themeName);

  const lightBtn = document.getElementById('theme-light-btn');
  const darkBtn = document.getElementById('theme-dark-btn');

  if (themeName === 'dark') {
    darkBtn.classList.add('active');
    lightBtn.classList.remove('active');
    darkBtn.setAttribute('aria-pressed', 'true');
    lightBtn.setAttribute('aria-pressed', 'false');
  } else {
    lightBtn.classList.add('active');
    darkBtn.classList.remove('active');
    lightBtn.setAttribute('aria-pressed', 'true');
    darkBtn.setAttribute('aria-pressed', 'false');
  }

  if (notify) {
    showToast(`Switched to ${themeName === 'dark' ? 'Abyssal Cosmic (Dark)' : 'Frosted Ice (Light)'} theme`, 'moon');
  }
}

function initSoundToggle() {
  const soundBtn = document.getElementById('sound-toggle-btn');
  const soundIcon = document.getElementById('sound-icon');

  soundBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    soundBtn.setAttribute('aria-pressed', String(state.soundEnabled));
    if (state.soundEnabled) {
      soundIcon.setAttribute('data-lucide', 'volume-2');
      soundBtn.classList.remove('text-coralRed');
      playAudioFeedback('click');
      showToast('Sound feedback enabled', 'volume-2');
    } else {
      soundIcon.setAttribute('data-lucide', 'volume-x');
      soundBtn.classList.add('text-coralRed');
      showToast('Sound muted', 'volume-x');
    }
    if (window.lucide) window.lucide.createIcons();
  });
}

// ============================================================
// 4b. ACCOUNT / PROFILE POPOVER (demo-only — no backend wired up)
// ============================================================
function initProfileMenu() {
  const trigger = document.getElementById('user-profile-menu-trigger');
  const menu = document.getElementById('user-profile-menu');
  if (!trigger || !menu) return;

  // The menu is shown/hidden via the native `hidden` attribute (not a CSS
  // class), so it degrades safely even if Tailwind's generated utilities
  // are slow to load.
  function openMenu() {
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  }
  function closeMenu() {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  }

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    playAudioFeedback('click');
    if (menu.hidden) openMenu(); else closeMenu();
  });

  document.addEventListener('click', (e) => {
    if (!menu.hidden && !menu.contains(e.target) && e.target !== trigger) {
      closeMenu();
    }
  });

  document.getElementById('profile-menu-shortcuts').addEventListener('click', () => {
    closeMenu();
    showToast('⌘K Search · ⌘J Copilot · Space Start/Pause Timer · Esc Close', 'keyboard');
  });

  document.getElementById('profile-menu-account').addEventListener('click', () => {
    closeMenu();
    showToast('Account settings are not available in this prototype yet.', 'user');
  });

  document.getElementById('profile-menu-signout').addEventListener('click', () => {
    closeMenu();
    showToast('Sign out is not wired up — this prototype has no auth backend.', 'log-out');
  });

  // Also close on Escape (handled alongside other overlays).
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
}

// ============================================================
// 5. GLOBAL SEARCH (⌘K / Ctrl+K)
// ============================================================
function initGlobalSearch() {
  const searchInput = document.getElementById('global-task-search');

  searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim().toLowerCase();
    renderKanban();
    renderBentoDashboard();
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      searchInput.value = '';
      state.searchQuery = '';
      renderKanban();
      renderBentoDashboard();
      searchInput.blur();
    }
  });
}

function initKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // ⌘K or Ctrl+K for search
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const searchInput = document.getElementById('global-task-search');
      if (searchInput) searchInput.focus();
      return;
    }

    // ⌘J or Ctrl+J for Copilot
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
      e.preventDefault();
      const copilotBtn = document.getElementById('ai-copilot-toggle');
      if (copilotBtn) copilotBtn.click();
      return;
    }

    // Escape closes drawers & modals
    if (e.key === 'Escape') {
      closeTaskModal();
      closeTaskDetailDrawer();
      closeDeleteConfirmModal();
      const copilotDrawer = document.getElementById('ai-copilot-drawer');
      if (copilotDrawer && copilotDrawer.classList.contains('open')) {
        copilotDrawer.classList.remove('open');
        copilotDrawer.setAttribute('aria-hidden', 'true');
        document.getElementById('ai-copilot-toggle').setAttribute('aria-expanded', 'false');
        state.copilotOpen = false;
      }
      return;
    }

    // Space toggles timer if not in an input, textarea, or select
    if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      toggleTimer();
    }
  });
}

// ============================================================
// 6. NAVIGATION & VIEW ROUTING
// ============================================================
function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const sidebar = document.getElementById('sidebar');
  const toggleBtn = document.getElementById('sidebar-toggle-btn');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      playAudioFeedback('click');
      const targetView = item.getAttribute('data-view');
      switchView(targetView);
    });
  });

  document.querySelectorAll('[data-view-target]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      playAudioFeedback('click');
      const target = btn.getAttribute('data-view-target');
      switchView(target);
    });
  });

  toggleBtn.addEventListener('click', () => {
    playAudioFeedback('click');
    state.sidebarCollapsed = !state.sidebarCollapsed;
    sidebar.classList.toggle('collapsed', state.sidebarCollapsed);
    toggleBtn.setAttribute('aria-pressed', String(state.sidebarCollapsed));
    const icon = toggleBtn.querySelector('.sidebar-toggle-icon');
    icon.setAttribute('data-lucide', state.sidebarCollapsed ? 'panel-left-open' : 'panel-left-close');
    if (window.lucide) window.lucide.createIcons();
  });
}

function switchView(viewName) {
  state.activeView = viewName;

  document.querySelectorAll('.nav-item').forEach(item => {
    if (item.getAttribute('data-view') === viewName) {
      item.classList.add('active');
      item.setAttribute('aria-current', 'page');
    } else {
      item.classList.remove('active');
      item.removeAttribute('aria-current');
    }
  });

  document.querySelectorAll('.app-view').forEach(view => {
    view.classList.remove('active');
  });

  const activeViewEl = document.getElementById(`view-${viewName}`);
  if (activeViewEl) {
    activeViewEl.classList.add('active');
  }

  const titleMap = {
    dashboard: { title: 'Bento Workspace', subtitle: 'Modular focus & productivity overview' },
    kanban: { title: 'Kanban Task Board', subtitle: 'Tactile lifecycle management with Pomodoro tracking' },
    pomodoro: { title: 'Focus Timer', subtitle: 'Analog-inspired deep work time-boxing' },
    analytics: { title: 'Performance Analytics', subtitle: 'Visual KPI metrics & weekly activity distribution' },
    notepad: { title: 'Notepad & Markdown Specs', subtitle: 'Distraction-free documentation with task extraction' },
    calendar: { title: 'Sprint Schedule', subtitle: 'Time-blocked focus sessions and delivery dates' }
  };

  const meta = titleMap[viewName] || titleMap.dashboard;
  document.getElementById('page-title').textContent = meta.title;
  document.getElementById('page-subtitle').textContent = meta.subtitle;

  if (viewName === 'kanban') renderKanban();
  if (viewName === 'dashboard') renderBentoDashboard();
  if (viewName === 'analytics') renderAnalytics();
  if (viewName === 'pomodoro') updateTaskBindingDropdown();

  if (window.lucide) window.lucide.createIcons();
}

// ============================================================
// 7. POMODORO TIMER ENGINE
// ============================================================
function initPomodoro() {
  const heroToggleBtn = document.getElementById('hero-timer-toggle-btn');
  const heroResetBtn = document.getElementById('hero-timer-reset-btn');
  const heroSkipBtn = document.getElementById('hero-timer-skip-btn');
  const modePills = document.querySelectorAll('.timer-mode-pill');

  const bentoToggleBtn = document.getElementById('bento-timer-toggle-btn');
  const bentoResetBtn = document.getElementById('bento-timer-reset-btn');

  heroToggleBtn.addEventListener('click', toggleTimer);
  bentoToggleBtn.addEventListener('click', toggleTimer);

  heroResetBtn.addEventListener('click', resetTimer);
  bentoResetBtn.addEventListener('click', resetTimer);

  heroSkipBtn.addEventListener('click', skipTimerMode);

  modePills.forEach(pill => {
    pill.addEventListener('click', () => {
      playAudioFeedback('click');
      const mode = pill.getAttribute('data-mode');
      setTimerMode(mode);
    });
  });

  const bindSelect = document.getElementById('pomodoro-bind-task-select');
  bindSelect.addEventListener('change', (e) => {
    state.pomodoro.boundTaskId = e.target.value;
    updateBoundTaskLabels();
  });

  updateTaskBindingDropdown();
  renderTimerDisplays();
}

function setTimerMode(mode) {
  if (state.pomodoro.isRunning) {
    pauseTimer();
  }
  state.pomodoro.mode = mode;
  state.pomodoro.remainingSeconds = state.pomodoro.durations[mode];

  document.querySelectorAll('.timer-mode-pill').forEach(pill => {
    const isActive = pill.getAttribute('data-mode') === mode;
    pill.classList.toggle('active', isActive);
    pill.setAttribute('aria-selected', String(isActive));
  });

  const modeTitles = { focus: 'Deep Work Focus', shortBreak: 'Short Rest', longBreak: 'Long Rejuvenation' };
  const modeShortLabels = { focus: 'Focus', shortBreak: 'Short Break', longBreak: 'Long Break' };
  document.getElementById('hero-timer-mode-title').textContent = modeTitles[mode];
  document.getElementById('bento-timer-mode-label').textContent = modeShortLabels[mode];

  renderTimerDisplays();
  showToast(`Switched to ${modeTitles[mode]}`, 'timer');
}

function toggleTimer() {
  playAudioFeedback('click');
  if (state.pomodoro.isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
}

function startTimer() {
  state.pomodoro.isRunning = true;
  state.pomodoro.intervalId = setInterval(tickTimer, 1000);

  updateTimerButtonStates();
  document.getElementById('sidebar-timer-dot').classList.add('active');
  document.getElementById('bento-timer-status-badge').textContent = 'In Progress';
  document.getElementById('bento-timer-status-badge').className = 'badge badge-mint';
}

function pauseTimer() {
  state.pomodoro.isRunning = false;
  if (state.pomodoro.intervalId) {
    clearInterval(state.pomodoro.intervalId);
    state.pomodoro.intervalId = null;
  }
  updateTimerButtonStates();
  document.getElementById('sidebar-timer-dot').classList.remove('active');
  document.getElementById('bento-timer-status-badge').textContent = 'Paused';
  document.getElementById('bento-timer-status-badge').className = 'badge badge-celeste';
}

function resetTimer() {
  playAudioFeedback('click');
  pauseTimer();
  state.pomodoro.remainingSeconds = state.pomodoro.durations[state.pomodoro.mode];
  renderTimerDisplays();
  document.getElementById('bento-timer-status-badge').textContent = 'Ready';
  document.getElementById('bento-timer-status-badge').className = 'badge badge-mint';
}

function skipTimerMode() {
  playAudioFeedback('click');
  setTimerMode(state.pomodoro.mode === 'focus' ? 'shortBreak' : 'focus');
}

function tickTimer() {
  if (state.pomodoro.remainingSeconds > 0) {
    state.pomodoro.remainingSeconds--;
    renderTimerDisplays();
  } else {
    onIntervalCompleted();
  }
}

function onIntervalCompleted() {
  pauseTimer();
  playAudioFeedback('bell');

  if (state.pomodoro.mode === 'focus') {
    state.pomodoro.completedToday++;
    state.pomodoro.totalCompletedAllTime++;
    state.pomodoro.sessionCount++;

    if (state.pomodoro.boundTaskId) {
      const task = state.tasks.find(t => t.id === state.pomodoro.boundTaskId);
      if (task) {
        task.completedPomodoros = (task.completedPomodoros || 0) + 1;
        if (task.completedPomodoros >= task.estPomodoros && task.status === 'TODO') {
          task.status = 'IN_PROGRESS';
        }
        renderKanban();
        renderBentoDashboard();
        renderAnalytics();
      }
    }

    showToast('🎉 Focus interval completed! Time for a mindful break.', 'sparkles');
    setTimerMode('shortBreak');
  } else {
    showToast('☕ Break completed! Ready to dive back in?', 'flame');
    setTimerMode('focus');
  }

  renderTimerDisplays();
}

function updateTimerButtonStates() {
  const isRunning = state.pomodoro.isRunning;

  const heroBtnText = document.getElementById('hero-timer-btn-text');
  const heroBtn = document.getElementById('hero-timer-toggle-btn');
  const bentoBtnText = document.getElementById('bento-timer-btn-text');

  if (isRunning) {
    heroBtnText.textContent = 'Pause';
    bentoBtnText.textContent = 'Pause';
    heroBtn.querySelector('i').setAttribute('data-lucide', 'pause');
  } else {
    heroBtnText.textContent = 'Start Focus';
    bentoBtnText.textContent = 'Start';
    heroBtn.querySelector('i').setAttribute('data-lucide', 'play');
  }

  if (window.lucide) window.lucide.createIcons();
}

function renderTimerDisplays() {
  const mins = Math.floor(state.pomodoro.remainingSeconds / 60);
  const secs = state.pomodoro.remainingSeconds % 60;
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  document.getElementById('hero-timer-digits').textContent = timeFormatted;
  document.getElementById('bento-timer-digits').textContent = timeFormatted;

  const total = state.pomodoro.durations[state.pomodoro.mode];
  const progressRatio = (total - state.pomodoro.remainingSeconds) / total;

  const bentoCircumference = 314.159;
  const bentoArc = document.getElementById('bento-dial-progress');
  if (bentoArc) bentoArc.style.strokeDashoffset = bentoCircumference * (1 - progressRatio);

  const heroCircumference = 540.35;
  const heroArc = document.getElementById('hero-dial-progress');
  if (heroArc) heroArc.style.strokeDashoffset = heroCircumference * (1 - progressRatio);

  document.title = state.pomodoro.isRunning
    ? `(${timeFormatted}) Aether Focus`
    : 'Aether Productivity Suite — Bento & Soft UI Prototype';

  document.getElementById('pomodoro-completed-today').textContent = state.pomodoro.completedToday;
  document.getElementById('pomodoro-session-count').textContent = `#${state.pomodoro.sessionCount} of 4`;
  document.getElementById('bento-today-pomodoros').textContent = `🍅 ${state.pomodoro.completedToday} / ${state.pomodoro.goalPomodoros}`;
}

function updateTaskBindingDropdown() {
  const select = document.getElementById('pomodoro-bind-task-select');
  select.innerHTML = '<option value="">-- None (Standalone Focus) --</option>';

  const activeTasks = state.tasks.filter(t => t.status !== 'DONE');
  activeTasks.forEach(task => {
    const opt = document.createElement('option');
    opt.value = task.id;
    opt.textContent = `${task.title} (${task.completedPomodoros || 0}/${task.estPomodoros || 1} poms)`;
    if (task.id === state.pomodoro.boundTaskId) {
      opt.selected = true;
    }
    select.appendChild(opt);
  });

  updateBoundTaskLabels();
}

function updateBoundTaskLabels() {
  const boundLabel = document.getElementById('bento-bound-task-name');
  if (state.pomodoro.boundTaskId) {
    const task = state.tasks.find(t => t.id === state.pomodoro.boundTaskId);
    boundLabel.textContent = task ? `Bound to: ${task.title}` : 'Standalone session';
  } else {
    boundLabel.textContent = 'Standalone session (no task attached)';
  }
}

// ============================================================
// 8. KANBAN TASK BOARD
// ============================================================
function renderKanban() {
  const columns = {
    TODO: document.getElementById('column-cards-todo'),
    IN_PROGRESS: document.getElementById('column-cards-in_progress'),
    DONE: document.getElementById('column-cards-done')
  };

  Object.values(columns).forEach(col => { if (col) col.innerHTML = ''; });

  const counts = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };

  const filteredTasks = state.tasks.filter(task => {
    if (state.priorityFilter !== 'ALL' && task.priority !== state.priorityFilter) {
      return false;
    }
    if (state.searchQuery) {
      const matchTitle = task.title.toLowerCase().includes(state.searchQuery);
      const matchDesc = (task.description || '').toLowerCase().includes(state.searchQuery);
      return matchTitle || matchDesc;
    }
    return true;
  });

  filteredTasks.forEach(task => {
    counts[task.status] = (counts[task.status] || 0) + 1;
    const cardEl = createTaskCardElement(task);
    if (columns[task.status]) {
      columns[task.status].appendChild(cardEl);
    }
  });

  document.getElementById('count-todo').textContent = counts.TODO;
  document.getElementById('count-in-progress').textContent = counts.IN_PROGRESS;
  document.getElementById('count-done').textContent = counts.DONE;
  document.getElementById('sidebar-active-task-count').textContent = counts.TODO + counts.IN_PROGRESS;

  Object.entries(columns).forEach(([status, col]) => {
    if (col && col.children.length === 0) {
      col.innerHTML = `
        <div class="h-28 border border-dashed border-card rounded-xl flex items-center justify-center text-xs text-muted p-4 text-center">
          ${state.searchQuery ? 'No matching tasks' : 'Drag cards here or click + to add'}
        </div>
      `;
    }
  });

  bindCardDragEvents();

  const filterPills = document.querySelectorAll('#kanban-priority-filters .filter-pill');
  filterPills.forEach(pill => {
    const isActive = pill.getAttribute('data-priority') === state.priorityFilter;
    pill.classList.toggle('active', isActive);
    pill.setAttribute('aria-pressed', String(isActive));
    pill.onclick = () => {
      playAudioFeedback('click');
      state.priorityFilter = pill.getAttribute('data-priority');
      renderKanban();
    };
  });

  if (window.lucide) window.lucide.createIcons();
}

function createTaskCardElement(task) {
  const card = document.createElement('div');
  card.className = `task-card ${task.status === 'DONE' ? 'task-done' : ''}`;
  card.setAttribute('draggable', 'true');
  card.setAttribute('data-task-id', task.id);

  const pomProgress = `🍅 ${task.completedPomodoros || 0}/${task.estPomodoros || 1}`;

  let subtaskBadge = '';
  if (task.subtasks && task.subtasks.length > 0) {
    const doneSubtasks = task.subtasks.filter(s => s.completed).length;
    subtaskBadge = `<span class="flex items-center gap-1 font-mono text-[10px] text-muted"><i data-lucide="check-square" class="w-3 h-3 text-mint"></i> ${doneSubtasks}/${task.subtasks.length}</span>`;
  }

  card.innerHTML = `
    <div class="flex items-start justify-between gap-2 mb-2">
      <span class="priority-chip priority-${task.priority}">${task.priority}</span>
      <div class="flex items-center gap-1">
        <button class="icon-btn text-muted hover:text-celeste btn-bind-timer" title="Bind to Pomodoro Timer" aria-label="Bind &quot;${escapeHTML(task.title)}&quot; to Pomodoro timer">
          <i data-lucide="timer" class="w-3.5 h-3.5"></i>
        </button>
        <button class="icon-btn text-muted hover:text-primary btn-edit-task" title="Edit Task" aria-label="Edit &quot;${escapeHTML(task.title)}&quot;">
          <i data-lucide="edit-2" class="w-3.5 h-3.5"></i>
        </button>
        <button class="icon-btn text-muted hover:text-coralRed btn-delete-task" title="Delete Task" aria-label="Delete &quot;${escapeHTML(task.title)}&quot;">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    </div>

    <h4 class="task-title font-sans text-xs font-bold leading-snug mb-1 text-primary cursor-pointer hover:text-celeste">${escapeHTML(task.title)}</h4>
    ${task.description ? `<p class="text-[11px] text-muted line-clamp-2 leading-relaxed mb-3">${escapeHTML(task.description)}</p>` : ''}

    <div class="flex items-center justify-between pt-2 border-t border-card text-[10px] text-muted">
      <div class="flex items-center gap-2">
        <span class="font-mono font-semibold text-primary bg-surfaceInset px-2 py-0.5 rounded border border-card">${pomProgress}</span>
        ${subtaskBadge}
      </div>
      ${task.dueDate ? `<span>📅 ${task.dueDate}</span>` : '<span>No deadline</span>'}
    </div>
  `;

  // Clicking the card body (not an action button) opens the detail drawer.
  card.addEventListener('click', (e) => {
    if (!e.target.closest('button')) {
      playAudioFeedback('click');
      openTaskDetailDrawer(task.id);
    }
  });

  card.querySelector('.btn-bind-timer').addEventListener('click', (e) => {
    e.stopPropagation();
    playAudioFeedback('click');
    state.pomodoro.boundTaskId = task.id;
    updateTaskBindingDropdown();
    switchView('pomodoro');
    showToast(`Bound timer to "${task.title}"`, 'timer');
  });

  card.querySelector('.btn-edit-task').addEventListener('click', (e) => {
    e.stopPropagation();
    playAudioFeedback('click');
    openTaskModal(task);
  });

  card.querySelector('.btn-delete-task').addEventListener('click', (e) => {
    e.stopPropagation();
    playAudioFeedback('click');
    promptDeleteTask(task.id);
  });

  return card;
}

// Cards are torn down and rebuilt on every renderKanban(), so it's safe (and
// necessary) to re-bind their drag events each time.
function bindCardDragEvents() {
  document.querySelectorAll('.task-card').forEach(card => {
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', card.getAttribute('data-task-id'));
      card.classList.add('dragging');
    });

    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
    });
  });
}

// The column elements themselves are NOT recreated on re-render, so their
// drop-zone listeners are bound exactly once at startup. Binding this inside
// renderKanban() instead would silently stack a new dragover/drop listener
// onto the same column every time anything re-rendered the board — after a
// few interactions, a single drop would fire several times.
function bindColumnDropZones() {
  document.querySelectorAll('.kanban-column').forEach(col => {
    col.addEventListener('dragover', (e) => {
      e.preventDefault();
      col.classList.add('drop-target');
    });

    col.addEventListener('dragleave', () => {
      col.classList.remove('drop-target');
    });

    col.addEventListener('drop', (e) => {
      e.preventDefault();
      col.classList.remove('drop-target');
      const taskId = e.dataTransfer.getData('text/plain');
      const targetStatus = col.getAttribute('data-status');

      const task = state.tasks.find(t => t.id === taskId);
      if (task && task.status !== targetStatus) {
        playAudioFeedback('click');
        task.status = targetStatus;
        renderKanban();
        renderBentoDashboard();
        renderAnalytics();
        showToast(`Moved to ${targetStatus.replace('_', ' ')}`, 'check-circle');
      }
    });
  });
}

function promptDeleteTask(taskId) {
  state.taskPendingDeleteId = taskId;
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;

  lastFocusedBeforeOverlay = document.activeElement;
  document.getElementById('delete-confirm-task-title').textContent = `Are you sure you want to delete "${task.title}"? All subtask progress will be permanently lost.`;
  const modal = document.getElementById('delete-confirm-modal');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.getElementById('cancel-delete-modal-btn').focus();
}

function initDeleteConfirmModal() {
  const modal = document.getElementById('delete-confirm-modal');
  const cancelBtn = document.getElementById('cancel-delete-modal-btn');
  const confirmBtn = document.getElementById('confirm-delete-modal-btn');

  cancelBtn.addEventListener('click', closeDeleteConfirmModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeDeleteConfirmModal();
  });

  confirmBtn.addEventListener('click', () => {
    if (state.taskPendingDeleteId) {
      deleteTask(state.taskPendingDeleteId);
      closeDeleteConfirmModal();
      closeTaskDetailDrawer();
    }
  });
}

function closeDeleteConfirmModal() {
  const modal = document.getElementById('delete-confirm-modal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  state.taskPendingDeleteId = null;
  if (lastFocusedBeforeOverlay && typeof lastFocusedBeforeOverlay.focus === 'function') {
    lastFocusedBeforeOverlay.focus();
  }
}

function initArchiveCompletedButton() {
  const btn = document.getElementById('clear-completed-tasks-btn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const doneCount = state.tasks.filter(t => t.status === 'DONE').length;
    if (doneCount === 0) {
      showToast('No completed tasks to archive.', 'info');
      return;
    }
    playAudioFeedback('click');
    state.tasks = state.tasks.filter(t => t.status !== 'DONE');
    renderKanban();
    renderBentoDashboard();
    renderAnalytics();
    updateTaskBindingDropdown();
    showToast(`Archived ${doneCount} completed task${doneCount === 1 ? '' : 's'}.`, 'archive');
  });
}

function deleteTask(taskId) {
  state.tasks = state.tasks.filter(t => t.id !== taskId);
  if (state.pomodoro.boundTaskId === taskId) {
    state.pomodoro.boundTaskId = null;
    updateTaskBindingDropdown();
  }
  renderKanban();
  renderBentoDashboard();
  renderAnalytics();
  showToast('Task deleted successfully', 'trash-2');
}

// ============================================================
// 9. TASK DETAIL SLIDE-OVER DRAWER & SUBTASKS
// ============================================================
function initTaskDetailDrawer() {
  const closeBtn = document.getElementById('close-detail-drawer-btn');
  const statusSelect = document.getElementById('detail-status-select');
  const incPomBtn = document.getElementById('detail-increment-pom-btn');
  const startFocusBtn = document.getElementById('detail-start-focus-btn');
  const editBtn = document.getElementById('detail-edit-task-btn');
  const deleteBtn = document.getElementById('detail-delete-task-btn');
  const addSubtaskForm = document.getElementById('add-subtask-form');
  const autoSplitBtn = document.getElementById('detail-ai-deconstruct-btn');

  closeBtn.addEventListener('click', closeTaskDetailDrawer);

  statusSelect.addEventListener('change', (e) => {
    const task = getSelectedDetailTask();
    if (task) {
      task.status = e.target.value;
      renderKanban();
      renderBentoDashboard();
      renderAnalytics();
      showToast(`Status updated to ${task.status.replace('_', ' ')}`, 'check');
    }
  });

  incPomBtn.addEventListener('click', () => {
    playAudioFeedback('click');
    const task = getSelectedDetailTask();
    if (task) {
      task.completedPomodoros = (task.completedPomodoros || 0) + 1;
      renderTaskDetailDrawerContent(task);
      renderKanban();
      renderBentoDashboard();
      renderAnalytics();
      showToast('+1 Pomodoro logged!', 'sparkles');
    }
  });

  startFocusBtn.addEventListener('click', () => {
    playAudioFeedback('click');
    const task = getSelectedDetailTask();
    if (task) {
      state.pomodoro.boundTaskId = task.id;
      updateTaskBindingDropdown();
      closeTaskDetailDrawer();
      switchView('pomodoro');
      startTimer();
      showToast(`Focus session started for "${task.title}"`, 'flame');
    }
  });

  editBtn.addEventListener('click', () => {
    const task = getSelectedDetailTask();
    if (task) {
      closeTaskDetailDrawer();
      openTaskModal(task);
    }
  });

  deleteBtn.addEventListener('click', () => {
    const task = getSelectedDetailTask();
    if (task) {
      promptDeleteTask(task.id);
    }
  });

  addSubtaskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('new-subtask-input');
    const title = input.value.trim();
    if (!title) return;

    const task = getSelectedDetailTask();
    if (task) {
      if (!task.subtasks) task.subtasks = [];
      task.subtasks.push({ id: `sub-${Date.now()}`, title, completed: false });
      input.value = '';
      playAudioFeedback('click');
      renderTaskDetailDrawerContent(task);
      renderKanban();
      showToast('Subtask added', 'plus');
    }
  });

  // Auto-Split: a small keyword heuristic, not a real AI call — it just
  // seeds a few plausible starter subtasks based on words in the title.
  autoSplitBtn.addEventListener('click', () => {
    const task = getSelectedDetailTask();
    if (!task) return;

    playAudioFeedback('click');
    showToast('Breaking this task into starter subtasks…', 'sparkles');

    setTimeout(() => {
      const generated = generateSubtasksForTask(task.title);
      if (!task.subtasks) task.subtasks = [];

      generated.forEach(itemTitle => {
        task.subtasks.push({
          id: `sub-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: itemTitle,
          completed: false
        });
      });

      playAudioFeedback('bell');
      renderTaskDetailDrawerContent(task);
      renderKanban();
      showToast(`Added ${generated.length} starter subtasks.`, 'sparkles');
    }, 500);
  });
}

function generateSubtasksForTask(title) {
  const lower = title.toLowerCase();
  if (lower.includes('schema') || lower.includes('database') || lower.includes('postgres')) {
    return [
      'Draft relational entity diagram and constraints',
      'Set up Docker Compose PostgreSQL 16 container',
      'Execute migration rollback smoke test',
      'Benchmark query latency under indexed conditions'
    ];
  } else if (lower.includes('auth') || lower.includes('jwt')) {
    return [
      'Generate JWT secret in environment file',
      'Add bcrypt password hashing controller',
      'Write auth middleware header validator'
    ];
  } else if (lower.includes('ui') || lower.includes('component') || lower.includes('bento')) {
    return [
      'Extract design tokens into CSS variables',
      'Construct responsive bento container layout',
      'Add Soft UI elevation hover transitions'
    ];
  }
  return [
    `Review technical prerequisites for ${title.slice(0, 20)}`,
    'Implement core business logic workflow',
    'Write unit validation test assertions',
    'Verify zero-lag offline persistence'
  ];
}

function openTaskDetailDrawer(taskId) {
  state.selectedTaskIdForDetail = taskId;
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;

  lastFocusedBeforeOverlay = document.activeElement;
  renderTaskDetailDrawerContent(task);
  const drawer = document.getElementById('task-detail-drawer');
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.getElementById('close-detail-drawer-btn').focus();
  if (window.lucide) window.lucide.createIcons();
}

function closeTaskDetailDrawer() {
  const drawer = document.getElementById('task-detail-drawer');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  state.selectedTaskIdForDetail = null;
  if (lastFocusedBeforeOverlay && typeof lastFocusedBeforeOverlay.focus === 'function') {
    lastFocusedBeforeOverlay.focus();
  }
}

function getSelectedDetailTask() {
  return state.tasks.find(t => t.id === state.selectedTaskIdForDetail);
}

function renderTaskDetailDrawerContent(task) {
  document.getElementById('detail-priority-badge').textContent = task.priority;
  document.getElementById('detail-priority-badge').className = `priority-chip priority-${task.priority}`;

  document.getElementById('detail-status-select').value = task.status;
  document.getElementById('detail-task-title').textContent = task.title;
  document.getElementById('detail-task-desc').textContent = task.description || 'No additional notes provided.';

  const completed = task.completedPomodoros || 0;
  const est = task.estPomodoros || 1;
  const rem = Math.max(0, est - completed);
  document.getElementById('detail-poms-display').textContent = `🍅 ${completed} / ${est}`;
  document.getElementById('detail-poms-remaining').textContent = rem === 0 ? '(Target reached!)' : `(${rem} remaining)`;

  document.getElementById('detail-due-date-display').textContent = task.dueDate || 'No target date';

  const subtasksList = document.getElementById('detail-subtasks-list');
  subtasksList.innerHTML = '';

  const subtasks = task.subtasks || [];
  const completedSubtasks = subtasks.filter(s => s.completed).length;

  document.getElementById('detail-subtask-progress-badge').textContent = `${completedSubtasks}/${subtasks.length}`;

  const pct = subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0;
  document.getElementById('detail-subtask-progress-fill').style.width = `${pct}%`;

  if (subtasks.length === 0) {
    subtasksList.innerHTML = `
      <div class="p-3 rounded-xl border border-dashed border-card text-xs text-muted text-center">
        No subtasks yet. Click "Auto-Split" or add one below.
      </div>
    `;
  } else {
    subtasks.forEach((sub, index) => {
      const item = document.createElement('div');
      item.className = 'subtask-item';
      item.innerHTML = `
        <div class="flex items-center gap-2.5 min-w-0 flex-1">
          <div class="subtask-checkbox ${sub.completed ? 'checked' : ''}" role="checkbox" tabindex="0" aria-checked="${sub.completed}" aria-label="${escapeHTML(sub.title)}">
            ${sub.completed ? '<i data-lucide="check" class="w-3 h-3 text-ancientForest"></i>' : ''}
          </div>
          <span class="subtask-title text-xs text-primary ${sub.completed ? 'completed' : ''} truncate">${escapeHTML(sub.title)}</span>
        </div>
        <button class="icon-btn text-muted hover:text-coralRed btn-del-sub" title="Remove Subtask" aria-label="Remove subtask: ${escapeHTML(sub.title)}">
          <i data-lucide="x" class="w-3 h-3"></i>
        </button>
      `;

      // Checkbox click + keyboard handler (Enter/Space), since this is a
      // custom control rather than a native <input type="checkbox">.
      const checkboxEl = item.querySelector('.subtask-checkbox');
      const subtaskIndex = index;
      const toggleSubtask = (keepFocus) => {
        sub.completed = !sub.completed;
        playAudioFeedback('check');
        renderTaskDetailDrawerContent(task);
        renderKanban();
        if (keepFocus) {
          // The whole list is rebuilt on every toggle, so re-find and
          // refocus the same row's checkbox for keyboard users.
          const refreshed = document.querySelectorAll('#detail-subtasks-list .subtask-checkbox')[subtaskIndex];
          if (refreshed) refreshed.focus();
        }
      };
      checkboxEl.addEventListener('click', () => toggleSubtask(false));
      checkboxEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleSubtask(true);
        }
      });

      item.querySelector('.btn-del-sub').addEventListener('click', (e) => {
        e.stopPropagation();
        task.subtasks = task.subtasks.filter(s => s.id !== sub.id);
        playAudioFeedback('click');
        renderTaskDetailDrawerContent(task);
        renderKanban();
      });

      subtasksList.appendChild(item);
    });
  }

  if (window.lucide) window.lucide.createIcons();
}

// ============================================================
// 10. WEEKLY FOCUS CHARTS (shared renderer for Bento + Analytics)
// ============================================================
// Both the small Bento Hub widget and the full Analytics histogram render
// from the same state.weeklyData, so they can never disagree. Each bar
// carries its own data via a dataset attribute, which is what
// initChartTooltips() reads — no fragile "match by array index" assumption.
function renderWeeklyChart(containerId, variant) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = '';
  const maxHours = Math.max(...state.weeklyData.map(d => d.hours), 1);
  const peakDay = state.weeklyData.reduce((a, b) => (b.hours > a.hours ? b : a), state.weeklyData[0]);

  state.weeklyData.forEach(day => {
    const heightPct = Math.round((day.hours / maxHours) * 100);
    const isPeak = day === peakDay;
    const col = document.createElement('div');

    if (variant === 'compact') {
      col.className = 'chart-col flex flex-col items-center flex-1 h-full justify-end';
      col.innerHTML = `
        <div class="chart-bar ${isPeak ? 'bg-mint' : 'bg-celeste'} rounded-t-md w-full" style="height:${heightPct}%;"></div>
        <span class="text-[9px] text-muted mt-1 font-mono ${isPeak ? 'font-bold text-primary' : ''}">${day.day[0]}</span>
      `;
    } else {
      col.className = 'flex-1 flex flex-col items-center h-full justify-end';
      col.innerHTML = `
        <div class="chart-bar ${isPeak ? 'bg-mint hover:bg-mint/80' : 'bg-celeste/70 hover:bg-celeste'} rounded-t-lg w-full" style="height:${heightPct}%;"></div>
        <span class="text-xs mt-2 font-mono ${isPeak ? 'text-primary font-bold' : 'text-muted'}">${day.day}</span>
      `;
    }

    const bar = col.querySelector('.chart-bar');
    bar.dataset.day = day.label;
    bar.dataset.hours = day.hours;
    bar.dataset.pomodoros = day.pomodoros;
    bar.dataset.peak = String(isPeak);

    container.appendChild(col);
  });

  return peakDay;
}

function initChartTooltips() {
  const tooltip = document.getElementById('chart-tooltip');
  if (!tooltip) return;

  // Delegate from the document so bars rendered/re-rendered later (dashboard
  // and analytics charts both get rebuilt on state changes) are covered
  // without re-binding a fresh listener onto every bar each time.
  document.addEventListener('mouseover', (e) => {
    const bar = e.target.closest('.chart-bar');
    if (!bar) return;
    document.getElementById('tooltip-day').textContent = bar.dataset.day || '—';
    document.getElementById('tooltip-hours').textContent = `${Number(bar.dataset.hours || 0).toFixed(1)}h deep work`;
    const peakNote = bar.dataset.peak === 'true' ? ' (Week Peak 🏆)' : '';
    document.getElementById('tooltip-poms').textContent = `🍅 ${bar.dataset.pomodoros || 0} focus cycles${peakNote}`;
    tooltip.style.opacity = '1';
    positionTooltip(e, tooltip);
  });

  document.addEventListener('mousemove', (e) => {
    if (tooltip.style.opacity === '1' && e.target.closest('.chart-bar')) {
      positionTooltip(e, tooltip);
    }
  });

  document.addEventListener('mouseout', (e) => {
    if (e.target.closest('.chart-bar') && !e.relatedTarget?.closest('.chart-bar')) {
      tooltip.style.opacity = '0';
    }
  });
}

function positionTooltip(e, tooltip) {
  const offset = 15;
  let x = e.clientX + offset;
  const y = e.clientY - 40;

  if (x + 180 > window.innerWidth) {
    x = e.clientX - 190;
  }
  tooltip.style.left = `${x}px`;
  tooltip.style.top = `${y}px`;
}

// ============================================================
// 11. BENTO DASHBOARD SYNCHRONIZATION
// ============================================================
function renderBentoDashboard() {
  const miniTaskList = document.getElementById('bento-mini-task-list');
  miniTaskList.innerHTML = '';

  const inProgressAndTodo = state.tasks.filter(t => t.status !== 'DONE').slice(0, 3);
  if (inProgressAndTodo.length === 0) {
    miniTaskList.innerHTML = `<p class="text-xs text-muted text-center py-4">No active tasks — add one from the Kanban board.</p>`;
  }
  inProgressAndTodo.forEach(task => {
    const item = document.createElement('div');
    item.className = 'flex items-center justify-between p-2.5 rounded-xl bg-surfaceInset border border-card shadow-soft-inset text-xs cursor-pointer hover:border-celeste transition-colors';
    item.innerHTML = `
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-2 h-2 rounded-full ${task.priority === 'HIGH' ? 'bg-coralRed' : task.priority === 'MEDIUM' ? 'bg-lunarGold' : 'bg-mint'}"></span>
        <span class="font-medium truncate text-primary">${escapeHTML(task.title)}</span>
      </div>
      <span class="font-mono text-[10px] text-muted ml-2">🍅 ${task.completedPomodoros || 0}/${task.estPomodoros || 1}</span>
    `;
    item.addEventListener('click', () => {
      playAudioFeedback('click');
      openTaskDetailDrawer(task.id);
    });
    miniTaskList.appendChild(item);
  });

  const total = state.tasks.length;
  const doneCount = state.tasks.filter(t => t.status === 'DONE').length;
  const rate = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  document.getElementById('kpi-completion-rate').textContent = `${rate}%`;
  document.getElementById('kpi-completion-fraction').textContent = `${doneCount} of ${total}`;
  document.getElementById('kpi-completion-bar').style.width = `${rate}%`;

  // Use the single all-time pomodoro counter rather than re-summing
  // per-task budgets on top of it — those are already reflected in it via
  // onIntervalCompleted(), so adding both would double-count.
  const totalPoms = state.pomodoro.totalCompletedAllTime;
  const hours = ((totalPoms * 25) / 60).toFixed(1);
  document.getElementById('kpi-focus-hours').textContent = `${hours}h`;

  const peak = renderWeeklyChart('bento-weekly-chart', 'compact');
  if (peak) {
    document.getElementById('bento-peak-day-label').textContent = `Peak Day: ${peak.label} (${peak.hours.toFixed(1)}h)`;
  }

  renderAiInsight();
  updateBoundTaskLabels();
  if (window.lucide) window.lucide.createIcons();
}

// Picks the highest-priority open task and surfaces it as a one-line
// recommendation — a simple rule ("highest priority, earliest due date
// wins"), not a real model call.
function renderAiInsight() {
  const insightEl = document.getElementById('bento-ai-insight');
  const acceptBtn = document.getElementById('bento-ai-accept-action-btn');
  if (!insightEl) return;

  const openTasks = state.tasks.filter(t => t.status !== 'DONE');
  const priorityRank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  const top = openTasks.sort((a, b) => {
    const rankDiff = priorityRank[a.priority] - priorityRank[b.priority];
    if (rankDiff !== 0) return rankDiff;
    return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
  })[0];

  if (!top) {
    insightEl.innerHTML = 'Your board is clear. Great time to plan ahead or take a mindful break.';
    acceptBtn.disabled = true;
    return;
  }

  const remaining = Math.max(0, (top.estPomodoros || 1) - (top.completedPomodoros || 0));
  insightEl.innerHTML = `Your top priority is <strong>${escapeHTML(top.title)}</strong>${remaining > 0 ? ` — ${remaining} pomodoro${remaining === 1 ? '' : 's'} left.` : '.'}`;
  acceptBtn.disabled = false;
  acceptBtn.dataset.taskId = top.id;
}

// ============================================================
// 12. ANALYTICS METRICS
// ============================================================
function renderAnalytics() {
  const total = state.tasks.length;
  const doneCount = state.tasks.filter(t => t.status === 'DONE').length;
  const rate = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  // Same all-time counter the dashboard uses, so the two views never disagree.
  const totalPoms = state.pomodoro.totalCompletedAllTime;
  const hours = (totalPoms * 25) / 60;

  document.getElementById('stat-total-poms').textContent = totalPoms;
  document.getElementById('stat-poms-this-week').textContent = `+${state.weeklyData.reduce((sum, d) => sum + d.pomodoros, 0)} this week`;
  document.getElementById('stat-focus-hours').textContent = `${hours.toFixed(1)}h`;
  document.getElementById('stat-focus-sessions-note').textContent = `Calculated from ${totalPoms} sessions`;
  document.getElementById('stat-avg-per-day').textContent = `Avg ${(hours / 7).toFixed(1)}h/day`;
  document.getElementById('stat-sprint-velocity').textContent = `${rate}%`;
  document.getElementById('stat-sprint-velocity-bar').style.width = `${rate}%`;
  document.getElementById('stat-total-notes').textContent = state.notes.length;

  renderWeeklyChart('analytics-weekly-chart', 'full');
  renderPriorityBreakdown();
}

function renderPriorityBreakdown() {
  const container = document.getElementById('analytics-priority-breakdown');
  if (!container) return;

  const openTasks = state.tasks.filter(t => t.status !== 'DONE');
  const totalOpen = openTasks.length;
  const buckets = [
    { key: 'HIGH', label: 'High Priority', textClass: 'text-coralRed', barClass: 'bg-coralRed' },
    { key: 'MEDIUM', label: 'Medium Priority', textClass: 'text-lunarGold', barClass: 'bg-lunarGold' },
    { key: 'LOW', label: 'Low Priority', textClass: 'text-mint', barClass: 'bg-mint' }
  ];

  container.innerHTML = buckets.map(bucket => {
    const count = openTasks.filter(t => t.priority === bucket.key).length;
    const pct = totalOpen > 0 ? Math.round((count / totalOpen) * 100) : 0;
    return `
      <div>
        <div class="flex justify-between text-xs mb-1">
          <span class="font-semibold ${bucket.textClass}">${bucket.label}</span>
          <span class="font-mono">${count} task${count === 1 ? '' : 's'}</span>
        </div>
        <div class="w-full bg-surfaceInset h-2 rounded-full overflow-hidden border border-card">
          <div class="${bucket.barClass} h-full rounded-full transition-all duration-300" style="width: ${pct}%;"></div>
        </div>
      </div>
    `;
  }).join('');
}

// ============================================================
// 13. NOTEPAD
// ============================================================
function initNotepad() {
  renderNotesList();

  const titleInput = document.getElementById('note-editor-title');
  const bodyTextarea = document.getElementById('note-editor-body');
  const addNoteBtn = document.getElementById('add-new-note-btn');
  const extractBtn = document.getElementById('note-ai-extract-btn');

  function saveCurrentNote() {
    const note = state.notes.find(n => n.id === state.activeNoteId);
    if (note) {
      note.title = titleInput.value;
      note.body = bodyTextarea.value;
      updateWordCount();
      renderNotesList();
    }
  }

  titleInput.addEventListener('input', saveCurrentNote);
  bodyTextarea.addEventListener('input', saveCurrentNote);

  addNoteBtn.addEventListener('click', () => {
    playAudioFeedback('click');
    const newNote = {
      id: `note-${Date.now()}`,
      title: 'Untitled Note',
      body: '# Thoughts\n\n- [ ] Example action item\n',
      updatedAt: 'Just now'
    };
    state.notes.unshift(newNote);
    state.activeNoteId = newNote.id;
    renderNotesList();
    loadNoteIntoEditor(newNote.id);
    renderAnalytics();
    showToast('New note created', 'file-plus');
  });

  // Extracts "- [ ] ..." markdown checklist lines into real Kanban tasks.
  // A small regex pass over the note text, not a model call.
  extractBtn.addEventListener('click', () => {
    playAudioFeedback('click');
    const note = state.notes.find(n => n.id === state.activeNoteId);
    if (!note) return;

    const lines = note.body.split('\n');
    let addedCount = 0;

    lines.forEach(line => {
      const match = line.match(/- \[\s*\]\s*(.+)/);
      if (match && match[1]) {
        state.tasks.push({
          id: `task-extracted-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: match[1].trim(),
          description: `Extracted automatically from note "${note.title}"`,
          priority: 'MEDIUM',
          status: 'TODO',
          estPomodoros: 2,
          completedPomodoros: 0,
          dueDate: new Date().toISOString().split('T')[0],
          subtasks: []
        });
        addedCount++;
      }
    });

    if (addedCount > 0) {
      playAudioFeedback('bell');
      renderKanban();
      renderBentoDashboard();
      renderAnalytics();
      updateTaskBindingDropdown();
      showToast(`Extracted ${addedCount} task${addedCount === 1 ? '' : 's'} to Kanban.`, 'sparkles');
    } else {
      showToast('No unchecked "- [ ]" items found in this note.', 'info');
    }
  });

  loadNoteIntoEditor(state.activeNoteId);
}

function renderNotesList() {
  const container = document.getElementById('notes-list-container');
  container.innerHTML = '';

  state.notes.forEach(note => {
    const item = document.createElement('div');
    const isActive = note.id === state.activeNoteId;
    item.className = `p-3 rounded-xl border border-card cursor-pointer transition-all ${isActive ? 'bg-celeste text-ancientForest font-semibold shadow-soft-sm' : 'bg-surface hover:bg-surfaceInset text-primary'}`;
    item.innerHTML = `
      <div class="text-xs font-bold truncate">${escapeHTML(note.title || 'Untitled')}</div>
      <div class="text-[10px] text-muted truncate mt-0.5">${escapeHTML(note.body.slice(0, 50))}...</div>
    `;
    item.addEventListener('click', () => {
      playAudioFeedback('click');
      state.activeNoteId = note.id;
      renderNotesList();
      loadNoteIntoEditor(note.id);
    });
    container.appendChild(item);
  });
}

function loadNoteIntoEditor(noteId) {
  const note = state.notes.find(n => n.id === noteId);
  if (!note) return;

  document.getElementById('note-editor-title').value = note.title;
  document.getElementById('note-editor-body').value = note.body;
  updateWordCount();
}

function updateWordCount() {
  const body = document.getElementById('note-editor-body').value;
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  document.getElementById('note-word-count').textContent = `${words} words`;
}

// ============================================================
// 14. CALENDAR SPRINT SCHEDULE VIEW
// ============================================================
function initCalendar() {
  document.getElementById('calendar-month-badge').textContent = state.calendarMonthLabel;

  // Month navigation isn't wired up yet — this prototype only renders a
  // fixed demo month. Rather than leaving dead buttons, tell the person why
  // nothing happens when they click.
  const prevBtn = document.getElementById('calendar-prev-month-btn');
  const nextBtn = document.getElementById('calendar-next-month-btn');
  [prevBtn, nextBtn].forEach(btn => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      showToast('Month navigation is not implemented in this prototype yet.', 'calendar');
    });
  });

  const grid = document.getElementById('calendar-days-grid');
  grid.innerHTML = '';

  for (let day = 1; day <= 31; day++) {
    const cell = document.createElement('div');
    const isToday = day === 24;
    cell.className = `h-20 p-2 rounded-xl border border-card flex flex-col justify-between text-xs cursor-pointer ${isToday ? 'bg-mint/30 shadow-soft-sm' : 'bg-surface hover:bg-surfaceInset'}`;

    cell.innerHTML = `
      <div class="flex justify-between items-center">
        <span class="font-mono font-bold ${isToday ? 'text-ancientForest' : 'text-muted'}">${day}</span>
        ${isToday ? '<span class="text-[9px] font-bold text-mint uppercase">Today</span>' : ''}
      </div>
      ${day === 24 ? '<div class="text-[9px] bg-celeste text-ancientForest p-1 rounded font-semibold truncate">3 Poms Complete</div>' : ''}
      ${day === 25 ? '<div class="text-[9px] bg-coralRed/20 text-coralRed p-1 rounded font-semibold truncate">DB Migration Due</div>' : ''}
      ${day === 26 ? '<div class="text-[9px] bg-mint/30 text-primary p-1 rounded font-semibold truncate">Angular Signals</div>' : ''}
    `;

    cell.addEventListener('click', () => {
      playAudioFeedback('click');
      showToast(`Selected October ${day}, 2026`, 'calendar');
    });

    grid.appendChild(cell);
  }
}

// ============================================================
// 15. AI COPILOT DRAWER & NATURAL LANGUAGE PARSER
// ============================================================
// Everything in this section is a small rule-based demo (keyword matching
// and regex extraction) that simulates what a real assistant integration
// would feel like — it is explicitly labelled as such in the drawer header
// and welcome message, and does not call any model or backend.
function initCopilot() {
  const toggleFab = document.getElementById('ai-copilot-toggle');
  const headerTrigger = document.getElementById('header-copilot-trigger');
  const drawer = document.getElementById('ai-copilot-drawer');
  const closeBtn = document.getElementById('close-copilot-drawer-btn');
  const inputForm = document.getElementById('copilot-input-form');
  const inputField = document.getElementById('copilot-input-field');

  function openDrawer() {
    playAudioFeedback('click');
    lastFocusedBeforeOverlay = document.activeElement;
    state.copilotOpen = true;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    toggleFab.setAttribute('aria-expanded', 'true');
    inputField.focus();
  }

  function closeDrawer() {
    playAudioFeedback('click');
    state.copilotOpen = false;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    toggleFab.setAttribute('aria-expanded', 'false');
    if (lastFocusedBeforeOverlay && typeof lastFocusedBeforeOverlay.focus === 'function') {
      lastFocusedBeforeOverlay.focus();
    }
  }

  toggleFab.addEventListener('click', () => {
    if (state.copilotOpen) closeDrawer(); else openDrawer();
  });

  headerTrigger.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', closeDrawer);

  document.querySelectorAll('.copilot-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      playAudioFeedback('click');
      handleCopilotUserMessage(chip.getAttribute('data-chip-prompt'));
    });
  });

  document.getElementById('bento-open-chat-btn').addEventListener('click', openDrawer);
  document.getElementById('bento-ai-accept-action-btn').addEventListener('click', (e) => {
    playAudioFeedback('click');
    const taskId = e.currentTarget.dataset.taskId;
    const task = taskId && state.tasks.find(t => t.id === taskId);
    if (task) {
      state.pomodoro.boundTaskId = task.id;
      updateTaskBindingDropdown();
      switchView('pomodoro');
      startTimer();
      showToast(`Starting a focus session on "${task.title}".`, 'flame');
    }
  });

  inputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = inputField.value.trim();
    if (!text) return;
    inputField.value = '';
    playAudioFeedback('click');
    handleCopilotUserMessage(text);
  });
}

function handleCopilotUserMessage(text) {
  const stream = document.getElementById('copilot-chat-stream');

  const userMsgEl = document.createElement('div');
  userMsgEl.className = 'chat-message user flex flex-col gap-1 items-end';
  userMsgEl.innerHTML = `
    <div class="message-bubble user-bubble p-3 rounded-2xl rounded-tr-sm text-xs leading-relaxed max-w-[85%]">
      ${escapeHTML(text)}
    </div>
    <span class="text-[10px] text-muted font-mono mr-1">Just now</span>
  `;
  stream.appendChild(userMsgEl);
  stream.scrollTop = stream.scrollHeight;

  setTimeout(() => {
    processCopilotIntelligence(text, stream);
  }, 400);
}

function processCopilotIntelligence(text, stream) {
  const lower = text.toLowerCase();
  const copilotMsgEl = document.createElement('div');
  copilotMsgEl.className = 'chat-message copilot flex flex-col gap-1';

  if (lower.includes('add task') || lower.includes('schedule') || lower.includes('create task') || lower.includes('remind me')) {
    const parsed = parseNaturalLanguageTask(text);

    copilotMsgEl.innerHTML = `
      <div class="message-bubble copilot-bubble p-4 rounded-2xl rounded-tl-sm text-xs shadow-soft-sm flex flex-col gap-2.5">
        <div class="flex items-center gap-1.5 text-mint font-bold">
          <i data-lucide="check" class="w-3.5 h-3.5"></i>
          <span>Parsed task</span>
        </div>
        <div class="p-3 rounded-xl bg-surfaceInset border border-card shadow-soft-inset flex flex-col gap-1.5">
          <span class="font-bold text-primary">${escapeHTML(parsed.title)}</span>
          <div class="flex items-center gap-2 text-[10px] text-muted">
            <span class="priority-chip priority-${parsed.priority}">${parsed.priority}</span>
            <span>🍅 Est: ${parsed.pomodoros} poms</span>
            <span>📅 Due: ${parsed.dueDate}</span>
          </div>
        </div>
        <div class="flex items-center gap-2 mt-1">
          <button class="btn-primary py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center gap-1 btn-add-parsed-task">
            <i data-lucide="plus" class="w-3 h-3"></i>
            <span>Add to Kanban</span>
          </button>
        </div>
      </div>
    `;

    copilotMsgEl.querySelector('.btn-add-parsed-task').addEventListener('click', () => {
      playAudioFeedback('bell');
      state.tasks.push({
        id: `task-${Date.now()}`,
        title: parsed.title,
        description: 'Created via Copilot natural-language input',
        priority: parsed.priority,
        status: 'TODO',
        estPomodoros: parsed.pomodoros,
        completedPomodoros: 0,
        dueDate: parsed.dueDate,
        subtasks: []
      });
      renderKanban();
      renderBentoDashboard();
      renderAnalytics();
      updateTaskBindingDropdown();
      showToast(`Added "${parsed.title}" to Kanban.`, 'check-circle');
    });

  } else if (lower.includes('focus') || lower.includes('next') || lower.includes('what should i')) {
    const openTasks = state.tasks.filter(t => t.status !== 'DONE');
    const priorityRank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    const top = openTasks.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])[0];

    if (top) {
      const remaining = Math.max(0, (top.estPomodoros || 1) - (top.completedPomodoros || 0));
      copilotMsgEl.innerHTML = `
        <div class="message-bubble copilot-bubble p-4 rounded-2xl rounded-tl-sm text-xs shadow-soft-sm flex flex-col gap-2.5">
          <p class="leading-relaxed">
            Your highest-priority open task is
            <strong class="text-primary block mt-1">"${escapeHTML(top.title)}"</strong>
            ${remaining > 0 ? `${remaining} pomodoro${remaining === 1 ? '' : 's'} left${top.dueDate ? `, due ${top.dueDate}` : ''}.` : 'and it looks fully budgeted already.'}
          </p>
          <button class="btn-primary py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center gap-1 w-max btn-focus-now">
            <i data-lucide="play" class="w-3 h-3"></i>
            <span>Start a Focus Timer on This</span>
          </button>
        </div>
      `;
      copilotMsgEl.querySelector('.btn-focus-now').addEventListener('click', () => {
        playAudioFeedback('click');
        state.pomodoro.boundTaskId = top.id;
        updateTaskBindingDropdown();
        switchView('pomodoro');
        startTimer();
        showToast('Pomodoro session started.', 'flame');
      });
    } else {
      copilotMsgEl.innerHTML = `
        <div class="message-bubble copilot-bubble p-4 rounded-2xl rounded-tl-sm text-xs shadow-soft-sm">
          Your board is clear right now — nothing open to recommend.
        </div>
      `;
    }

  } else if (lower.includes('deconstruct') || lower.includes('subtask')) {
    copilotMsgEl.innerHTML = `
      <div class="message-bubble copilot-bubble p-4 rounded-2xl rounded-tl-sm text-xs shadow-soft-sm flex flex-col gap-2">
        <span class="font-bold">To break a task into subtasks:</span>
        <p class="text-muted leading-relaxed">Open any task's detail drawer from the Kanban board and use the "Auto-Split" button — it's a quick keyword-based split, not a full conversation here.</p>
      </div>
    `;

  } else {
    copilotMsgEl.innerHTML = `
      <div class="message-bubble copilot-bubble p-4 rounded-2xl rounded-tl-sm text-xs shadow-soft-sm">
        <p class="leading-relaxed">You've logged <strong>${state.pomodoro.completedToday} pomodoro${state.pomodoro.completedToday === 1 ? '' : 's'}</strong> today. Try one of the chips above, or ask what to focus on next.</p>
      </div>
    `;
  }

  stream.appendChild(copilotMsgEl);
  stream.scrollTop = stream.scrollHeight;
  if (window.lucide) window.lucide.createIcons();
}

function parseNaturalLanguageTask(text) {
  let title = text.replace(/add task|schedule|create task|remind me to/gi, '').trim();

  let priority = 'MEDIUM';
  if (/high priority|urgent|critical/i.test(text)) priority = 'HIGH';
  else if (/low priority|minor/i.test(text)) priority = 'LOW';

  let pomodoros = 2;
  const pomMatch = text.match(/(\d+)\s*(pomodoro|pomodoros|poms)/i);
  if (pomMatch) pomodoros = parseInt(pomMatch[1], 10);

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dueDate = tomorrow.toISOString().split('T')[0];

  title = title
    .replace(/\d+\s*(pomodoro|pomodoros|poms)/gi, '')
    .replace(/high priority|medium priority|low priority/gi, '')
    .replace(/tomorrow|today|at\s+\d+(am|pm)/gi, '')
    .trim();

  if (!title) title = 'Deep focus session';

  return { title, priority, pomodoros, dueDate };
}

// ============================================================
// 16. TASK MODAL (ADD & EDIT)
// ============================================================
function initTaskModal() {
  const modal = document.getElementById('task-modal');
  const closeBtn = document.getElementById('close-task-modal-btn');
  const cancelBtn = document.getElementById('cancel-task-modal-btn');
  const form = document.getElementById('task-form');

  [
    document.getElementById('header-add-task-btn'),
    document.getElementById('kanban-add-task-trigger')
  ].forEach(btn => {
    if (btn) btn.addEventListener('click', () => {
      playAudioFeedback('click');
      openTaskModal();
    });
  });

  document.querySelectorAll('.quick-add-col-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      playAudioFeedback('click');
      openTaskModal(null, btn.getAttribute('data-target-status'));
    });
  });

  closeBtn.addEventListener('click', closeTaskModal);
  cancelBtn.addEventListener('click', closeTaskModal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeTaskModal();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('task-id-input').value;
    const title = document.getElementById('task-title-input').value.trim();
    const description = document.getElementById('task-desc-input').value.trim();
    const priority = document.getElementById('task-priority-select').value;
    const status = document.getElementById('task-status-select').value;
    const estPomodoros = parseInt(document.getElementById('task-pomodoros-input').value, 10) || 1;
    const dueDate = document.getElementById('task-due-date-input').value;

    playAudioFeedback('bell');

    if (id) {
      const task = state.tasks.find(t => t.id === id);
      if (task) {
        task.title = title;
        task.description = description;
        task.priority = priority;
        task.status = status;
        task.estPomodoros = estPomodoros;
        task.dueDate = dueDate;
      }
      showToast('Task updated', 'check');
    } else {
      state.tasks.push({
        id: `task-${Date.now()}`,
        title,
        description,
        priority,
        status,
        estPomodoros,
        completedPomodoros: 0,
        dueDate,
        subtasks: []
      });
      showToast('Task created', 'plus');
    }

    closeTaskModal();
    renderKanban();
    renderBentoDashboard();
    renderAnalytics();
    updateTaskBindingDropdown();
  });
}

function openTaskModal(taskToEdit = null, prefillStatus = 'TODO') {
  const modal = document.getElementById('task-modal');
  const titleHeader = document.getElementById('task-modal-title');
  lastFocusedBeforeOverlay = document.activeElement;

  if (taskToEdit) {
    titleHeader.textContent = 'Edit Task';
    document.getElementById('task-id-input').value = taskToEdit.id;
    document.getElementById('task-title-input').value = taskToEdit.title;
    document.getElementById('task-desc-input').value = taskToEdit.description || '';
    document.getElementById('task-priority-select').value = taskToEdit.priority;
    document.getElementById('task-status-select').value = taskToEdit.status;
    document.getElementById('task-pomodoros-input').value = taskToEdit.estPomodoros || 1;
    document.getElementById('task-due-date-input').value = taskToEdit.dueDate || '';
  } else {
    titleHeader.textContent = 'Create New Task';
    document.getElementById('task-form').reset();
    document.getElementById('task-id-input').value = '';
    document.getElementById('task-status-select').value = prefillStatus;
    document.getElementById('task-pomodoros-input').value = 2;
  }

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.getElementById('task-title-input').focus();
}

function closeTaskModal() {
  const modal = document.getElementById('task-modal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  if (lastFocusedBeforeOverlay && typeof lastFocusedBeforeOverlay.focus === 'function') {
    lastFocusedBeforeOverlay.focus();
  }
}

// ============================================================
// 17. TOAST NOTIFICATION UTILITY
// ============================================================
function showToast(message, iconName = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <i data-lucide="${iconName}" class="w-4 h-4 text-celeste"></i>
    <span>${escapeHTML(message)}</span>
  `;
  container.appendChild(toast);
  if (window.lucide) window.lucide.createIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 200ms ease';
    setTimeout(() => toast.remove(), 200);
  }, 2600);
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, tag => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[tag] || tag));
}
