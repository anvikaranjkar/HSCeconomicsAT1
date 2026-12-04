'use strict';

const filterForm = document.querySelector('#evidence-filters');
if (filterForm) {
  const search = filterForm.elements.query;
  const origin = filterForm.elements.origin;
  const topic = filterForm.elements.topic;
  const results = document.querySelector('#evidence-results');
  const empty = document.querySelector('#evidence-empty');
  const rows = Array.from(document.querySelectorAll('.evidence-row'), (row) => ({
    row,
    text: row.textContent.toLocaleLowerCase('en-AU'),
  }));

  function filterEvidence() {
    const words = search.value.toLocaleLowerCase('en-AU').trim().split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const { row, text } of rows) {
      const matches =
        (!topic.value || row.dataset.topic === topic.value) &&
        (!origin.value || row.dataset.origin === origin.value) &&
        words.every((word) => text.includes(word));
      row.hidden = !matches;
      if (matches) visible++;
    }
    results.textContent = `${visible} of ${rows.length} evidence entries`;
    empty.hidden = visible !== 0;
  }

  filterForm.hidden = false;
  search.addEventListener('input', filterEvidence);
  origin.addEventListener('change', filterEvidence);
  topic.addEventListener('change', filterEvidence);
  filterForm.addEventListener('submit', (event) => event.preventDefault());
  filterForm.addEventListener('reset', () => requestAnimationFrame(filterEvidence));
  filterEvidence();

  function revealEvidence(hash) {
    const row = hash.startsWith('#stat-') && document.getElementById(hash.slice(1));
    if (row?.hidden) {
      filterForm.reset();
      filterEvidence();
    }
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#stat-"]');
    if (link) revealEvidence(link.hash);
  });
  window.addEventListener('hashchange', () => revealEvidence(location.hash));
}

function openLinkedPlan(hash) {
  if (!hash.startsWith('#plan-')) return;
  const plan = document.getElementById(hash.slice(1));
  if (plan?.tagName === 'DETAILS') plan.open = true;
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#plan-"]');
  if (link) openLinkedPlan(link.hash);
});
window.addEventListener('hashchange', () => openLinkedPlan(location.hash));
openLinkedPlan(location.hash);

const model = document.querySelector('#labelled-model');
if (model && location.hash === '#labelled-model') model.open = true;

const copyEssayButtons = document.querySelectorAll('[data-copy-essay]');
for (const button of copyEssayButtons) {
  const essay = document.getElementById(button.dataset.copyEssay);
  const question = document.querySelector('.hero .subtitle');
  const status = document.querySelector('#copy-status');

  button.hidden = false;
  button.addEventListener('click', async () => {
    const sections = Array.from(essay.children, (section) => section.textContent.trim());
    const plainText = [question.textContent.trim(), ...sections].join('\n\n');

    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob(['<p><strong>', question.innerHTML, '</strong></p>', essay.innerHTML], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      })]);
      status.textContent = 'Essay copied. Paste it into Google Docs.';
    } catch {
      try {
        await navigator.clipboard.writeText(plainText);
        status.textContent = 'Essay copied. Paste it into Google Docs.';
      } catch {
        const panel = essay.closest('details');
        if (panel) panel.open = true;
        const range = document.createRange();
        range.selectNodeContents(essay);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Essay selected. Press Command+C on Mac or Ctrl+C on Windows, then paste it into Google Docs.';
      }
    }
  });
}

const mixedPractice = document.querySelector('#mixed-practice');
if (mixedPractice) {
  const draw = mixedPractice.querySelector('button');
  const prompt = mixedPractice.querySelector('#mixed-prompt');
  const planLink = mixedPractice.querySelector('#mixed-plan-link');
  const questions = Array.from(document.querySelectorAll('.prompt-group:not(#scope-extra) .question-plan'));
  let previous;
  mixedPractice.hidden = false;

  draw.addEventListener('click', () => {
    const available = questions.filter((question) => question !== previous);
    const question = available[Math.floor(Math.random() * available.length)];
    previous = question;
    prompt.textContent = question.querySelector('.plan-prompt').textContent;
    planLink.href = '#' + question.id;
    planLink.hidden = false;
  });
}
