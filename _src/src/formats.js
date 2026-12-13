/* =========================================================
   FAILU FORMĀTI: teksta nolasīšana no dažādiem dokumentiem
   DOCX · DOC · ODT · RTF · PDF · HTML · TXT/MD
   Atgriež vienības {label, text, section?} — tāpat kā CHEAKER.
   ========================================================= */
const FORMAT_LIST = '.docx, .doc, .odt, .rtf, .pdf, .html, .txt, .md';
const ACCEPT_ATTR = '.docx,.doc,.odt,.rtf,.pdf,.html,.htm,.txt,.md,.text';

/* --- Minimāls ZIP lasītājs (ODT u. c.), bez bibliotēkām --- */
async function unzipEntry(buf, wanted) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Fails nav derīgs arhīvs (bojāts?)');
  let p = dv.getUint32(eocd + 16, true); const n = dv.getUint16(eocd + 10, true);
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen));
    if (name === wanted) {
      const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true), data = u8.subarray(start, start + csize);
      if (method === 0) return new TextDecoder().decode(data);
      if (method === 8 && 'DecompressionStream' in window) {
        const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return await new Response(ds).text();
      }
      throw new Error('Šis pārlūks nevar atarhivēt failu — atjaunini pārlūku');
    }
    p += 46 + nlen + xlen + clen;
  }
  throw new Error(`Failā nav ${wanted}`);
}
const unitsFromBlocks = blocks => {
  // blocks: [{h:true|false, t}]
  const parts = []; let cur = { label: 'Sākums', lines: [] }; const seen = {};
  blocks.forEach(b => {
    const t = b.t.replace(/ /g, ' ').trim(); if (!t) return;
    if (b.h && t.length < 160) { if (cur.lines.length || cur.label !== 'Sākums') parts.push(cur); let lab = t.slice(0, 70); if (seen[lab]) { seen[lab]++; lab += ` (${seen[lab]})`; } else seen[lab] = 1; cur = { label: lab, lines: [] }; }
    else cur.lines.push(t);
  });
  parts.push(cur);
  if (parts.length <= 1) return { units: [{ label: 'Dokumenta teksts', text: parts[0].lines.join('\n') }], headings: false };
  return { units: parts.map(p => ({ label: p.label, text: p.lines.join('\n'), section: true })), headings: true };
};

