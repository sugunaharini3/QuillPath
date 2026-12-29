// Dashboard / Home View — Warm, vibrant academic hub with icon KPIs, XP progress bar, charts & quick actions

import { api } from '../api.js';
import { ICONS, esc, subjectAccent, svgRing } from '../ui.js';

export async function renderDashboard(container, { navigate, onUserUpdate }) {
  container.innerHTML = `<div class="flex items-center gap-2 text-muted"><span class="spinner"></span> Loading your study desk…</div>`;
  const data = await api('/api/dashboard');
  if (onUserUpdate) onUserUpdate(data.user);

  const s = data.stats;
  const firstName = data.user.full_name.split(' ')[0];
  const goalPct = Math.min(100, Math.round((s.today_minutes / Math.max(s.daily_goal_minutes, 1)) * 100));
  const lvlPct = Math.min(100, Math.round(((150 - s.xp_to_next) / 150) * 100));
  const maxWeekXp = Math.max(40, ...data.weekly_activity.map((d) => d.xp));

  container.innerHTML = `
    <div class="view-enter flex-col gap-4">
      <section class="welcome-banner">
        <div class="welcome-mascot-wrap">
          <img src="/assets/pip_mascot.jpg" alt="Pip study companion" class="mascot-img welcome-mascot" />
          <div>
            <div class="flex items-center gap-2 flex-wrap mb-2">
              <span class="tag tag-teal">${esc(data.user.board)} · ${esc(data.user.grade)}</span>
              <span class="tag tag-amber">Level ${s.level}</span>
            </div>
            <h1>Hello, ${esc(firstName)}! Ready for a focused win?</h1>
            <p class="text-soft mt-1" style="max-width:540px;">${esc(data.motivation)}</p>
            <div class="flex items-center gap-2 mt-3" style="max-width:340px;">
              <div class="progress-track"><div class="progress-fill" style="width:${lvlPct}%"></div></div>
              <span class="mono xs text-muted" style="white-space:nowrap;">${s.xp_to_next} XP to Lv ${s.level + 1}</span>
            </div>
          </div>
        </div>
        <div class="goal-ring-wrap">
          ${svgRing(goalPct, 72, 7, goalPct >= 100 ? 'var(--success)' : 'var(--primary)', `${goalPct}%`)}
          <div>
            <div class="fw-700 small">Daily Goal</div>
            <div class="mono xs text-muted">${s.today_minutes} / ${s.daily_goal_minutes} min</div>
            <div class="xs fw-700 mt-1 ${goalPct >= 100 ? 'text-success' : 'text-primary'}">${goalPct >= 100 ? 'Goal reached!' : 'Keep going'}</div>
          </div>
        </div>
      </section>

      <section class="grid-4">
        <div class="kpi-card">
          <div>
            <span class="kpi-label">Active Streak</span>
            <div class="kpi-value text-amber">${s.streak_days}d</div>
            <span class="xs text-muted">Best: ${s.longest_streak} days</span>
          </div>
          <div class="icon-tile amber">${ICONS.flame}</div>
        </div>
        <div class="kpi-card">
          <div>
            <span class="kpi-label">Avg Accuracy</span>
            <div class="kpi-value text-primary">${s.avg_accuracy}%</div>
            <span class="xs text-muted">${s.total_attempts} quiz attempts</span>
          </div>
          <div class="icon-tile teal">${ICONS.target}</div>
        </div>
        <div class="kpi-card">
          <div>
            <span class="kpi-label">My Papers</span>
            <div class="kpi-value">${s.uploads_count}</div>
            <span class="xs text-muted">${s.builtin_count} practice sets ready</span>
          </div>
          <div class="icon-tile blue">${ICONS.folder}</div>
        </div>
        <div class="kpi-card">
          <div>
            <span class="kpi-label">Cards Due</span>
            <div class="kpi-value">${s.due_flashcards}</div>
            <span class="xs text-muted">Ready for recall</span>
          </div>
          <div class="icon-tile green">${ICONS.cards}</div>
        </div>
      </section>

      <section class="grid-4">
        <button class="action-tile" data-nav="library">
          <div class="icon-tile teal">${ICONS.upload}</div>
          <div><div class="fw-700 small">Upload Paper</div><div class="xs text-muted">PDF, DOCX, TXT, Image</div></div>
        </button>
        <button class="action-tile" data-nav="assistant">
          <div class="icon-tile amber">${ICONS.spark}</div>
          <div><div class="fw-700 small">Ask Pip</div><div class="xs text-muted">Custom quiz in 1 click</div></div>
        </button>
        <button class="action-tile" data-nav="flashcards">
          <div class="icon-tile green">${ICONS.cards}</div>
          <div><div class="fw-700 small">Flip Flashcards</div><div class="xs text-muted">3D spaced repetition</div></div>
        </button>
        <button class="action-tile" data-nav="lab">
          <div class="icon-tile blue">${ICONS.brain}</div>
          <div><div class="fw-700 small">AI &amp; ML Lab</div><div class="xs text-muted">See how our 4 models think</div></div>
        </button>
      </section>

      <section class="grid-dash">
        <div class="card">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h3>Weekly Revision Activity</h3>
              <p class="xs text-muted">XP earned across the last 7 days</p>
            </div>
            <span class="tag tag-teal mono">${s.xp} Total XP</span>
          </div>
          <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px;height:168px;padding:18px 8px 4px;background:var(--bg-subtle);border-radius:var(--r-md);border:1px solid var(--border);">
            ${data.weekly_activity.map((d) => {
              const h = Math.max(10, Math.round((d.xp / maxWeekXp) * 108));
              const active = d.xp > 0;
              return `
                <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;">
                  <span class="mono xs fw-700 ${active ? 'text-primary' : 'text-muted'}">${active ? d.xp : ''}</span>
                  <div style="width:100%;max-width:44px;height:${h}px;border-radius:10px 10px 4px 4px;background:${active ? 'linear-gradient(180deg, #2AA892 0%, var(--primary) 100%)' : 'var(--surface)'};border:1px solid ${active ? 'transparent' : 'var(--border)'};transition:height 0.4s ease;" title="${d.day}: ${d.xp} XP, ${d.questions} questions"></div>
                  <span class="xs fw-700 text-soft">${esc(d.day)}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="flex items-center justify-between mb-1">
            <h3>Subject Mastery</h3>
            <span class="xs text-muted">Target 80%+</span>
          </div>
          <p class="xs text-muted mb-3">Focus first on subjects below 75%</p>
          ${data.subject_mastery.length ? data.subject_mastery.map((m) => `
            <div class="bar-row">
              <span class="bar-label">${esc(m.subject)}</span>
              <div class="bar-track"><div class="bar-fill ${m.accuracy < 75 ? 'amber' : ''}" style="width:${m.accuracy}%"></div></div>
              <span class="bar-val">${m.accuracy}%</span>
            </div>
          `).join('') : `<div class="empty-state" style="padding:20px;"><p class="small">Finish your first quiz to unlock mastery bars.</p></div>`}

          <h3 class="mt-4 mb-2">Earned Badges</h3>
          <div class="flex flex-wrap gap-1">
            ${data.badges.length ? data.badges.map((b) => `
              <span class="tag tag-amber" title="${esc(b.badge_desc)}">★ ${esc(b.badge_title)}</span>
            `).join('') : `<span class="xs text-muted">Complete a quiz or upload a paper to unlock badges.</span>`}
          </div>
        </div>
      </section>

      <section class="card">
        <div class="flex items-center justify-between mb-3 flex-wrap gap-2">
          <h3>Recent Quiz Attempts</h3>
          <button class="btn btn-soft btn-sm" data-nav="practice">${ICONS.play} Start a Quiz</button>
        </div>
        ${data.recent_attempts.length ? `
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.89rem;">
              <thead>
                <tr style="border-bottom:1.5px solid var(--border);text-align:left;color:var(--text-muted);font-size:0.76rem;text-transform:uppercase;letter-spacing:0.04em;">
                  <th style="padding:10px;">Quiz</th>
                  <th style="padding:10px;">Subject</th>
                  <th style="padding:10px;">Mode</th>
                  <th style="padding:10px;">Marks</th>
                  <th style="padding:10px;">Score</th>
                  <th style="padding:10px;">XP</th>
                </tr>
              </thead>
              <tbody>
                ${data.recent_attempts.map((a) => {
                  const acc = subjectAccent(a.subject);
                  return `
                  <tr style="border-bottom:1px solid var(--border);">
                    <td style="padding:12px 10px;font-weight:700;">${esc(a.title)}</td>
                    <td style="padding:12px 10px;"><span class="tag ${acc.tag}">${esc(a.subject)}</span></td>
                    <td style="padding:12px 10px;"><span class="tag ${a.mode === 'mock' ? 'tag-blue' : 'tag-teal'}">${a.mode === 'mock' ? 'Mock Test' : 'Learning'}</span></td>
                    <td style="padding:12px 10px;" class="mono">${a.marks_obtained} / ${a.total_marks}</td>
                    <td style="padding:12px 10px;" class="mono fw-700 ${a.percentage >= 75 ? 'text-success' : 'text-amber'}">${a.percentage}%</td>
                    <td style="padding:12px 10px;" class="mono fw-700 text-primary">+${a.xp_earned}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="empty-state">
            <img src="/assets/pip_mascot.jpg" alt="Pip" class="mascot-img" style="width:68px;height:68px;margin:0 auto 10px;" />
            <p class="fw-700">No quizzes taken yet.</p>
            <p class="small mt-1 mb-3">Jump into a curated practice set or upload your own exam paper.</p>
            <button class="btn btn-primary btn-sm" data-nav="practice">${ICONS.play} Open Practice Sets</button>
          </div>
        `}
      </section>
    </div>
  `;

  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
}
