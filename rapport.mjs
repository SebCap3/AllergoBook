// Fabrique le PDF de consultation. Tout se passe sur l'appareil : aucune donnée n'est envoyée.
import {PDFDocument, StandardFonts, rgb} from './pdf-lib.min.mjs';

const L = 595.28, H = 841.89, M = 46, BAS = 58;
const ENCRE = rgb(.06, .15, .18), GRIS = rgb(.36, .44, .47), TRAIT = rgb(.82, .86, .87), BLEU = rgb(.05, .42, .5), FOND = rgb(.92, .96, .96), ROUGE = rgb(.7, .15, .12), BLANC = rgb(1, 1, 1);

export async function rapport(D) {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Suivi de désensibilisation'); pdf.setLanguage('fr-FR'); pdf.setCreator('Suivi de désensibilisation');
  const N = await pdf.embedFont(StandardFonts.Helvetica), G = await pdf.embedFont(StandardFonts.HelveticaBold);
  // Les polices standard ne connaissent pas tous les caractères (émojis…) : on les remplace au lieu d'échouer
  const ok = new Map(), net = s => [...String(s ?? '').normalize('NFC').replace(/[\u202f\u00a0\t]/g, ' ').replace(/\r/g, '').replace(/→/g, '>').replace(/ ?\p{Extended_Pictographic}\uFE0F?/gu, '')].map(c => {
    if (c === '\n') return c;
    if (!ok.has(c)) { try { N.encodeText(c); ok.set(c, c); } catch { ok.set(c, /\p{Extended_Pictographic}|\p{M}|\u200d/u.test(c) ? '' : '?'); } }
    return ok.get(c);
  }).join('');
  const lignes = (txt, larg, t = 10, f = N) => net(txt).split('\n').flatMap(par => {
    const out = []; let l = '';
    for (let mot of par.split(' ')) {
      while (f.widthOfTextAtSize(mot, t) > larg) { let k = mot.length; while (k > 1 && f.widthOfTextAtSize(mot.slice(0, k), t) > larg) k--; if (l) { out.push(l); l = ''; } out.push(mot.slice(0, k)); mot = mot.slice(k); }
      const e = l ? l + ' ' + mot : mot;
      if (f.widthOfTextAtSize(e, t) > larg) { out.push(l); l = mot; } else l = e;
    }
    out.push(l); return out;
  });
  let p, y;
  const page = () => { p = pdf.addPage([L, H]); y = H - M; };
  const place = h => { if (y - h < BAS) { page(); return true; } return false; };
  const ecrire = (s, x, yy, t = 10, f = N, color = ENCRE) => p.drawText(net(s), {x, y: yy, size: t, font: f, color});
  const para = (s, {x = M, larg = L - 2 * M, t = 10, f = N, c = ENCRE} = {}) => { for (const l of lignes(s, larg, t, f)) { place(t * 1.4); y -= t * 1.4; ecrire(l, x, y + t * .3, t, f, c); } };
  const titre = (s, suite = 60) => { y -= 16; place(30 + suite); y -= 18; ecrire(s, M, y, 14, G, BLEU); y -= 7; p.drawLine({start: {x: M, y}, end: {x: L - M, y}, thickness: 1, color: BLEU}); y -= 5; };
  const paires = P => { for (const [k, v] of P) { const a = lignes(v, L - 2 * M - 160); place(a.length * 14 + 5); y -= 5; ecrire(k, M, y - 9, 10, N, GRIS); for (const l of a) { ecrire(l, M + 160, y - 9, 10, G); y -= 14; } } };

  page();
  // En-tête
  p.drawRectangle({x: 0, y: H - 104, width: L, height: 104, color: BLEU});
  ecrire('Suivi de désensibilisation', M, H - 48, 22, G, BLANC);
  ecrire(D.periode, M, H - 68, 11, N, BLANC);
  if (D.patient || D.medecin) ecrire([D.patient && 'Patient : ' + D.patient, D.medecin && 'Médecin : ' + D.medecin].filter(Boolean).join('     '), M, H - 86, 11, N, BLANC);
  y = H - 108;

  if (D.resume) {
    titre('Traitement et bilan'); paires(D.resume.traitement); y -= 16;
    const C = D.resume.chiffres, w = (L - 2 * M - 12 * (C.length - 1)) / C.length; place(64); y -= 58;
    C.forEach(([v, lib], i) => { const x = M + i * (w + 12); p.drawRectangle({x, y, width: w, height: 58, color: FOND}); ecrire(v, x + 10, y + 27, 21, G, BLEU); ecrire(lib, x + 10, y + 11, 9.5, N, GRIS); });
    y -= 4;
  }
  if (D.aller) {
    titre('Allergies');
    if (!D.aller.L.length) para('Aucune allergie renseignée.', {c: GRIS});
    for (const [nom, type, txt] of D.aller.L) { const g = lignes(nom, 160, 10, G), a = lignes(txt, L - 2 * M - 175), h = Math.max(g.length * 13 + (type ? 11 : 0), a.length * 14); place(Math.min(h, 200) + 6); y -= 6; g.forEach((l, i) => ecrire(l, M, y - 9 - i * 13, 10, G)); if (type) ecrire(type, M, y - 9 - g.length * 13, 9, N, GRIS); let bas = y - h; for (const l of a) { if (y - 14 < BAS) { page(); bas = y; } ecrire(l, M + 175, y - 9); y -= 14; } y = Math.min(y, bas); }
  }
  if (D.aller?.E.length) {
    titre('Réactions à élucider');
    para('Plusieurs aliments avaient été mangés : le responsable n’est pas identifié.', {c: GRIS}); if (D.aller.rev) para('Reviennent plusieurs fois : ' + D.aller.rev, {f: G});
    y -= 4; for (const [d, g, txt] of D.aller.E) { const a = lignes(txt, L - 2 * M - 125), h = Math.max(26, a.length * 14); place(h + 5); y -= 5; ecrire(d, M, y - 9, 10, G); ecrire('Réaction ' + g, M, y - 21, 9, N, g === 'grave' ? ROUGE : GRIS); a.forEach((l, i) => ecrire(l, M + 125, y - 9 - i * 14)); y -= h; }
  }
  if (D.questions) { titre('Mes questions'); para(D.questions, {t: 11}); }
  if (D.notes) {
    titre('Réactions et notes');
    if (!D.notes.length) para('Aucune réaction ni note sur la période.', {c: GRIS});
    for (const [d, quoi, txt] of D.notes) { const a = lignes(txt, L - 2 * M - 125); place(Math.min(a.length, 4) * 14 + 8); y -= 6; const h = y; ecrire(d, M, h - 9, 10, G); if (quoi) ecrire(quoi, M, h - 21, 9, N, ROUGE); let bas = h - (quoi ? 26 : 14); for (const l of a) { if (y - 14 < BAS) { page(); bas = y; } ecrire(l, M + 125, y - 9); y -= 14; } y = Math.min(y, bas); }
  }
  if (D.non) {
    titre('Doses non prises');
    if (!D.non.liste.length) para('Aucune dose manquée sur la période.', {c: GRIS});
    else { para(D.non.motifs, {f: G}); y -= 4; for (const [d, m] of D.non.liste) { const a = lignes(m, L - 2 * M - 125); place(a.length * 14 + 3); y -= 3; ecrire(d, M, y - 9); for (const l of a) { ecrire(l, M + 125, y - 9, 10, N, GRIS); y -= 14; } } }
  }
  if (D.mois) {
    titre('Calendrier des prises', 150);
    const c = 21, w = c * 7, ec = (L - 2 * M - 3 * w) / 2;
    for (let i = 0; i < D.mois.length; i += 3) {
      const R = D.mois.slice(i, i + 3), h = 34 + Math.max(...R.map(m => Math.ceil((m.vide + m.jours.length) / 7))) * c; place(h); const h0 = y;
      R.forEach((m, j) => {
        const x0 = M + j * (w + ec); ecrire(m.nom, x0, h0 - 14, 10.5, G);
        'LMMJVSD'.split('').forEach((l, k) => ecrire(l, x0 + k * c + 7, h0 - 26, 7.5, N, GRIS));
        m.jours.forEach(({s, note}, k) => {
          const q = m.vide + k, x = x0 + q % 7 * c, yy = h0 - 30 - (Math.floor(q / 7) + 1) * c, b = {x: x + 1, y: yy + 1, width: c - 2, height: c - 2};
          if (s === 'pris') p.drawRectangle({...b, color: BLEU}); else if (s === 'non') p.drawRectangle({...b, borderColor: ROUGE, borderWidth: 1.2}); else if (s === 'vide') p.drawRectangle({...b, borderColor: GRIS, borderWidth: .7, borderDashArray: [2, 2]});
          const t = String(k + 1); ecrire(t, x + (c - N.widthOfTextAtSize(t, 8.5)) / 2, yy + 7.5, 8.5, s === 'pris' ? G : N, s === 'pris' ? BLANC : s === 'non' ? ROUGE : GRIS);
          if (note) p.drawCircle({x: x + c - 4.5, y: yy + c - 4.5, size: 1.8, color: s === 'pris' ? rgb(1, .81, .2) : ROUGE});
        });
      });
      y -= h + 4;
    }
    place(14); y -= 12; ecrire('Plein : prise effectuée.  Contour rouge : non prise.  Pointillés : non renseigné.  Point : note ce jour-là.', M, y, 8.5, N, GRIS); y -= 4;
  }
  if (D.sym) {
    titre('Symptômes et médicaments', D.sym.vide ? 20 : 190);
    if (D.sym.vide) para('Aucun relevé sur la période.', {c: GRIS});
    else {
      paires(D.sym.infos); y -= 8; place(150); y -= 14; ecrire('Gêne moyenne ' + D.sym.unite + ', sur 9 (nez, yeux et respiration)', M, y, 9.5, G);
      const h = 88, B = D.sym.barres, max = Math.max(3, ...B.map(b => b[1] || 0)) > 6 ? 9 : Math.max(3, ...B.map(b => b[1] || 0)) > 3 ? 6 : 3, x0 = M + 20, w = (L - M - x0) / B.length, y0 = y - 14 - h;
      for (const v of [0, max / 3, max * 2 / 3, max]) { const yy = y0 + v / max * h; p.drawLine({start: {x: x0, y: yy}, end: {x: L - M, y: yy}, thickness: .5, color: TRAIT}); ecrire(String(v), M + 4, yy - 3, 8, N, GRIS); }
      const pas = Math.ceil(B.length * 36 / (L - M - x0));
      B.forEach(([lab, v], i) => { const lw = Math.min(26, w - 2); if (v !== null) p.drawRectangle({x: x0 + i * w + (w - lw) / 2, y: y0, width: lw, height: Math.max(1.2, v / max * h), color: BLEU}); if (i % pas === 0) { const t = net(lab); ecrire(t, x0 + i * w + (w - N.widthOfTextAtSize(t, 8)) / 2, y0 - 11, 8, N, GRIS); } });
      y = y0 - 18;
      if (D.sym.fortes.length) { place(34); y -= 14; ecrire('Jours de forte gêne', M, y, 10, G); y -= 4; for (const [d, m] of D.sym.fortes) { const a = lignes(m, L - 2 * M - 125); place(a.length * 14 + 3); y -= 3; ecrire(d, M, y - 9); for (const l of a) { ecrire(l, M + 125, y - 9); y -= 14; } } }
    }
  }
  if (D.rdvs) {
    titre('Rendez-vous précédents');
    if (!D.rdvs.length) para('Aucun compte rendu sur la période.', {c: GRIS});
    for (const [d, avec, txt] of D.rdvs) { place(46); y -= 16; ecrire(d + (avec ? ', ' + avec : ''), M, y, 10.5, G); y -= 2; para(txt); y -= 4; }
  }
  if (D.flacons) { titre('Flacons et renouvellement'); paires(D.flacons); }
  if (D.detail) {
    const X = [M, M + 92, M + 134, M + 236, M + 312], fl = L - M - X[4];
    titre('Détail des prises');
    const tete = () => { y -= 15; ['Date', 'Heure', 'Dose', 'Flacon', 'Remarque'].forEach((s, i) => ecrire(s, X[i], y + 3, 9, G, GRIS)); p.drawLine({start: {x: M, y: y - 1}, end: {x: L - M, y: y - 1}, thickness: .7, color: TRAIT}); };
    tete();
    for (const r of D.detail) {
      const cel = [92, 42, 102, 76].map((w, i) => lignes(r[i], w - 6, 9)).concat([lignes(r[4], fl, 9)]), h = Math.min(Math.max(...cel.map(a => a.length)), 45) * 11.5 + 4;
      if (place(h)) tete();
      cel.forEach((a, i) => a.slice(0, 45).forEach((l, k) => ecrire(l, X[i], y - 11 - k * 11.5, 9, N, r[5] && i === 2 ? ROUGE : ENCRE))); y -= h; p.drawLine({start: {x: M, y}, end: {x: L - M, y}, thickness: .4, color: TRAIT});
    }
  }

  const propres = pdf.getPageCount(), rates = [];
  for (const a of D.annexes || []) {
    try {
      if (a.type === 'application/pdf') { const src = await PDFDocument.load(await a.blob.arrayBuffer()); for (const q of await pdf.copyPages(src, src.getPageIndices())) pdf.addPage(q); }
      else {
        // Passage par un canevas : remet la photo à l'endroit et allège le fichier
        const u = URL.createObjectURL(a.blob), im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        const j = await pdf.embedJpg(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .86))).arrayBuffer()); c.width = 0;
        page(); ecrire(a.titre, M, y - 8, 12, G, BLEU); const s = j.scaleToFit(L - 2 * M, H - M - BAS - 28); p.drawImage(j, {x: (L - s.width) / 2, y: H - M - 24 - s.height, width: s.width, height: s.height});
      }
    } catch (e) { console.warn(e); rates.push(a.titre); }
  }
  // Pied de page sur les pages du rapport seulement, pour ne pas écrire sur les documents joints
  pdf.getPages().slice(0, propres).forEach((q, i) => { p = q; ecrire('Carnet personnel tenu par le patient. ' + D.edite, M, 30, 8, N, GRIS); const t = `${i + 1} / ${propres}`; ecrire(t, L - M - N.widthOfTextAtSize(t, 8), 30, 8, N, GRIS); });
  return {blob: new Blob([await pdf.save()], {type: 'application/pdf'}), pages: pdf.getPageCount(), rates};
}
