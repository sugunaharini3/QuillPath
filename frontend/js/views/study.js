// Flashcards (Redesigned Overflow-Proof 3D Flip Studio + SM-2) & Study Guide (Learning Materials)

import { api } from '../api.js';
import { ICONS, esc, openModal, renderRichMd, subjectAccent, toast } from '../ui.js';

export async function renderFlashcards(container) {
  let decks = (await api('/api/flashcards/decks')).decks || [];
  let activeDeck = null;
  let cards = [];
  let cardIdx = 0;
  let flipped = false;
  let reviewedThisSession = 0;

  async function refreshDecks() {
    decks = (await api('/api/flashcards/decks')).decks || [];
    draw();
  }

  async function openDeck(deckId) {
    const res = await api(`/api/flashcards/decks/${deckId}/cards`);
    activeDeck = res.deck;
    cards = res.cards || [];
    cardIdx = 0;
    flipped = false;
    reviewedThisSession = 0;
    draw();
  }

  function shuffleCards() {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    cardIdx = 0;
    flipped = false;
    toast('Deck shuffled!');
    draw();
  }

  async function rateCurrent(q) {
    const card = cards[cardIdx];
    if (!card) return;
    try {
      const res = await api(`/api/flashcards/cards/${card.id}/review`, { method: 'POST', body: { quality: q } });
      reviewedThisSession++;
      card.interval_days = res.interval_days;
      card.ease_factor = res.ease_factor;
      toast(`Next review in ${res.interval_days < 0.1 ? '15 min' : res.interval_days + ' day(s)'} · +5 XP`);
      cardIdx = (cardIdx + 1) % cards.length;
      flipped = false;
      draw();
    } catch (err) { toast(err.message, 'danger'); }
  }

  // Keyboard shortcuts for effortless flashcard studying!
  function onKey(e) {
    if (!activeDeck || !cards.length) return;
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.code === 'Space') {
      e.preventDefault();
      flipped = !flipped;
      const el = container.querySelector('#fc-card');
      if (el) el.classList.toggle('flipped', flipped);
    } else if (e.key === 'ArrowRight') {
      cardIdx = (cardIdx + 1) % cards.length; flipped = false; draw();
    } else if (e.key === 'ArrowLeft') {
      cardIdx = (cardIdx - 1 + cards.length) % cards.length; flipped = false; draw();
    } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
      rateCurrent(Number(e.key));
    }
  }
  window.addEventListener('keydown', onKey);

  function draw() {
    if (activeDeck) {
      const card = cards[cardIdx];
      const acc = subjectAccent(activeDeck.subject);
      const pct = cards.length ? Math.round(((cardIdx + 1) / cards.length) * 100) : 0;
      const isCustomDeck = !activeDeck.is_builtin;

      container.innerHTML = `
        <div class="view-enter fc-studio">
          <div class="fc-topbar">
            <div class="flex items-center gap-2">
              <button class="btn btn-secondary btn-sm" id="fc-back">← Decks</button>
              <div>
                <div class="fw-700 small">${esc(activeDeck.title)}</div>
                <div class="xs text-muted">${esc(activeDeck.subject)} · ${reviewedThisSession} reviewed this session</div>
              </div>
            </div>
            <div class="flex items-center gap-1 flex-wrap">
              ${cards.length > 1 ? `<button class="btn btn-ghost btn-sm" id="fc-shuffle" title="Shuffle cards">${ICONS.shuffle} Shuffle</button>` : ''}
              <button class="btn btn-soft btn-sm" id="fc-add-card">${ICONS.plus} Add Card</button>
              ${isCustomDeck && card ? `<button class="btn btn-ghost btn-sm text-danger" id="fc-del-card" title="Delete this card">${ICONS.trash}</button>` : ''}
            </div>
          </div>

          ${!cards.length ? `
            <div class="empty-state">
              <img src="/assets/pip_mascot.jpg" alt="Pip" class="mascot-img" style="width:74px;height:74px;margin:0 auto 12px;" />
              <h3 class="mb-1">This deck has no cards yet</h3>
              <p class="small text-muted mb-3">Click <strong>Add Card</strong> to create your first recall card, or save missed questions right from your quiz reviews.</p>
              <button class="btn btn-primary btn-sm" id="fc-add-empty">${ICONS.plus} Add First Card</button>
            </div>
          ` : `
            <div>
              <div class="flex justify-between items-center xs text-muted mb-1">
                <span class="fw-700">Card ${cardIdx + 1} of ${cards.length}</span>
                <span class="mono">${pct}% through deck</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>

            <div class="flashcard-stage">
              <div class="flashcard-inner ${flipped ? 'flipped' : ''}" id="fc-card" role="button" tabindex="0" aria-label="Flip flashcard">
                <div class="flashcard-face flashcard-face-front">
                  <span class="tag ${acc.tag}">QUESTION / TERM</span>
                  <div class="fc-prompt-text">${esc(card.front)}</div>
                  ${card.hint ? `<div class="fc-hint-pill">Hint: ${esc(card.hint)}</div>` : ''}
                  <div class="xs text-muted mt-2">Click card or press <span class="kbd">Space</span> to reveal answer</div>
                </div>
                <div class="flashcard-face flashcard-back">
                  <span class="tag tag-green">ANSWER</span>
                  <div class="fc-answer-text">${esc(card.back)}</div>
                  <div class="xs text-muted mono mt-2">Ease ${Number(card.ease_factor || 2.5).toFixed(2)} · Next interval ${card.interval_days < 0.1 ? 'Now' : card.interval_days + 'd'}</div>
                </div>
              </div>
            </div>

            <div class="fc-controls-row">
              <button class="btn btn-secondary btn-sm" id="fc-prev" ${cards.length <= 1 ? 'disabled' : ''}>← Prev</button>
              <button class="btn btn-primary" id="fc-flip-btn">${ICONS.flip} ${flipped ? 'Show Prompt' : 'Flip Card'}</button>
              <button class="btn btn-secondary btn-sm" id="fc-next" ${cards.length <= 1 ? 'disabled' : ''}>Next →</button>
            </div>

            <div class="card" style="padding:16px 18px;">
              <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
                <span class="xs fw-700 text-soft">HOW WELL DID YOU KNOW THIS? (SM-2 Schedules Your Next Review)</span>
                <span class="xs text-muted">Keys: <span class="kbd">Space</span> flip · <span class="kbd">1–4</span> rate · <span class="kbd">←</span> <span class="kbd">→</span></span>
              </div>
              <div class="fc-rating-grid">
                <button class="fc-rate-btn again" data-rate="1">Again<span>1 · 15 min</span></button>
                <button class="fc-rate-btn hard" data-rate="2">Hard<span>2 · Shorter</span></button>
                <button class="fc-rate-btn good" data-rate="3">Good<span>3 · Normal</span></button>
                <button class="fc-rate-btn easy" data-rate="4">Easy<span>4 · Longer</span></button>
              </div>
            </div>
          `}
        </div>
      `;

      container.querySelector('#fc-back').addEventListener('click', () => { activeDeck = null; refreshDecks(); });
      container.querySelector('#fc-shuffle')?.addEventListener('click', shuffleCards);
      container.querySelector('#fc-prev')?.addEventListener('click', () => { cardIdx = (cardIdx - 1 + cards.length) % cards.length; flipped = false; draw(); });
      container.querySelector('#fc-next')?.addEventListener('click', () => { cardIdx = (cardIdx + 1) % cards.length; flipped = false; draw(); });
      const toggleFlip = () => {
        flipped = !flipped;
        container.querySelector('#fc-card')?.classList.toggle('flipped', flipped);
        const btn = container.querySelector('#fc-flip-btn');
        if (btn) btn.innerHTML = `${ICONS.flip} ${flipped ? 'Show Prompt' : 'Flip Card'}`;
      };
      container.querySelector('#fc-card')?.addEventListener('click', toggleFlip);
      container.querySelector('#fc-flip-btn')?.addEventListener('click', toggleFlip);

      const openAddCard = () => {
        openModal('Add Flashcard', `
          <div class="field"><label>Front (Question / Term)</label><input id="nc-f" class="input" placeholder="e.g., What is Ohm's Law?" required /></div>
          <div class="field"><label>Back (Answer / Explanation)</label><textarea id="nc-b" class="textarea" style="min-height:100px;" placeholder="V = I × R (Voltage equals current times resistance)." required></textarea></div>
          <div class="field"><label>Thinking Hint (optional)</label><input id="nc-h" class="input" placeholder="Short clue without spoiling the answer" /></div>
          <div class="flex justify-between mt-3"><button class="btn btn-secondary" id="nc-x">Cancel</button><button class="btn btn-primary" id="nc-s">Save Card</button></div>
        `, {
          onMount: (b, close) => {
            b.querySelector('#nc-x').addEventListener('click', close);
            b.querySelector('#nc-s').addEventListener('click', async () => {
              const front = b.querySelector('#nc-f').value.trim();
              const back = b.querySelector('#nc-b').value.trim();
              if (!front || !back) return toast('Please fill in both sides.', 'amber');
              await api('/api/flashcards/cards', { method: 'POST', body: { deck_id: activeDeck.id, front, back, hint: b.querySelector('#nc-h').value.trim() } });
              close();
              toast('Card added!');
              openDeck(activeDeck.id);
            });
          },
        });
      };
      container.querySelector('#fc-add-card')?.addEventListener('click', openAddCard);
      container.querySelector('#fc-add-empty')?.addEventListener('click', openAddCard);
      container.querySelector('#fc-del-card')?.addEventListener('click', async () => {
        if (!card || !confirm('Delete this flashcard?')) return;
        try {
          await api(`/api/flashcards/cards/${card.id}`, { method: 'DELETE' });
          toast('Card deleted.');
          openDeck(activeDeck.id);
        } catch (err) { toast(err.message, 'danger'); }
      });
      container.querySelectorAll('[data-rate]').forEach((btn) => {
        btn.addEventListener('click', () => rateCurrent(Number(btn.dataset.rate)));
      });
      return;
    }

    // Decks Overview Grid
    const totalDue = decks.reduce((sum, d) => sum + (d.due_count || 0), 0);
    const totalCards = decks.reduce((sum, d) => sum + (d.card_count || 0), 0);

    container.innerHTML = `
      <div class="view-enter flex-col gap-4">
        <div class="welcome-banner" style="padding:20px 24px;">
          <div class="flex items-center gap-3">
            <div class="icon-tile green" style="width:54px;height:54px;">${ICONS.cards}</div>
            <div>
              <h1>Recall Flashcards</h1>
              <p class="small text-soft mt-1">${totalCards} cards across ${decks.length} decks · <strong>${totalDue} due</strong> for active recall right now.</p>
            </div>
          </div>
          <button class="btn btn-primary btn-sm" id="new-deck-btn">${ICONS.plus} Create Deck</button>
        </div>

        <div class="grid-3">
          ${decks.map((d) => {
            const acc = subjectAccent(d.subject);
            return `
              <article class="accent-card" style="--accent:${acc.color};">
                <div class="accent-card-strip"></div>
                <div class="accent-card-body">
                  <div>
                    <div class="flex justify-between items-center gap-2 mb-2">
                      <span class="tag ${acc.tag}">${esc(d.subject)}</span>
                      <span class="tag ${d.due_count > 0 ? 'tag-amber' : 'tag-green'} mono">${d.due_count} due</span>
                    </div>
                    <h3>${esc(d.title)}</h3>
                    <p class="small text-soft mt-1">${esc(d.description || 'Custom revision deck.')}</p>
                  </div>
                  <div class="flex justify-between items-center" style="padding-top:12px;border-top:1px solid var(--border);">
                    <span class="mono xs fw-700 text-muted">${d.card_count} card${d.card_count === 1 ? '' : 's'}</span>
                    <div class="flex gap-1">
                      ${!d.is_builtin ? `<button class="btn btn-ghost btn-sm text-danger" data-del-deck="${d.id}" title="Delete deck">${ICONS.trash}</button>` : ''}
                      <button class="btn btn-primary btn-sm" data-open-deck="${d.id}">${ICONS.play} Study</button>
                    </div>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-open-deck]').forEach((b) => {
      b.addEventListener('click', () => openDeck(Number(b.dataset.openDeck)));
    });
    container.querySelectorAll('[data-del-deck]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Delete this custom deck and its cards?')) return;
        try {
          await api(`/api/flashcards/decks/${b.dataset.delDeck}`, { method: 'DELETE' });
          toast('Deck deleted.');
          refreshDecks();
        } catch (err) { toast(err.message, 'danger'); }
      });
    });
    container.querySelector('#new-deck-btn').addEventListener('click', () => {
      openModal('Create Flashcard Deck', `
        <div class="field"><label>Deck Title</label><input id="nd-t" class="input" placeholder="e.g., Physics Formulas" /></div>
        <div class="field"><label>Subject</label>
          <select id="nd-s" class="select">
            <option>Science</option><option>Mathematics</option><option>English</option><option>Computer Science</option><option>Social Studies</option><option>General</option>
          </select>
        </div>
        <div class="field"><label>Description</label><input id="nd-d" class="input" placeholder="Short note about what's inside" /></div>
        <div class="flex justify-between mt-3"><button class="btn btn-secondary" id="nd-x">Cancel</button><button class="btn btn-primary" id="nd-c">Create Deck</button></div>
      `, {
        onMount: (b, close) => {
          b.querySelector('#nd-x').addEventListener('click', close);
          b.querySelector('#nd-c').addEventListener('click', async () => {
            const title = b.querySelector('#nd-t').value.trim();
            if (!title) return toast('Enter a deck title.', 'amber');
            await api('/api/flashcards/decks', { method: 'POST', body: { title, subject: b.querySelector('#nd-s').value, description: b.querySelector('#nd-d').value.trim() } });
            close();
            toast('Deck created!');
            refreshDecks();
          });
        },
      });
    });
  }

  draw();
  return () => window.removeEventListener('keydown', onKey);
}

