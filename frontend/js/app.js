// QuillPath SPA Router, Theme Manager & Application Shell

import { api, getToken, setToken } from './api.js';
import { ICONS, esc, toast } from './ui.js';
import { renderAuth } from './views/auth.js';
import { renderDashboard } from './views/dashboard.js';
import { renderLibrary, renderPracticeSets } from './views/library.js';
import { renderQuiz } from './views/quiz.js';
import { renderAssistant } from './views/assistant.js';
import { renderFlashcards, renderMaterials } from './views/study.js';
import { renderLab, renderSettings } from './views/lab_settings.js';

const NAV_ITEMS = [
  { group: 'Revise', id: 'home', label: 'Home Desk', icon: ICONS.home },
  { group: 'Revise', id: 'library', label: 'My Papers', icon: ICONS.folder },
  { group: 'Revise', id: 'practice', label: 'Practice Sets', icon: ICONS.book },
  { group: 'Revise', id: 'assistant', label: 'Ask Pip', icon: ICONS.spark, badge: 'AI' },
  { group: 'Grow', id: 'flashcards', label: 'Flashcards', icon: ICONS.cards },
  { group: 'Grow', id: 'materials', label: 'Study Guide', icon: ICONS.compass },
  { group: 'System', id: 'lab', label: 'AI & ML Lab', icon: ICONS.brain, badge: '4' },
  { group: 'System', id: 'settings', label: 'Settings', icon: ICONS.settings },
];

const VIEW_TITLES = {
  home: 'Home Desk',
  library: 'My Uploaded Papers',
  practice: 'Curated Practice Sets',
  assistant: 'Ask Pip — Study Assistant',
  flashcards: 'Recall Flashcards',
  materials: 'Study Guide',
  lab: 'How QuillPath AI Works (ML Lab)',
  settings: 'Settings',
  quiz: 'Active Revision Quiz',
};

const appRoot = document.getElementById('app');

let currentUser = null;
let currentRoute = 'home';
let activeQuiz = null;
let cleanupCurrentView = null;
let sidebarOpen = false;
let theme = localStorage.getItem('qp_theme') || 'light';

function applyTheme(next) {
  theme = next === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('qp_theme', theme);
}

function toggleTheme() {
  applyTheme(theme === 'dark' ? 'light' : 'dark');
  if (currentUser) {
    api('/api/auth/settings', { method: 'PUT', body: { theme } }).catch(() => {});
    drawShell();
  } else {
    renderAuth(appRoot, { onSuccess: onAuthenticated, theme, onToggleTheme: toggleTheme });
  }
}

function onAuthenticated(user) {
  currentUser = user;
  if (user.theme && !localStorage.getItem('qp_theme')) applyTheme(user.theme);
  currentRoute = 'home';
  activeQuiz = null;
  drawShell();
}

function logout() {
  if (cleanupCurrentView) { cleanupCurrentView(); cleanupCurrentView = null; }
  setToken('');
  currentUser = null;
  activeQuiz = null;
  renderAuth(appRoot, { onSuccess: onAuthenticated, theme, onToggleTheme: toggleTheme });
  toast('Signed out safely. See you next session!');
}

function updateUser(fresh) {
  if (!fresh) return;
  currentUser = fresh;
  const xpEl = document.getElementById('top-xp');
  const stEl = document.getElementById('top-streak');
  if (xpEl) xpEl.textContent = `${fresh.xp} XP`;
  if (stEl) stEl.textContent = `${fresh.streak_days}d`;
}

function navigate(route) {
  if (cleanupCurrentView) { cleanupCurrentView(); cleanupCurrentView = null; }
  currentRoute = route;
  sidebarOpen = false;
  if (route !== 'quiz') activeQuiz = null;
  drawShell();
}

function startQuiz(quizPayload) {
  if (cleanupCurrentView) { cleanupCurrentView(); cleanupCurrentView = null; }
  activeQuiz = quizPayload;
  currentRoute = 'quiz';
  drawShell();
}

