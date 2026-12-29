// Quiz Engine View: Mock Test Mode + Learning Mode, Adaptive Timer, Side-by-Side Passage, Animated Thinking Hints, Fair Results

import { api } from '../api.js';
import { ICONS, diffTag, esc, formatTime, launchConfetti, svgRing, toast } from '../ui.js';

export function renderQuiz(container, { quiz, onExit, onUserUpdate }) {
  const questions = quiz.questions || [];
  let idx = 0;
  const answers = {}; // qid -> string
  const flagged = new Set();
  const hintsOpen = new Set();
  const hintsRevealed = new Set();
  const learningChecked = {}; // qid -> feedback object
  let remainingSec = quiz.time_allocated_sec || 300;
  const startedAt = Date.now();
  let timerId = null;

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function startTimer() {
    stopTimer();
    if (quiz.mode !== 'mock') return;
    timerId = setInterval(() => {
      remainingSec--;
      const pill = container.querySelector('#timer-pill');
      const txt = container.querySelector('#timer-text');
      if (txt) txt.textContent = formatTime(remainingSec);
      if (pill && remainingSec <= 60) pill.classList.add('urgent');
      if (remainingSec <= 0) {
        stopTimer();
        toast('Time is up! Submitting your quiz now.', 'amber');
        handleSubmit();
      }
    }, 1000);
  }

  function renderHintBox(q) {
    const alreadyShown = hintsRevealed.has(q.id);
    const hintText = q.hint || 'Break down the core concept in this question step by step before answering.';
    return `
      <div class="hint-card" id="hint-box-${q.id}" style="${alreadyShown ? 'animation:none;' : ''}">
        <img src="/assets/pip_hint.jpg" alt="Pip thinking beside glowing lightbulb" class="mascot-img hint-mascot" />
        <div>
          <div class="fw-700 small text-amber mb-1 flex items-center gap-1">${ICONS.bulb} Thinking Nudge from Pip</div>
          <p class="small" style="line-height:1.6;" id="hint-text-${q.id}">
            ${alreadyShown ? esc(hintText) : `<span class="hint-typing-dot"></span><span class="hint-typing-dot"></span><span class="hint-typing-dot"></span>`}
          </p>
          <div class="xs text-muted mt-1">Tailored to this question — guides thinking without giving the answer.</div>
        </div>
      </div>
    `;
  }

  function animateHintText(q) {
    const el = container.querySelector(`#hint-text-${q.id}`);
    if (!el) return;
    const full = q.hint || 'Break down the core concept in this question step by step before answering.';
    hintsRevealed.add(q.id);
    setTimeout(() => {
      let i = 0;
      el.textContent = '';
      const iv = setInterval(() => {
        i += 3;
        const target = container.querySelector(`#hint-text-${q.id}`);
        if (!target) { clearInterval(iv); return; }
        target.textContent = full.slice(0, i);
        if (i >= full.length) clearInterval(iv);
      }, 16);
    }, 260);
  }

  function renderAnswerControl(q) {
    const currentVal = answers[q.id] || '';
    const locked = Boolean(learningChecked[q.id]);

    if (q.question_type === 'MCQ' && q.options?.length) {
      return `
        <div class="option-list">
          ${q.options.map((opt) => `
            <button type="button" class="option-btn ${currentVal === opt.label ? 'selected' : ''}"
              data-opt="${esc(opt.label)}" ${locked ? 'disabled' : ''}>
              <span class="option-key">${esc(opt.label)}</span>
              <span>${esc(opt.text)}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    if (q.question_type === 'True/False') {
      return `
        <div class="grid-2 mt-3" style="gap:12px;">
          ${['True', 'False'].map((choice) => `
            <button type="button" class="option-btn ${currentVal === choice ? 'selected' : ''}"
              data-opt="${choice}" ${locked ? 'disabled' : ''} style="justify-content:center;font-weight:700;">
              ${choice}
            </button>
          `).join('')}
        </div>
      `;
    }

    if (q.question_type === 'Fill in the Blank') {
      return `
        <div class="field mt-3">
          <label>Your Answer</label>
          <input id="q-input" class="input" type="text" value="${esc(currentVal)}" placeholder="Type the missing word or value…" ${locked ? 'disabled' : ''} />
        </div>
      `;
    }

    const isLong = q.question_type === 'Long Answer' || q.marks >= 5;
    const isNum = q.question_type === 'Numerical';
    return `
      <div class="field mt-3">
        <label>${isNum ? 'Show your steps &amp; final value (step marks awarded!)' : (isLong ? 'Write a structured response (logic &amp; key points rewarded!)' : 'Write a concise answer in your own words')}</label>
        <textarea id="q-input" class="textarea" style="min-height:${isLong ? '190px' : '115px'};"
          placeholder="${isNum ? 'Formula:\nSubstitution:\nFinal answer with units:' : (isLong ? '1. Core concept / definition\n2. Supporting points & reasoning\n3. Brief example or conclusion' : 'Explain your reasoning clearly—reasonable partial credit is awarded for understanding!')}"
          ${locked ? 'disabled' : ''}>${esc(currentVal)}</textarea>
        <div class="flex justify-between xs text-muted">
          <span id="word-counter">${currentVal.trim() ? currentVal.trim().split(/\s+/).length : 0} words</span>
          <span>Target: ${isLong ? '40–90' : (q.marks >= 3 ? '20–45' : '8–25')} words</span>
        </div>
      </div>
    `;
  }

  function renderQuestionBody(q) {
    const fb = learningChecked[q.id];
    const hasPassage = Boolean(q.passage_content);
    const cardInner = `
      <div class="card">
        <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="mono fw-700 text-primary">Q${esc(q.question_number)}</span>
            <span class="tag tag-neutral">${esc(q.question_type)}</span>
            ${diffTag(q.difficulty)}
            <span class="tag tag-amber mono">${q.marks} ${q.marks === 1 ? 'mark' : 'marks'}</span>
          </div>
          <div class="flex gap-1">
            <button type="button" class="btn btn-soft btn-sm" id="hint-btn">${ICONS.bulb} ${hintsOpen.has(q.id) ? 'Hide Hint' : 'Need a Hint?'}</button>
            <button type="button" class="btn ${flagged.has(q.id) ? 'btn-amber' : 'btn-ghost'} btn-sm" id="flag-btn">${ICONS.flag} ${flagged.has(q.id) ? 'Flagged' : 'Flag'}</button>
          </div>
        </div>

        ${q.section ? `<div class="xs text-muted fw-600 mb-1">${esc(q.section)}</div>` : ''}
        ${q.parent_stem ? `<div class="small text-soft mb-2" style="font-style:italic;background:var(--bg-subtle);padding:8px 12px;border-radius:9px;">${esc(q.parent_stem)}</div>` : ''}

        <h2 style="font-size:1.14rem;line-height:1.48;margin-top:6px;">${esc(q.question_text)}</h2>

        ${renderAnswerControl(q)}

        ${hintsOpen.has(q.id) ? renderHintBox(q) : ''}

        ${fb ? `
          <div class="card mt-3 ${fb.is_correct ? 'card-tint' : 'card-warm'}" style="padding:16px;">
            <div class="flex items-center justify-between flex-wrap gap-2 mb-1">
              <span class="tag ${fb.is_correct ? 'tag-green' : 'tag-amber'}">${esc(fb.verdict)}</span>
              <span class="mono fw-700">${fb.marks_awarded} / ${fb.max_marks} marks</span>
            </div>
            <p class="small mt-1">${esc(fb.feedback)}</p>
            ${fb.explanation ? `<p class="xs text-soft mt-2"><strong>Explanation:</strong> ${esc(fb.explanation)}</p>` : ''}
            ${fb.correct_answer ? `<p class="xs text-primary mt-1"><strong>Model Reference:</strong> ${esc(fb.correct_answer)}</p>` : ''}
            <div class="xs text-muted mt-1">Evaluated via ${esc(fb.grading_method)}</div>
          </div>
        ` : ''}

        <div class="flex items-center justify-between flex-wrap gap-2 mt-4" style="padding-top:16px;border-top:1px solid var(--border);">
          <button type="button" class="btn btn-secondary" id="prev-btn" ${idx === 0 ? 'disabled' : ''}>← Previous</button>
          <div class="flex gap-2">
            ${quiz.mode === 'learning' && !fb ? `<button type="button" class="btn btn-amber" id="check-one-btn">${ICONS.check} Check Answer</button>` : ''}
            ${idx < questions.length - 1
              ? `<button type="button" class="btn btn-primary" id="next-btn">Next →</button>`
              : `<button type="button" class="btn btn-primary" id="submit-btn">${ICONS.check} Finish &amp; View Results</button>`}
          </div>
        </div>
      </div>
    `;

    if (hasPassage) {
      return `
        <div class="quiz-split-passage">
          <div class="passage-sticky">
            <div class="xs fw-700 text-amber mb-2">${esc(q.passage_title || 'Reading Passage')}</div>
            <div class="passage-box">${esc(q.passage_content)}</div>
          </div>
          <div>${cardInner}</div>
        </div>
      `;
    }
    return cardInner;
  }

  function draw() {
    const q = questions[idx];
    const answeredCount = questions.filter((x) => String(answers[x.id] || '').trim().length > 0).length;
    const pctDone = Math.round(((idx + 1) / questions.length) * 100);

    container.innerHTML = `
      <div class="view-enter">
        <div class="quiz-header-bar flex-wrap">
          <div class="grow" style="min-width:200px;">
            <div class="flex items-center gap-2">
              <span class="tag ${quiz.mode === 'mock' ? 'tag-blue' : 'tag-teal'}">${quiz.mode === 'mock' ? 'Mock Test' : 'Learning Mode'}</span>
              <span class="fw-700 small">${esc(quiz.title)}</span>
            </div>
            <div class="progress-track mt-2"><div class="progress-fill" style="width:${pctDone}%"></div></div>
          </div>
          <div class="flex items-center gap-2">
            ${quiz.mode === 'mock' ? `
              <div class="timer-pill ${remainingSec <= 60 ? 'urgent' : ''}" id="timer-pill">${ICONS.clock} <span id="timer-text">${formatTime(remainingSec)}</span></div>
            ` : `<span class="tag tag-amber mono">${quiz.total_marks} Total Marks</span>`}
            <button type="button" class="btn btn-ghost btn-sm" id="exit-quiz-btn">Exit</button>
          </div>
        </div>

        <div class="quiz-shell">
          <div id="quiz-main">${renderQuestionBody(q)}</div>

          <aside class="card" style="position:sticky;top:84px;">
            <div class="flex justify-between items-center">
              <h3 class="small">Question Palette</h3>
              <span class="mono xs text-muted">${answeredCount}/${questions.length}</span>
            </div>
            <div class="q-palette">
              ${questions.map((item, i) => {
                const isAns = String(answers[item.id] || '').trim().length > 0;
                const cls = ['q-dot', i === idx ? 'current' : '', isAns ? 'answered' : '', flagged.has(item.id) ? 'flagged' : ''].join(' ');
                return `<button type="button" class="${cls}" data-jump="${i}">${esc(item.question_number)}</button>`;
              }).join('')}
            </div>
            <div class="flex flex-col gap-1 xs text-muted mt-3">
              <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--primary);margin-right:6px;"></span>Answered</div>
              <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--amber-soft);border:1px solid var(--amber);margin-right:6px;"></span>Flagged for review</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm mt-3" style="width:100%;" id="side-submit-btn">Submit Quiz</button>
          </aside>
        </div>
      </div>
    `;

    // Wire inputs
    container.querySelectorAll('[data-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        answers[q.id] = btn.dataset.opt;
        draw();
      });
    });

    const inputEl = container.querySelector('#q-input');
    if (inputEl) {
      inputEl.addEventListener('input', () => {
        answers[q.id] = inputEl.value;
        const wc = container.querySelector('#word-counter');
        if (wc) {
          const n = inputEl.value.trim() ? inputEl.value.trim().split(/\s+/).length : 0;
          wc.textContent = `${n} ${n === 1 ? 'word' : 'words'}`;
        }
      });
    }

    container.querySelector('#hint-btn').addEventListener('click', () => {
      if (hintsOpen.has(q.id)) {
        hintsOpen.delete(q.id);
        draw();
      } else {
        hintsOpen.add(q.id);
        draw();
        animateHintText(q);
      }
    });

    container.querySelector('#flag-btn').addEventListener('click', () => {
      if (flagged.has(q.id)) flagged.delete(q.id);
      else flagged.add(q.id);
      draw();
    });

    container.querySelector('#prev-btn')?.addEventListener('click', () => { if (idx > 0) { idx--; draw(); } });
    container.querySelector('#next-btn')?.addEventListener('click', () => { if (idx < questions.length - 1) { idx++; draw(); } });
    container.querySelector('#exit-quiz-btn').addEventListener('click', () => {
      if (confirm('Exit this quiz? Your progress will not be saved.')) {
        stopTimer();
        onExit();
      }
    });
    container.querySelectorAll('[data-jump]').forEach((b) => {
      b.addEventListener('click', () => { idx = Number(b.dataset.jump); draw(); });
    });

    container.querySelector('#check-one-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const val = String(answers[q.id] || '').trim();
      if (!val) return toast('Enter or select an answer first.', 'amber');
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span> Evaluating…`;
      try {
        learningChecked[q.id] = await api('/api/quiz/check-one', {
          method: 'POST',
          body: { question_id: q.id, student_answer: val },
        });
        draw();
      } catch (err) {
        toast(err.message, 'danger');
        btn.disabled = false;
        btn.innerHTML = `${ICONS.check} Check Answer`;
      }
    });

    container.querySelector('#submit-btn')?.addEventListener('click', handleSubmit);
    container.querySelector('#side-submit-btn')?.addEventListener('click', handleSubmit);
  }

  async function handleSubmit() {
    stopTimer();
    const takenSec = Math.max(5, Math.round((Date.now() - startedAt) / 1000));
    container.innerHTML = `<div class="card" style="text-align:center;padding:48px;"><span class="spinner" style="width:28px;height:28px;"></span><p class="fw-600 mt-3">Evaluating your answers fairly &amp; preparing your review…</p></div>`;
    try {
      const res = await api('/api/quiz/submit', {
        method: 'POST',
        body: {
          paper_id: quiz.paper_id || null,
          title: quiz.title,
          subject: quiz.subject,
          mode: quiz.mode,
          time_allocated_sec: quiz.time_allocated_sec,
          time_taken_sec: takenSec,
          responses: questions.map((q) => ({ question_id: q.id, student_answer: String(answers[q.id] || '') })),
        },
      });
      if (onUserUpdate && res.user) onUserUpdate(res.user);
      if (res.percentage >= 70) launchConfetti();
      if (res.new_badges?.length) {
        res.new_badges.forEach((b) => toast(`Badge unlocked: ${b.title}!`, 'amber'));
      }
      renderResults(res);
    } catch (err) {
      toast(err.message, 'danger');
      draw();
    }
  }

  function renderResults(res) {
    const missedIds = res.review.filter((r) => !r.is_correct).map((r) => r.question_id);
    container.innerHTML = `
      <div class="view-enter flex-col gap-4">
        <section class="welcome-banner">
          <div class="flex items-center gap-3 flex-wrap" style="z-index:1;">
            ${svgRing(res.percentage, 108, 9, res.percentage >= 70 ? 'var(--primary)' : 'var(--amber)', `${Math.round(res.percentage)}%`)}
            <div>
              <div class="flex items-center gap-2 flex-wrap mb-1">
                <span class="tag tag-teal mono">${res.marks_obtained} / ${res.total_marks} Marks</span>
                <span class="tag tag-amber mono">+${res.xp_earned} XP</span>
                <span class="tag tag-blue mono">${formatTime(res.time_taken_sec)} taken</span>
              </div>
              <h1>${esc(res.title)}</h1>
              <p class="text-soft mt-1">${esc(res.banner)}</p>
            </div>
          </div>
          <div class="flex gap-2 flex-wrap no-print" style="z-index:1;">
            <button class="btn btn-secondary btn-sm" id="print-report-btn">${ICONS.download} Print / PDF</button>
            ${missedIds.length ? `<button class="btn btn-amber btn-sm" id="retry-missed-btn">${ICONS.play} Retry ${missedIds.length} Missed</button>` : ''}
            <button class="btn btn-primary btn-sm" id="done-results-btn">Back to Desk</button>
          </div>
        </section>

        <section class="card">
          <h2 class="mb-3">Detailed Answer Review &amp; Marks Breakdown</h2>
          ${res.review.map((r) => `
            <div class="paper-q-row" style="border-left:4px solid ${r.is_correct ? 'var(--success)' : (r.percentage >= 40 ? 'var(--amber)' : 'var(--danger)')};">
              <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="mono fw-700 text-primary">Q${esc(r.question_number)}</span>
                  <span class="tag tag-neutral">${esc(r.question_type)}</span>
                  <span class="tag ${r.is_correct ? 'tag-green' : (r.percentage >= 40 ? 'tag-amber' : 'tag-terracotta')}">${esc(r.verdict)}</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="mono fw-700">${r.marks_awarded} / ${r.max_marks} marks</span>
                  <button class="btn btn-ghost btn-sm no-print" data-save-card="${r.question_id}">${ICONS.cards} Save Flashcard</button>
                </div>
              </div>
              <div class="fw-600 mb-2">${esc(r.question_text)}</div>
              <div class="small" style="background:var(--bg-subtle);padding:9px 12px;border-radius:9px;margin-bottom:8px;">
                <strong>Your answer:</strong> ${r.student_answer ? esc(r.student_answer) : '<em class="text-muted">Skipped</em>'}
              </div>
              <p class="small text-soft">${esc(r.feedback)}</p>
              ${r.matched_concepts?.length ? `<div class="flex gap-1 flex-wrap mt-2">${r.matched_concepts.map((c) => `<span class="tag tag-green">✓ ${esc(c)}</span>`).join('')}</div>` : ''}
              ${r.missing_concepts?.length ? `<div class="flex gap-1 flex-wrap mt-1">${r.missing_concepts.map((c) => `<span class="tag tag-amber">Add: ${esc(c)}</span>`).join('')}</div>` : ''}
              ${r.correct_answer ? `<div class="xs text-primary mt-2"><strong>Model answer:</strong> ${esc(r.correct_answer)}</div>` : ''}
              ${r.explanation ? `<div class="xs text-muted mt-1"><strong>Explanation:</strong> ${esc(r.explanation)}</div>` : ''}
            </div>
          `).join('')}
        </section>
      </div>
    `;

    container.querySelector('#print-report-btn').addEventListener('click', () => window.print());
    container.querySelector('#done-results-btn').addEventListener('click', onExit);
    container.querySelector('#retry-missed-btn')?.addEventListener('click', async () => {
      try {
        const retryQuiz = await api('/api/quiz/start', {
          method: 'POST',
          body: { question_ids: missedIds, mode: 'learning', title: `Retry: ${res.title}` },
        });
        renderQuiz(container, { quiz: retryQuiz, onExit, onUserUpdate });
      } catch (err) { toast(err.message, 'danger'); }
    });
    container.querySelectorAll('[data-save-card]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const r = res.review.find((x) => x.question_id === Number(btn.dataset.saveCard));
        if (!r) return;
        try {
          await api('/api/flashcards/cards', {
            method: 'POST',
            body: {
              deck_title: 'Saved From Quizzes',
              subject: r.subject || 'General',
              front: r.question_text,
              back: r.correct_answer || r.explanation || 'Review your notes for this concept.',
              hint: r.hint || '',
            },
          });
          btn.disabled = true;
          btn.textContent = 'Saved ✓';
          toast('Added to Flashcards → Saved From Quizzes!');
        } catch (err) { toast(err.message, 'danger'); }
      });
    });
  }

  draw();
  startTimer();

  return () => stopTimer();
}