// ---------- Learning Materials & Interactive Syllabus Checklists ----------

export async function renderMaterials(container) {
  const data = await api('/api/materials');
  const mats = data.materials || [];
  let filter = 'All';

  function openMaterial(m) {
    const done = new Set(m.completed_items || []);
    openModal(m.title, `
      <div class="flex gap-2 flex-wrap mb-3">
        <span class="tag ${subjectAccent(m.subject).tag}">${esc(m.subject)}</span>
        <span class="tag tag-blue">${esc(m.board)} · ${esc(m.grade)}</span>
        <span class="tag tag-amber">${esc(m.category)}</span>
      </div>
      <div>${renderRichMd(m.content_md)}</div>
      ${m.checklist?.length ? `
        <div class="card card-tint mt-4" style="padding:16px;">
          <h3 class="small mb-2">Interactive Checklist (<span id="cl-count">${done.size}</span>/${m.checklist.length})</h3>
          <div class="flex-col gap-2">
            ${m.checklist.map((item, i) => `
              <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-size:0.9rem;">
                <input type="checkbox" data-cl="${i}" ${done.has(i) ? 'checked' : ''} style="width:17px;height:17px;accent-color:var(--primary);" />
                <span>${esc(item)}</span>
              </label>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `, {
      width: 700,
      onMount: (body) => {
        body.querySelectorAll('[data-cl]').forEach((cb) => {
          cb.addEventListener('change', async () => {
            const i = Number(cb.dataset.cl);
            if (cb.checked) done.add(i); else done.delete(i);
            m.completed_items = [...done];
            body.querySelector('#cl-count').textContent = done.size;
            await api(`/api/materials/${m.id}/progress`, { method: 'PUT', body: { completed_items: m.completed_items } });
            draw();
          });
        });
      },
    });
  }

  function draw() {
    const cats = ['All', ...new Set(mats.map((m) => m.category))];
    const shown = filter === 'All' ? mats : mats.filter((m) => m.category === filter);
    container.innerHTML = `
      <div class="view-enter flex-col gap-4">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1>Study Guide &amp; Learning Material</h1>
            <p class="text-soft small">Formula sheets, exam strategies, and interactive syllabus trackers.</p>
          </div>
          <div class="pill-tabs">
            ${cats.map((c) => `<button class="pill-tab ${filter === c ? 'active' : ''}" data-cf="${esc(c)}">${esc(c)}</button>`).join('')}
          </div>
        </div>
        <div class="grid-2">
          ${shown.map((m) => {
            const acc = subjectAccent(m.subject);
            const total = m.checklist?.length || 0;
            const done = m.completed_items?.length || 0;
            const pct = total ? Math.round((done / total) * 100) : 0;
            return `
              <article class="accent-card" style="--accent:${acc.color};">
                <div class="accent-card-strip"></div>
                <div class="accent-card-body">
                  <div>
                    <div class="flex justify-between items-center gap-2 mb-2">
                      <span class="tag ${acc.tag}">${esc(m.subject)}</span>
                      <span class="tag tag-neutral">${esc(m.category)}</span>
                    </div>
                    <h3>${esc(m.title)}</h3>
                    <p class="small text-soft mt-1">${esc(m.summary)}</p>
                    ${total ? `
                      <div class="mt-3">
                        <div class="flex justify-between xs text-muted mb-1"><span>Checklist Progress</span><span class="mono fw-700">${done}/${total} (${pct}%)</span></div>
                        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
                      </div>
                    ` : ''}
                  </div>
                  <div class="flex justify-between items-center" style="padding-top:12px;border-top:1px solid var(--border);">
                    <span class="xs text-muted mono">${m.read_minutes} min read</span>
                    <button class="btn btn-primary btn-sm" data-open-mat="${m.id}">Read Guide</button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </div>
    `;
    container.querySelectorAll('[data-cf]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.cf; draw(); }));
    container.querySelectorAll('[data-open-mat]').forEach((b) => b.addEventListener('click', () => {
      const m = mats.find((x) => x.id === Number(b.dataset.openMat));
      if (m) openMaterial(m);
    }));
  }

  draw();
}
