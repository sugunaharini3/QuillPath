// How QuillPath AI Works (Plain-English Overview + Lab Technical Metrics + Live Playground) & Settings View

import { api, downloadWithAuth } from '../api.js';
import { ICONS, esc, toast } from '../ui.js';

const PLAIN_MODEL_INFO = {
  block_structure: {
    shortTitle: 'Paper Layout Reader',
    role: 'Separates reading passages, instructions, questions, sub-questions, and MCQ options so nothing gets scrambled.',
    icon: ICONS.folder,
    tone: 'teal',
  },
  question_type: {
    shortTitle: 'Format Detector',
    role: 'Spots whether each question is MCQ, Short Answer, Long Answer, Fill in the Blank, True/False, or Numerical.',
    icon: ICONS.cards,
    tone: 'blue',
  },
  difficulty: {
    shortTitle: 'Difficulty Estimator',
    role: 'Reads command verbs (Define vs Derive), length, and marks to label questions Easy, Medium, or Hard.',
    icon: ICONS.target,
    tone: 'amber',
  },
  subject: {
    shortTitle: 'Subject Tagger',
    role: 'Automatically sorts uploaded papers into English, Science, Maths, Computer Science, or Social Studies.',
    icon: ICONS.book,
    tone: 'green',
  },
};

