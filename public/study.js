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
