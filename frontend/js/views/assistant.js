// Ask Pip — Conversational AI Study Assistant & Uploaded Paper Scanner

import { api } from '../api.js';
import { ICONS, diffTag, esc, formatInlineMd, toast } from '../ui.js';

export async function renderAssistant(container, { onStartQuiz }) {
  const [hist, papersData] = await Promise.all([
    api('/api/assistant/history'),
    api('/api/papers?source=all'),
  ]);
  const messages = hist.messages || [];
  const allPapers = [...(papersData.uploads || []), ...(papersData.builtin || [])];
  let selectedPaperId = '';

  function renderActionCard(action, msgIdx) {
    if (!action || !action.type) return '';
    if (action.type === 'suggestions' && action.items?.length) {
      return `
        <div class="flex flex-wrap gap-1 mt-2">
          ${action.items.map((item) => `
            <button type="button" class="btn btn-secondary btn-sm" data-quick="${esc(item)}">${esc(item)}</button>
          `).join('')}
        </div>
      `;
    }
    if (action.type === 'launch_quiz' && action.question_ids?.length) {
      return `
        <div class="card card-tint mt-2" style="padding:14px 16px;">
          <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
            <div>
              <div class="fw-700 small">${esc(action.quiz_title || 'Custom Quiz')}</div>
              <div class="xs text-muted">${action.question_ids.length} questions · ${action.total_marks} marks · ${action.source_type === 'upload' ? 'From your uploads' : 'From Practice Sets'}</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-launch="${msgIdx}">${ICONS.play} Start Quiz</button>
          </div>
          ${action.filters?.length ? `<div class="flex flex-wrap gap-1 mb-2">${action.filters.map((f) => `<span class="tag tag-teal">${esc(f)}</span>`).join('')}</div>` : ''}
          ${(action.preview || []).slice(0, 5).map((q) => `
            <div class="xs" style="padding:6px 8px;border-radius:7px;background:var(--surface);border:1px solid var(--border);margin-top:5px;">
              <strong class="mono text-primary">Q${esc(q.question_number)}</strong>
              <span class="tag tag-neutral" style="margin:0 4px;">${esc(q.question_type)}</span>
              ${diffTag(q.difficulty)}
              <span style="margin-left:4px;">${esc(q.question_text)}</span>
            </div>
          `).join('')}
          ${action.question_ids.length > 5 ? `<div class="xs text-muted mt-1">+ ${action.question_ids.length - 5} more matched questions ready inside the quiz</div>` : ''}
        </div>
      `;
    }
    return '';
  }

  function draw() {
    container.innerHTML = `
      <div class="view-enter flex-col gap-3">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div class="flex items-center gap-2">
            <img src="/assets/pip_mascot.jpg" alt="Pip assistant" class="mascot-img" style="width:46px;height:46px;" />
            <div>
              <h1 style="font-size:1.5rem;">Ask Pip — Study Assistant</h1>
              <p class="small text-soft">Ask for odd-numbered, easy, 5-mark, MCQ, or topic quizzes across your papers.</p>
            </div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <select id="asst-paper" class="select" style="width:230px;padding:8px 11px;font-size:0.84rem;">
              <option value="">Scan all my papers automatically</option>
              ${allPapers.map((p) => `<option value="${p.id}" ${String(p.id) === selectedPaperId ? 'selected' : ''}>${p.source_type === 'upload' ? '[Upload] ' : '[Set] '}${esc(p.title)}</option>`).join('')}
            </select>
            ${messages.length ? `<button class="btn btn-ghost btn-sm" id="clear-chat-btn">Clear</button>` : ''}
          </div>
        </div>

        <div class="chat-layout">
          <div class="chat-messages" id="chat-feed">
            ${!messages.length ? `
              <div style="text-align:center;margin:auto;max-width:480px;padding:24px;">
                <img src="/assets/pip_hint.jpg" alt="Pip ready to help" class="mascot-img" style="width:86px;height:86px;margin:0 auto 12px;" />
                <h3>What should we practice right now?</h3>
                <p class="small text-soft mt-1 mb-3">I scan your real uploaded papers (preserving passages, subdivisions &amp; options) and build exact quizzes on demand.</p>
                <div class="flex flex-wrap gap-2 justify-center">
                  ${[
                    'Give me all the easy questions',
                    'I want all odd-numbered questions',
                    'Generate a 10-question Science quiz',
                    'Show me MCQ questions',
                    'Give me 5-mark long answer questions',
                  ].map((s) => `<button type="button" class="btn btn-secondary btn-sm" data-quick="${esc(s)}">${esc(s)}</button>`).join('')}
                </div>
              </div>
            ` : messages.map((m, idx) => `
              <div class="chat-bubble ${m.role}">
                <div>${formatInlineMd(m.content)}</div>
                ${m.role === 'assistant' ? renderActionCard(m.action, idx) : ''}
              </div>
            `).join('')}
          </div>

          <form class="chat-composer" id="chat-form">
            <input id="chat-input" class="input" type="text" placeholder="e.g., Give me all odd-numbered questions from my English paper…" autocomplete="off" />
            <button type="submit" class="btn btn-primary" id="chat-send-btn">${ICONS.send} Send</button>
          </form>
        </div>
      </div>
    `;

    const feed = container.querySelector('#chat-feed');
    feed.scrollTop = feed.scrollHeight;

    container.querySelector('#asst-paper').addEventListener('change', (e) => {
      selectedPaperId = e.target.value;
    });

    container.querySelector('#clear-chat-btn')?.addEventListener('click', async () => {
      await api('/api/assistant/history', { method: 'DELETE' });
      messages.length = 0;
      draw();
    });

    container.querySelectorAll('[data-quick]').forEach((b) => {
      b.addEventListener('click', () => sendMessage(b.dataset.quick));
    });

    container.querySelectorAll('[data-launch]').forEach((b) => {
      b.addEventListener('click', async () => {
        const msg = messages[Number(b.dataset.launch)];
        const act = msg?.action;
        if (!act?.question_ids?.length) return;
        b.disabled = true;
        b.innerHTML = `<span class="spinner"></span> Starting…`;
        try {
          const quiz = await api('/api/quiz/start', {
            method: 'POST',
            body: {
              question_ids: act.question_ids,
              mode: act.mode || 'mock',
              title: act.quiz_title || 'Assistant Quiz',
            },
          });
          onStartQuiz(quiz);
        } catch (err) {
          toast(err.message, 'danger');
          b.disabled = false;
          b.innerHTML = `${ICONS.play} Start Quiz`;
        }
      });
    });

    container.querySelector('#chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = container.querySelector('#chat-input');
      const val = inp.value.trim();
      if (!val) return;
      inp.value = '';
      sendMessage(val);
    });
  }

  async function sendMessage(text) {
    messages.push({ role: 'user', content: text, action: {} });
    draw();
    const feed = container.querySelector('#chat-feed');
    const typing = document.createElement('div');
    typing.className = 'chat-bubble assistant';
    typing.innerHTML = `<span class="hint-typing-dot"></span><span class="hint-typing-dot"></span><span class="hint-typing-dot"></span> <span class="xs text-muted">Scanning papers…</span>`;
    feed.appendChild(typing);
    feed.scrollTop = feed.scrollHeight;

    try {
      const res = await api('/api/assistant/chat', {
        method: 'POST',
        body: { message: text, paper_id: selectedPaperId ? Number(selectedPaperId) : null },
      });
      messages.push({ role: 'assistant', content: res.reply, action: res.action || {} });
      draw();
    } catch (err) {
      typing.remove();
      toast(err.message, 'danger');
    }
  }

  draw();
}