async function drawShell() {
  const groups = ['Revise', 'Grow', 'System'];
  const navHtml = groups.map((g) => `
    <div class="nav-section-label">${g}</div>
    ${NAV_ITEMS.filter((i) => i.group === g).map((item) => `
      <button type="button" class="nav-item ${currentRoute === item.id ? 'active' : ''}" data-route="${item.id}">
        ${item.icon}
        <span>${esc(item.label)}</span>
        ${item.badge ? `<span class="nav-badge">${item.badge}</span>` : ''}
      </button>
    `).join('')}
  `).join('');

  const initial = (currentUser.full_name || 'S').trim()[0].toUpperCase();

  appRoot.innerHTML = `
    <div class="shell">
      <div class="sidebar-scrim ${sidebarOpen ? 'open' : ''}" id="sidebar-scrim"></div>
      <aside class="sidebar ${sidebarOpen ? 'open' : ''}" id="sidebar">
        <div class="sidebar-brand">
          <div class="brand-mark">
            <div class="brand-badge">${ICONS.feather}</div>
            <span>QuillPath</span>
          </div>
        </div>
        <nav class="nav-scroll" aria-label="Main navigation">${navHtml}</nav>
        <div class="sidebar-footer">
          <div class="user-mini-card">
            <div class="avatar-circle" style="background:${esc(currentUser.avatar_color || '#0F6B5E')};">${esc(initial)}</div>
            <div style="min-width:0;flex:1;">
              <div class="fw-700 small" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(currentUser.full_name)}</div>
              <div class="xs text-muted">${esc(currentUser.board)} · ${esc(currentUser.grade)}</div>
            </div>
          </div>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="topbar-left">
            <button type="button" class="btn btn-ghost btn-icon mobile-menu-btn" id="menu-toggle" aria-label="Open menu">${ICONS.menu}</button>
            <div class="topbar-title">${esc(VIEW_TITLES[currentRoute] || 'QuillPath')}</div>
          </div>
          <div class="topbar-right">
            <div class="stat-chip streak" title="Current study streak">${ICONS.flame} <span id="top-streak">${currentUser.streak_days}d</span></div>
            <div class="stat-chip xp hide-sm" title="Total revision XP"><span id="top-xp">${currentUser.xp} XP</span></div>
            <button type="button" class="btn btn-secondary btn-icon" id="theme-btn" aria-label="Toggle light or dark theme" title="Toggle theme">
              ${theme === 'dark' ? ICONS.sun : ICONS.moon}
            </button>
          </div>
        </header>

        <main class="page-content" id="view-root"></main>
      </div>
    </div>
  `;

  appRoot.querySelectorAll('[data-route]').forEach((b) => {
    b.addEventListener('click', () => navigate(b.dataset.route));
  });
  appRoot.querySelector('#theme-btn').addEventListener('click', toggleTheme);
  appRoot.querySelector('#menu-toggle').addEventListener('click', () => {
    sidebarOpen = !sidebarOpen;
    appRoot.querySelector('#sidebar').classList.toggle('open', sidebarOpen);
    appRoot.querySelector('#sidebar-scrim').classList.toggle('open', sidebarOpen);
  });
  appRoot.querySelector('#sidebar-scrim').addEventListener('click', () => {
    sidebarOpen = false;
    appRoot.querySelector('#sidebar').classList.remove('open');
    appRoot.querySelector('#sidebar-scrim').classList.remove('open');
  });

  const viewRoot = appRoot.querySelector('#view-root');
  try {
    if (currentRoute === 'home') {
      await renderDashboard(viewRoot, { navigate, onUserUpdate: updateUser });
    } else if (currentRoute === 'library') {
      await renderLibrary(viewRoot, { onStartQuiz: startQuiz, user: currentUser });
    } else if (currentRoute === 'practice') {
      await renderPracticeSets(viewRoot, { onStartQuiz: startQuiz });
    } else if (currentRoute === 'assistant') {
      await renderAssistant(viewRoot, { onStartQuiz: startQuiz });
    } else if (currentRoute === 'flashcards') {
      cleanupCurrentView = await renderFlashcards(viewRoot);
    } else if (currentRoute === 'materials') {
      await renderMaterials(viewRoot);
    } else if (currentRoute === 'lab') {
      await renderLab(viewRoot);
    } else if (currentRoute === 'settings') {
      await renderSettings(viewRoot, { user: currentUser, theme, onToggleTheme: toggleTheme, onUserUpdate: updateUser, onLogout: logout });
    } else if (currentRoute === 'quiz' && activeQuiz) {
      cleanupCurrentView = renderQuiz(viewRoot, { quiz: activeQuiz, onExit: () => navigate('home'), onUserUpdate: updateUser });
    } else {
      navigate('home');
    }
  } catch (err) {
    viewRoot.innerHTML = `<div class="card"><p class="text-danger fw-600">Could not load view: ${esc(err.message)}</p><button class="btn btn-secondary btn-sm mt-2" id="retry-view">Retry</button></div>`;
    viewRoot.querySelector('#retry-view')?.addEventListener('click', () => drawShell());
  }
}

window.addEventListener('qp:unauthorized', () => {
  if (currentUser) logout();
});

async function bootstrap() {
  applyTheme(theme);
  const token = getToken();
  if (!token) {
    renderAuth(appRoot, { onSuccess: onAuthenticated, theme, onToggleTheme: toggleTheme });
    return;
  }
  try {
    const res = await api('/api/auth/me');
    currentUser = res.user;
    if (!localStorage.getItem('qp_theme') && currentUser.theme) applyTheme(currentUser.theme);
    drawShell();
  } catch {
    setToken('');
    renderAuth(appRoot, { onSuccess: onAuthenticated, theme, onToggleTheme: toggleTheme });
  }
}

bootstrap();
