(function () {
  'use strict';
  const S = window.SITE, $ = id => document.getElementById(id), form = $('form'), f = form.elements;
  const MAX_PDF = 2 * 1024 * 1024;
  const DOCS = [
    { id: 'photo', label: 'Recent passport photo / ഫോട്ടോ', photo: true, need: () => true },
    { id: 'marks', label: 'Certificate and mark sheet / മാർക്ക് ലിസ്റ്റ്', need: () => true },
    { id: 'fee', label: 'Bharatkosh fee receipt / ഫീസ് റസീപ്റ്റ്', hint: 'Needed for everyone except ', exempt: true, need: () => !!f.category.value && !feeExempt() },
    { id: 'community', label: 'Reservation certificate: SC, ST, OBC non-creamy layer or EWS / സംവരണ സർട്ടിഫിക്കറ്റ്', hint: 'Needed if you choose any of these categories.', note: 'OBC candidates must upload their non-creamy layer (NCL) certificate from the Tahsildar / OBC വിഭാഗക്കാർ തഹസിൽദാറിൽ നിന്നുള്ള നോൺ-ക്രീമിലെയർ സർട്ടിഫിക്കറ്റ് അപ്‌ലോഡ് ചെയ്യണം', need: () => !['', 'General'].includes(f.category.value) },
    { id: 'special', label: 'PH or ex-servicemen certificate / ഭിന്നശേഷി, വിമുക്തഭടൻ സർട്ടിഫിക്കറ്റ്', hint: 'Needed if you choose either as your special status', need: () => f.specialCat.value !== 'None' }
  ];
  const feeExempt = () => status.feeExempt.includes(f.category.value) || status.feeExempt.includes(f.specialCat.value);
  let soon = false, status = null, photoData = '', ticket = null, sent = {}, busy = false;

  // ---------- page text ----------
  $('institute').textContent = S.instituteName;
  $('course').textContent = 'ITI admission';
  $('address').textContent = S.address + ' | Ph: ' + S.contactPhone;
  $('call').textContent = S.contactMobile; $('call').href = 'tel:+91' + S.contactMobile;
  $('foot').textContent = [S.address, 'Phone ' + S.contactPhone, 'Mobile ' + S.contactMobile, S.contactEmail].filter(Boolean).join(' · ');
  $('privacy').textContent = 'To correct or delete them, write to ' + S.contactEmail + '.';

  DOCS.forEach(d => {
    const l = document.createElement('label'), s = document.createElement('small'), i = document.createElement('input');
    l.id = 'wrap-' + d.id; const star = document.createElement('span'); star.id = 'star-' + d.id; l.append(d.label, star);
    s.textContent = d.photo ? 'JPG or PNG' : 'PDF or photo. ' + (d.hint || '');
    if (d.exempt) { const x = document.createElement('span'); x.className = 'js-exempt'; s.append(x); }
    i.type = 'file'; i.name = d.id; i.accept = d.photo ? 'image/jpeg,image/png' : 'application/pdf,.pdf,image/jpeg,image/png';
    if (d.note) { const x = document.createElement('small'); x.className = 'warn'; x.textContent = d.note; l.append(s, x, i); } else l.append(s, i);
    if (d.photo) { const p = new Image(); p.id = 'photoPreview'; p.alt = 'Your photo'; p.hidden = true; l.append(p); }
    $('docs').append(l);
    i.addEventListener('change', () => { delete sent[d.id]; mark(i, ''); if (d.photo) preview(i.files[0]); });
  });
  function preview(file) {
    const p = $('photoPreview');
    if (p.src) URL.revokeObjectURL(p.src);
    p.hidden = !file;
    if (file) p.src = URL.createObjectURL(file);
  }

  // ---------- opening ----------
  const PREVIEW = { open: true, closesOn: '2027-01-12', closingHour: 17, roundName: 'CTS Drone Technician, 6 months', registrationFee: '50', feeExempt: ['SC', 'ST'],
    noticeUrl: 'https://nsticalicut.dgt.gov.in/sites/default/files/2026-12/Admission.pdf', feeHelpUrl: 'https://drive.google.com/file/d/1WY2StWvTtJ8qrE4MFGFooPAFp4KPXbu2/view',
    trades: [{ code: 'DT', name: 'Drone Technician', minAge: 16, note: '6 months, 10th pass with science and mathematics' }] };
  const web = u => /^https:\/\//.test(u || '');
  function link(id, url) { if (web(url)) { $(id).href = url; $(id).hidden = false; } }
  async function load() {
    if (!S.backendUrl) {
      status = PREVIEW;
      // Until the backend is connected, visitors see the course details but not a form that cannot be sent.
      // Add ?preview to the address to look at the form.
      soon = !/[?&]preview\b/.test(location.search);
      $('status').textContent = soon ? 'The online application form will open here soon.' : 'Preview: this form is not connected yet. Nothing you enter is sent anywhere.';
    } else {
      try { status = await (await fetch(S.backendUrl)).json(); if (!status.trades) throw 0; }
      catch (e) { $('status').textContent = 'The application form could not be loaded. Check your connection and reload the page.'; return; }
      if (status.announcement) { $('newsLink').textContent = status.announcement; $('news').hidden = false; link('newsLink', status.announcementUrl); }
      $('course').textContent = 'Admission: ' + status.roundName;
      if (!status.open) { $('status').textContent = 'Applications are closed now.'; return; }
      const h = status.closingHour, at = h >= 24 ? '' : ', ' + (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
      $('status').textContent = 'Last date to apply online / ഓൺലൈൻ അപേക്ഷ സമർപ്പിക്കേണ്ട അവസാന തീയതി: ' + nice(status.closesOn) + at;
    }
    $('course').textContent = 'Admission: ' + status.roundName;
    document.title = status.roundName + ' | ' + S.instituteName;
    const n = Math.min(6, status.trades.length);
    for (let i = 1; i <= n; i++) {
      const l = document.createElement('label'), sel = document.createElement('select');
      sel.name = 'trade' + i; sel.required = i === 1;
      sel.append(new Option(i === 1 ? 'Choose' : 'None', ''), ...status.trades.map(t => new Option(t.name + ' [' + t.code + ']', t.code)));
      l.append(n === 1 ? 'Course / കോഴ്‌സ് *' : 'Priority ' + i + ' / മുൻഗണന ' + i + (i === 1 ? ' *' : ''), sel); $('choices').append(l);
      if (n === 1) sel.value = status.trades[0].code;
    }
    status.trades.forEach(t => { const li = document.createElement('li'); li.textContent = t.name + ': ' + t.note + (t.minAge ? ', minimum age ' + t.minAge : ''); $('tradeList').append(li); });
    document.querySelectorAll('.js-fee').forEach(e => { e.textContent = status.registrationFee; });
    document.querySelectorAll('.js-exempt').forEach(e => { e.textContent = status.feeExempt.join(', '); });
    link('notice', status.noticeUrl); link('feeHelp', status.feeHelpUrl);
    status.trades.filter(t => t.minAge).forEach(t => {
      const en = document.createElement('p'), ml = document.createElement('p'); ml.lang = 'ml';
      en.textContent = t.name + ': you must have completed ' + t.minAge + ' years of age.';
      ml.textContent = t.name + ' കോഴ്‌സിന് അപേക്ഷകർക്ക് കുറഞ്ഞത് ' + t.minAge + ' വയസ്സ് ഉണ്ടായിരിക്കേണ്ടതാണ്.';
      $('ages').append(en, ml);
    });
    $('aipaNote').hidden = !status.trades.some(t => t.code === 'AIPA');
    $('levelWrap').hidden = !status.trades.some(t => /8th/.test(t.note));
    form.hidden = soon; refresh();
  }
  const nice = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  function ageOn(dob, on) {
    const a = dob.split('-').map(Number), b = on.split('-').map(Number);
    return b[0] - a[0] - (b[1] < a[1] || (b[1] === a[1] && b[2] < a[2]) ? 1 : 0);
  }
  const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  const minor = () => !!f.dob.value && ageOn(f.dob.value, today()) < 18;

  function refresh() {
    DOCS.forEach(d => { $('star-' + d.id).textContent = d.need() ? ' *' : ''; });
    $('catHint').textContent = { OBC: 'Upload your non-creamy layer certificate from the Tahsildar in section 5.', SC: 'Upload your SC certificate in section 5.', ST: 'Upload your ST certificate in section 5.', 'General-EWS': 'Upload your EWS certificate in section 5.' }[f.category.value] || '';
    $('itiWrap').hidden = f.hasIti.value !== 'Yes';
    $('levelHead').textContent = f.qualLevel.value === '8th' ? '8th standard' : '10th / SSLC / THSLC';
    $('parentConsentWrap').hidden = !minor();
    const t = status.trades.find(x => x.code === f.trade1.value);
    const young = t && f.dob.value && ageOn(f.dob.value, status.closesOn || today()) < t.minAge;
    $('ageHint').textContent = young ? 'You may be under the minimum age of ' + t.minAge + ' for this trade. Check the notice.' : '';
  }
  form.addEventListener('change', refresh);
  form.addEventListener('input', e => {
    const n = (/^(?:marks|total)(10|12)$/.exec(e.target.name) || [])[1]; if (!n) return;
    const m = Number(f['marks' + n].value), t = Number(f['total' + n].value);
    f['perc' + n].readOnly = t > 0; if (t > 0 && m <= t) f['perc' + n].value = (m / t * 100).toFixed(2);
  });
  // Grade calculator: how many subjects have each grade, averaged with the institute's percentages.
  const GRADES = [['A+', 95], ['A', 85], ['B+', 75], ['B', 65], ['C+', 55], ['C', 45], ['D+', 35], ['D', 30]];
  let average = '';
  GRADES.forEach(([g, pct]) => {
    const l = document.createElement('label'), i = document.createElement('input');
    i.dataset.g = pct; i.inputMode = 'numeric'; i.maxLength = 2; i.placeholder = '0';
    l.append(g + ' = ' + pct + '%', i); $('grades').append(l);
  });
  $('grades').addEventListener('input', () => {
    let n = 0, sum = 0;
    $('grades').querySelectorAll('input').forEach(i => { i.value = i.value.replace(/\D/g, ''); n += Number(i.value); sum += Number(i.value) * i.dataset.g; });
    average = n ? (sum / n).toFixed(2) : '';
    $('average').textContent = n ? average + '% over ' + n + (n === 1 ? ' subject' : ' subjects') : 'not worked out yet';
    $('use10').disabled = $('use12').disabled = !n;
  });
  ['10', '12'].forEach(n => $('use' + n).addEventListener('click', () => {
    f['marks' + n].value = f['total' + n].value = ''; f['perc' + n].readOnly = false; f['perc' + n].value = average; mark(f['perc' + n], ''); f['perc' + n].focus();
  }));
  $('addQual').addEventListener('click', () => {
    if ($('quals').children.length >= 5) return;
    const row = document.createElement('div'); row.className = 'grid small-grid qual';
    const add = (text, name, el) => { const l = document.createElement('label'); el.dataset.q = name; el.name = 'q' + Date.now() + name; el.required = true; l.append(text, el); row.append(l); return el; };
    const inp = max => { const i = document.createElement('input'); i.maxLength = max; return i; };
    const sel = document.createElement('select'); sel.append(...['ITI', 'Diploma', 'Degree', 'Other'].map(x => new Option(x)));
    add('Type', 'type', sel); add('Trade or course', 'title', inp(80)); add('Institution or board', 'inst', inp(80)); add('Passing year', 'year', inp(4)); add('Marks %', 'mark', inp(6));
    const b = document.createElement('button'); b.type = 'button'; b.className = 'small'; b.textContent = 'Remove'; b.onclick = () => row.remove(); row.append(b);
    $('quals').append(row); sel.focus();
  });

  // ---------- checking ----------
  function mark(el, msg) {
    const old = document.getElementById('e-' + el.name); if (old) old.remove();
    el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby');
    if (!msg) return;
    const s = document.createElement('span'); s.className = 'err'; s.id = 'e-' + el.name; s.textContent = msg;
    el.closest('label').append(s); el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', s.id);
  }
  async function check() {
    const bad = [], fail = (el, m) => { mark(el, m); if (m) bad.push(el); };
    const tel = [/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number'], yr = [/^(19|20)\d\d$/, 'Enter a year such as 2025'], num = [/^\d+(\.\d{1,2})?$/, 'Enter a number'];
    const pc = [/^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/, 'Enter a percentage up to 100, such as 82.5'];
    const rules = {
      mobile: tel, fatherMobile: tel, year10: yr, year12: yr, year: yr, marks10: num, total10: num, marks12: num, total12: num, perc10: pc, perc12: pc, mark: pc,
      email: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a full email address'], pinCode: [/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code'], aadhaarNo: [/^\d{12}$/, 'Enter all 12 digits']
    };
    for (const el of form.querySelectorAll('#lockable input:not([data-g]), #lockable select, #declSet input')) {
      const v = el.type === 'checkbox' ? el.checked : el.value.trim();
      let need = el.required;
      if (/^iti/.test(el.name)) need = f.hasIti.value === 'Yes';
      if (el.name === 'year12' || el.name === 'perc12') need = !!f.board12.value.trim();
      const rule = rules[el.dataset.q || el.name];
      if (el.name === 'parentConsent') need = minor();
      let m = need && !v ? (el.type === 'checkbox' ? 'Tick this to continue' : 'This is needed') : '';
      if (!m && v && rule && !rule[0].test(v)) m = rule[1];
      if (!m && v && el.type === 'text' && !/^[\x20-\x7e\u2018\u2019]+$/.test(v)) m = 'Use English letters';
      if (!m && el.name === 'dob' && v && v >= today()) m = 'Check your date of birth';
      if (!m && v && /^trade[2-6]$/.test(el.name) && [...form.querySelectorAll('#choices select')].some(o => o !== el && o.name < el.name && o.value === v)) m = 'This course is already chosen';
      const mk = /^marks(10|12)$/.exec(el.name);
      if (!m && mk && Number(v) > Number(f['total' + mk[1]].value)) m = 'This is more than the total marks';
      fail(el, m);
    }
    for (const d of DOCS) {
      const el = f[d.id], file = el.files[0];
      let m = '';
      if (!file) m = d.need() ? 'Choose a file' : '';
      else if (!d.photo && !/^image\/(jpeg|png)$/.test(file.type)) {
        const head = new TextDecoder('latin1').decode(await file.slice(0, 5).arrayBuffer());
        if (head !== '%PDF-') m = 'Choose a PDF, JPG or PNG file';
        else if (file.size > MAX_PDF) m = 'This file is ' + (file.size / 1048576).toFixed(1) + ' MB. The limit is 2 MB';
      }
      fail(el, m);
    }
    bad.sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);
    return bad;
  }

  // ---------- sending ----------
  async function shrink(file, max) {              // also drops location data stored inside phone photos
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    return new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
  }
  async function toPdf(file) {               // a phone photo of a certificate becomes a one-page A4 PDF
    const jpg = await shrink(file, 1800), data = 'data:image/jpeg;base64,' + await b64(jpg);
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), p = pdf.getImageProperties(data), k = Math.min(200 / p.width, 287 / p.height), w = p.width * k, h = p.height * k;
    pdf.addImage(data, 'JPEG', 105 - w / 2, 148.5 - h / 2, w, h);
    return pdf.output('blob');
  }
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
  async function call(body, tries) {
    for (let n = 1; ; n++) {
      let out;
      // A plain-text body keeps this a "simple" request, which Apps Script needs across sites.
      try { out = await (await fetch(S.backendUrl, { method: 'POST', body: JSON.stringify(body) })).json(); }
      catch (e) {
        if (n >= tries) throw new Error('The connection dropped. Your entries are still here: press the button to try again.');
        await new Promise(r => setTimeout(r, 1500 * n)); continue;
      }
      if (!out.ok) { const e = new Error(out.error || 'Something went wrong.'); e.field = out.field; throw e; }
      return out;
    }
  }
  function step(text, v) { $('progressText').textContent = text; $('bar').value = v; }

  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (busy) return;
    busy = true; $('submit').disabled = true; $('formError').textContent = '';
    try {
      const bad = await check();
      if (bad.length) { $('formError').textContent = bad.length === 1 ? 'One entry needs attention.' : bad.length + ' entries need attention.'; bad[0].focus(); return; }
      if (!S.backendUrl) { $('formError').textContent = 'Everything is filled in correctly. This is a preview, so nothing was sent.'; return; }
      const data = {};
      for (const el of form.querySelectorAll('#lockable input:not([data-q]):not([data-g]), #lockable select:not([data-q]), #declSet input, .trap input')) data[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim();
      data.otherQuals = [...$('quals').children].map(row => Object.fromEntries([...row.querySelectorAll('[data-q]')].map(e => [e.dataset.q, e.value.trim()])));
      const files = DOCS.filter(d => f[d.id].files[0]);
      $('progressBox').hidden = false;
      step('Starting…', 0);
      if (!ticket) { const r = await call({ action: 'start', data }, 1); ticket = { id: r.id, token: r.token }; }
      // The details are saved now, so only the files can still change.
      form.querySelectorAll('#lockable input, #lockable select, #declSet input, #lockable button').forEach(e => { e.disabled = true; });
      for (let i = 0; i < files.length; i++) {
        const d = files[i];
        if (sent[d.id]) continue;
        step('Sending ' + (i + 1) + ' of ' + files.length + ': ' + d.label, i / (files.length + 1));
        let blob = f[d.id].files[0];
        if (/^image\//.test(blob.type)) {
          try { blob = d.photo ? await shrink(blob, 800) : await toPdf(blob); }
          catch (e) { const x = new Error('This picture could not be read. Choose a JPG or PNG.'); x.field = d.id; throw x; }
        }
        const content = await b64(blob);
        if (d.photo) photoData = content;
        await call({ action: 'file', ...ticket, slot: d.id, content }, 3);
        sent[d.id] = true;
      }
      step('Finishing…', files.length / (files.length + 1));
      const r = await call({ action: 'finish', ...ticket }, 3);
      $('appNo').textContent = r.id;
      $('ackLines').textContent = data.fullName + ' · ' + f.trade1.selectedOptions[0].textContent + ' · submitted ' + r.submittedAt;
      $('mailLine').textContent = r.mailed ? 'An acknowledgement was sent to ' + data.email + '.' : 'Write this number down or download the form. The acknowledgement email could not be sent.';
      const app = {}, plain = x => x.replace(/[\u2018\u2019]/g, "'");
      for (const k in data) app[k] = data[k] === true ? 'Yes' : data[k] === false ? 'No' : Array.isArray(data[k]) ? data[k].map(q => plain([q.type, q.title, q.inst, q.year, q.mark + '%'].join(', '))).join('; ') : plain(data[k]);
      Object.assign(app, { applicationNo: r.id, submittedAt: r.submittedAt, dateSigned: r.submittedAt.slice(0, 10), aadhaarNo: 'XXXX XXXX ' + data.aadhaarNo.slice(-4), courseName: f.trade1.selectedOptions[0].textContent });
      $('pdf').onclick = () => { try { formPdf(app, photoData, files.map(d => d.id), S).save(r.id + '.pdf'); } catch (e) { $('pdfError').textContent = 'The PDF could not be made on this device. Write down your application number.'; } };
      form.hidden = $('disclaimer').hidden = $('news').hidden = $('info').hidden = $('status').hidden = true;
      $('success').hidden = false; $('success').focus();
    } catch (e) {
      $('formError').textContent = e.message;
      if (e.field && f[e.field]) { mark(f[e.field], e.message); f[e.field].focus(); }
      $('progressBox').hidden = true;
    } finally { busy = false; $('submit').disabled = false; }
  });
  load();
})();
