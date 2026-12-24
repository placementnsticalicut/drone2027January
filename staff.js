(function () {
  'use strict';
  const S = window.SITE, $ = id => document.getElementById(id);
  let session = sessionStorage.getItem('itiStaff') || '', all = [], statuses = [], admin = false;
  $('institute').textContent = S.instituteName;

  async function call(action, more) {
    if (!S.backendUrl) throw new Error('This page is not connected yet.');
    let out;
    try { out = await (await fetch(S.backendUrl, { method: 'POST', body: JSON.stringify({ action, session, ...more }) })).json(); }
    catch (e) { throw new Error('The server could not be reached. Check your connection and try again.'); }
    if (out.signedOut) signOut();
    if (!out.ok) throw new Error(out.error);
    return out;
  }
  // Runs one action at a time per button and shows any problem at the top.
  async function run(btn, fn) {
    if (btn) btn.disabled = true;
    $('msg').textContent = '';
    try { await fn(); } catch (e) { $('msg').textContent = e.message; $('msg').scrollIntoView({ block: 'center' }); }
    finally { if (btn) btn.disabled = false; }
  }
  function signOut() { session = ''; all = []; sessionStorage.removeItem('itiStaff'); $('rows').replaceChildren(); $('desk').hidden = true; $('signin').hidden = false; $('codeForm').hidden = true; $('code').value = ''; }

  $('askForm').addEventListener('submit', e => { e.preventDefault(); run(e.submitter, async () => { await call('code', { email: $('email').value }); $('codeForm').hidden = false; $('code').focus(); }); });
  $('codeForm').addEventListener('submit', e => {
    e.preventDefault();
    run(e.submitter, async () => { const r = await call('signin', { email: $('email').value, code: $('code').value }); session = r.session; sessionStorage.setItem('itiStaff', session); await open(); });
  });
  $('out').addEventListener('click', signOut);

  async function open() {
    const r = await call('list');
    all = r.applications; statuses = r.statuses; admin = r.role === 'admin';
    $('who').textContent = r.email + ' (' + r.role + ')';
    $('filter').replaceChildren(new Option('All', ''), ...statuses.map(s => new Option(s, s)));
    $('signin').hidden = true; $('desk').hidden = false; $('docHead').hidden = $('people').hidden = !admin;
    draw();
    if (admin) await people();
  }
  const cell = x => { const td = document.createElement('td'); td.append(x); return td; };
  const button = (text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'small'; b.textContent = text; b.onclick = () => run(b, () => fn(b)); return b; };
  function draw() {
    const q = $('search').value.trim().toLowerCase(), want = $('filter').value;
    const list = all.filter(a => (!want || a.status === want) && (!q || (a.name + ' ' + a.id).toLowerCase().includes(q)));
    $('count').textContent = '(' + list.length + ')'; $('none').hidden = list.length > 0;
    $('rows').replaceChildren(...list.map(a => {
      const tr = document.createElement('tr');
      let st = a.status;
      if (admin) {
        st = document.createElement('select'); st.setAttribute('aria-label', 'Status of ' + a.id);
        st.append(...statuses.map(s => new Option(s, s, false, s === a.status)));
        st.onchange = () => run(st, async () => { const v = st.value; try { await call('status', { id: a.id, status: v }); a.status = v; } catch (e) { st.value = a.status; throw e; } });
      }
      tr.append(cell(a.id), cell(a.name), cell(a.course), cell(a.category), cell(a.submittedAt), cell(st),
        cell(button('A4 PDF', async () => { const r = await call('form', { id: a.id }); formPdf(r.application, r.photo, r.slots, S).save(a.id + '.pdf'); })));
      if (admin) tr.append(cell(button('Show', async b => {
        const r = await call('form', { id: a.id });
        b.replaceWith(...r.slots.map(s => button(DOC_NAMES[s], async () => {
          const d = await call('document', { id: a.id, slot: s }), bytes = Uint8Array.from(atob(d.content), c => c.charCodeAt(0));
          const link = document.createElement('a'), url = URL.createObjectURL(new Blob([bytes], { type: s === 'photo' ? 'image/jpeg' : 'application/pdf' }));
          link.href = url; link.download = a.id + '_' + s + (s === 'photo' ? '.jpg' : '.pdf'); link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
        })));
      })));
      return tr;
    }));
  }
  $('search').addEventListener('input', draw); $('filter').addEventListener('change', draw);

  async function people() {
    const r = await call('people');
    $('peopleList').replaceChildren(...r.people.map(p => {
      const li = document.createElement('li'); li.append(p.email + ' (' + p.role + ') ');
      if (!$('who').textContent.startsWith(p.email + ' ')) li.append(button('Remove', async () => { await call('savePerson', { email: p.email, role: 'none' }); await people(); }));
      return li;
    }));
  }
  $('addForm').addEventListener('submit', e => { e.preventDefault(); run(e.submitter, async () => { await call('savePerson', { email: $('newEmail').value, role: $('newRole').value }); $('newEmail').value = ''; await people(); }); });

  if (session) run(null, open);
})();
