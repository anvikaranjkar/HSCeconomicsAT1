'use strict';

(() => {
  const store = window.EconomicsStudy;
  const main = document.querySelector('main');
  const hero = document.querySelector('.hero');
  if (hero && !hero.id) hero.id = 'study-page-heading';
  const labels = {unmarked: 'Unmarked', red: 'Review', amber: 'Practising', green: 'Secure'};
  const colourNames = {yellow: 'Yellow', green: 'Green', blue: 'Blue', pink: 'Pink'};
  const statusMessage = document.createElement('div');
  statusMessage.className = 'workspace-toast';
  statusMessage.setAttribute('role', 'status');
  statusMessage.dataset.noHighlight = '';
  statusMessage.hidden = true;
  document.body.append(statusMessage);
  let toastTimer;

  function node(tag, value, className) {
    const element = document.createElement(tag);
    if (value) element.textContent = value;
    if (className) element.className = className;
    return element;
  }

  function button(label, callback, secondary = false) {
    const element = node('button', label, 'workspace-button' + (secondary ? ' secondary' : ''));
    element.type = 'button';
    element.addEventListener('click', callback);
    return element;
  }

  function toast(message, actionLabel, action) {
    clearTimeout(toastTimer);
    statusMessage.replaceChildren(document.createTextNode(message));
    if (action) statusMessage.append(button(actionLabel, action, true));
    statusMessage.hidden = false;
    toastTimer = setTimeout(() => { statusMessage.hidden = true; }, action ? 10000 : 3800);
  }

  const cards = Array.from(document.querySelectorAll('[data-checkpoint]'));
  const topics = Array.from(document.querySelectorAll('[data-topic-panel]'));
  const syllabus = Array.from(document.querySelectorAll('[data-syllabus]'));
  const topicTabs = document.querySelector('[data-topic-tabs]');
  const orderedStatuses = ['red', 'amber', 'green', 'unmarked'];

  for (const card of cards) {
    const fieldset = node('fieldset', '', 'checkpoint-control');
    fieldset.append(node('legend', 'Checkpoint'));
    const choices = node('div', '', 'checkpoint-choices');
    for (const value of orderedStatuses) {
      const label = node('label', '', 'checkpoint-choice');
      label.dataset.status = value;
      const radio = node('input');
      radio.name = 'checkpoint-' + card.dataset.checkpoint;
      radio.type = 'radio';
      radio.value = value;
      radio.addEventListener('change', () => store.checkpoint(card.dataset.checkpoint, value));
      label.append(radio, node('span', value === 'green' ? '✓ Secure' : labels[value]));
      choices.append(label);
    }
    fieldset.append(choices);
    card.querySelector('[data-check-controls]').append(fieldset);
  }

  function renderCheckpoints(entries) {
    for (const card of cards) {
      const value = store.statusOf(card.dataset.checkpoint, entries);
      card.dataset.progress = value;
      card.querySelector('input[value="' + value + '"]').checked = true;
    }
    for (const topic of topics) {
      const topicCards = Array.from(topic.querySelectorAll('[data-checkpoint]'));
      const done = topicCards.filter((card) => card.dataset.progress === 'green').length;
      const reviewed = topicCards.filter((card) => card.dataset.progress !== 'unmarked').length;
      topic.querySelector('[data-topic-progress]').textContent =
        done + ' of ' + topicCards.length + ' secure · ' + reviewed + ' marked';
    }
    for (const item of syllabus) {
      const matched = item.dataset.matches.split(' ').filter(Boolean);
      const values = matched.map((id) => store.statusOf(id, entries));
      const secure = values.filter((value) => value === 'green').length;
      let aggregate = 'unmarked';
      if (values.includes('red')) aggregate = 'red';
      else if (values.length && secure === values.length) aggregate = 'green';
      else if (values.some((value) => value !== 'unmarked')) aggregate = 'amber';
      item.dataset.progress = aggregate;
      item.querySelector('[data-syllabus-progress]').textContent =
        labels[aggregate] + ' · ' + secure + '/' + values.length + ' secure';
    }
  }

  function chooseTopic() {
    if (!topicTabs) return;
    const target = document.getElementById(location.hash.slice(1));
    const selected = target?.closest('[data-topic-panel]') || topics[0];
    for (const panel of topics) {
      const active = panel === selected;
      panel.hidden = !active;
      const tab = document.getElementById(panel.id + '-tab');
      tab.setAttribute('aria-current', active ? 'location' : 'false');
    }
    if (target && target !== selected) requestAnimationFrame(() => target.scrollIntoView({block: 'start'}));
  }

  const notebook = document.getElementById('notebook-items');
  const form = document.getElementById('note-editor');
  const cancelEdit = document.getElementById('cancel-edit');
  const query = document.getElementById('note-search');
  const filter = document.getElementById('note-filter');
  let editId;
  let visibleAccount;

  function resetEditor() {
    editId = undefined;
    form.reset();
    cancelEdit.hidden = true;
    form.querySelector('[type="submit"]').textContent = 'Save note';
  }

  function startEditing(id, note) {
    editId = id;
    form.elements.title.value = note.title;
    form.elements.body.value = note.body;
    form.querySelector('[type="submit"]').textContent = 'Save changes';
    cancelEdit.hidden = false;
    form.elements.title.focus();
  }

  function renderNotebook(entries) {
    if (!notebook) return;
    const account = store.info().account?.userId;
    if (visibleAccount !== account && editId) resetEditor();
    visibleAccount = account;

    const term = query.value.trim().toLocaleLowerCase('en-AU');
    const items = Object.entries(entries).filter(([, row]) => {
      const data = row.data;
      if (data.deleted || data.kind === 'checkpoint' || (filter.value && filter.value !== data.kind)) return false;
      return [data.title, data.body, data.quote, data.heading, data.source].join(' ').toLocaleLowerCase('en-AU').includes(term);
    }).sort(([, a], [, b]) => b.updatedAt.localeCompare(a.updatedAt));
    document.getElementById('notebook-empty').textContent = items.length ? '' :
      (term || filter.value ? 'No entries match these filters.' : 'Your saved notes and highlights will appear here.');

    const fragment = document.createDocumentFragment();
    for (const [id, row] of items) {
      const note = row.data;
      const isHighlight = note.kind === 'highlight';
      const article = node('article', '', 'notebook-item');
      article.dataset.entry = id;
      if (isHighlight) article.dataset.colour = note.colour;
      article.append(node('h3', isHighlight ? note.heading || note.source || 'Highlight' : note.title || 'Untitled note'));
      article.append(node(isHighlight ? 'blockquote' : 'p', isHighlight ? note.quote : note.body, 'notebook-text'));
      const controls = node('div', '', 'notebook-item-actions');
      if (isHighlight) {
        const back = node('a', 'Open source');
        back.href = note.page + '?highlight=' + encodeURIComponent(id) + (note.anchor ? '#' + encodeURIComponent(note.anchor) : '');
        controls.append(back);
      } else {
        controls.append(button('Edit', () => startEditing(id, note), true));
      }
      controls.append(button('Remove', () => {
        const previous = store.remove(id);
        if (editId === id) resetEditor();
        if (previous) toast('Entry removed.', 'Undo', () => { store.set(id, previous); toast('Entry restored.'); });
      }, true));
      article.append(controls);
      fragment.append(article);
    }
    notebook.replaceChildren(fragment);
  }

  if (notebook) {
    form.hidden = false;
    document.getElementById('note-filters').hidden = false;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      try {
        store.addNote(form.elements.title.value, form.elements.body.value, editId);
        resetEditor();
        toast('Note saved.');
      } catch (error) {
        toast(error.message);
      }
    });
    cancelEdit.addEventListener('click', resetEditor);
    query.addEventListener('input', () => renderNotebook(store.list()));
    filter.addEventListener('change', () => renderNotebook(store.list()));
  }

  const page = location.pathname.split('/').pop() || 'index.html';
  const selectionTools = node('div', '', 'highlight-toolbar');
  selectionTools.id = 'highlight-toolbar';
  selectionTools.dataset.noHighlight = '';
  selectionTools.setAttribute('role', 'group');
  selectionTools.setAttribute('aria-label', 'Save selected text to Notebook');
  selectionTools.hidden = true;
  let selectionDraft;

  function selectionRoot(range) {
    const start = range.startContainer.nodeType === Node.TEXT_NODE ? range.startContainer.parentElement : range.startContainer;
    const end = range.endContainer.nodeType === Node.TEXT_NODE ? range.endContainer.parentElement : range.endContainer;
    if (!start || !end) return null;
    if (hero?.contains(start) && hero.contains(end)) return hero;
    if (!main?.contains(start) || !main.contains(end) ||
        start.closest('[data-no-highlight], input, textarea, button, select') ||
        end.closest('[data-no-highlight], input, textarea, button, select')) return null;
    for (let element = start; element && element !== main; element = element.parentElement) {
      if (element.id && element.contains(end)) return element;
    }
    return main;
  }

  function textIndex(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (text) => text.parentElement?.closest('[data-no-highlight],script,style,button,input,textarea,select')
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const nodes = [];
    const parts = [];
    let length = 0;
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      nodes.push({text, start: length, end: length + text.length});
      parts.push(text.data);
      length += text.length;
    }
    return {nodes, content: parts.join('')};
  }

  function readSelection() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    const range = selection.getRangeAt(0);
    const root = selectionRoot(range);
    if (!root) return null;
    const index = textIndex(root);
    const pieces = index.nodes.filter(({text}) => range.intersectsNode(text));
    if (!pieces.length) return null;
    const first = pieces[0];
    const last = pieces.at(-1);
    const rawStart = first.start + (first.text === range.startContainer ? range.startOffset : 0);
    const rawEnd = last.text === range.endContainer ? last.start + range.endOffset : last.end;
    const raw = index.content.slice(rawStart, rawEnd);
    const quote = raw.trim().slice(0, 3200);
    if (quote.length < 2) return null;
    const offset = rawStart + raw.length - raw.trimStart().length;
    const heading = root.querySelector('h2,h3,h4')?.textContent || root.closest('section')?.querySelector('h2,h3')?.textContent || '';
    return {
      page, anchor: root.id || '', quote, offset, heading, source: document.title.split('|')[0].trim(),
      before: index.content.slice(Math.max(0, offset - 40), offset),
      after: index.content.slice(offset + quote.length, offset + quote.length + 40),
    };
  }

  function selectOffset(index, note) {
    const {content} = index;
    const candidates = [];
    for (let at = content.indexOf(note.quote); at >= 0; at = content.indexOf(note.quote, at + 1)) {
      const left = content.slice(Math.max(0, at - note.before.length), at);
      const end = at + note.quote.length;
      const right = content.slice(end, end + note.after.length);
      const score = Number(left === note.before) + Number(right === note.after);
      candidates.push({at, score});
    }
    candidates.sort((a, b) => b.score - a.score || Math.abs(a.at - note.offset) - Math.abs(b.at - note.offset));
    return candidates[0]?.at;
  }

  function locate(note) {
    const scope = note.anchor ? document.getElementById(note.anchor) : main;
    const root = scope || main;
    if (!root) return null;
    const index = textIndex(root);
    const start = selectOffset(index, note);
    if (start === undefined) return null;
    const end = start + note.quote.length;
    const spans = index.nodes.filter((item) => item.end > start && item.start < end).map((item) => ({
      text: item.text,
      start: Math.max(0, start - item.start),
      end: Math.min(item.text.length, end - item.start),
    }));
    if (!spans.length) return null;
    const range = document.createRange();
    range.setStart(spans[0].text, spans[0].start);
    range.setEnd(spans.at(-1).text, spans.at(-1).end);
    return {range, spans};
  }

  function renderHighlights(entries) {
    if (!main || notebook) return;
    const marks = Array.from(document.querySelectorAll('mark[data-study-mark]'));
    for (const mark of marks) {
      const parent = mark.parentNode;
      mark.replaceWith(...mark.childNodes);
      parent.normalize();
    }
    const byColour = Object.fromEntries(Object.keys(colourNames).map((colour) => [colour, []]));
    for (const row of Object.values(entries)) {
      const note = row.data;
      if (note.kind !== 'highlight' || note.page !== page || note.deleted) continue;
      const found = locate(note);
      if (found) byColour[note.colour].push(found);
    }
    if (window.CSS?.highlights && typeof Highlight === 'function') {
      for (const [colour, results] of Object.entries(byColour)) {
        CSS.highlights.set('economics-' + colour, new Highlight(...results.map(({range}) => range)));
      }
      return;
    }
    const spansByNode = new Map();
    for (const [colour, results] of Object.entries(byColour)) {
      for (const {spans} of results) for (const span of spans) {
        if (!spansByNode.has(span.text)) spansByNode.set(span.text, []);
        spansByNode.get(span.text).push({...span, colour});
      }
    }
    for (const [text, spans] of spansByNode) {
      for (const {start, end, colour} of spans.sort((a, b) => b.start - a.start)) {
        if (end > text.length) continue;
        if (end < text.length) text.splitText(end);
        const selected = start ? text.splitText(start) : text;
        const mark = node('mark');
        mark.dataset.studyMark = colour;
        selected.replaceWith(mark);
        mark.append(selected);
      }
    }
  }

  function refreshSelection() {
    if (selectionTools.contains(document.activeElement)) return;
    selectionDraft = readSelection();
    selectionTools.hidden = !selectionDraft;
  }

  if (main && !notebook) {
    selectionTools.append(node('span', 'Save highlight', 'highlight-caption'));
    for (const [colour, label] of Object.entries(colourNames)) {
      const option = button(label, () => {
        if (!selectionDraft) return;
        try {
          store.addHighlight({...selectionDraft, colour});
          selectionDraft = null;
          window.getSelection()?.removeAllRanges();
          selectionTools.hidden = true;
          toast('Highlight saved to Notebook.', 'Open', () => { location.href = 'notebook.html#saved-notes'; });
        } catch (error) {
          toast(error.message);
        }
      });
      option.classList.add('highlight-swatch');
      option.dataset.colour = colour;
      selectionTools.append(option);
    }
    selectionTools.addEventListener('mousedown', (event) => event.preventDefault());
    document.body.append(selectionTools);
    let frame;
    document.addEventListener('selectionchange', () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(refreshSelection);
    });
    document.addEventListener('pointerup', (event) => {
      if (!selectionTools.contains(event.target)) refreshSelection();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        selectionTools.hidden = true;
        selectionDraft = null;
      }
    });
  }

  function jumpToHighlight() {
    const id = new URLSearchParams(location.search).get('highlight');
    const saved = id && store.list()[id]?.data;
    if (!saved || saved.deleted || saved.kind !== 'highlight') return;
    const found = locate(saved);
    if (!found) return;
    const target = found.range.startContainer.parentElement;
    for (let current = target; current; current = current.parentElement) {
      if (current.tagName === 'DETAILS') current.open = true;
    }
    requestAnimationFrame(() => target.scrollIntoView({block: 'center'}));
  }

  const syncPanel = document.getElementById('sync-panel');
  const syncForm = document.getElementById('sync-settings');
  const signInForm = document.getElementById('sync-sign-in');
  const projectSettings = document.getElementById('project-settings');
  const syncActions = document.getElementById('sync-actions');
  const syncNow = document.getElementById('sync-now');
  const importDevice = document.getElementById('sync-import-local');
  const backup = document.getElementById('study-backup');
  let formError = '';

  function renderSync() {
    if (!syncPanel) return;
    const info = store.info();
    const syncInfo = document.getElementById('sync-info');
    const saveStatus = document.getElementById('workspace-save-status');
    const local = info.storageAvailable ? 'Saved on this device.' : 'Browser storage is unavailable. Download a backup before closing.';
    let message = info.hasProject ? 'Sign in to sync.' : 'Add your Supabase project to enable sync.';
    if (info.account) {
      if (info.account.needsLogin) message = 'Sign in again to continue syncing.';
      else if (!info.online) message = 'Offline · changes will sync when you reconnect.';
      else if (info.state === 'working') message = 'Syncing…';
      else if (info.state === 'synced' && !info.pending) {
        message = 'Synced' + (info.lastSync ? ' · ' + new Date(info.lastSync).toLocaleTimeString('en-AU', {hour: 'numeric', minute: '2-digit'}) : '');
      } else if (info.state === 'error') message = 'Sync paused.';
      else message = 'Waiting to sync.';
      if (info.pending) message += ' ' + info.pending + ' change' + (info.pending === 1 ? '' : 's') + ' waiting.';
    }
    saveStatus.textContent = local;
    syncInfo.textContent = info.account?.email ? info.account.email + ' · ' + message : message;
    document.getElementById('sync-error').textContent = formError || info.error;
    signInForm.hidden = !info.hasProject || Boolean(info.account && !info.account.needsLogin);
    syncActions.hidden = !info.account;
    syncNow.disabled = !info.online || info.state === 'working' || Boolean(info.account?.needsLogin);
    importDevice.hidden = !info.deviceCount;
  }

  if (syncPanel) {
    const project = store.project();
    syncPanel.hidden = false;
    backup.hidden = false;
    projectSettings.open = !project;
    if (project) {
      syncForm.elements.project.value = project.url;
      syncForm.elements.key.value = project.key;
    }
    syncForm.addEventListener('submit', (event) => {
      event.preventDefault();
      formError = '';
      try {
        store.setProject({url: syncForm.elements.project.value, key: syncForm.elements.key.value});
        projectSettings.open = false;
        toast('Project settings saved.');
      } catch (error) {
        formError = error.message;
      }
      renderSync();
    });
    signInForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      formError = '';
      const submit = signInForm.querySelector('button');
      submit.disabled = true;
      try {
        await store.signIn(signInForm.elements.email.value.trim(), signInForm.elements.password.value);
        signInForm.reset();
      } catch (error) {
        formError = error.message;
      } finally {
        submit.disabled = false;
        renderSync();
      }
    });
    syncNow.addEventListener('click', () => { formError = ''; store.sync(); });
    document.getElementById('sync-sign-out').addEventListener('click', () => { formError = ''; store.signOut(); });
    importDevice.addEventListener('click', () => {
      const added = store.importDevice();
      toast(added ? added + ' device entries added.' : 'Your device entries are already in this account.');
    });
    document.getElementById('export-work').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(store.exportBackup(), null, 2)], {type: 'application/json'}));
      const link = node('a');
      link.href = url;
      link.download = 'Indonesia_Economics_Study_Backup.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    const restore = document.getElementById('import-work');
    restore.addEventListener('change', async () => {
      const file = restore.files[0];
      if (!file) return;
      try {
        if (file.size > 8 * 1024 * 1024) throw Error('Choose a backup smaller than 8 MB.');
        const added = store.mergeBackup(JSON.parse(await file.text()));
        toast(added ? added + ' entries restored.' : 'These entries are already in your notebook.');
      } catch (error) {
        toast(error instanceof SyntaxError ? 'Choose a valid study backup file.' : error.message);
      } finally {
        restore.value = '';
      }
    });
  }

  let renderedRevision;
  function render() {
    const entries = store.list();
    const revision = JSON.stringify([store.info().account?.userId, Object.entries(entries).map(([id, row]) => [id, row.revision])]);
    if (renderedRevision !== revision) {
      renderedRevision = revision;
      renderCheckpoints(entries);
      renderNotebook(entries);
      renderHighlights(entries);
    }
    renderSync();
  }

  window.addEventListener('hashchange', chooseTopic);
  store.events.addEventListener('change', render);
  chooseTopic();
  render();
  jumpToHighlight();
})();
