// Library View (My Papers — Uploads, Drag-Drop, Paste, Structure Inspector) & Separate Practice Sets View

import { api, downloadWithAuth } from '../api.js';
import { ICONS, diffTag, esc, openModal, subjectAccent, toast } from '../ui.js';

function openQuizConfigModal(paper, onStartQuiz) {
  openModal(
    `Start Quiz: ${paper.title}`,
    `
      <p class="text-soft small mb-3">
        Customize difficulty, question type, selection rule, and mode. Passages, subdivisions, and MCQ options always stay grouped cleanly.
      </p>
      <div class="grid-2" style="gap:12px;">
        <div class="field">
          <label>Mode</label>
          <select id="qc-mode" class="select">
            <option value="mock">Mock Test (Exam Timer + Final Review)</option>
            <option value="learning">Learning Mode (Instant Feedback + Explanations)</option>
          </select>
        </div>
        <div class="field">
          <label>Difficulty Filter</label>
          <select id="qc-diff" class="select">
            <option value="all">All Difficulties</option>
            <option value="Easy">Easy Only</option>
            <option value="Medium">Medium Only</option>
            <option value="Hard">Hard Only</option>
          </select>
        </div>
        <div class="field">
          <label>Question Type</label>
          <select id="qc-type" class="select">
            <option value="all">All Types</option>
            <option value="MCQ">MCQ</option>
            <option value="Short Answer">Short Answer</option>
            <option value="Long Answer">Long Answer</option>
            <option value="Numerical">Numerical</option>
            <option value="Fill in the Blank">Fill in the Blank</option>
            <option value="True/False">True/False</option>
          </select>
        </div>
        <div class="field">
          <label>Question Selection</label>
          <select id="qc-sel" class="select">
            <option value="all">All in Order</option>
            <option value="odd">Odd-numbered Only</option>
            <option value="even">Even-numbered Only</option>
            <option value="high_marks">High Weightage (3+ Marks)</option>
            <option value="random">Shuffled Order</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label>Number of Questions (leave blank for all matching)</label>
        <input id="qc-count" class="input" type="number" min="1" max="50" placeholder="e.g., ${paper.question_count}" />
      </div>
      <div class="flex justify-between items-center mt-3">
        <span class="xs text-muted">${paper.question_count} questions · ${paper.total_marks} marks total</span>
        <button class="btn btn-primary" id="qc-go-btn">${ICONS.play} Launch Quiz</button>
      </div>
    `,
    {
      onMount: (body, close) => {
        body.querySelector('#qc-go-btn').addEventListener('click', async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          btn.innerHTML = `<span class="spinner"></span> Building quiz…`;
          try {
            const countVal = body.querySelector('#qc-count').value;
            const quiz = await api('/api/quiz/start', {
              method: 'POST',
              body: {
                paper_id: paper.id,
                mode: body.querySelector('#qc-mode').value,
                difficulty: body.querySelector('#qc-diff').value,
                question_type: body.querySelector('#qc-type').value,
                selection: body.querySelector('#qc-sel').value,
                count: countVal ? Number(countVal) : null,
                title: paper.title,
              },
            });
            close();
            onStartQuiz(quiz);
          } catch (err) {
            toast(err.message, 'danger');
            btn.disabled = false;
            btn.innerHTML = `${ICONS.play} Launch Quiz`;
          }
        });
      },
    }
  );
}

