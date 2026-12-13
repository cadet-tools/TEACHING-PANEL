/* =========================================================
   PIEZĪMES: ātri pieejamas no Pārskata, sinhronizējas ar Google,
   katra būtiska versija tiek saglabāta vēsturē (nekas nepazūd,
   ja teksts tiek pārrakstīts — arī citā ierīcē).
   ========================================================= */
const NOTE_HIST_MAX = 60;
function noteSnapshot(text, why) {
  text = String(text || ''); if (!text.trim()) return;
  S.scratchHist = S.scratchHist || [];
  const last = S.scratchHist[0];
  if (last && last.text === text) return;
  S.scratchHist.unshift({ id: uid(), at: Date.now(), text, why: why || '', dev: typeof deviceName === 'function' ? deviceName() : '' });
  S.scratchHist = S.scratchHist.slice(0, NOTE_HIST_MAX);
}
// automātisks momentuzņēmums: kad teksts manāmi mainījies un pagājušas 3 min, vai pirms aizvēršanas
let noteBase = null, noteBaseAt = 0;
function noteChanged(v) {
  if (noteBase === null) { noteBase = S.scratch || ''; noteBaseAt = Date.now(); }
  const big = Math.abs(v.length - noteBase.length) > 40 || (noteBase.length > 0 && !v.startsWith(noteBase.slice(0, Math.min(60, noteBase.length))));
  if (noteBase.trim() && v !== noteBase && (big || Date.now() - noteBaseAt > 3 * 60e3)) { noteSnapshot(noteBase, 'automātiski'); noteBase = v; noteBaseAt = Date.now(); }
  S.scratch = v; save();
}
function noteFlush() { if (noteBase !== null && noteBase !== (S.scratch || '') && noteBase.trim()) noteSnapshot(noteBase, 'automātiski'); noteBase = null; }
window.addEventListener('pagehide', noteFlush);

function notesHistHTML() {
  const h = S.scratchHist || [];
  if (!h.length) return `<p class="muted small">Vēsture vēl ir tukša. Kad piezīmes tiks būtiski mainītas, iepriekšējā versija saglabāsies šeit — arī tad, ja tās pārraksti citā ierīcē.</p>`;
  return `<div class="list notes-hist">${h.map(x => `<div class="item"><div class="body"><div class="title" style="font-weight:600">${fmtDT(x.at)}${x.dev ? ` · <span class="muted">${esc(x.dev)}</span>` : ''}${x.why ? ` <span class="chip">${esc(x.why)}</span>` : ''}</div><div class="meta note-prev">${esc(x.text.slice(0, 180))}${x.text.length > 180 ? '…' : ''}</div></div>
    <div class="acts"><button class="btn sm" data-act="noteRestore" data-id="${x.id}" title="Atjaunot šo versiju">${ico('refresh')} Atjaunot</button><button class="btn sm ghost icon" data-act="noteCopy" data-id="${x.id}" title="Kopēt">${ico('copy')}</button><button class="btn sm ghost icon danger" data-act="noteDel" data-id="${x.id}" title="Dzēst">${ico('trash')}</button></div></div>`).join('')}</div>`;
}
function openNotes() {
  noteBase = S.scratch || ''; noteBaseAt = Date.now();
  openModal({ title: `💡 Piezīmes`, body: `<textarea id="notes-ta" rows="10" class="notes-ta" placeholder="Domas, “jāpārbauda”, jautājumi vadītājam…">${esc(S.scratch || '')}</textarea>
    <div class="row" style="justify-content:space-between;margin-top:8px"><span class="muted small" id="notes-st">${S.account ? 'Saglabājas automātiski un sinhronizējas ar tavu Google Drive' : 'Saglabājas automātiski šajā ierīcē'}</span><button class="btn sm" data-act="noteSnap">${ico('save')} Saglabāt versiju</button></div>
    <details class="notes-hd" style="margin-top:14px"><summary><b>Vēsture</b> <span class="muted small">(${(S.scratchHist || []).length})</span></summary><div id="notes-hist" style="margin-top:8px">${notesHistHTML()}</div></details>`,
    foot: `<button class="btn primary" data-act="closeNotes">Gatavs</button>` });
  const ta = $('#notes-ta'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  ta.addEventListener('input', () => { noteChanged(ta.value); const st = $('#notes-st'); if (st) st.textContent = 'Saglabāts ' + new Date().toLocaleTimeString('lv-LV', { hour: '2-digit', minute: '2-digit' }); });
  track('notes_open');
}
function redrawNoteHist() { const h = $('#notes-hist'); if (h) h.innerHTML = notesHistHTML(); const d = $('.notes-hd summary span'); if (d) d.textContent = `(${(S.scratchHist || []).length})`; }
Object.assign(ACT_EXTRA, {
  openNotes() { openNotes(); },
  closeNotes() { noteFlush(); closeModal(); if (['darbs', 'parskats'].includes(current)) refresh(); },
  noteSnap() { noteSnapshot(S.scratch, 'saglabāta'); noteBase = S.scratch || ''; noteBaseAt = Date.now(); save(); redrawNoteHist(); toast('Versija saglabāta vēsturē', 'ok'); },
  noteRestore(el) {
    const x = (S.scratchHist || []).find(h => h.id === el.dataset.id); if (!x) return;
    noteSnapshot(S.scratch, 'pirms atjaunošanas'); S.scratch = x.text; noteBase = x.text; noteBaseAt = Date.now(); save();
    const ta = $('#notes-ta') || $('#scratch'); if (ta) ta.value = x.text; redrawNoteHist(); toast('Versija atjaunota — iepriekšējais teksts saglabāts vēsturē', 'ok');
  },
  async noteCopy(el) { const x = (S.scratchHist || []).find(h => h.id === el.dataset.id); if (!x) return; try { await navigator.clipboard.writeText(x.text); toast('Nokopēts', 'ok'); } catch (e) { toast('Neizdevās nokopēt', 'err'); } },
  async noteDel(el) { if (!(await askOK('Dzēst šo versiju no vēstures?'))) return; S.scratchHist = (S.scratchHist || []).filter(h => h.id !== el.dataset.id); save(); redrawNoteHist(); },
});