function renderConfusionMatrix(classes, matrix) {
  const maxVal = Math.max(1, ...matrix.flat());
  const shortLbl = (s) => (s.length > 9 ? s.slice(0, 8) + '…' : s);
  return `
    <div style="overflow-x:auto;">
      <table class="cm-table">
        <thead>
          <tr><th>Actual \\ Pred</th>${classes.map((c) => `<th title="${esc(c)}">${esc(shortLbl(c))}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${matrix.map((row, ri) => `
            <tr>
              <th style="text-align:right;padding-right:8px;" title="${esc(classes[ri])}">${esc(shortLbl(classes[ri]))}</th>
              ${row.map((val, ci) => {
                const ratio = val / maxVal;
                const bg = ri === ci
                  ? `rgba(14, 110, 96, ${Math.max(0.14, ratio * 0.85)})`
                  : (val > 0 ? `rgba(217, 126, 36, ${Math.max(0.12, ratio * 0.65)})` : 'var(--bg-subtle)');
                const fg = (ri === ci && ratio > 0.5) ? '#fff' : 'var(--text)';
                return `<td class="cm-cell" style="background:${bg};color:${fg};">${val}</td>`;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

export async function renderLab(container) {
  let data = await api('/api/lab/metrics');
  let activeModelKey = 'block_structure';
  let liveResult = null;
  let showTech = false;

  function draw() {
    const models = data.models || {};
    const m = models[activeModelKey] || Object.values(models)[0];
    const ds = data.datasets || {};
    const maxSubj = Math.max(1, ...Object.values(ds.subject_counts || { a: 1 }));

    container.innerHTML = `
      <div class="view-enter flex-col gap-4">
        <section class="welcome-banner" style="padding:22px 26px;">
          <div class="flex items-center gap-3">
            <div class="icon-tile blue" style="width:54px;height:54px;">${ICONS.brain}</div>
            <div>
              <h1>How QuillPath's AI Works</h1>
              <p class="small text-soft mt-1" style="max-width:650px;">
                Unlike apps that only send prompts to ChatGPT/Gemini, QuillPath includes <strong>4 real Machine Learning models trained by us</strong>. They run offline on your computer to read exam papers cleanly, tag difficulty and subject, and keep quizzes organized.
              </p>
            </div>
          </div>
          <button class="btn btn-secondary btn-sm" id="retrain-btn">${ICONS.flask} Retrain Models</button>
        </section>

        <section>
          <div class="xs fw-700 text-muted mb-2" style="text-transform:uppercase;letter-spacing:0.06em;">How Your Uploaded Paper Flows Through the AI</div>
          <div class="pipeline-flow">
            <div class="pipeline-step">
              <div class="pipeline-num">1</div>
              <div class="fw-700 small">Upload Anything</div>
              <p class="xs text-muted mt-1">PDF, Word, text, notes, or photo paper drops into our parser.</p>
            </div>
            <div class="pipeline-step">
              <div class="pipeline-num">2</div>
              <div class="fw-700 small">Layout Reader ML</div>
              <p class="xs text-muted mt-1">Keeps passages intact and attaches MCQ options to their own question.</p>
            </div>
            <div class="pipeline-step">
              <div class="pipeline-num">3</div>
              <div class="fw-700 small">3 Smart Taggers</div>
              <p class="xs text-muted mt-1">Predicts Subject, Question Format, and Easy/Medium/Hard difficulty.</p>
            </div>
            <div class="pipeline-step">
              <div class="pipeline-num">4</div>
              <div class="fw-700 small">Fair Quiz Engine</div>
              <p class="xs text-muted mt-1">Builds adaptive timers, unique hints, and fair partial-credit marks.</p>
            </div>
          </div>
        </section>

        <section class="grid-4">
          ${Object.entries(models).map(([key, mod]) => {
            const info = PLAIN_MODEL_INFO[key] || { shortTitle: mod.name, role: mod.description, icon: ICONS.flask, tone: 'teal' };
            const active = activeModelKey === key;
            return `
              <button type="button" class="card card-hover" data-mk="${key}"
                style="text-align:left;cursor:pointer;padding:18px;border-color:${active ? 'var(--primary)' : 'var(--border)'};background:${active ? 'var(--surface-tint)' : 'var(--surface)'};">
                <div class="flex items-center justify-between gap-2 mb-2">
                  <div class="icon-tile ${info.tone}" style="width:38px;height:38px;">${info.icon}</div>
                  <span class="mono fw-800 text-primary" style="font-size:1.15rem;">${(mod.test_accuracy * 100).toFixed(0)}%</span>
                </div>
                <div class="fw-700 small">${esc(info.shortTitle)}</div>
                <p class="xs text-muted mt-1" style="line-height:1.45;">${esc(info.role)}</p>
              </button>
            `;
          }).join('')}
        </section>

        <section class="card card-tint">
          <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
            <div>
              <h2>Try the AI Live</h2>
              <p class="small text-soft">Type any exam question (or click a sample) to see all 4 models analyze it instantly.</p>
            </div>
            <div class="flex gap-1 flex-wrap">
              <button type="button" class="btn btn-secondary btn-sm" data-sample="Derive Ohm's law qualitatively and analyze factors affecting resistivity. (5 marks)|5">Physics 5M</button>
              <button type="button" class="btn btn-secondary btn-sm" data-sample="Which organelle is known as the powerhouse of the cell? A) Ribosome B) Mitochondria C) Nucleus D) Golgi|1">Biology MCQ</button>
              <button type="button" class="btn btn-secondary btn-sm" data-sample="Explain the central theme of the passage using two lines from the text. (3 marks)|3">English 3M</button>
            </div>
          </div>
          <div class="field">
            <textarea id="lab-input" class="textarea" style="min-height:84px;" placeholder="Paste any school question here…">Derive Ohm's law qualitatively and analyze factors affecting resistivity of a conductor. (5 marks)</textarea>
          </div>
          <div class="flex justify-between items-center flex-wrap gap-2">
            <div class="flex gap-2 items-center">
              <label class="xs fw-700 text-muted">Marks hint:</label>
              <input id="lab-marks" class="input mono" type="number" min="0" max="20" value="5" style="width:76px;padding:6px 10px;" />
            </div>
            <button class="btn btn-primary btn-sm" id="lab-run-btn">${ICONS.spark} Analyze with All 4 Models</button>
          </div>
          ${liveResult ? renderLiveResult(liveResult) : ''}
        </section>

        <section class="card">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3>Technical Evaluation Report (For AI Lab Review)</h3>
              <p class="xs text-muted">${ds.questions_total || 0} labeled questions · ${ds.blocks_total || 0} exam paper blocks · Verified with leakage-free 5-fold <code>StratifiedGroupKFold</code></p>
            </div>
            <button class="btn btn-soft btn-sm" id="toggle-tech-btn">${showTech ? 'Hide Metrics &amp; Matrix' : 'Show Confusion Matrix &amp; Metrics'}</button>
          </div>

          ${showTech ? `
            <div class="grid-dash mt-4">
              <div>
                <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
                  <div>
                    <h3 class="small">${esc(m.name)}</h3>
                    <p class="xs text-muted">${esc(m.algorithm)}</p>
                  </div>
                  <span class="tag tag-amber mono">CV F1: ${(m.cv_f1_mean * 100).toFixed(1)}% ± ${(m.cv_f1_std * 100).toFixed(1)}%</span>
                </div>
                <div class="xs fw-700 text-muted mb-2">Hold-Out Confusion Matrix (${m.test_size} unseen samples)</div>
                ${renderConfusionMatrix(m.classes, m.confusion_matrix)}
              </div>
              <div>
                <h3 class="small mb-2">Per-Class Precision / Recall / F1</h3>
                <div style="overflow-x:auto;">
                  <table style="width:100%;border-collapse:collapse;font-size:0.82rem;">
                    <thead>
                      <tr style="border-bottom:1px solid var(--border);text-align:left;color:var(--text-muted);">
                        <th style="padding:6px 4px;">Class</th>
                        <th style="padding:6px 4px;">Prec</th>
                        <th style="padding:6px 4px;">Rec</th>
                        <th style="padding:6px 4px;">F1</th>
                        <th style="padding:6px 4px;">N</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${m.per_class.map((c) => `
                        <tr style="border-bottom:1px solid var(--border);" class="mono">
                          <td style="padding:6px 4px;font-family:var(--font-sans);font-weight:600;">${esc(c.label)}</td>
                          <td style="padding:6px 4px;">${(c.precision * 100).toFixed(0)}%</td>
                          <td style="padding:6px 4px;">${(c.recall * 100).toFixed(0)}%</td>
                          <td style="padding:6px 4px;font-weight:700;color:var(--primary);">${(c.f1 * 100).toFixed(0)}%</td>
                          <td style="padding:6px 4px;color:var(--text-muted);">${c.support}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>

                ${m.feature_importances?.length ? `
                  <h3 class="small mt-4 mb-2">Top Engineered Feature Importances</h3>
                  ${m.feature_importances.slice(0, 5).map((fi) => `
                    <div class="bar-row">
                      <span class="bar-label mono" style="font-size:0.74rem;">${esc(fi.feature)}</span>
                      <div class="bar-track"><div class="bar-fill amber" style="width:${Math.min(100, fi.importance * 360)}%"></div></div>
                      <span class="bar-val">${(fi.importance * 100).toFixed(1)}%</span>
                    </div>
                  `).join('')}
                ` : `
                  <h3 class="small mt-4 mb-2">Dataset Subject Balance</h3>
                  ${Object.entries(ds.subject_counts || {}).map(([subj, cnt]) => `
                    <div class="bar-row">
                      <span class="bar-label">${esc(subj)}</span>
                      <div class="bar-track"><div class="bar-fill" style="width:${Math.round((cnt / maxSubj) * 100)}%"></div></div>
                      <span class="bar-val">${cnt}</span>
                    </div>
                  `).join('')}
                `}
              </div>
            </div>
          ` : ''}
        </section>
      </div>
    `;

    container.querySelectorAll('[data-mk]').forEach((b) => b.addEventListener('click', () => {
      activeModelKey = b.dataset.mk;
      showTech = true;
      draw();
    }));

    container.querySelector('#toggle-tech-btn').addEventListener('click', () => { showTech = !showTech; draw(); });

    container.querySelectorAll('[data-sample]').forEach((b) => {
      b.addEventListener('click', () => {
        const [txt, mk] = b.dataset.sample.split('|');
        container.querySelector('#lab-input').value = txt;
        container.querySelector('#lab-marks').value = mk;
      });
    });

    container.querySelector('#retrain-btn').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span> Training…`;
      try {
        const res = await api('/api/lab/retrain', { method: 'POST' });
        data = res.metrics;
        toast('All 4 ML models retrained cleanly!');
        draw();
      } catch (err) {
        toast(err.message, 'danger');
        btn.disabled = false;
        btn.innerHTML = `${ICONS.flask} Retrain Models`;
      }
    });

    container.querySelector('#lab-run-btn').addEventListener('click', async () => {
      const text = container.querySelector('#lab-input').value.trim();
      const marks = Number(container.querySelector('#lab-marks').value) || 0;
      if (text.length < 3) return toast('Enter a question snippet first.', 'amber');
      try {
        liveResult = await api('/api/lab/predict', { method: 'POST', body: { text, marks } });
        draw();
      } catch (err) { toast(err.message, 'danger'); }
    });
  }

  function renderLiveResult(r) {
    const qc = r.question_classification;
    const lines = r.line_structure_predictions || [];
    return `
      <div class="grid-3 mt-3" style="gap:12px;">
        <div class="card" style="padding:14px;">
          <div class="xs text-muted fw-700">SUBJECT</div>
          <div class="fw-700 mt-1" style="font-size:1.08rem;">${esc(qc.subject)}</div>
          <div class="mono xs text-primary mb-2">${(qc.subject_confidence * 100).toFixed(0)}% sure</div>
          ${qc.probabilities.subject.slice(0, 3).map((p) => `<div class="xs flex justify-between"><span>${esc(p.label)}</span><span class="mono">${(p.probability * 100).toFixed(0)}%</span></div>`).join('')}
        </div>
        <div class="card" style="padding:14px;">
          <div class="xs text-muted fw-700">DIFFICULTY</div>
          <div class="fw-700 mt-1" style="font-size:1.08rem;">${esc(qc.difficulty)}</div>
          <div class="mono xs text-amber mb-2">${(qc.difficulty_confidence * 100).toFixed(0)}% sure</div>
          <div class="xs text-soft">Thinking level: <strong class="mono">${qc.features.bloom_score} / 4.0</strong></div>
          <div class="xs text-soft">Length: <strong class="mono">${qc.features.word_count} words</strong></div>
        </div>
        <div class="card" style="padding:14px;">
          <div class="xs text-muted fw-700">FORMAT</div>
          <div class="fw-700 mt-1" style="font-size:1.08rem;">${esc(qc.question_type)}</div>
          <div class="mono xs text-primary mb-2">${(qc.question_type_confidence * 100).toFixed(0)}% sure</div>
          ${qc.probabilities.question_type.slice(0, 3).map((p) => `<div class="xs flex justify-between"><span>${esc(p.label)}</span><span class="mono">${(p.probability * 100).toFixed(0)}%</span></div>`).join('')}
        </div>
      </div>
      ${lines.length ? `
        <div class="mt-3">
          <div class="xs fw-700 text-muted mb-1">Detected Line Type</div>
          ${lines.map((ln) => `
            <div class="flex items-center gap-2 small" style="padding:7px 10px;border-radius:9px;background:var(--surface);border:1px solid var(--border);margin-bottom:5px;">
              <span class="tag tag-teal mono">${esc(ln.label)}</span>
              <span class="mono xs text-muted">${(ln.confidence * 100).toFixed(0)}%</span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(ln.line)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;
  }

  draw();
}

// ---------- Settings View ----------

export async function renderSettings(container, { user, theme, onToggleTheme, onUserUpdate, onLogout }) {
  container.innerHTML = `
    <div class="view-enter flex-col gap-4" style="max-width:780px;">
      <div>
        <h1>Settings &amp; Integrations</h1>
        <p class="text-soft small">Personalize your board, switch themes, connect an optional Gemini API key, or export your revision log.</p>
      </div>

      <section class="card flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3>Appearance Theme</h3>
          <p class="xs text-muted">Currently using <strong>${theme === 'dark' ? 'Dark Pine' : 'Warm Ivory Light'}</strong> mode.</p>
        </div>
        <button class="btn btn-secondary btn-sm" id="set-theme-btn">
          ${theme === 'dark' ? `${ICONS.sun} Switch to Light` : `${ICONS.moon} Switch to Dark`}
        </button>
      </section>

      <section class="card">
        <h3 class="mb-3">Student Profile &amp; Study Goal</h3>
        <form id="profile-form">
          <div class="grid-2" style="gap:12px;">
            <div class="field"><label>Full Name</label><input id="sp-name" class="input" value="${esc(user.full_name)}" required /></div>
            <div class="field"><label>Daily Goal (minutes)</label><input id="sp-goal" class="input mono" type="number" min="5" max="180" value="${user.daily_goal_minutes}" /></div>
            <div class="field">
              <label>Education Board</label>
              <select id="sp-board" class="select">
                ${['CBSE', 'ICSE', 'State Board', 'IB', 'IGCSE', 'Other'].map((b) => `<option value="${b}" ${user.board === b ? 'selected' : ''}>${b}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>Grade / Class</label>
              <select id="sp-grade" class="select">
                ${['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Undergraduate'].map((g) => `<option value="${g}" ${user.grade === g ? 'selected' : ''}>${g}</option>`).join('')}
              </select>
            </div>
          </div>
          <button class="btn btn-primary btn-sm" type="submit">Save Profile</button>
        </form>
      </section>

      <section class="card card-tint">
        <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
          <h3>Gemini API Key (Optional)</h3>
          <span class="tag ${user.has_gemini_key ? 'tag-green' : 'tag-neutral'}">
            ${user.has_gemini_key ? `Connected (${esc(user.gemini_key_preview)})` : 'Local ML Mode Active'}
          </span>
        </div>
        <p class="small text-soft mb-3">
          QuillPath works offline using our 4 trained ML models. Adding a free Google Gemini key unlocks <strong>photo/scanned paper OCR</strong>, <strong>custom topic quiz generation</strong>, and <strong>AI rubric grading</strong>.
        </p>
        <form id="gemini-form" class="flex gap-2 flex-wrap">
          <input id="gk-input" class="input mono grow" type="password" placeholder="Paste AIza… Gemini API key" />
          <button class="btn btn-primary btn-sm" type="submit">Save Key</button>
          ${user.has_gemini_key ? `<button class="btn btn-danger-soft btn-sm" type="button" id="gk-clear">Remove</button>` : ''}
        </form>
      </section>

      <section class="card flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3>Export Study History &amp; Session</h3>
          <p class="xs text-muted">Download your full quiz attempt log as CSV or sign out safely.</p>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-secondary btn-sm" id="exp-csv-btn">${ICONS.download} Export Progress CSV</button>
          <button class="btn btn-danger-soft btn-sm" id="set-logout-btn">${ICONS.logout} Sign Out</button>
        </div>
      </section>
    </div>
  `;

  container.querySelector('#set-theme-btn').addEventListener('click', () => {
    onToggleTheme();
    renderSettings(container, { user, theme: document.documentElement.getAttribute('data-theme'), onToggleTheme, onUserUpdate, onLogout });
  });

  container.querySelector('#profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await api('/api/auth/settings', {
      method: 'PUT',
      body: {
        full_name: container.querySelector('#sp-name').value.trim(),
        daily_goal_minutes: Number(container.querySelector('#sp-goal').value),
        board: container.querySelector('#sp-board').value,
        grade: container.querySelector('#sp-grade').value,
      },
    });
    onUserUpdate(res.user);
    toast('Profile updated!');
  });

  container.querySelector('#gemini-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = container.querySelector('#gk-input').value.trim();
    if (!key) return toast('Paste your Gemini API key first.', 'amber');
    const res = await api('/api/auth/settings', { method: 'PUT', body: { gemini_api_key: key } });
    onUserUpdate(res.user);
    toast('Gemini API key saved!');
    renderSettings(container, { user: res.user, theme, onToggleTheme, onUserUpdate, onLogout });
  });

  container.querySelector('#gk-clear')?.addEventListener('click', async () => {
    const res = await api('/api/auth/settings', { method: 'PUT', body: { clear_gemini_key: true } });
    onUserUpdate(res.user);
    toast('Gemini key removed — running local ML mode.');
    renderSettings(container, { user: res.user, theme, onToggleTheme, onUserUpdate, onLogout });
  });

  container.querySelector('#exp-csv-btn').addEventListener('click', async () => {
    try {
      await downloadWithAuth('/api/export/attempts.csv', 'quillpath_progress.csv');
      toast('CSV progress log downloaded!');
    } catch (err) { toast(err.message, 'danger'); }
  });

  container.querySelector('#set-logout-btn').addEventListener('click', onLogout);
}