async function openPaperInspector(paperId, canEdit, onStartQuiz, onRefresh) {
  const detail = await api(`/api/papers/${paperId}`);
  const p = detail.paper;
  const passages = detail.passages || [];
  const questions = detail.questions || [];
  const passageMap = Object.fromEntries(passages.map((x) => [x.id, x]));

  const renderedIds = new Set();
  let html = `
    <div class="flex items-center gap-2 flex-wrap mb-3">
      <span class="tag tag-teal">${esc(p.subject)}</span>
      <span class="tag tag-blue">${esc(p.board)} · ${esc(p.grade)}</span>
      <span class="tag tag-neutral">${esc(p.doc_kind)}</span>
      ${diffTag(p.difficulty)}
      <span class="tag tag-amber mono">${p.total_marks} Marks · ~${p.estimated_minutes} min</span>
    </div>
    ${p.metadata?.parser_engine ? `<p class="xs text-muted mb-3">Parsed by: <strong>${esc(p.metadata.parser_engine)}</strong></p>` : ''}
  `;

  if (passages.length) {
    html += `<div class="mb-3"><span class="tag tag-green">${passages.length} intact reading ${passages.length === 1 ? 'passage' : 'passages'} detected &amp; linked to child questions</span></div>`;
  }

  for (const pa of passages) {
    const linked = questions.filter((q) => q.passage_id === pa.id);
    html += `
      <div class="mb-3">
        <div class="fw-700 small mb-2 text-amber">${esc(pa.title || 'Reading Passage')} ${pa.section ? `· ${esc(pa.section)}` : ''}</div>
        <div class="passage-box mb-2">${esc(pa.content)}</div>
        ${linked.map((q) => {
          renderedIds.add(q.id);
          return renderQuestionPreviewRow(q, canEdit);
        }).join('')}
      </div>
    `;
  }

  const standalone = questions.filter((q) => !renderedIds.has(q.id));
  if (standalone.length) {
    html += `<div class="fw-700 small mb-2 mt-3">${passages.length ? 'Standalone Questions' : 'Parsed Questions'}</div>`;
    html += standalone.map((q) => renderQuestionPreviewRow(q, canEdit)).join('');
  }

  html += `
    <div class="flex justify-between items-center flex-wrap gap-2 mt-4">
      <div class="flex gap-2">
        <button class="btn btn-secondary btn-sm" id="pi-export">${ICONS.download} Export JSON</button>
        <button class="btn btn-soft btn-sm" id="pi-share">${ICONS.share} Share Code</button>
      </div>
      <button class="btn btn-primary" id="pi-start">${ICONS.play} Start Quiz</button>
    </div>
  `;

  openModal(p.title, html, {
    width: 780,
    onMount: (body, close) => {
      body.querySelector('#pi-start').addEventListener('click', () => {
        close();
        openQuizConfigModal(p, onStartQuiz);
      });
      body.querySelector('#pi-export').addEventListener('click', async () => {
        try {
          await downloadWithAuth(`/api/export/paper/${p.id}.json`, `quillpath_paper_${p.id}.json`);
          toast('Paper JSON exported.');
        } catch (err) { toast(err.message, 'danger'); }
      });
      body.querySelector('#pi-share').addEventListener('click', async () => {
        try {
          const res = await api('/api/community/share-quiz', {
            method: 'POST',
            body: { title: p.title, paper_id: p.id, question_ids: questions.map((q) => q.id), mode: 'mock' },
          });
          if (navigator.clipboard) navigator.clipboard.writeText(res.share_code).catch(() => {});
          toast(`Share code copied: ${res.share_code} — paste it under Practice Sets!`, 'amber');
        } catch (err) { toast(err.message, 'danger'); }
      });
      body.querySelectorAll('[data-edit-q]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const qid = Number(btn.dataset.editQ);
          const q = questions.find((x) => x.id === qid);
          if (!q) return;
          openEditQuestionModal(q, async () => {
            close();
            if (onRefresh) onRefresh();
            openPaperInspector(paperId, canEdit, onStartQuiz, onRefresh);
          });
        });
      });
    },
  });
}

