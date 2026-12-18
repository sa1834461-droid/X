const $ = (id) => document.getElementById(id);
let SEQ = 0, PROVIDERS = [], SELECTED = new Set(), poll = null, running = false, FILTER = '';

function visible() {
  if (!FILTER) return PROVIDERS;
  if (FILTER === 'swb') return PROVIDERS.filter(p => p.src === 'swb');
  if (FILTER === 'main.py') return PROVIDERS.filter(p => p.src === 'main.py');
  if (FILTER === 'bom.py') return PROVIDERS.filter(p => p.src === 'bom.py');
  return PROVIDERS.filter(p => (p.tags || '').split(',').map(t => t.trim().toUpperCase()).includes(FILTER.toUpperCase()));
}

async function loadProviders() {
  const r = await fetch('/api/providers');
  const d = await r.json();
  PROVIDERS = d.providers;
  SELECTED = new Set(PROVIDERS.map(p => p.id));
  $('apiCount').textContent = d.total;
  renderProviders();
  updateSelCount();
}

function renderProviders() {
  const g = $('apigrid');
  g.innerHTML = '';
  const list = visible();
  if (!list.length) {
    g.innerHTML = '<div class="empty">No endpoints in this filter.</div>';
    return;
  }
  list.forEach(p => {
    const el = document.createElement('div');
    el.className = 'chip' + (SELECTED.has(p.id) ? ' on' : '');
    let led = '';
    if (p.ok > 0 && p.ok >= p.fail) led = 'live';
    else if (p.fail > 0) led = 'dead';
    el.innerHTML =
      '<div class="bx"></div>' +
      '<div class="meta"><div class="nm">' + esc(p.name) + '</div>' +
      '<div class="host">' + esc(p.host) + '</div></div>' +
      '<div class="led ' + led + '"></div>';
    el.onclick = () => {
      if (SELECTED.has(p.id)) SELECTED.delete(p.id); else SELECTED.add(p.id);
      el.classList.toggle('on');
      updateSelCount();
    };
    g.appendChild(el);
  });
}

function updateSelCount() {
  $('selCount').textContent = SELECTED.size + '/' + PROVIDERS.length;
}

document.querySelectorAll('[data-sel]').forEach(b => {
  b.onclick = () => {
    const m = b.dataset.sel;
    if (m === 'all') visible().forEach(p => SELECTED.add(p.id));
    if (m === 'none') visible().forEach(p => SELECTED.delete(p.id));
    if (m === 'live') visible().forEach(p => {
      if (p.ok > 0 && p.ok >= p.fail) SELECTED.add(p.id); else SELECTED.delete(p.id);
    });
    renderProviders(); updateSelCount();
  };
});

const srcSel = $('srcFilter');
if (srcSel) srcSel.onchange = () => { FILTER = srcSel.value || ''; renderProviders(); updateSelCount(); };

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function addRow(e) {
  const f = $('feed');
  const empty = f.querySelector('.empty');
  if (empty) empty.remove();

  const el = document.createElement('div');
  if (e.kind === 'hit') {
    const cls = e.verdict === 'sent' ? 'ok' : (e.verdict === 'soft' ? 'soft' : 'bad');
    el.className = 'row ' + cls;
    el.innerHTML =
      '<span class="t">' + esc(e.t) + '</span>' +
      '<span class="n">' + esc(e.name) + '<small>' + esc(e.num) + '</small></span>' +
      '<span class="c">' + (e.code || 'ERR') + '</span>' +
      '<span class="ms">' + (e.ms || 0) + 'ms</span>' +
      '<span class="msg">' + esc(e.msg || '') + '</span>';
  } else {
    el.className = 'row ' + (e.kind === 'done' ? 'done' : 'info');
    el.innerHTML = '<span class="t">' + esc(e.t) + '</span><span class="n">' + esc(e.msg) + '</span>';
  }
  f.appendChild(el);
  while (f.children.length > 400) f.removeChild(f.firstChild);
  f.scrollTop = f.scrollHeight;
}

async function tick() {
  try {
    const r = await fetch('/api/state?since=' + SEQ);
    const d = await r.json();
    if (d.events && d.events.length) d.events.forEach(addRow);
    SEQ = d.seq;
    $('sent').textContent = d.sent;
    $('failed').textContent = d.failed;
    $('queue').textContent = d.done + '/' + d.plan;
    $('elapsed').textContent = d.elapsed + 's';
    $('feedCount').textContent = d.seq;
    const pct = d.plan ? Math.min(100, (d.done / d.plan) * 100) : 0;
    $('bar').style.width = pct + '%';
    if (d.current) $('statusline').textContent = d.current;
    if (d.running !== running) {
      running = d.running;
      $('start').disabled = running;
      $('stop').disabled = !running;
      $('start').style.opacity = running ? .5 : 1;
      $('footNote').textContent = running ? 'engine running' : 'engine idle';
    }
  } catch (err) { /* server restarting */ }
}

$('start').onclick = async () => {
  const many = $('numbers').value.trim();
  const single = $('number').value.trim();
  const list = [];
  if (many) many.split(/[\s,;]+/).forEach(x => x && list.push(x));
  if (single) single.split(/[\s,;]+/).forEach(x => x && list.push(x));
  if (!list.length) { $('statusline').textContent = 'enter a target number first'; $('number').focus(); return; }
  if (!SELECTED.size) { $('statusline').textContent = 'select at least one endpoint'; return; }

  $('feed').innerHTML = '';
  const r = await fetch('/api/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      numbers: list,
      rounds: +$('rounds').value || 1,
      workers: +$('workers').value || 12,
      gap: +$('gap').value || 0,
      ids: [...SELECTED]
    })
  });
  const d = await r.json();
  if (!d.ok) { $('statusline').textContent = d.error; return; }
  $('statusline').textContent = 'firing → ' + d.numbers.join(', ') + (d.bad.length ? ' · skipped ' + d.bad.length + ' invalid' : '');
  SEQ = 0;
  if (!poll) poll = setInterval(tick, 700);
  tick();
};

$('stop').onclick = async () => {
  await fetch('/api/stop', { method: 'POST' });
  $('statusline').textContent = 'stopping…';
};

$('number').addEventListener('keydown', e => { if (e.key === 'Enter') $('start').click(); });

const qSrc = new URLSearchParams(location.search).get('src');
if (qSrc && $('srcFilter')) { $('srcFilter').value = qSrc; FILTER = qSrc; }

loadProviders();
poll = setInterval(tick, 700);
tick();
