(() => {
  const root = document.createElement('main');
  (document.getElementById('app') || document.body).append(root);
  root.innerHTML = `<header><div><small>YOUR WORKSPACE</small><h1>Bench <span>Labs</span></h1><p>A quiet place to pick up your work.</p></div><button id="refresh">Refresh</button></header><label for="search">Find a workspace</label><input id="search" type="search" placeholder="Search names or labels…" autocomplete="off"><nav aria-label="Filter workspaces"><button data-filter="all" aria-pressed="true">All</button><button data-filter="pinned" aria-pressed="false">Pinned</button><button data-filter="unread" aria-pressed="false">Unread</button></nav><p id="status" role="status" aria-live="polite"></p><div id="groups"></div>`;
  const search = root.querySelector('#search');
  const status = root.querySelector('#status');
  const groups = root.querySelector('#groups');
  const refresh = root.querySelector('#refresh');
  let workspaces = [], filter = 'all', opening = false;
  function render() {
    groups.replaceChildren();
    const query = search.value.trim().toLocaleLowerCase();
    const visible = workspaces.filter(w => (filter !== 'pinned' || w.pinned) && (filter !== 'unread' || w.unread) && `${w.title} ${w.host || ""} ${w.label || ''}`.toLocaleLowerCase().includes(query));
    const sections = new Map();
    for (const w of [...visible].sort((a,b) => Number(!!b.pinned)-Number(!!a.pinned) || a.title.localeCompare(b.title))) {
      const key = w.pinned ? 'Pinned' : w.label || 'Workspaces';
      if (!sections.has(key)) sections.set(key, []);
      sections.get(key).push(w);
    }
    for (const [name, entries] of sections) {
      const section = document.createElement('section');
      const heading = document.createElement('h2'); heading.textContent = `${name} · ${entries.length}`;
      section.append(heading);
      for (const w of entries) {
        const button = document.createElement('button'); button.className = 'workspace';
        const title = document.createElement('strong'); title.textContent = w.title || 'Untitled workspace';
        const detail = document.createElement('span'); detail.textContent = [w.host, w.label, w.unread ? 'Unread' : 'Open workspace'].filter(Boolean).join(' · ');
        button.append(title, detail);
        button.addEventListener('click', async () => {
          if (opening) return;
          opening = true; button.disabled = true; status.textContent = 'Confirm in Intent to open this workspace…';
          try { await window.intentView.openWorkspace(w.id); status.textContent = ''; }
          catch { status.textContent = 'Could not open this workspace. Try again.'; }
          finally { opening = false; button.disabled = false; }
        });
        section.append(button);
      }
      groups.append(section);
    }
    status.textContent = visible.length ? `${visible.length} workspace${visible.length === 1 ? '' : 's'}` : workspaces.length ? 'No matching workspaces. Try another search or filter.' : 'No workspaces yet. Create one in Intent, then refresh.';
  }
  async function load() {
    refresh.disabled = true; status.textContent = 'Loading workspaces…';
    try {
      if (!window.intentView) throw new Error('SDK unavailable');
      workspaces = await window.intentView.listWorkspaces(); render();
    } catch { status.textContent = 'Could not load workspaces. Open Bench in Intent and try Refresh.'; }
    finally { refresh.disabled = false; }
  }
  search.addEventListener('input', render);
  root.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
    filter = button.dataset.filter;
    root.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    render();
  }));
  window.addEventListener('intent-workspaces-changed', () => { if (!opening) void load(); });
  refresh.addEventListener('click', load);
  void load();
})();