function renderQuestionPreviewRow(q, canEdit) {
  return `
    <div class="paper-q-row">
      <div class="flex items-center justify-between gap-2 flex-wrap mb-1">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="mono fw-700 small text-primary">Q${esc(q.question_number)}</span>
          <span class="tag tag-neutral">${esc(q.question_type)}</span>
          ${diffTag(q.difficulty)}
          <span class="tag tag-amber mono">${q.marks} ${q.marks === 1 ? 'mark' : 'marks'}</span>
        </div>
        ${canEdit ? `<button class="btn btn-ghost btn-sm" data-edit-q="${q.id}">${ICONS.edit} Edit</button>` : ''}
      </div>
      ${q.parent_stem ? `<div class="xs text-muted mb-1" style="font-style:italic;">${esc(q.parent_stem)}</div>` : ''}
      <div class="fw-600 small">${esc(q.question_text)}</div>
      ${q.options?.length ? `
        <div class="grid-2 mt-2" style="gap:6px;">
          ${q.options.map((o) => `<div class="xs" style="background:var(--bg-subtle);padding:5px 9px;border-radius:7px;"><strong>${esc(o.label)})</strong> ${esc(o.text)}</div>`).join('')}
        </div>
      ` : ''}
      ${q.hint ? `<div class="xs text-muted mt-2">Hint: ${esc(q.hint)}</div>` : ''}
    </div>
  `;
}

