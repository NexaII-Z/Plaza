(() => {
  const $ = s => document.querySelector(s);
  const CFG = window.E4U_CONFIG;
  let API = String(CFG.BACKEND_URL || '').trim().replace(/\/+$/, '');
  if (API && !/^https?:\/\//i.test(API)) API = 'https://' + API;
  const API_HOST = (() => { try { return new URL(API).host; } catch { return API; } })();
  const NOT_SET = !API || /YOUR-USERNAME/i.test(API);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let account = null, jobId = null, timer = null, logShown = 0, questionsShown = false, fileOk = false;

  /* ---------- timeline strip: speech bars stay, silent bars collapse ---------- */
  const strip = $('#strip');
  function buildStrip() {
    let html = '', speech = false, left = 0;
    for (let i = 0; i < 72; i++) {
      if (left <= 0) { speech = !speech; left = speech ? 6 + Math.floor(Math.random() * 10) : 3 + Math.floor(Math.random() * 5); }
      left--;
      const h = speech ? 30 + Math.random() * 70 : 8 + Math.random() * 8;
      html += `<i ${speech ? 'class="lit"' : 'data-s="1"'} style="--h:${h.toFixed(0)}%"></i>`;
    }
    strip.innerHTML = html;
    setTimeout(() => strip.classList.add('cut'), 700);
  }
  function setProgress(p) {
    const bars = [...strip.querySelectorAll('i:not([data-s])')];
    const n = p == null ? bars.length : Math.round(p * bars.length);
    bars.forEach((b, i) => b.classList.toggle('lit', i < n));
  }

  /* ---------- helpers ---------- */
  function show(id) {
    document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== id; });
    $('#settingsBtn').hidden = id !== 'editorView';
  }
  function say(el, text, err) { el.textContent = text; el.classList.toggle('err', !!err); }
  function xhr(method, url, { headers = {}, body, onProgress } = {}) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open(method, url);
      Object.entries(headers).forEach(([k, v]) => x.setRequestHeader(k, v));
      if (onProgress && x.upload) x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total);
      x.onload = () => {
        let data = null;
        try { data = JSON.parse(x.responseText); } catch {}
        if (x.status < 300) resolve(data);
        else reject(new Error((data && typeof data.detail === 'string' && data.detail) || `Server error (${x.status}) from ${API_HOST || 'this page'}. Open the Settings help: the backend address may be wrong.`));
      };
      x.onerror = () => reject(new Error('Could not reach the E4U server. Try again in a moment.'));
      x.send(body);
    });
  }
  async function testKey(key) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { headers: { 'x-goog-api-key': key } });
      if (r.ok) return null;
      if (r.status === 429) return 'This key is valid but out of free requests right now. Try again in a minute.';
      return 'Google rejected this key. Copy it again from AI Studio.';
    } catch { return 'Could not reach Google. Check your connection and try again.'; }
  }
  const fmt = s => s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '';
  function videoDuration(file) {
    return new Promise(res => {
      const v = document.createElement('video'), url = URL.createObjectURL(file);
      v.preload = 'metadata';
      v.onloadedmetadata = () => { URL.revokeObjectURL(url); res(v.duration); };
      v.onerror = () => { URL.revokeObjectURL(url); res(0); };
      v.src = url;
    });
  }

  /* ---------- backend connection check ---------- */
  async function checkBackend() {
    const box = $('#conn');
    const bad = t => { box.textContent = t; box.hidden = false; return false; };
    if (NOT_SET) return bad('The backend address is not set. Edit js/config.js and set BACKEND_URL to your Space URL, then reload with a hard refresh.');
    box.textContent = 'Connecting to the E4U server. Free servers can take up to a minute to wake up…'; box.hidden = false;
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 90000);
      const r = await fetch(API + '/health', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(to);
      let j = null; try { j = await r.json(); } catch {}
      if (r.ok && j && j.ok) { box.hidden = true; return true; }
      if (r.status === 404) return bad(`No E4U backend found at ${API_HOST} (404). Check the spelling of BACKEND_URL, that the Space is Public, and that its status says Running.`);
      return bad(`The backend at ${API_HOST} answered with an error (${r.status}). It may still be starting. Wait a minute and reload.`);
    } catch { return bad(`Could not reach ${API_HOST}. The Space may be sleeping or building. Open its address in your browser, wait until it loads, then reload.`); }
  }

  /* ---------- sign up ---------- */
  $('#authForm').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('#authBtn'), msg = $('#authMsg');
    const username = $('#username').value.trim(), apiKey = $('#apikey').value.trim();
    btn.disabled = true; say(msg, 'Testing your key…');
    const problem = await testKey(apiKey);
    if (problem) { say(msg, problem, true); btn.disabled = false; return; }
    await Vault.save(username, apiKey);
    account = { username, apiKey };
    btn.disabled = false; $('#apikey').value = ''; say(msg, '');
    enterEditor();
  });

  function enterEditor() {
    $('#who').textContent = account.username;
    show('editorView'); resetRun(); setProgress(0); checkBackend();
  }

  /* ---------- settings ---------- */
  $('#settingsBtn').onclick = () => {
    $('#sUser').textContent = account.username;
    $('#sKey').textContent = '••••' + account.apiKey.slice(-4);
    $('#settingsDlg').showModal();
  };
  $('#closeSettings').onclick = () => $('#settingsDlg').close();
  $('#changeKey').onclick = () => {
    $('#settingsDlg').close();
    $('#confirmStep1').hidden = false; $('#keyForm').hidden = true;
    $('#newKey').value = ''; say($('#keyMsg'), '');
    $('#confirmDlg').showModal();
  };
  $('#cancel1').onclick = $('#cancel2').onclick = () => $('#confirmDlg').close();
  $('#yes1').onclick = () => { $('#confirmStep1').hidden = true; $('#keyForm').hidden = false; $('#newKey').focus(); };
  $('#keyForm').addEventListener('submit', async e => {
    e.preventDefault();
    const key = $('#newKey').value.trim(), msg = $('#keyMsg');
    say(msg, 'Testing your key…');
    const problem = await testKey(key);
    if (problem) return say(msg, problem, true);
    await Vault.save(account.username, key);
    account.apiKey = key;
    $('#confirmDlg').close();
  });
  $('#logout').onclick = async () => {
    if (!confirm('Remove your username and key from this browser?')) return;
    await Vault.clear(); account = null; clearTimeout(timer);
    $('#settingsDlg').close(); show('authView'); setProgress(null);
  };

  /* ---------- upload ---------- */
  const drop = $('#drop');
  function setDrop(text, err) { $('#dropText').textContent = text; drop.classList.toggle('err', !!err); }
  async function pick(f) {
    fileOk = false;
    if (!f) return;
    if (f.size > CFG.MAX_MB * 1048576) return setDrop(`That file is over ${CFG.MAX_MB} MB.`, true);
    const dur = await videoDuration(f);
    if (dur && dur > CFG.MAX_SECONDS + 1) return setDrop('That video is longer than 10 minutes.', true);
    fileOk = true;
    setDrop(`${f.name}${dur ? ' (' + fmt(dur) + ')' : ''}`);
  }
  $('#file').addEventListener('change', e => pick(e.target.files[0]));
  ['dragover', 'dragenter'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => {
    const f = e.dataTransfer.files[0];
    if (f) { $('#file').files = e.dataTransfer.files; pick(f); }
  });

  /* ---------- run a job ---------- */
  function resetRun() {
    clearTimeout(timer); jobId = null; logShown = 0; questionsShown = false;
    $('#logBox').innerHTML = ''; $('#logBox').hidden = true;
    $('#statusBtn').setAttribute('aria-expanded', 'false');
    $('#statusWrap').hidden = true; $('#qForm').hidden = true; $('#result').hidden = true;
    $('#startBtn').disabled = false;
  }
  function status(text, cls = '') {
    $('#statusWrap').hidden = false;
    $('#statusText').textContent = text;
    $('#statusBtn').className = 'pill ' + cls;
  }
  function fail(message) {
    clearTimeout(timer);
    status(message, 'error');
    $('#startBtn').disabled = false;
  }
  $('#statusBtn').onclick = () => {
    const box = $('#logBox'), open = box.hidden;
    box.hidden = !open; $('#statusBtn').setAttribute('aria-expanded', String(open));
  };

  $('#jobForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = $('#file').files[0], prompt = $('#prompt').value.trim();
    if (!f || !fileOk) return setDrop('Choose a video first.', true);
    if (!prompt) return $('#prompt').focus();
    if (!(await checkBackend())) return;
    resetRun(); $('#startBtn').disabled = true; setProgress(0); status('Uploading 0%');
    const fd = new FormData(); fd.append('video', f); fd.append('prompt', prompt);
    try {
      const r = await xhr('POST', API + '/jobs', {
        headers: { 'X-Gemini-Key': account.apiKey }, body: fd,
        onProgress: p => { $('#statusText').textContent = `Uploading ${Math.round(p * 100)}%`; setProgress(p * 0.1); }
      });
      jobId = r.job_id; poll();
    } catch (err) { fail(err.message); }
  });

  function poll() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const j = await xhr('GET', `${API}/jobs/${jobId}`);
        render(j);
        if (!['questions', 'done', 'error'].includes(j.status)) poll();
      } catch (err) { fail(err.message); }
    }, 1500);
  }

  function render(j) {
    const box = $('#logBox');
    (j.log || []).slice(logShown).forEach(l => { box.insertAdjacentHTML('beforeend', `<b>${esc(l.t)}</b> ${esc(l.msg)}\n`); });
    logShown = (j.log || []).length; box.scrollTop = box.scrollHeight;
    setProgress(j.progress || 0);
    if (j.status === 'error') return fail(j.error || 'Something went wrong.');
    if (j.status === 'questions') { status('Waiting for your answers', 'idle'); if (!questionsShown) { questionsShown = true; renderQuestions(j.questions || []); } return; }
    if (j.status === 'done') {
      status('Done', 'done'); setProgress(1);
      const url = `${API}/jobs/${jobId}/download`;
      $('#outVideo').src = url; $('#dl').href = url + '?dl=1';
      $('#result').hidden = false; $('#startBtn').disabled = false; return;
    }
    status(j.step || 'Working…');
  }

  function renderQuestions(qs) {
    const f = $('#qForm');
    f.innerHTML = '<h2>A few quick questions</h2>' + qs.map((q, i) =>
      `<fieldset data-q="${esc(q.question)}"><legend>${esc(q.question)}</legend><div class="chips">` +
      q.options.map((o, k) => `<label class="chip"><input type="radio" name="q${i}" value="${esc(o)}" ${k === 0 ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('') +
      `</div><input class="custom" placeholder="Or type your own" maxlength="200" aria-label="Your own answer"></fieldset>`).join('') +
      '<button class="primary">Continue editing</button>';
    f.hidden = false; f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  $('#qForm').addEventListener('submit', async e => {
    e.preventDefault();
    const answers = [...e.target.querySelectorAll('fieldset')].map(fs => {
      const custom = fs.querySelector('.custom').value.trim();
      const picked = fs.querySelector('input[type=radio]:checked');
      return { question: fs.dataset.q, answer: custom || (picked ? picked.value : '') };
    });
    e.target.hidden = true; status('Sending your answers…');
    try {
      await xhr('POST', `${API}/jobs/${jobId}/answers`, { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers }) });
      poll();
    } catch (err) { fail(err.message); }
  });

  $('#again').onclick = () => {
    resetRun(); setProgress(0); $('#file').value = ''; fileOk = false;
    setDrop('Choose a video (up to 10 minutes)'); $('#prompt').value = ''; window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* ---------- start ---------- */
  (async () => {
    buildStrip();
    account = await Vault.load();
    if (account) enterEditor(); else show('authView');
  })();
})();
