// Auth View: Split-screen Student Registration (with Board Selection) & Login

import { api, setToken } from '../api.js';
import { ICONS, esc, toast } from '../ui.js';

export function renderAuth(container, { onSuccess, theme, onToggleTheme }) {
  let mode = 'login';

  function draw() {
    container.innerHTML = `
      <div class="auth-screen">
        <aside class="auth-hero">
          <div>
            <div class="brand-mark">
              <div class="brand-badge">${ICONS.feather}</div>
              <span>QuillPath</span>
            </div>
            <h1 style="margin-top:26px;font-size:clamp(1.85rem,3vw,2.5rem);max-width:440px;">
              Revision that actually reads your question papers right.
            </h1>
            <p class="text-soft mt-2" style="max-width:430px;font-size:1rem;line-height:1.62;">
              Upload exam papers, syllabi, or notes—reading passages, subdivisions, and MCQ options stay intact. Practice with fair marks, animated thinking hints, and trained ML models.
            </p>
            <img src="/assets/study_hero.jpg" alt="Calm sunlit study desk with notebook, revision cards, and Pip sparrow" class="auth-hero-art" />
          </div>
          <div class="auth-hero-highlights">
            <span class="tag tag-teal">Passage-Aware Parser</span>
            <span class="tag tag-amber">4 Trained ML Models</span>
            <span class="tag tag-blue">SM-2 Flashcards</span>
            <span class="tag tag-green">CBSE · ICSE · State · IB · IGCSE</span>
          </div>
        </aside>

        <main class="auth-panel">
          <button class="btn btn-secondary btn-icon auth-theme-btn" id="auth-theme-toggle" aria-label="Toggle theme">
            ${theme === 'dark' ? ICONS.sun : ICONS.moon}
          </button>

          <div class="auth-card view-enter">
            <div class="flex items-center gap-2">
              <img src="/assets/pip_mascot.jpg" alt="Pip study companion" class="mascot-img" style="width:52px;height:52px;" />
              <div>
                <h2 style="font-size:1.25rem;">${mode === 'login' ? 'Welcome back!' : 'Create your study desk'}</h2>
                <p class="text-muted small">${mode === 'login' ? 'Pick up right where your streak left off.' : 'Just the essentials to personalize your board.'}</p>
              </div>
            </div>

            <div class="auth-tabs" role="tablist">
              <button class="auth-tab ${mode === 'login' ? 'active' : ''}" data-mode="login" type="button">Sign In</button>
              <button class="auth-tab ${mode === 'register' ? 'active' : ''}" data-mode="register" type="button">Student Sign Up</button>
            </div>

            <form id="auth-form">
              ${mode === 'register' ? `
                <div class="field">
                  <label for="f-name">Full Name</label>
                  <input id="f-name" class="input" type="text" placeholder="e.g., Arjun Deshmukh" required minlength="2" />
                </div>
                <div class="grid-2" style="gap:12px;">
                  <div class="field">
                    <label for="f-board">Education Board</label>
                    <select id="f-board" class="select" required>
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="State Board">State Board</option>
                      <option value="IB">IB</option>
                      <option value="IGCSE">IGCSE</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="f-grade">Class / Grade</label>
                    <select id="f-grade" class="select" required>
                      <option value="Class 6">Class 6</option>
                      <option value="Class 7">Class 7</option>
                      <option value="Class 8">Class 8</option>
                      <option value="Class 9">Class 9</option>
                      <option value="Class 10" selected>Class 10</option>
                      <option value="Class 11">Class 11</option>
                      <option value="Class 12">Class 12</option>
                      <option value="Undergraduate">Undergraduate</option>
                    </select>
                  </div>
                </div>
              ` : ''}

              <div class="field">
                <label for="f-email">Email Address</label>
                <input id="f-email" class="input" type="email" placeholder="you@school.edu" required />
              </div>

              <div class="field">
                <label for="f-pass">Password</label>
                <input id="f-pass" class="input" type="password" placeholder="At least 5 characters" required minlength="5" />
              </div>

              ${mode === 'register' ? `
                <div class="field">
                  <label for="f-goal">Daily Study Goal</label>
                  <select id="f-goal" class="select">
                    <option value="10">10 minutes · Light warm-up</option>
                    <option value="20" selected>20 minutes · Steady progress</option>
                    <option value="30">30 minutes · Exam focus</option>
                  </select>
                </div>
              ` : ''}

              <div id="auth-error" class="small text-danger mb-2" style="min-height:18px;"></div>

              <button type="submit" class="btn btn-primary btn-lg" style="width:100%;" id="auth-submit-btn">
                ${mode === 'login' ? 'Sign In to QuillPath' : 'Create Student Account'}
              </button>
            </form>

            <div style="display:flex;align-items:center;gap:10px;margin:18px 0 14px;color:var(--text-muted);font-size:0.78rem;">
              <span style="flex:1;height:1px;background:var(--border);"></span>
              <span>OR EXPLORE INSTANTLY</span>
              <span style="flex:1;height:1px;background:var(--border);"></span>
            </div>

            <button type="button" class="btn btn-soft" style="width:100%;" id="demo-login-btn">
              ${ICONS.play} Try Demo Student (Meera · Class 10 CBSE)
            </button>
          </div>
        </main>
      </div>
    `;

    container.querySelector('#auth-theme-toggle').addEventListener('click', () => {
      onToggleTheme();
    });

    container.querySelectorAll('.auth-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        mode = tab.dataset.mode;
        draw();
      });
    });

    container.querySelector('#demo-login-btn').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span> Opening demo desk…`;
      try {
        const res = await api('/api/auth/demo', { method: 'POST' });
        setToken(res.token);
        toast('Welcome in! Exploring as Meera Krishnan (CBSE Class 10).');
        onSuccess(res.user);
      } catch (err) {
        toast(err.message, 'danger');
        btn.disabled = false;
        btn.innerHTML = `${ICONS.play} Try Demo Student (Meera · Class 10 CBSE)`;
      }
    });

    container.querySelector('#auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = container.querySelector('#auth-error');
      const btn = container.querySelector('#auth-submit-btn');
      errBox.textContent = '';
      btn.disabled = true;
      try {
        let res;
        if (mode === 'login') {
          res = await api('/api/auth/login', {
            method: 'POST',
            body: {
              email: container.querySelector('#f-email').value.trim(),
              password: container.querySelector('#f-pass').value,
            },
          });
        } else {
          res = await api('/api/auth/register', {
            method: 'POST',
            body: {
              full_name: container.querySelector('#f-name').value.trim(),
              board: container.querySelector('#f-board').value,
              grade: container.querySelector('#f-grade').value,
              daily_goal_minutes: Number(container.querySelector('#f-goal').value),
              email: container.querySelector('#f-email').value.trim(),
              password: container.querySelector('#f-pass').value,
            },
          });
        }
        setToken(res.token);
        toast(mode === 'register' ? `Welcome to QuillPath, ${res.user.full_name.split(' ')[0]}!` : `Welcome back, ${res.user.full_name.split(' ')[0]}!`);
        onSuccess(res.user);
      } catch (err) {
        errBox.textContent = err.message;
        btn.disabled = false;
      }
    });
  }

  draw();
}