function openEditQuestionModal(q, onSaved) {
  openModal(
    `Edit Question Q${q.question_number}`,
    `
      <div class="field">
        <label>Question Text</label>
        <textarea id="eq-text" class="textarea" style="min-height:80px;">${esc(q.question_text)}</textarea>
      </div>
      <div class="grid-3" style="gap:10px;">
        <div class="field">
          <label>Type</label>
          <select id="eq-type" class="select">
            ${['MCQ', 'Short Answer', 'Long Answer', 'Numerical', 'Fill in the Blank', 'True/False']
              .map((t) => `<option value="${t}" ${q.question_type === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Marks</label>
          <input id="eq-marks" class="input" type="number" min="1" max="20" value="${q.marks}" />
        </div>
        <div class="field">
          <label>Difficulty</label>
          <select id="eq-diff" class="select">
            ${['Easy', 'Medium', 'Hard'].map((d) => `<option value="${d}" ${q.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="field">
        <label>Model Answer / Option Letter</label>
        <input id="eq-ans" class="input" value="${esc(q.correct_answer || '')}" placeholder="e.g., B or key concept answer" />
      </div>
      <div class="field">
        <label>Thinking Hint (anti-leak checked on save)</label>
        <input id="eq-hint" class="input" value="${esc(q.hint || '')}" />
      </div>
      <div class="flex justify-between mt-3">
        <button class="btn btn-secondary" id="eq-cancel">Cancel</button>
        <button class="btn btn-primary" id="eq-save">Save Changes</button>
      </div>
    `,
    {
      onMount: (body, close) => {
        body.querySelector('#eq-cancel').addEventListener('click', close);
        body.querySelector('#eq-save').addEventListener('click', async () => {
          try {
            await api(`/api/questions/${q.id}`, {
              method: 'PUT',
              body: {
                question_text: body.querySelector('#eq-text').value.trim(),
                question_type: body.querySelector('#eq-type').value,
                marks: Number(body.querySelector('#eq-marks').value),
                difficulty: body.querySelector('#eq-diff').value,
                correct_answer: body.querySelector('#eq-ans').value.trim(),
                hint: body.querySelector('#eq-hint').value.trim(),
              },
            });
            toast('Question updated.');
            close();
            if (onSaved) onSaved();
          } catch (err) { toast(err.message, 'danger'); }
        });
      },
    }
  );
}

function paperCardHtml(p, isUpload) {
  const acc = subjectAccent(p.subject);
  return `
    <article class="accent-card" style="--accent:${acc.color};">
      <div class="accent-card-strip"></div>
      <div class="accent-card-body">
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="tag ${acc.tag}">${esc(p.subject)}</span>
            ${diffTag(p.difficulty)}
          </div>
          <h3 style="margin-bottom:5px;">${esc(p.title)}</h3>
          <p class="xs text-muted">${esc(p.board)} · ${esc(p.grade)} · ${esc(p.doc_kind)}</p>
          <div class="flex flex-wrap gap-1 mt-2">
            <span class="tag tag-neutral mono">${p.question_count} Qs</span>
            <span class="tag tag-amber mono">${p.total_marks} Marks</span>
            <span class="tag tag-blue mono">~${p.estimated_minutes} min</span>
            ${p.passage_count > 0 ? `<span class="tag tag-green">${p.passage_count} Passage${p.passage_count > 1 ? 's' : ''}</span>` : ''}
          </div>
        </div>
        <div class="flex items-center justify-between gap-2" style="padding-top:12px;border-top:1px solid var(--border);">
          <div class="flex gap-1">
            <button class="btn btn-secondary btn-sm" data-inspect="${p.id}">Preview</button>
            ${isUpload ? `<button class="btn btn-ghost btn-sm text-danger" data-del="${p.id}" title="Delete paper">${ICONS.trash}</button>` : ''}
          </div>
          <button class="btn btn-primary btn-sm" data-quiz="${p.id}">${ICONS.play} Quiz</button>
        </div>
      </div>
    </article>
  `;
}

export async function renderLibrary(container, { onStartQuiz, user }) {
  let uploadTab = 'drop'; // 'drop' | 'paste'

  async function draw() {
    const data = await api('/api/papers?source=upload');
    const uploads = data.uploads || [];

    container.innerHTML = `
      <div class="view-enter flex-col gap-4">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1>My Uploaded Papers &amp; Syllabus</h1>
            <p class="text-soft small">Drop any question paper, syllabus, or study notes—passages, subdivisions, and MCQ options stay intact.</p>
          </div>
          <div class="pill-tabs">
            <button class="pill-tab ${uploadTab === 'drop' ? 'active' : ''}" data-utab="drop">File Upload</button>
            <button class="pill-tab ${uploadTab === 'paste' ? 'active' : ''}" data-utab="paste">Paste Text / Try Sample</button>
          </div>
        </div>

        <section class="card">
          ${uploadTab === 'drop' ? `
            <div class="dropzone" id="dropzone">
              <div class="dropzone-icon">${ICONS.upload}</div>
              <h3>Drag &amp; drop your file here, or click to browse</h3>
              <p class="small text-muted">Supports PDF, DOCX, TXT, Markdown, CSV, and PNG/JPG photos (with Gemini Vision key).</p>
              <input type="file" id="file-input" class="sr-only" accept=".pdf,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp" />
              <div class="flex gap-2 mt-2 flex-wrap justify-center">
                <select id="up-kind" class="select" style="width:170px;">
                  <option value="">Auto-detect type</option>
                  <option value="Question Paper">Question Paper</option>
                  <option value="Syllabus">Syllabus</option>
                  <option value="Study Notes">Study Notes</option>
                </select>
                <button type="button" class="btn btn-primary" id="browse-btn">${ICONS.upload} Choose File</button>
              </div>
              <div id="up-status" class="small text-primary mt-1"></div>
            </div>
          ` : `
            <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
              <h3 class="small">Paste a question paper, reading passage, or syllabus</h3>
              <button type="button" class="btn btn-soft btn-sm" id="load-sample-btn">Load Sample Comprehension Paper</button>
            </div>
            <div class="grid-2" style="gap:12px;">
              <div class="field">
                <label>Paper Title (optional — auto-detected)</label>
                <input id="pt-title" class="input" placeholder="e.g., Term 1 English Practice Paper" />
              </div>
              <div class="field">
                <label>Document Type</label>
                <select id="pt-kind" class="select">
                  <option value="">Auto-detect</option>
                  <option value="Question Paper">Question Paper</option>
                  <option value="Syllabus">Syllabus</option>
                  <option value="Study Notes">Study Notes</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label>Document Text</label>
              <textarea id="pt-text" class="textarea" style="min-height:175px;font-family:var(--font-mono);font-size:0.84rem;" placeholder="Paste passage, questions, MCQ options, or syllabus topics here…"></textarea>
            </div>
            <div class="flex justify-between items-center">
              <span class="xs text-muted">ML Block Classifier keeps passages &amp; options grouped automatically.</span>
              <button type="button" class="btn btn-primary" id="pt-submit">${ICONS.spark} Parse &amp; Save</button>
            </div>
          `}
        </section>

        <section>
          <div class="flex items-center justify-between mb-3">
            <h2>Saved Uploads (${uploads.length})</h2>
          </div>
          ${uploads.length ? `
            <div class="grid-3">
              ${uploads.map((p) => paperCardHtml(p, true)).join('')}
            </div>
          ` : `
            <div class="empty-state">
              <img src="/assets/pip_mascot.jpg" alt="Pip" class="mascot-img" style="width:68px;height:68px;margin:0 auto 10px;" />
              <p class="fw-700">Your personal library is ready.</p>
              <p class="small mt-1">Upload a question paper above—or click <strong>Paste Text → Load Sample Comprehension Paper</strong> to watch our parser keep a full passage + 4 linked sub-questions perfectly intact!</p>
            </div>
          `}
        </section>
      </div>
    `;

    container.querySelectorAll('[data-utab]').forEach((t) => {
      t.addEventListener('click', () => { uploadTab = t.dataset.utab; draw(); });
    });

    if (uploadTab === 'drop') {
      const dz = container.querySelector('#dropzone');
      const fi = container.querySelector('#file-input');
      const status = container.querySelector('#up-status');
      const browse = container.querySelector('#browse-btn');

      browse.addEventListener('click', (e) => { e.stopPropagation(); fi.click(); });
      dz.addEventListener('click', (e) => {
        if (e.target.id === 'up-kind' || e.target.tagName === 'OPTION') return;
        fi.click();
      });
      dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
      dz.addEventListener('drop', (e) => {
        e.preventDefault();
        dz.classList.remove('dragover');
        if (e.dataTransfer.files?.[0]) handleFileUpload(e.dataTransfer.files[0], status);
      });
      fi.addEventListener('change', () => {
        if (fi.files?.[0]) handleFileUpload(fi.files[0], status);
      });
    } else {
      container.querySelector('#load-sample-btn').addEventListener('click', () => {
        container.querySelector('#pt-title').value = 'English Mid-Term Reading Paper';
        container.querySelector('#pt-text').value = `CBSE Class 10 English Mid-Term Assessment
SECTION A - Reading Comprehension
Read the following passage carefully and answer the questions that follow:
When the old lighthouse keeper retired after forty winters on the cliff, the islanders wondered who would watch the fog rolling in across the bay. For generations, the rotating amber beam had guided fishing boats safely past the submerged reef.

Maya, a young marine engineer, proposed pairing the traditional Fresnel lens with solar-powered storage cells so the beacon would never falter during cyclonic blackouts. Skeptical elders eventually smiled when the first stormy night proved her design steadier than the diesel generator.

1. Answer the following questions based on the passage:
(a) What did the rotating amber beam protect fishing boats from? [1 mark]
A) Heavy monsoon clouds
B) The submerged reef
C) Cold winter currents
D) Harbor traffic
Answer: B
(b) Explain why Maya suggested adding solar-powered storage cells to the lighthouse. (2 marks)
Answer: So the beacon would keep shining reliably during cyclonic blackouts instead of relying on the diesel generator.
(c) True or False: The island elders immediately celebrated Maya's idea before testing it. (1 mark)
Answer: False
(d) Analyze how the passage contrasts tradition with modern engineering. (5 marks)
Answer: It respects the classic Fresnel lens and heritage while thoughtfully pairing it with clean solar storage to solve blackouts, showing progress strengthens tradition.`;
      });

      container.querySelector('#pt-submit').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const text = container.querySelector('#pt-text').value.trim();
        if (text.length < 15) return toast('Please paste at least a couple of lines.', 'amber');
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner"></span> Parsing hierarchy…`;
        try {
          const detail = await api('/api/papers/parse-text', {
            method: 'POST',
            body: {
              title: container.querySelector('#pt-title').value.trim(),
              doc_kind: container.querySelector('#pt-kind').value,
              text,
              board: user.board,
              grade: user.grade,
            },
          });
          toast(`Parsed ${detail.questions.length} questions & ${detail.passages.length} intact passages!`);
          await draw();
          openPaperInspector(detail.paper.id, true, onStartQuiz, draw);
        } catch (err) {
          toast(err.message, 'danger');
          btn.disabled = false;
          btn.innerHTML = `${ICONS.spark} Parse &amp; Save`;
        }
      });
    }

    async function handleFileUpload(file, statusEl) {
      statusEl.innerHTML = `<span class="spinner"></span> Reading &amp; classifying <strong>${esc(file.name)}</strong>…`;
      const fd = new FormData();
      fd.append('file', file);
      fd.append('doc_kind', container.querySelector('#up-kind')?.value || '');
      fd.append('board', user.board);
      fd.append('grade', user.grade);
      try {
        const detail = await api('/api/papers/upload', { method: 'POST', body: fd, isForm: true });
        toast(`Saved "${detail.paper.title}" — ${detail.questions.length} Qs, ${detail.passages.length} passages!`);
        await draw();
        openPaperInspector(detail.paper.id, true, onStartQuiz, draw);
      } catch (err) {
        statusEl.innerHTML = `<span class="text-danger">${esc(err.message)}</span>`;
        toast(err.message, 'danger');
      }
    }

    wireCardActions(container, uploads, true, onStartQuiz, draw);
  }

  await draw();
}

export async function renderPracticeSets(container, { onStartQuiz }) {
  const data = await api('/api/papers?source=builtin');
  const sets = data.builtin || [];
  let subjFilter = 'All';

  function draw() {
    const subjects = ['All', ...new Set(sets.map((s) => s.subject))];
    const shown = subjFilter === 'All' ? sets : sets.filter((s) => s.subject === subjFilter);

    container.innerHTML = `
      <div class="view-enter flex-col gap-4">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1>Curated Practice Sets</h1>
            <p class="text-soft small">Ready-to-revise exam sets kept completely separate from your personal uploads.</p>
          </div>
          <div class="pill-tabs">
            ${subjects.map((s) => `<button class="pill-tab ${subjFilter === s ? 'active' : ''}" data-sf="${esc(s)}">${esc(s)}</button>`).join('')}
          </div>
        </div>

        <div class="card card-tint flex items-center justify-between flex-wrap gap-3" style="padding:14px 18px;">
          <div>
            <div class="fw-700 small">Have a friend's shared quiz code?</div>
            <div class="xs text-muted">Enter a <code>QZ…</code> code to start the exact same quiz right away.</div>
          </div>
          <form id="join-quiz-form" class="flex gap-2">
            <input id="jq-code" class="input mono" style="width:155px;padding:7px 11px;" placeholder="QZ1A2B3C" />
            <button class="btn btn-primary btn-sm" type="submit">${ICONS.play} Open</button>
          </form>
        </div>

        <div class="grid-3">
          ${shown.map((p) => paperCardHtml(p, false)).join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-sf]').forEach((b) => {
      b.addEventListener('click', () => { subjFilter = b.dataset.sf; draw(); });
    });
    container.querySelector('#join-quiz-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = container.querySelector('#jq-code').value.trim();
      if (!code) return;
      try {
        const sq = await api(`/api/community/share-quiz/${encodeURIComponent(code)}`);
        const quiz = await api('/api/quiz/start', { method: 'POST', body: { question_ids: sq.question_ids, mode: sq.mode, title: sq.title } });
        toast(`Opened shared quiz from ${sq.created_by_name}!`);
        onStartQuiz(quiz);
      } catch (err) { toast(err.message, 'danger'); }
    });
    wireCardActions(container, shown, false, onStartQuiz, draw);
  }

  draw();
}

function wireCardActions(container, list, canEdit, onStartQuiz, onRefresh) {
  container.querySelectorAll('[data-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => openPaperInspector(Number(btn.dataset.inspect), canEdit, onStartQuiz, onRefresh));
  });
  container.querySelectorAll('[data-quiz]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = list.find((x) => x.id === Number(btn.dataset.quiz));
      if (p) openQuizConfigModal(p, onStartQuiz);
    });
  });
  container.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.del);
      if (!confirm('Delete this uploaded paper from your library?')) return;
      try {
        await api(`/api/papers/${id}`, { method: 'DELETE' });
        toast('Paper removed.');
        onRefresh();
      } catch (err) { toast(err.message, 'danger'); }
    });
  });
}