/* --- Atsevišķi formāti --- */
async function readDocx(file) {
  await ensureMammoth();
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, { styleMap: ["p[style-name='Virsraksts 1'] => h1:fresh", "p[style-name='Virsraksts 2'] => h2:fresh", "p[style-name='Virsraksts 3'] => h3:fresh"] });
  return htmlBlocks(value);
}
function htmlBlocks(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'); const blocks = [];
  doc.querySelectorAll('script,style,nav,header,footer').forEach(x => x.remove());
  doc.body.querySelectorAll('h1,h2,h3,h4,p,li,td,th,blockquote,pre').forEach(el => {
    if (el.closest('td,th') && !/^T[DH]$/.test(el.tagName)) return;
    if (el.closest('li') && el.tagName !== 'LI') return;
    blocks.push({ h: /^H[1-3]$/.test(el.tagName), t: el.textContent.replace(/\s+/g, ' ') });
  });
  if (!blocks.length) blocks.push({ h: false, t: doc.body.textContent });
  return unitsFromBlocks(blocks);
}
async function readOdt(file) {
  const xml = await unzipEntry(await file.arrayBuffer(), 'content.xml');
  const doc = new DOMParser().parseFromString(xml, 'application/xml'); const blocks = [];
  const TXT = 'urn:oasis:names:tc:opendocument:xmlns:text:1.0';
  const body = doc.getElementsByTagNameNS('urn:oasis:names:tc:opendocument:xmlns:office:1.0', 'text')[0] || doc.documentElement;
  const walk = node => {
    for (const el of node.children) {
      if (el.namespaceURI === TXT && (el.localName === 'h' || el.localName === 'p')) {
        const lvl = +(el.getAttributeNS(TXT, 'outline-level') || 9);
        blocks.push({ h: el.localName === 'h' && lvl <= 3, t: odtText(el) });
      } else walk(el);
    }
  };
  walk(body);
  return unitsFromBlocks(blocks);
}
function odtText(el) { let s = ''; el.childNodes.forEach(n => { if (n.nodeType === 3) s += n.nodeValue; else if (n.localName === 's') s += ' '.repeat(+(n.getAttribute('text:c') || 1)); else if (n.localName === 'tab') s += '\t'; else if (n.localName === 'line-break') s += ' '; else if (n.localName !== 'note') s += odtText(n); }); return s; }
async function readRtf(file) {
  let s = await file.text(); const out = []; let i = 0, depth = 0; const skipAt = []; let uc = 1;
  const cp = new TextDecoder('windows-1257');
  while (i < s.length) {
    const c = s[i];
    if (c === '{') { depth++; i++; if (s.startsWith('\\*', i) || /^\\(fonttbl|colortbl|stylesheet|info|pict|header|footer|object|themedata|datastore|latentstyles)/.test(s.slice(i, i + 16))) skipAt.push(depth); continue; }
    if (c === '}') { if (skipAt[skipAt.length - 1] === depth) skipAt.pop(); depth--; i++; continue; }
    const skipping = skipAt.length > 0;
    if (c === '\\') {
      const m = s.slice(i).match(/^\\([a-z]+)(-?\d+)? ?|^\\'([0-9a-f]{2})|^\\(.)/i);
      if (!m) { i++; continue; }
      i += m[0].length;
      if (skipping) continue;
      if (m[3]) out.push(cp.decode(new Uint8Array([parseInt(m[3], 16)])));
      else if (m[4]) { if (m[4] === '~') out.push(' '); else if ('\\{}'.includes(m[4])) out.push(m[4]); else if (m[4] === '\n' || m[4] === '\r') out.push('\n'); }
      else { const w = m[1].toLowerCase(), n = m[2];
        if (w === 'par' || w === 'line' || w === 'sect' || w === 'page') out.push('\n');
        else if (w === 'tab') out.push('\t');
        else if (w === 'uc') uc = +n;
        else if (w === 'u') { let code = +n; if (code < 0) code += 65536; out.push(String.fromCharCode(code)); for (let k = 0; k < uc && i < s.length; k++) { if (s[i] === '\\' && s[i + 1] === "'") i += 4; else i++; } }
        else if (w === 'cell') out.push(' | '); else if (w === 'row') out.push('\n'); }
      continue;
    }
    if (!skipping && c !== '\r' && c !== '\n') out.push(c);
    i++;
  }
  return linesToUnits(out.join(''));
}
async function readDoc(file) {
  // Vecais Word (.doc): teksta nolasīšana ir aptuvena — ieteicams saglabāt kā .docx
  const u8 = new Uint8Array(await file.arrayBuffer());
  const decUtf16 = new TextDecoder('utf-16le'), dec8 = new TextDecoder('windows-1257');
  const runs16 = [], runs8 = [];
  let start = -1;
  for (let i = 0; i + 1 < u8.length; i += 2) {
    const code = u8[i] | (u8[i + 1] << 8), ok = (code >= 32 && code < 0xD800 && code !== 0xFFFF) || code === 13 || code === 9;
    if (ok && start < 0) start = i; if ((!ok || i + 3 >= u8.length) && start >= 0) { if (i - start > 80) runs16.push(decUtf16.decode(u8.subarray(start, i))); start = -1; }
  }
  start = -1;
  for (let i = 0; i < u8.length; i++) {
    const b = u8[i], ok = (b >= 32 && b !== 127) || b === 13 || b === 9;
    if (ok && start < 0) start = i; if ((!ok || i + 1 >= u8.length) && start >= 0) { if (i - start > 60) runs8.push(dec8.decode(u8.subarray(start, i))); start = -1; }
  }
  const score = arr => arr.join(' ').split(/\s+/).filter(w => /^[\p{L}][\p{L}'-]{1,}$/u.test(w)).length;
  const pick = score(runs16) >= score(runs8) * 0.8 ? runs16 : runs8;
  const text = pick.join('\n').replace(/\r/g, '\n').replace(/[^\S\n]+/g, ' ').split('\n').filter(l => (l.match(/\p{L}/gu) || []).length > l.length * 0.5).join('\n');
  if (countWords(text) < 30) throw new Error('No vecā .doc faila tekstu nolasīt neizdevās. Atver to Word un saglabā kā .docx (Fails → Saglabāt kā → Word dokuments)');
  const r = linesToUnits(text); r.approx = true; return r;
}
function linesToUnits(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  return { units: [{ label: 'Dokumenta teksts', text: lines.join('\n') }], headings: false };
}
async function readPdf(file) {
  await ensurePdfjs();
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise, units = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const tc = await (await pdf.getPage(i)).getTextContent(); let s = '';
    tc.items.forEach(it => { s += it.str + (it.hasEOL ? '\n' : ' '); });
    units.push({ label: 'Lappuse ' + i, text: fixHyphen(s.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n')) });
  }
  return { units, headings: false, pdf: true };
}

/* --- Kopējā ieeja --- */
const sniffKind = async file => {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return 'pdf';
  if (head[0] === 0xD0 && head[1] === 0xCF && head[2] === 0x11 && head[3] === 0xE0) return 'doc';
  if (head[0] === 0x50 && head[1] === 0x4B) return 'zip';
  if (head[0] === 0x7B && head[1] === 0x5C && head[2] === 0x72) return 'rtf';
  return 'text';
};
async function extractUnits(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase(), kind = await sniffKind(file);
  if (kind === 'pdf') return { ...(await readPdf(file)), kind: 'pdf' };
  if (kind === 'doc') return { ...(await readDoc(file)), kind: 'doc' };
  if (kind === 'rtf') return { ...(await readRtf(file)), kind: 'rtf' };
  if (kind === 'zip') {
    if (ext === 'odt' || ext === 'ott') return { ...(await readOdt(file)), kind: 'odt' };
    if (ext === 'docx' || ext === 'docm' || ext === 'dotx') return { ...(await readDocx(file)), kind: 'docx' };
    if (ext === 'pages') throw new Error('Apple Pages failu pārlūks nolasīt nevar. Pages: Fails → Eksportēt uz → Word (.docx) vai PDF');
    if (/^(pptx|xlsx|zip)$/.test(ext)) throw new Error('Šis ir prezentācijas/tabulas/arhīva fails. Ieliec darbu kā .docx, .odt vai .pdf');
    try { return { ...(await readDocx(file)), kind: 'docx' }; } catch (e) { return { ...(await readOdt(file)), kind: 'odt' }; }
  }
  if (/^(jpe?g|png|heic|webp|gif|tiff?|bmp)$/.test(ext)) throw new Error('Attēlā tekstu nolasīt nevar. Ieliec darbu kā .docx vai PDF ar tekstu (nevis skenētu)');
  const text = await file.text();
  if (ext === 'html' || ext === 'htm' || /^\s*<(!doctype|html)/i.test(text)) return { ...htmlBlocks(text), kind: 'html' };
  if (/[\u0000-\u0008]/.test(text.slice(0, 2000))) throw new Error(`Formātu .${ext} neatpazīst. Atbalstīti: ${FORMAT_LIST}`);
  return { ...linesToUnits(text), kind: ext === 'md' ? 'md' : 'txt' };
}
