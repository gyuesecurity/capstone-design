const icons = {
  all: 'p5-all-evidence', favorite: 'p5-favorite',
  folder: 'p5-folder',
};

function headingIcon(name, width) {
  const image = document.createElement('img');
  image.src = 'assets/brand/' + name + '.svg';
  image.alt = '';
  image.width = width;
  image.height = width;
  return image;
}

export function setupPage5Library({ root, records, selected, selectedInView, accountId, refresh, server, listEvidence, removeEvidence }) {
  const storageKey = 'credoc-page5-library:' + (accountId || 'demo');
  const feedback = root.querySelector('[data-library-feedback]');
  const navigation = root.querySelector('[data-library-navigation]');
  const folders = root.querySelector('[data-library-folders]');
  const form = root.querySelector('[data-library-create]');
  const addFolderButtons = [...root.querySelectorAll('[data-library-add]')];
  const compactAdd = root.querySelector('.page5-folder-heading [data-library-add]');
  const removeDialog = document.querySelector('[data-library-remove]');
  const confirmRemoval = removeDialog?.querySelector('[value="delete"]');
  const removalError = removeDialog?.querySelector('[data-library-remove-error]');
  const deleteEvidence = removeDialog?.querySelector('[data-library-delete-evidence]');
  const removeList = removeDialog?.querySelector('[data-library-remove-list]');
  const removeNote = removeDialog?.querySelector('#library-remove-note');
  let addFolderTrigger;
  let pendingRemoval;
  const toolbar = document.querySelector('[data-library-selection]');
  const batchFolder = toolbar.querySelector('[data-library-batch-folder]');
  const batchFavorite = toolbar.querySelector('[data-library-batch-favorite]');
  const batchDelete = toolbar.querySelector('[data-library-delete-selected]');
  const nameHeading = document.querySelector('#library-title');

  function readState() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(saved?.folders) && saved.marks && typeof saved.marks === 'object') {
        return { folders: saved.folders.filter(name => typeof name === 'string'), marks: saved.marks, removalRevision: saved.removalRevision };
      }
    } catch {
      feedback.textContent = '저장한 폴더와 즐겨찾기를 불러오지 못했습니다.';
    }
    return { folders: [], marks: {} };
  }

  let state = readState();
  let filter = { kind: 'all', name: '' };
  const rowControls = new Map();
  const annotation = id => state.marks[id] || {};
  const isStarred = id => annotation(id).favorite === true;
  const folderFor = id => annotation(id).folder || '';

  function setFolderOptions(select, placeholder, selectedFolder) {
    const options = [new Option(placeholder, '')];
    for (const name of state.folders) options.push(new Option(name, name));
    select.replaceChildren(...options);
    select.value = selectedFolder || '';
  }

  function choose(kind, name = '') {
    filter = {kind, name};
    renderNavigation();
    focusActiveFilter();
    refresh();
  }

  function focusActiveFilter() {
    root.querySelector('.page5-library-filter[aria-pressed="true"]')?.focus();
  }

  function renderNavigation() {
    const rows = [
      { kind: 'all', label: '전체 증거', count: records.length },
      { kind: 'favorite', label: '즐겨찾기', count: records.filter(record => isStarred(record.id)).length },
      ...state.folders.map(name => ({ kind: 'folder', name, label: name, count: records.filter(record => folderFor(record.id) === name).length })),
    ];
    const items = rows.map(({kind, name, label, count}) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'page5-library-filter';
      const active = filter.kind === kind && filter.name === (name || '');
      button.setAttribute('aria-pressed', String(active));
      if (active) nameHeading.textContent = label;
      const text = document.createElement('span');
      text.textContent = label;
      const total = document.createElement('small');
      total.textContent = String(count);
      button.append(headingIcon(icons[kind], kind === 'favorite' ? 16 : 17), text, total);
      button.addEventListener('click', () => choose(kind, name));
      if (kind !== 'folder' || !removeDialog) return button;

      const row = document.createElement('div');
      row.className = 'page5-folder-row';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'page5-folder-delete';
      remove.textContent = '삭제';
      remove.setAttribute('aria-label', name + ' 폴더 삭제');
      remove.addEventListener('click', () => promptRemoval(name));
      row.append(button, remove);
      return row;
    });
    navigation.replaceChildren(...items.slice(0, 2));
    folders.replaceChildren(...items.slice(2));
    folders.hidden = state.folders.length === 0;
    compactAdd.hidden = folders.hidden;
  }

  function renderMarks() {
    for (const [id, {star, folder}] of rowControls) {
      const favorite = isStarred(id);
      star.replaceChildren(headingIcon(favorite ? 'p5-library-starred' : 'p5-library-unstarred', 16));
      star.setAttribute('aria-pressed', String(favorite));
      const currentFolder = folderFor(id);
      setFolderOptions(folder, currentFolder ? '폴더 지정 해제' : '+ 폴더 지정', currentFolder);
      folder.dataset.assigned = String(Boolean(currentFolder));
      folder.title = currentFolder || '폴더 지정';
      folder.hidden = state.folders.length === 0;
    }
    batchFolder.hidden = state.folders.length === 0;
    batchFolder.replaceChildren(new Option('폴더로 이동', ''), new Option('폴더 지정 해제', 'none'),
      ...state.folders.map(name => new Option(name, 'folder:' + name)));
  }

  function updateSelection() {
    batchFavorite.setAttribute('aria-pressed', String(selected.size > 0 && [...selected].every(isStarred)));
    batchDelete.disabled = !selectedInView().some(canDelete);
    batchDelete.title = batchDelete.disabled ? '현재 목록에서 직접 등록한 증거를 선택해 주세요.' : '';
  }

  function canDelete(record) {
    return !server || record.access?.isOwner === true;
  }

  function applyState(next) {
    state = next;
    if (filter.kind === 'folder' && !state.folders.includes(filter.name)) {
      filter = { kind: 'all', name: '' };
    }
    renderNavigation();
    renderMarks();
    refresh();
  }

  function withLibraryLock(commit) {
    return navigator.locks ? navigator.locks.request(storageKey, commit) : commit();
  }

  async function persist(update) {
    const commit = () => {
      const current = readState();
      const next = update(current);
      if (next) localStorage.setItem(storageKey, JSON.stringify(next));
      applyState(next || current);
      return Boolean(next);
    };
    try {
      return await withLibraryLock(commit);
    } catch {
      feedback.textContent = '이 브라우저에서 폴더나 즐겨찾기를 저장할 수 없습니다.';
      renderMarks();
      return false;
    }
  }

  function mark(ids, property, value) {
    const targetIds = [...ids];
    if (!targetIds.length) return;
    persist(current => {
      if (property === 'folder' && value && !current.folders.includes(value)) {
        feedback.textContent = '선택한 폴더가 삭제되었어요.';
        return null;
      }
      const marks = { ...current.marks };
      const nextValue = property === 'favorite' ? !targetIds.every(id => marks[id]?.favorite === true) : value;
      for (const id of targetIds) marks[id] = { ...marks[id], [property]: nextValue };
      return { ...current, marks };
    });
  }

  for (const record of records) {
    const cell = record.row.children[1];
    const fileIcon = document.createElement('img');
    fileIcon.src = window.Page5EvidenceUI.fileIcon(record);
    fileIcon.alt = '';
    fileIcon.width = 24;
    fileIcon.height = 24;

    const star = document.createElement('button');
    star.type = 'button';
    star.className = 'page5-evidence-star';
    star.setAttribute('aria-label', record.name + ' 즐겨찾기');
    star.addEventListener('click', () => mark([record.id], 'favorite'));
    const folder = document.createElement('select');
    folder.className = 'page5-evidence-folder';
    folder.setAttribute('aria-label', record.name + ' 폴더');
    folder.addEventListener('change', () => mark([record.id], 'folder', folder.value));
    const filename = cell.querySelector('small');
    filename.title = filename.textContent;
    const metadata = document.createElement('div');
    metadata.className = 'page5-evidence-row-meta';
    metadata.append(filename, folder);
    cell.prepend(star, fileIcon);
    cell.append(metadata);
    rowControls.set(record.id, {star, folder});
  }

  function showFolderForm(open) {
    form.hidden = !open;
    addFolderButtons.forEach(button => button.setAttribute('aria-expanded', String(open)));
    if (open) form.elements.folderName.focus();
  }
  addFolderButtons.forEach(button => {
    button.addEventListener('click', () => {
      addFolderTrigger = button;
      showFolderForm(form.hidden);
    });
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const name = form.elements.folderName.value.trim();
    if (!name) {
      feedback.textContent = '폴더 이름을 입력해 주세요.';
      return;
    }
    const saved = await persist(current => {
      if (current.folders.includes(name)) {
        feedback.textContent = '이미 같은 이름의 폴더가 있습니다.';
        return null;
      }
      return { ...current, folders: [...current.folders, name].sort((a, b) => a.localeCompare(b, 'ko')) };
    });
    if (saved) {
      form.reset();
      showFolderForm(false);
      feedback.textContent = name + ' 폴더를 만들었습니다.';
      addFolderTrigger?.focus();
    }
  });

  function memberIds(library, name) {
    return Object.keys(library.marks).filter(id => library.marks[id]?.folder === name).sort();
  }

  function showRemovalChoice() {
    const pending = pendingRemoval;
    if (!pending || !deleteEvidence) return;
    const includeEvidence = !pending.isFolder || deleteEvidence.checked;
    removeList.hidden = !includeEvidence || !pending.targets.length;
    confirmRemoval.textContent = pending.isFolder ? (includeEvidence ? '폴더와 증거 삭제' : '삭제') : '증거 삭제';
    let note = '';
    if (pending.ready && !pending.targets.length) {
      note = pending.isFolder ? '이 폴더에 삭제할 내 증거가 없어요.' : '선택한 항목에 삭제할 내 증거가 없어요.';
    }
    if (includeEvidence && pending.targets.length) note = server
      ? `아래 증거 ${pending.targets.length}건이 내 목록과 공유받은 사람의 목록에서 삭제됩니다. 서버에는 원본과 관리 이력이 보존됩니다.`
      : `아래 증거 ${pending.targets.length}건의 등록 정보와 원본 파일이 이 브라우저에서 삭제됩니다.`;
    if (note && pending.shared) note += ` 공유받은 증거 ${pending.shared}건은 전체 증거에서 계속 볼 수 있어요.`;
    removeNote.textContent = note;
    removeNote.hidden = !note;
  }

  async function promptRemoval(name, message = '') {
    const isFolder = name !== null;
    const ids = isFolder ? memberIds(readState(), name) : selectedInView().map(record => record.id);
    const pending = { name, isFolder, members: ids, targets: [], shared: 0, deleted: false };
    pendingRemoval = pending;
    removeDialog.querySelector('#library-remove-title').textContent = isFolder ? '폴더 삭제' : '선택한 증거 삭제';
    removeDialog.querySelector('[data-library-remove-message]').textContent = isFolder
      ? `‘${name}’ 폴더를 삭제할까요?` : '선택한 증거를 삭제할까요?';
    removalError.textContent = message;
    deleteEvidence.closest('label').hidden = !isFolder;
    deleteEvidence.checked = false;
    deleteEvidence.disabled = true;
    confirmRemoval.disabled = !isFolder;
    removeList.replaceChildren();
    showRemovalChoice();
    if (!removeDialog.open) removeDialog.showModal();
    try {
      const memberSet = new Set(pending.members);
      const all = memberSet.size ? await listEvidence() : [];
      if (pendingRemoval !== pending || !removeDialog.open) return;
      const members = all.filter(record => memberSet.has(record.id));
      pending.targets = members.filter(canDelete);
      pending.shared = members.length - pending.targets.length;
      pending.ready = true;
      for (const record of pending.targets) {
        const item = document.createElement('li');
        item.textContent = record.name || record.filename || record.id;
        item.title = record.id;
        removeList.append(item);
      }
      deleteEvidence.disabled = !isFolder || !pending.targets.length;
      confirmRemoval.disabled = !isFolder && !pending.targets.length;
      showRemovalChoice();
    } catch {
      if (pendingRemoval === pending) removalError.textContent = isFolder
        ? '증거 목록을 확인하지 못했어요. 폴더만 삭제하거나 다시 열어 주세요.'
        : '증거 목록을 확인하지 못했어요. 창을 닫고 다시 시도해 주세요.';
    }
  }

  deleteEvidence?.addEventListener('change', showRemovalChoice);
  removeDialog?.addEventListener('cancel', event => { if (confirmRemoval.disabled) event.preventDefault(); });
  removeDialog?.addEventListener('close', () => {
    if (pendingRemoval?.deleted && !pendingRemoval.saved) location.reload();
    pendingRemoval = null;
  });
  removeDialog?.querySelector('form').addEventListener('submit', async event => {
    if (event.submitter !== confirmRemoval) return;
    event.preventDefault();
    if (!pendingRemoval || confirmRemoval.disabled) return;
    const pending = pendingRemoval;
    const name = pending.name;
    const includeEvidence = !pending.isFolder || deleteEvidence.checked;
    const cancel = removeDialog.querySelector('[value="cancel"]');
    confirmRemoval.disabled = true;
    cancel.disabled = true;
    if (deleteEvidence) deleteEvidence.disabled = true;
    removalError.textContent = '';
    try {
      const removedIds = new Set(includeEvidence ? pending.targets.map(record => record.id) : []);
      const completed = await withLibraryLock(async () => {
        let current = readState();
        if (pending.isFolder && includeEvidence && !pending.deleted) {
          const members = memberIds(current, name);
          if (!current.folders.includes(name) || members.length !== pending.members.length ||
              members.some((id, index) => id !== pending.members[index])) return false;
        }
        if (removedIds.size && !pending.deleted) {
          await removeEvidence([...removedIds]);
          pending.deleted = true;
          current = readState();
        }
        const marks = { ...current.marks };
        for (const [id, item] of Object.entries(marks)) {
          if (removedIds.has(id)) delete marks[id];
          else if (pending.isFolder && item?.folder === name) marks[id] = { ...item, folder: '' };
        }
        const next = { ...current, marks };
        if (pending.isFolder) next.folders = current.folders.filter(folder => folder !== name);
        if (pending.deleted) next.removalRevision = crypto.randomUUID();
        localStorage.setItem(storageKey, JSON.stringify(next));
        for (const id of removedIds) rowControls.delete(id);
        applyState(next);
        pending.saved = true;
        return true;
      });
      if (!completed) {
        await promptRemoval(name, '폴더 구성이 바뀌었어요. 삭제할 증거를 다시 확인해 주세요.');
        return;
      }
      removeDialog.close();
      feedback.textContent = pending.isFolder ? name + ' 폴더를 삭제했습니다.' : `증거 ${removedIds.size}건을 삭제했습니다.`;
      focusActiveFilter();
    } catch (error) {
      if (pending.deleted) {
        removalError.textContent = pending.isFolder ? '증거 삭제는 완료됐어요. 폴더 정리를 다시 시도해 주세요.' : '증거 삭제는 완료됐어요. 목록 정리를 다시 시도해 주세요.';
        confirmRemoval.textContent = pending.isFolder ? '폴더 정리 다시 시도' : '목록 정리 다시 시도';
      } else {
        removalError.textContent = includeEvidence ? (error.message || '증거를 삭제하지 못했어요. 다시 시도해 주세요.') : '폴더를 삭제하지 못했어요. 다시 시도해 주세요.';
      }
    } finally {
      confirmRemoval.disabled = false;
      cancel.disabled = false;
      if (pendingRemoval === pending) deleteEvidence.disabled = !pending.isFolder || pending.deleted || !pending.targets.length;
    }
  });

  batchFolder.addEventListener('change', () => {
    if (!batchFolder.value) return;
    mark(selected, 'folder', batchFolder.value === 'none' ? '' : batchFolder.value.slice(7));
  });
  batchFavorite.addEventListener('click', () => mark(selected, 'favorite'));
  batchDelete.addEventListener('click', () => promptRemoval(null));
  window.addEventListener('storage', event => {
    if (event.storageArea === localStorage && (event.key === storageKey || event.key === null)) {
      const next = readState();
      if (next.removalRevision && next.removalRevision !== state.removalRevision) location.reload();
      else applyState(next);
    }
  });

  const initialId = new URLSearchParams(location.search).get('selected');
  const initialRow = records.find(record => record.id === initialId && !record.checkbox.disabled);
  if (initialRow) {
    initialRow.checkbox.checked = true;
    selected.add(initialRow.id);
  }
  renderNavigation();
  renderMarks();
  updateSelection();
  addFolderButtons.forEach(button => { button.disabled = false; });
  return {
    includes(record) {
      if (filter.kind === 'favorite') return isStarred(record.id);
      if (filter.kind === 'folder') return folderFor(record.id) === filter.name;
      return true;
    },
    updateSelection,
  };
}
