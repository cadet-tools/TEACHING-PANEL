/* =========================================================
   NAVIGĀCIJA UZ KONKRĒTU VIETU
   - pogas ar data-focus aizved uz sadaļu UN atver/iezīmē vajadzīgo bloku
   - darba skatītājs: atver ielikto darbu tieši vajadzīgajā vietā ar iezīmi
     (kā CHEAKER “norādes darbā”)
   ========================================================= */
function findBlock(target) {
  if (!target) return null;
  if (/^[#.\[]/.test(target)) { try { return document.querySelector(target); } catch (e) { return null; } }
  const t = norm(target);
  const heads = [...document.querySelectorAll('#main h1, #main h2, #main h3, #main summary, #main .title, #main b, #main label')];
  const h = heads.find(x => norm(x.textContent).includes(t));
  return h ? (h.closest('details, .card, .item, .prompt, .perm, label') || h) : null;
}
function focusBlock(target, tries = 8) {
  const el = findBlock(target);
  if (!el) { if (tries > 0) setTimeout(() => focusBlock(target, tries - 1), 120); return; }
  for (let p = el; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
  if (el.tagName === 'DETAILS') el.open = true;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('focus-flash'); void el.offsetWidth; el.classList.add('focus-flash');
  setTimeout(() => el.classList.remove('focus-flash'), 2600);
  const inp = el.matches('label') ? el.querySelector('input,select,textarea') : null; if (inp) setTimeout(() => inp.focus({ preventScroll: true }), 400);
}
function goFocus(page, target) { if (current !== page) go(page); else refresh(); setTimeout(() => focusBlock(target), 80); }

/* ---------- Darba skatītājs ---------- */
function workDoc() {
  if (!WORK?.units) return null;
  const pdf = /\.pdf$/i.test(WORK.name || '');
  const d = { id: '__workview', name: WORK.name || 'Mans darbs', kind: pdf ? 'pdf' : 'docx', isWork: true, pages: WORK.units.map(u => u.text || ''), labels: WORK.units.map(u => u.label || '') };
  DOCS.set('__workview', d); return d;
}
function findUnit(d, loc, quote) {
  if (loc) { const L = norm(loc); const i = d.labels.findIndex(l => norm(l) === L); if (i >= 0) return i + 1; const m = String(loc).match(/(\d+)/); if (m && d.kind === 'pdf') { const n = +m[1]; const j = d.labels.findIndex(l => (l.match(/(\d+)/) || [])[1] == n); if (j >= 0) return j + 1; } }
  if (quote) {
    const q = norm(quote).replace(/[…]/g, '').trim(), parts = [q.slice(0, 60), q.slice(0, 30), q.split(/\s+/).slice(0, 4).join(' ')].filter(x => x.length > 6);
    for (const p of parts) { const i = d.pages.findIndex(t => norm(t).replace(/\s+/g, ' ').includes(p)); if (i >= 0) return i + 1; }
  }
  return 1;
}
async function openWorkAt(loc, quote) {
  if (WORD_MODE && wordReady) return wordGoto(loc, quote);
  if (!WORK?.units) {
    if (lastVersion() && S.work.synced && S.account) { if (!(await cloudWorkDown())) return; }
    else return toast('Darba fails nav šajā ierīcē — ieliec to sadaļā “Mans darbs”', 'err');
  }
  const d = workDoc(); if (!d) return;
  const page = findUnit(d, loc, quote);
  await openDoc('__workview', page, quote || '');
  track('work_open_at');
}
// klikšķis uz analīzes piemēra (vieta + citāts) atver darbu tajā vietā
document.addEventListener('click', e => {
  const row = e.target.closest('#main .ac-ex, #main .ac-row');
  if (!row || e.target.closest('a,button,input,select')) return;
  if (!row.closest('.acad-out, #acad-box, .card')) return;
  const tag = row.querySelector('.ac-tag'), it = row.querySelector('i');
  const loc = tag && !/^\d+×$/.test(tag.textContent.trim()) ? tag.textContent.trim() : '';
  let quote = (it?.getAttribute('title') || it?.textContent || '').replace(/^—\s*/, '').replace(/^…|…$/g, '').trim();
  if (!loc && !quote) return;
  openWorkAt(loc, quote);
});
