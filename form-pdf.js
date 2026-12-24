// Lays out one application as an A4 page. Used by applicants after submitting and by staff.
window.DOC_NAMES = { photo: 'Photo', marks: 'Certificate and mark sheet', fee: 'Bharatkosh fee receipt', community: 'Community or EWS certificate', special: 'PH or ex-servicemen certificate' };
window.formPdf = function (a, photo, slots, site) {
  'use strict';
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), L = 15, R = 195, W = R - L;
  let y = 18;
  const font = (size, bold) => { pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size); };
  const dmy = d => /^\d{4}-\d\d-\d\d$/.test(d || '') ? d.split('-').reverse().join('-') : (d || '');
  const room = h => { if (y + h > 285) { pdf.addPage(); y = 18; } };
  font(14, true); pdf.text(pdf.splitTextToSize(site.instituteName, 145), L, y);
  font(9); pdf.text(site.address, L, y + 6);
  font(12, true); pdf.text('Application for admission to CTS (NCVET) ITI courses', L, y + 14);
  font(10); pdf.text('Application number', L, y + 23); font(13, true); pdf.text(a.applicationNo, L + 36, y + 23);
  font(10); pdf.text('Submitted on', L, y + 30); pdf.text(a.submittedAt, L + 36, y + 30);
  pdf.rect(R - 32, 12, 32, 40);
  if (photo) {
    const src = 'data:image/jpeg;base64,' + photo, p = pdf.getImageProperties(src), k = Math.min(31 / p.width, 39 / p.height), w = p.width * k, h = p.height * k;
    pdf.addImage(src, 'JPEG', R - 16 - w / 2, 32 - h / 2, w, h);
  }
  y = 59;
  function section(title, items) {
    items = items.filter(i => i[1]);
    if (!items.length) return;
    room(16);
    pdf.setFillColor(228, 236, 239); pdf.rect(L, y - 4.5, W, 6.5, 'F'); font(10.5, true); pdf.text(title, L + 2, y); y += 6.3;
    for (let i = 0; i < items.length;) {
      const pair = items[i][2] || !items[i + 1] || items[i + 1][2] ? [items[i]] : [items[i], items[i + 1]];
      const w = pair.length === 1 && items[i][2] ? W : W / 2;
      font(10, true);
      const cells = pair.map(p => pdf.splitTextToSize(String(p[1]), w - 4));
      const h = 4.4 * Math.max(...cells.map(c => c.length)) + 4.4;
      room(h);
      pair.forEach((p, n) => { const x = L + 2 + n * W / 2; font(8); pdf.setTextColor(85); pdf.text(p[0], x, y); pdf.setTextColor(0); font(10, true); pdf.text(cells[n], x, y + 4); });
      y += h; i += pair.length;
    }
    y += 1.8;
  }
  const more = [a.trade2, a.trade3, a.trade4, a.trade5, a.trade6].filter(Boolean).join(', ');
  section('1. Course preference', [['First choice', a.courseName], ['Next choices, in order', more]]);
  section('2. Personal profile', [['Full name', a.fullName], ['Date of birth', dmy(a.dob)], ["Father's name", a.fatherName], ["Mother's name", a.motherName],
    ['Gender', a.gender], ['Aadhaar number', a.aadhaarNo], ['Category', a.category], ['Special status', a.specialCat]]);
  section('3. Contact', [['Address', a.address + ', PIN ' + a.pinCode, true], ['Mobile', a.mobile], ["Parent's mobile", a.fatherMobile], ['Email', a.email, true]]);
  const marks = n => (Number(a['total' + n]) > 0 ? a['marks' + n] + ' out of ' + a['total' + n] + ' (' + a['perc' + n] + '%)' : a['perc' + n] + '% (from grades)');
  section('4. Education', [[a.qualLevel + ' board and year', a.board10 + ', ' + a.year10], ['Marks', marks('10')]].concat(
    a.board12 ? [['Plus Two board and year', a.board12 + ', ' + a.year12], ['Marks', marks('12')]] : [],
    a.hasIti === 'Yes' ? [['Earlier ITI study', a.itiTrade + ', ' + a.itiName], ['PRN', a.itiPrn]] : [['Earlier ITI study', 'No']],
    a.otherQuals ? a.otherQuals.split('; ').map(q => ['Other qualification', q, true]) : []));
  section('5. Documents submitted online', [['Files', slots.map(s => window.DOC_NAMES[s]).join(', '), true]]);
  room(50);
  font(10.5, true); pdf.text('6. Declaration', L, y + 1); font(9.5);
  const dec = pdf.splitTextToSize('I certify that the information given above and the documents submitted are true and genuine. I understand that false information leads to rejection of this application, and that it is considered only with the Bharatkosh fee paid, where it applies, and correct scanned copies, including any reservation certificate. Accepted online on ' + a.submittedAt + (a.parentConsent === 'Yes' ? ', with the agreement of a parent or guardian.' : '.'), W);
  pdf.text(dec, L, y + 7); y += 7 + dec.length * 4.3 + 22;
  font(9.5); pdf.text('Place: ' + a.place + '     Date: ' + dmy(a.dateSigned), L, y - 14);
  font(9); pdf.line(L, y, L + 60, y); pdf.text('Signature of parent or guardian', L, y + 4.5);
  pdf.line(R - 60, y, R, y); pdf.text('Signature of applicant, with date', R - 60, y + 4.5);
  const n = pdf.getNumberOfPages();
  for (let i = 1; i <= n; i++) { pdf.setPage(i); font(8); pdf.text(a.applicationNo + '   Page ' + i + ' of ' + n, R, 291, { align: 'right' }); }
  return pdf;
};
