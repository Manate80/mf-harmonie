// MF Harmonie — Impression des paroles (règle unique, identique pour toutes les chansons, admin et élèves)
// Mise en page choisie par l'utilisateur, jamais par l'ordinateur : traduction « dessous » (par défaut) ou « sur le côté », paroles sur 1 ou 2 lignes (2 par défaut)
function _mfPlaceMode(opts, mode) {
  if (opts.basique) return { opts, mode };
  return { opts: Object.assign({}, opts, { place: opts.place === 'cote' ? 'cote' : 'dessous' }), mode: mode === '1' ? '1' : '2' };
}
function _imprimerAvecChoixPlace(c, cid, trad, mode, facteur, align, opts, raison) {
  const pm = _mfPlaceMode(opts, mode);
  _imprimerStarterParolesAvecTrad(c, cid, trad, pm.mode, facteur, align, true, raison, pm.opts);
}
// Main des diagrammes imprimés : on lit le bouton Droitier / Gaucher de la fiche affichée à l'écran
// (iframe de la fiche, y compris dans une vue élève ouverte depuis l'admin). Sans fiche visible :
// préférence de l'élève (« Ma vue de l'ukulélé »). Par défaut : droitier.
function _mfMainImpression(cid) {
  const lire = f => {
    try {
      const d = f.contentDocument; if (!d) return null;
      const bg = d.getElementById('btn-main-gaucher'), bd = d.getElementById('btn-main-droitier');
      if (bg || bd) return (bg && bg.classList.contains('on')) ? 'gaucher' : 'droitier';
    } catch (e) {}
    return null;
  };
  const visible = f => { try { return !!(f.offsetParent || f.getClientRects().length); } catch (e) { return false; } };
  const cidBase = String(cid || '').replace(/-imp$/, '');
  // 1) L'iframe de la fiche liée à ce bouton d'impression
  const cibles = [document.getElementById(cidBase + '-frame'), document.getElementById(cidBase), document.getElementById(cid)];
  for (const el of cibles) {
    if (!el) continue;
    const frames = el.tagName === 'IFRAME' ? [el] : Array.from(el.querySelectorAll('iframe'));
    for (const f of frames) { const m = lire(f); if (m) return m; }
  }
  // 2) Toute fiche visible, y compris dans une vue imbriquée (même site)
  const chercher = (doc, prof) => {
    if (!doc || prof > 3) return null;
    for (const f of Array.from(doc.querySelectorAll('iframe'))) {
      if (!visible(f)) continue;
      const m = lire(f); if (m) return m;
      let sous = null; try { sous = f.contentDocument; } catch (e) {}
      const r = chercher(sous, prof + 1); if (r) return r;
    }
    return null;
  };
  const m = chercher(document, 0); if (m) return m;
  // 3) Préférence de l'élève
  try { if (typeof eleveActif !== 'undefined' && eleveActif && String(eleveActif.vueUkulele || '').indexOf('gaucher') === 0) return 'gaucher'; } catch (e) {}
  return 'droitier';
}
// Frappe MAIN ('M') : main à plat qui frappe les cordes (reggae). Dessin orange, à la taille du texte.
function _mfMainImpr() { return '<span style="color:#f39c12;display:inline-block;"><svg viewBox="0 0 24 24" width="0.9em" height="1em" fill="currentColor" style="vertical-align:-0.12em"><rect x="5" y="4" width="3" height="11" rx="1.5"/><rect x="8.6" y="2" width="3" height="12" rx="1.5"/><rect x="12.2" y="2.5" width="3" height="12" rx="1.5"/><rect x="15.8" y="5" width="3" height="10" rx="1.5"/><path d="M5 12h13.8v4.5a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6z"/><rect x="1.8" y="10.5" width="3" height="7.5" rx="1.5" transform="rotate(-35 3.3 14.25)"/></svg></span>'; }
// Flèche bas LONGUE ('L') à l'impression : la même que dans l'admin, pour toutes les impressions (admin et élèves)
function _mfFlecheLongueImpr() {
  return '<span style="display:inline-block;transform:translateY(-.262em) scaleY(1.75);transform-origin:50% 0;">↓</span>';
}
function _mfDictParMain(main) {
  if (main === 'gaucher') {
    if (typeof getAccordsDictParMain === 'function') return getAccordsDictParMain('gaucher');
    if (typeof getAccordsEleveDictParMain === 'function') return getAccordsEleveDictParMain('gaucher');
  }
  return getAccordsDict();
}
function _imprimerStarterParolesAvecTrad(c, cid, trad, mode, facteurTaille, decalAccords, avecTrad, raisonTrad, opts) {
  opts = opts || {};
  // Réglage unique, choisi par l'admin pour TOUTES les chansons : impression sur 2 pages (gros caractères). Jamais choisi automatiquement.
  const deuxPages = (function() { try { return localStorage.getItem('mfhi5_impression_2pages') === '1'; } catch (e) { return false; } })();
  mode = mode || 'auto'; facteurTaille = facteurTaille || 1; decalAccords = decalAccords || 0;
  // « 2 lignes » range déjà les paroles en 2 colonnes alignées : le découpage « 2 colonnes par couleur » en plus donnerait 4 colonnes minuscules.
  // On applique donc la même mise en page (traduction sous la chanson, qui suit exactement l'affichage des paroles).
  if (opts.place === 'dessous2') opts = Object.assign({}, opts, { place: 'dessous' });
  if (!opts.cols3) { const pm = _mfPlaceMode(opts, mode); opts = pm.opts; mode = pm.mode; } // choix de l'utilisateur : dessous / côté, 1 ou 2 lignes
  const esc = t => String(t == null ? '' : t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const demi = (typeof cfTransposeDemi !== 'undefined' && cfTransposeDemi[cid]) || (typeof _htmlTransposeState !== 'undefined' && _htmlTransposeState[c.id]) || 0; // tonalité choisie à l'écran
  // Lignes « ✏️ Modifier les lignes » (c.svgImpression) : utilisées seulement si elles ont EXACTEMENT les mêmes accords, dans le même ordre,
  // que le chant publié (c.svg). Sinon elles sont anciennes (chant corrigé depuis) : on imprime le chant tel qu'il est à l'écran.
  const _suiteAccords = h => { const re = /<span[^>]*class=["'][^"']*\b(?:accord|chb|ch)\b[^"']*["'][^>]*>([^<]*)<\/span>/gi; const r = []; let m;
    while ((m = re.exec(h || ''))) { const t = (m[1] || '').replace(/\s+/g, ''); if (t) r.push(t); } return r.join(' '); };
  const _imprOk = !opts.basique && c.svgImpression && _suiteAccords(c.svgImpression) === _suiteAccords(c.svg);
  const htmlTr = transposerHTMLAccords((_imprOk ? c.svgImpression : c.svg).trim(), demi);
  // Tonalité d'origine = 1er accord réellement reconnu dans la fiche (même détection que les diagrammes)
  const o = (opts.basique ? (function() { const k = _basiqueCleOrigine(c.svg); return k ? k.tonique : null; })() : null) ?? (function() { for (const x of detecterAccordsHTML(c.svg)) { const i = _cfNoteIdx(x); if (i !== null) return i; } return _cfTonaliteOrigine(c.svg); })();
  const nomTon = o === null ? '' : (_NOTES_FR_PDF.find(x => x[1] === (((o + demi) % 12) + 12) % 12) || [''])[0];
  const idxTon = o === null ? null : (((o + demi) % 12) + 12) % 12;
  const lettreTon = idxTon === null ? '' : NOTES_CHROMATIQUES[idxTon];
  const ent = (typeof window.ocGetEntreprise === 'function') ? window.ocGetEntreprise() : { tel:'87 31 77 57', email:'mf.harmoniedesiles@gmail.com' };
  const logo = window.LOGO_MF_BASE64 || '';
  const rythme = opts.basique ? '' : (c.type || c.rythme || '');
  const frappe = opts.basique ? [] : videoVisuelFrappe(c);
  // Flèche longue dans le pattern : toutes les lettres B/H descendent d'autant, pour rester alignées et ne jamais toucher la flèche
  const _flL = frappe.indexOf('L') >= 0 ? ' style="margin-top:12px;"' : '';
  const fl = frappe.map(f => {
    if (f === '-') return '<div class="mfp-fc"><span class="mfp-f mfp-s">·</span><span class="mfp-fl"' + _flL + '></span></div>';
    if (f === 'M') return '<div class="mfp-fc"><span class="mfp-f">' + _mfMainImpr() + '</span><span class="mfp-fl"' + _flL + '></span></div>';
    const bas = f === 'B' || f === 'b' || f === 'L', pale = f === 'b' || f === 'h';
    return '<div class="mfp-fc"><span class="mfp-f ' + (bas ? 'mfp-bas' : 'mfp-haut') + (pale ? ' mfp-p' : '') + '">' + (f === 'L' ? _mfFlecheLongueImpr() : (bas ? '↓' : '↑')) + '</span><span class="mfp-fl"' + _flL + '>' + (bas ? 'B' : 'H') + '</span></div>';
  }).join('');
  const accords = detecterAccordsHTML(htmlTr);
  // Accords entre parenthèses, ex. (F7) : ils ont aussi leur diagramme. Et le nom écrit dans les paroles est gardé (Bb reste Bb, pas A#).
  const nomParoles = {};
  (function () {
    const ENH = {'Db':'C#','Eb':'D#','Gb':'F#','Ab':'G#','Bb':'A#'};
    const re = /<span[^>]*class=["'][^"']*\b(?:accord|chb|ch)\b[^"']*["'][^>]*>([^<]*)<\/span>/gi; let m;
    while ((m = re.exec(htmlTr || ''))) {
      const t = (m[1] || '').trim().replace(/^\(\s*/, '').replace(/\s*\)$/, '');
      const n = t.match(/^[A-G][#b]?/); if (!n) continue;
      const acc = (ENH[n[0]] || n[0]) + t.slice(n[0].length);
      if (accords.indexOf(acc) < 0) accords.push(acc);
      if (!nomParoles[acc]) {
        // Bb : les deux noms, Bb/A# (seulement pour Bb)
        nomParoles[acc] = n[0] === 'Bb' ? t + '/A#' + t.slice(2) : t;
      }
    }
  })();
  // Diagrammes : droitier ou gaucher selon le bouton 🤜 Droitier / 🤛 Gaucher de la fiche affichée
  const mainImp = _mfMainImpression(cid);
  const dict = _mfDictParMain(mainImp);
  const diag = accords.filter(a => dict[a]).map(a => '<div class="mfp-d">' + genDiagAdmin(a, false, mainImp) + '<div class="mfp-dn">' + esc(nomParoles[a] || String(dict[a].nom || a).split('/')[0].trim()) + '</div></div>').join('');
  const _motifTitreSection = /^(intro|coupl\w*|pr[eé]-?refrain|refrain|pont|finale?|solo|instrumentale|outro)\s*\d*\s*:?$/i;
  const _sa = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (trad && !opts.json) trad = trad.filter(l => !_motifTitreSection.test(String(l.t || '').trim()) && _sa(l.t) !== _sa(c.titre));
  // Voix (parenthèses bleues…) : seulement si la ligne de paroles correspondante en a (sinon une parenthèse d'explication resterait bleue à tort)
  // Ligne de traduction entièrement entre ( ), { } ou * * = ligne de voix : toujours en couleur, même si le nombre de lignes diffère
  const ligneVoix = t => /^\s*([\"“].*[\"”]|\{.*\}|\*.*\*)\s*[.,;!?…]*\s*$/.test(String(t || ''));
  const txtT = l => ((l.voix || (opts.tradComplete && ligneVoix(l.t))) && typeof _mfTradVoixHtml === 'function') ? _mfTradVoixHtml(l.t) : esc(l.t);
  const colL = l => l.json ? l.col : (_couleurPalettePrint(l.col) || '#000');
  const boite = arr => { let precS = null; return '<div class="mfp-trad">' + arr.map(l => { const nouv = precS !== null && l.sec !== precS; precS = l.sec; return '<div class="mfp-tl' + (nouv ? ' mfp-tsec' : '') + '" style="color:' + colL(l) + '">' + txtT(l) + '</div>'; }).join('') + '</div>'; };
  const cols3 = !!(opts.cols3 && trad && trad.length);
  const nbTrad = trad ? trad.length : 0;
  const dessous2 = !!(trad && nbTrad && !cols3 && opts.place === 'dessous2');
  const dessous = dessous2 || !!(trad && nbTrad && !cols3 && (opts.place === 'dessous' || ((opts.place || 'auto') === 'auto' && (opts.nbParoles || nbTrad) <= 14)));
  let tradHtml = '';
  if (cols3) tradHtml = '<div class="mfp-r3">' + boite((opts.tradEn && opts.tradEn.length) ? opts.tradEn : trad.map(l => Object.assign({}, l, { t: '' }))) + boite(trad) + '</div>';
  else if (trad && nbTrad && !dessous) tradHtml = boite(trad);
  let dessousHtml = '';
  if (dessous) {
    const corps = arr => { let precSec = null; return arr.map(l => {
      const nouv = precSec !== null && l.sec !== precSec; precSec = l.sec;
      return '<div class="mfp-bl' + (nouv ? ' mfp-bsec' : '') + '" data-o="' + esc(l.o || '') + '" style="color:' + colL(l) + '">' + txtT(l) + '</div>';
    }).join(''); };
    if (dessous2) {
      // 2 colonnes : couplets + pont à gauche, refrain + finale à droite (même répartition que les paroles)
      const aDroite = l => { let col = String(colL(l)).trim(); const m = col.match(/^#([0-9a-f]{6})$/i);
        if (m) col = 'rgb(' + parseInt(m[1].slice(0, 2), 16) + ',' + parseInt(m[1].slice(2, 4), 16) + ',' + parseInt(m[1].slice(4), 16) + ')';
        const v = _couleurPalettePrint(col); return v === '#FF0000' || v === '#0070C0'; };
      dessousHtml = '<div class="mfp-below mfp-below2"><div class="mfp-bc">' + corps(trad.filter(l => !aDroite(l))) + '</div><div class="mfp-bc">' + corps(trad.filter(aDroite)) + '</div></div>';
    } else dessousHtml = '<div class="mfp-below">' + corps(trad) + '</div>';
  }

  // Main + légende des doigts (mêmes couleurs que la fiche Starter), à la place du logo
  const mainSvg = _apepeSvgMain().replace('width="36" height="50"', 'width="52" height="72"');
  const legendeMain = '<div class="mfp-leg">' + [['index','Index'],['majeur','Majeur'],['annulaire','Annulaire'],['auriculaire','Auriculaire']].map(f =>
    '<div><i style="background:' + APEPE_CLR_D[f[0]] + ';"></i><span>' + f[1] + '</span></div>').join('') + '</div>';
  // Diagrammes d'accords sous le titre (colonne du milieu) : l'en-tête est plus bas, donc les paroles peuvent être plus grosses.
  // Au-delà de 7 diagrammes, ils restent sur leur propre rangée, pleine largeur.
  const nbDiag = accords.filter(a => dict[a]).length;
  const diagDansEntete = nbDiag > 0 && nbDiag <= 7;
  const entete = '<div class="mfp-head">'
    + '<div class="mfp-hl">' + mainSvg + legendeMain + '</div>'
    + '<div class="mfp-hc"><div class="mfp-titre">' + esc(c.titre) + '</div>'
    + '<div class="mfp-co">MF Harmonie des Îles (tél ' + esc(ent.tel) + ', ' + esc(ent.email) + ')</div>'
    + (c.artiste ? '<div class="mfp-sous">Interprète : ' + esc(c.artiste) + '</div>' : '')
    + (c.auteur ? '<div class="mfp-sous">Auteur / Compositeur : ' + esc(c.auteur) + '</div>' : '')
    + (diagDansEntete ? '<div class="mfp-diags">' + diag + '</div>' : '')
    + '</div>'
    + '<div class="mfp-hr"><div class="mfp-rythme">' + esc(rythme) + '</div>'
    + (nomTon ? '<div class="mfp-cle">Clé ' + esc(lettreTon) + ' / ' + esc(nomTon) + '</div>' : '')
    + '<div class="mfp-pat">' + fl + '</div></div></div>'
    + (diag && !diagDansEntete ? '<div class="mfp-diags">' + diag + '</div>' : '');

  const css = '<style>@page{size:A4;margin:5mm;}html,body{margin:0!important;padding:0!important;background:#fff!important;}'
    + '.mfp-outer{width:755px;overflow:hidden;font-family:Georgia,serif;}.mfp-page{transform-origin:top left;}'
    + '.mfp-head{display:flex;align-items:flex-start;gap:10px;margin-bottom:6px;}'
    + '.mfp-hl{width:90px;flex:none;text-align:left;}.mfp-leg{display:flex;flex-direction:column;gap:2px;margin-top:4px;}'
    + '.mfp-leg div{display:flex;align-items:center;gap:4px;font-size:11px;color:#222;}.mfp-leg i{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none;}'
    + '.mfp-hc{flex:1;min-width:0;text-align:center;}.mfp-hr{flex:none;text-align:center;min-width:170px;}'
    + '.mfp-titre{font-size:27px;font-weight:700;color:#c0392b;text-transform:uppercase;}'
    + '.mfp-sous{font-size:16px;color:#222;}.mfp-co{font-size:11px;color:#222;margin-top:4px;white-space:nowrap;}'
    + '.mfp-rythme{font-size:19px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:2px;}.mfp-cle{font-size:16px;color:#2e9e6b;}'
    + '.mfp-pat{display:flex;justify-content:center;gap:3px;margin-top:4px;}.mfp-fc{display:flex;flex-direction:column;align-items:center;width:18px;}'
    + '.mfp-f{font-size:34px;font-weight:900;line-height:34px;}.mfp-bas{color:#e74c3c;}.mfp-haut{color:#27ae60;}.mfp-p{opacity:.45;}.mfp-s{color:#bbb;font-size:20px;}'
    + '.mfp-fl{font-size:13px;color:#222;}'
    + '.mfp-diags{display:flex;flex-wrap:nowrap;justify-content:center;gap:0 8px;margin:2px 0 8px 0;}.mfp-d{text-align:center;zoom:.6;flex:none;}.mfp-dn{font-size:28px;font-weight:600;line-height:1.1;color:#111;width:0;min-width:100%;}'
    + '.mfp-d [style*="background:#FFFFFF"]{background:#333!important;}'
    + '.mfp-main{display:flex;align-items:flex-start;gap:14px;}.mfp-left{flex:1 1 58%;min-width:0;}.mfp-right{flex:0 0 34%;}.mfp-seul .mfp-left{flex:1 1 100%;}'
    + '.mfp-trad{border:2px solid #333;border-radius:4px;padding:10px 12px;box-sizing:border-box;}.mfp-fit .mfp-trad{height:0!important;overflow:hidden;padding:0!important;border:0!important;}.mfp-al{position:relative;padding:0!important;}.mfp-al .mfp-tl{position:absolute;left:8px;right:6px;line-height:1.2!important;margin:0;}.mfp-tl{font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.9;}.mfp-tsec{margin-top:.45em;}.mfp-right .mfp-tsec{margin-top:0!important;}.mfp-right .mfp-tl{margin-bottom:0!important;line-height:1.25!important;}'
    + '.mfp-r3{display:flex;gap:8px;align-items:flex-start;}.mfp-r3 .mfp-trad{flex:1 1 0;min-width:0;}.mfp-below{margin-top:8px;border-top:1px solid #444;padding-top:6px;font-family:Arial,Helvetica,sans-serif;font-size:14px;}.mfp-below2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:16px;}.mfp-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);}.mfp-col{min-width:0;}.mfp-bl{line-height:1.25;margin:0;}.mfp-bsec{margin-top:.6em;}'
    + '.mfp-left .taille-ctrl,.mfp-left button,.mfp-left select,.mfp-left .btn-fullscreen,.mfp-left .fond-popup,.mfp-left .popup,.mfp-left #pe,.mfp-left .pe-fermer,.mfp-left .sec-metro{display:none!important;}'
    + '*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}'
    + 'html,body,.mfp-outer,.mfp-page{overflow:hidden!important;}*{scrollbar-width:none!important;}*::-webkit-scrollbar{display:none!important;width:0!important;height:0!important;}.mfp-left,.mfp-left *{overflow:visible!important;}'
    + '.mfp-left{zoom:1.3;}.mfp-left *{max-width:none!important;box-shadow:none!important;border:none!important;outline:none!important;font-weight:400!important;}'
    + '.mfp-left .ligne{white-space:nowrap!important;flex-wrap:nowrap!important;margin-bottom:2px!important;}.mfp-left .ligne,.mfp-left .ligne *{opacity:1!important;}'
    + '.mfp-left .paire{display:flex!important;align-items:flex-end;gap:0 .45em;width:max-content!important;}.mfp-left .paire>.ligne{flex:none;width:max-content!important;}'
    + (deuxPages ? 'html,body,.mfp-outer,.mfp-page{overflow:visible!important;}.ligne,.paire,.mfp-tl,.mfp-bl,.mfp-head{break-inside:avoid;page-break-inside:avoid;}' : '')
    + '</style>';

  let html = htmlTr;
  const ouvre = '<div class="mfp-outer"><div class="mfp-page">' + entete + '<div class="mfp-main' + (tradHtml ? '' : ' mfp-seul') + '"><div class="mfp-left">';
  const ferme = '</div>' + (tradHtml ? '<div class="mfp-right">' + tradHtml + '</div>' : '') + '</div>' + dessousHtml + '</div></div>';
  html = /<body[^>]*>/i.test(html) ? html.replace(/<body[^>]*>/i, m => m + ouvre) : ouvre + html;
  html = html.includes('</body>') ? html.replace('</body>', ferme + '</body>') : html + ferme;
  html = html.includes('</head>') ? html.replace('</head>', css + '</head>') : css + html;
  html = injecterDictionnaireAccords(html);

  const ancien = document.getElementById('_iframe-impression-mf'); if (ancien) ancien.remove();
  const iframe = document.createElement('iframe');
  iframe.id = '_iframe-impression-mf';
  iframe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:800px;height:1200px;';
  document.body.appendChild(iframe);
  iframe.onload = function() { setTimeout(function() { try {
    const d = iframe.contentDocument, w = iframe.contentWindow;
    // Texte clair (fiche sombre à l'écran) → noir pour l'impression ; les autres couleurs (refrain rouge…) sont conservées
    // Couleurs du modèle PDF : Couplet noir, Pont vert vif, Refrain rouge vif, Finale bleu vif (toute autre teinte → noir)
    // Voix (hommes / femmes / mixte) : couleur propre + soulignement, jamais ramenées aux 4 couleurs de section
    const _CP_VOIX = { 'voix-hommes': '#0088D1', 'voix-femmes': '#D6317F', 'voix-mixte': '#00A040' };
    d.querySelectorAll('.mfp-left *').forEach(el => { const cv = Object.keys(_CP_VOIX).find(k => el.classList && el.classList.contains(k)); if (cv) { el.style.setProperty('color', _CP_VOIX[cv], 'important'); el.style.setProperty('text-decoration', 'underline', 'important'); return; } const v = _couleurPalettePrint(w.getComputedStyle(el).color); if (v) el.style.setProperty('color', v, 'important'); });
    // Mot de section en fin de ligne sous un accord SANS parenthèses (ex. « Avec elle. cou[C7]plet ») : imprimé comme [(C7)] :
    // le mot est caché, l'accord s'écrit (C7) dans la couleur de la section (couplet noir, refrain rouge, pont vert, ending bleu).
    d.querySelectorAll('.mfp-left .ligne').forEach(lig => {
      if (lig.querySelector('.ligne')) return;
      const segs = Array.from(lig.querySelectorAll('.seg')).filter(sg => sg.querySelector('.tx'));
      if (segs.length < 2) return;
      const txs = segs.map(sg => sg.querySelector('.tx').textContent);
      const tout = txs.join('');
      const mm = tout.match(/(^|[\s.,;!?…])(coupl\w*|pr[eé]-?refrain|refrain|finale?|ending|outro|pont)\s*\d*\s*$/i);
      if (!mm) return;
      const debut = tout.length - mm[0].length + mm[1].length;
      const avant = tout.slice(0, debut);
      if (!avant.trim()) return; // ligne qui n'est qu'un titre de section : traitée plus bas
      if (/^pont$/i.test(mm[2]) && !/[.,;!?…]\s*$/.test(avant)) return; // « pont » peut être une vraie parole
      const mot = mm[2].toLowerCase();
      const coul = /refrain/.test(mot) ? '#FF0000' : (/pont/.test(mot) ? '#00B050' : (/^(finale?|ending|outro)$/.test(mot) ? '#0070C0' : '#000000'));
      let pos = 0; const dedans = [];
      segs.forEach((sg, i) => { const deb = pos, fin = pos + txs[i].length; pos = fin;
        if (fin > debut) dedans.push({ sg, deb, coupe: Math.max(0, debut - deb) }); });
      const chs = dedans.filter(x => x.deb >= debut).map(x => x.sg.querySelector('.ch')).filter(ch => ch && ch.textContent.trim() && !/^\(.*\)$/.test(ch.textContent.trim()));
      if (!chs.length) return; // pas d'accord sur le mot : on n'y touche pas
      dedans.forEach(x => {
        const tx = x.sg.querySelector('.tx');
        const nds = []; const tw = d.createTreeWalker(tx, 4); let nd; while ((nd = tw.nextNode())) nds.push(nd);
        let garde = x.coupe;
        nds.forEach(n => { const l = n.textContent.length; if (garde >= l) { garde -= l; } else { n.textContent = n.textContent.slice(0, garde); garde = 0; } });
      });
      chs.forEach(ch => { ch.textContent = '(' + ch.textContent.trim() + ')'; ch.style.setProperty('color', coul, 'important'); });
    });
    // Accords en noir dans toutes les sections (seules les paroles gardent leur couleur)
    // Exception : les accords entre parenthèses, en fin de ligne, gardent la couleur de leur section (ils renvoient vers le couplet, le refrain…)
    d.querySelectorAll('.mfp-left .ch, .mfp-left .accord, .mfp-left .chb').forEach(el => {
      if (/^\(.*\)$/.test((el.textContent || '').trim())) return;
      el.style.setProperty('color', '#000', 'important');
      el.querySelectorAll('*').forEach(x => x.style.setProperty('color', '#000', 'important'));
    });
    d.querySelectorAll('.mfp-left *').forEach(el => { const bg = w.getComputedStyle(el).backgroundColor; const m = bg.match(/\d+/g); if (m && bg.indexOf('rgba(0, 0, 0, 0)') < 0 && (+m[0] + +m[1] + +m[2]) / 3 < 80) el.style.setProperty('background', 'transparent', 'important'); });
    // Retire les éléments d'écran (accords du bas, lecteur/pattern, légende des doigts, titre de la fiche)
    // et les noms de section : l'en-tête du PDF reprend déjà la main, le pattern et les diagrammes.
    const left = d.querySelector('.mfp-left');
    const norm = x => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const sans = x => norm(x).normalize('NFD').replace(/[̀-ͯ]/g, '');
    const titreN = sans(String(c.titre || '').replace(/[^\p{L}\p{N}&\s-]/gu, ' '));
    const propre = el => Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/[^\p{L}\p{N}&\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
    const aParoles = el => !!el.querySelector('.ligne,.seg');
    const masquerBloc = el => {
      let b = el;
      while (b.parentElement && b.parentElement !== left && !aParoles(b.parentElement) && b.parentElement.textContent.trim().length < 500) b = b.parentElement;
      if (!aParoles(b)) b.style.setProperty('display', 'none', 'important');
    };
    const motifsEcran = /^(accords utilis[ée]s dans cette chanson|bip|voix|[ée]couter|bpm|index|majeur|annulaire|auriculaire|droitier|gaucher)$/i;
    const motifsSection = /^(coupl\w*|pr[eé]-?refrain|refrain|pont|finale?|solo|instrumentale|outro|ending)\s*\d*$/i;
    const motifIntro = /^intro\s*\d*$/i;
    const brutTexte = el => Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    let titreAccent = '';
    const motifEnTete = /^paroles\s*&(amp;)?\s*accords$/i;
    if (left) left.querySelectorAll('*').forEach(el => {
      const tx = el.textContent.trim();
      if (tx && /^[▲▼●▴▾◀▶◂▸△▽○\s]+$/.test(tx)) { let b = el; while (b.parentElement && b.parentElement !== left && /^[▲▼●▴▾◀▶◂▸△▽○\s]+$/.test(b.parentElement.textContent.trim())) b = b.parentElement; b.style.setProperty('display', 'none', 'important'); }
    });
    if (left) left.querySelectorAll('*').forEach(el => {
      if (/^(SCRIPT|STYLE|svg|path|circle|rect|ellipse|line)$/i.test(el.tagName) || el.closest('.ligne,.seg,.ch')) return;
      // Bandeau de titre de la fiche (fond dégradé/noir, peu de texte, sans paroles) : retiré
      const bi = w.getComputedStyle(el).backgroundImage;
      if (bi && bi !== 'none' && !aParoles(el) && el.textContent.trim().length < 120) { el.style.setProperty('display', 'none', 'important'); return; }
      const t = propre(el);
      if (!t) return;
      if (sans(t) === titreN) { if (!titreAccent) titreAccent = brutTexte(el); masquerBloc(el); }
      else if (motifsEcran.test(t) || motifEnTete.test(t)) masquerBloc(el);
      else if (motifsSection.test(t) && !el.children.length) el.style.setProperty('display', 'none', 'important');
      else if (motifIntro.test(t) && !el.children.length) el.style.setProperty('color', '#000', 'important');
    });
    // Titre de l'en-tête avec les accents de la fiche (ex. « Āpepe »)
    if (titreAccent) { const th = d.querySelector('.mfp-titre'); if (th) th.textContent = titreAccent; }
    // Titres de section écrits comme des lignes de paroles (ex. « Couple2 ») : masqués, quelle que soit la structure de la fiche
    if (left) {
      const reSec = /^(coupl\w*|pr[eé]-?refrain|refrain|pont|finale?|solo|instrumentale|outro|ending)\s*\d*$/i;
      const nettoyer = s => String(s || '').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      const twS = d.createTreeWalker(left, 4); const cibles = []; let ndS;
      while ((ndS = twS.nextNode())) {
        if (!ndS.textContent.trim() || (ndS.parentElement && ndS.parentElement.closest('.ch,.chb,.accord'))) continue;
        if (reSec.test(nettoyer(ndS.textContent))) cibles.push(ndS);
      }
      cibles.forEach(ndS => {
        let el = ndS.parentElement;
        const lig = el.closest('.ligne');
        if (lig) {
          if (lig.querySelector('.ligne')) return;
          const cl = lig.cloneNode(true); cl.querySelectorAll('.ch,.chb,.accord').forEach(x => x.remove());
          if (!reSec.test(nettoyer(cl.textContent))) return; // vraie parole : on n'y touche pas
          el = lig;
        }
        el.style.setProperty('display', 'none', 'important');
      });
    }
    // Association ligne chantée → ligne de traduction, par le TEXTE (un refrain répété reprend la même traduction ; une ligne sans traduction reste vide)
    const _normT = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const assocLignes = (lignesChantees, n) => {
      const src = (opts.lignesTexte || []).map(_normT), res = lignesChantees.map(() => -1);
      const sequentiel = () => { lignesChantees.forEach((_, i) => { res[i] = i < n ? i : -1; }); return res; };
      if (!src.length) return sequentiel();
      const texte = l => { const cl = l.cloneNode(true); cl.querySelectorAll('.ch,.chb,.accord').forEach(x => x.remove()); return _normT(cl.textContent); };
      const lim = Math.min(n, src.length); let p = 0, trouve = 0;
      lignesChantees.forEach((l, i) => {
        const t = texte(l); let j = -1;
        if (t) { for (let k = p; k < lim; k++) if (src[k] === t) { j = k; break; } if (j < 0) for (let k = 0; k < lim; k++) if (src[k] === t) { j = k; break; } }
        // Annotation collée à la fin de la ligne (ex. « couplet refrain ») : on accepte si la ligne COMMENCE par le texte du JSON
        if (j < 0 && t) { for (let k = 0; k < lim; k++) if (src[k].length >= 8 && t.indexOf(src[k]) === 0) { j = k; break; } }
        // Ligne coupée en deux à l'impression : son début suffit pour retrouver sa traduction
        if (j < 0 && t && l.classList.contains('mfp-coupee')) { for (let k = 0; k < lim; k++) if (t.length >= 8 && src[k].indexOf(t) === 0) { j = k; break; } }
        if (j >= 0) { res[i] = j; if (j >= p) p = j + 1; trouve++; }
      });
      if (trouve < Math.min(lim, lignesChantees.length) / 2) return sequentiel();
      lignesChantees.forEach((l, i) => { if (res[i] < 0 && p < lim) res[i] = p++; });
      return res;
    };
    // Traduction SOUS la chanson : une rangée de traduction par rangée de paroles (lignes collées → traductions à la suite,
    // séparées par « / »), en pleine largeur. Refaite à chaque essai de mise en page, pour que le calcul de taille voie la page finale.
    const belInit = d.querySelector('.mfp-below:not(.mfp-below2)');
    const blsInit = belInit ? Array.from(belInit.querySelectorAll('.mfp-bl')).filter(x => x.textContent.trim()) : [];
    const tradDessous = blsInit.map(x => x.textContent), tradO = blsInit.map(x => _normT(x.getAttribute('data-o') || ''));
    const joindre = arr => arr.reduce((acc, t, k) => acc + (k ? (/[,;.!?:…]\s*$/.test(arr[k - 1]) ? ' ' : ', ') : '') + t, '');
    const refaireDessous = () => {
      if (!left || !belInit || !tradDessous.length || opts.tradComplete) return; // traduction complète : imprimée telle qu'elle est écrite
      const soloA = l => { const cl = l.cloneNode(true); cl.querySelectorAll('.ch,.chb,.accord').forEach(x => x.remove()); return !cl.textContent.replace(/[\s .]+/g, ''); };
      const toutes = Array.from(left.querySelectorAll('.ligne')).filter(l => !l.classList.contains('mfp-suite') && !l.querySelector('.ligne') && w.getComputedStyle(l).display !== 'none' && !soloA(l));
      const idx = new Map(); // ligne de paroles → ses traductions (une ou plusieurs)
      if (toutes.length >= tradDessous.length) {
        const resB = assocLignes(toutes, tradDessous.length); toutes.forEach((l, i) => { if (resB[i] >= 0 && resB[i] < tradDessous.length) idx.set(l, [resB[i]]); });
      } else {
        // Plus de lignes de traduction que de paroles (une ligne traduite en deux) : on relie chaque traduction à sa ligne d'origine (JSON)
        if (!tradO.every(Boolean)) return;
        const txt = l => { const cl = l.cloneNode(true); cl.querySelectorAll('.ch,.chb,.accord').forEach(x => x.remove()); return _normT(cl.textContent); };
        const pris = new Set();
        toutes.forEach(l => {
          const t = txt(l); if (!t) return;
          const ok = k => tradO[k] === t || (t.length >= 8 && tradO[k].indexOf(t) === 0);
          let k0 = tradO.findIndex((_, k) => !pris.has(k) && ok(k));
          if (k0 < 0) k0 = tradO.findIndex((_, k) => ok(k)); if (k0 < 0) return;
          const g = [k0]; for (let k = k0 + 1; k < tradO.length && tradO[k] === tradO[k0]; k++) g.push(k);
          g.forEach(k => pris.add(k)); idx.set(l, g);
        });
        if (pris.size < tradDessous.length) return;
      }
      const unites = Array.from(left.querySelectorAll('.paire,.ligne')).filter(u => !u.parentElement.closest('.paire') && (u.classList.contains('paire') || !u.querySelector('.ligne')));
      const wrap = d.createElement('div');
      let precBloc = null, nbRows = 0;
      unites.forEach(u => {
        const lg = u.classList.contains('paire') ? Array.from(u.querySelectorAll('.ligne')).filter(l => idx.has(l)) : (idx.has(u) ? [u] : []);
        if (!lg.length) return;
        const row = d.createElement('div'); row.className = 'mfp-bl'; row.style.cssText = 'line-height:1.25;margin:0;';
        const bloc = u.closest('.bloc'); if (precBloc !== null && bloc !== precBloc) row.style.marginTop = '.45em'; precBloc = bloc;
        lg.forEach((l, k) => {
          const sp = d.createElement('span'); sp.textContent = joindre(idx.get(l).map(k => tradDessous[k]));
          sp.style.setProperty('color', w.getComputedStyle(l).color, 'important');
          if (k) { const v = d.createElement('span'); v.textContent = /[,;.!?:…]\s*$/.test(joindre(idx.get(lg[k - 1]).map(j => tradDessous[j]))) ? ' ' : ', '; v.style.setProperty('color', w.getComputedStyle(lg[k - 1]).color, 'important'); row.appendChild(v); }
          row.appendChild(sp);
        });
        wrap.appendChild(row); nbRows++;
      });
      if (nbRows) { belInit.innerHTML = ''; belInit.appendChild(wrap); }
    };
    // Ligne beaucoup plus longue que les autres (ex. dernière ligne de « A hani e ») : coupée en deux, de préférence après une virgule,
    // la suite passe à la ligne en dessous (légèrement décalée), avec ses accords. Les autres lignes peuvent ainsi être imprimées plus grandes.
    if (left) {
      const z0c = left.style.zoom; left.style.zoom = 1;
      const sansAcc = l => { const cl = l.cloneNode(true); cl.querySelectorAll('.ch,.chb,.accord').forEach(x => x.remove()); return cl.textContent.replace(/[\s.​]+/g, ''); };
      const largeurTexte = l => { let mn = 1e9, mx = -1e9; const tw = d.createTreeWalker(l, 4); let n;
        while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const r = d.createRange(); r.selectNodeContents(n);
          Array.from(r.getClientRects()).forEach(q => { if (q.width > 0) { mn = Math.min(mn, q.left); mx = Math.max(mx, q.right); } }); }
        return mx > mn ? mx - mn : 0; };
      const lignesC = Array.from(left.querySelectorAll('.ligne')).filter(l => !l.querySelector('.ligne') && w.getComputedStyle(l).display !== 'none' && sansAcc(l) && l.querySelector(':scope > .seg'));
      const larg = lignesC.map(largeurTexte), tri = larg.filter(x => x > 0).sort((a, b) => a - b);
      const mediane = tri.length ? tri[Math.floor(tri.length / 2)] : 0;
      lignesC.forEach((l, i) => {
        // Coupée seulement si la ligne ne tient pas dans la largeur de la page (et non plus selon sa longueur par rapport aux autres)
        if (!mediane || larg[i] <= left.clientWidth - 4) return;
        const segs = Array.from(l.querySelectorAll(':scope > .seg'));
        // Points de coupe possibles : espace dans un texte simple, ou entre deux segments séparés par un espace
        const pts = []; let pos = 0;
        segs.forEach((sg, k) => {
          const tx = sg.querySelector('.tx'); const t = tx ? tx.textContent : '';
          if (tx && !tx.children.length) for (let j = 1; j < t.length - 1; j++) if (t[j] === ' ' && t[j - 1] !== ' ') pts.push({ k, j, at: pos + j, virg: /[,;]/.test(t[j - 1]) });
          if (k > 0 && tx && /^\s/.test(t) === false) { const prev = segs[k - 1].querySelector('.tx'); if (prev && /\s$/.test(prev.textContent)) pts.push({ k, j: 0, at: pos, virg: /[,;]\s*$/.test(prev.textContent) }); }
          pos += t.length;
        });
        if (!pts.length) return;
        const total = pos, score = p => Math.abs(p.at / total - 0.5) - (p.virg ? 0.2 : 0);
        const cp = pts.filter(p => p.at / total > 0.25 && p.at / total < 0.75).sort((a, b) => score(a) - score(b))[0];
        if (!cp) return;
        const suite = l.cloneNode(false); suite.classList.add('mfp-suite'); suite.style.setProperty('padding-left', '1.2em', 'important');
        let k0 = cp.k;
        if (cp.j > 0) {
          const sg = segs[cp.k], tx = sg.querySelector('.tx'), t = tx.textContent;
          const nv = sg.cloneNode(true); const ch2 = nv.querySelector('.ch,.chb,.accord'); if (ch2) ch2.textContent = '';
          nv.querySelector('.tx').textContent = t.slice(cp.j + 1); tx.textContent = t.slice(0, cp.j + 1);
          suite.appendChild(nv); k0 = cp.k + 1;
        }
        segs.slice(k0).forEach(sg => suite.appendChild(sg));
        l.parentNode.insertBefore(suite, l.nextSibling);
        l.classList.add('mfp-coupee'); suite.classList.add('mfp-coupee');
      });
      left.style.zoom = z0c;
    }
    const outer = d.querySelector('.mfp-outer'), page = d.querySelector('.mfp-page');
    // A4 297 mm − marges 5 mm + 5 mm = 287 mm ≈ 1084 px (quelques px de sécurité) ; × 2 avec l'option « 2 pages »
    // 2 pages : marge de sécurité pour le passage à la page 2 (une ligne n'est jamais coupée en deux)
    const dispo = deuxPages ? 2 * 1080 - 180 : 1080;
    // Mode « 2 colonnes » : les blocs de paroles sont rangés en 2 colonnes selon leur couleur
    // (couplets noirs + pont vert à gauche ; refrain rouge + finale bleue à droite)
    let colsEl = null, colsOk = null, alignerCols = () => {};
    const majGap = t => { if (colsEl) colsEl[0].parentElement.style.columnGap = (16 / t) + 'px'; };
    if (dessous2 && left) {
      const blocs = Array.from(left.querySelectorAll('.bloc')).filter(b => !b.querySelector('.bloc') && w.getComputedStyle(b).display !== 'none');
      const c1 = d.createElement('div'), c2 = d.createElement('div'), wrap = d.createElement('div');
      c1.className = 'mfp-col'; c2.className = 'mfp-col'; wrap.className = 'mfp-cols';
      let nbD = 0, nbG = 0;
      blocs.forEach(b => {
        const lg = Array.from(b.querySelectorAll('.ligne')).find(l => !l.querySelector('.ligne') && w.getComputedStyle(l).display !== 'none');
        if (!lg) return;
        const v = _couleurPalettePrint(w.getComputedStyle(lg).color);
        if (v === '#FF0000' || v === '#0070C0') { c2.appendChild(b); nbD++; } else { c1.appendChild(b); nbG++; }
      });
      if (nbD && nbG) { wrap.appendChild(c1); wrap.appendChild(c2); left.insertBefore(wrap, left.firstChild); colsEl = [c1, c2]; }
    }
    // Blanc entre l'en-tête et le premier texte visible (blocs masqués, marges de la fiche…) : on remonte tout le bloc paroles + traduction.
    // Mesuré sur le texte réellement affiché, donc valable pour tous les chants ; à refaire à chaque changement de taille.
    const rogner = () => {
      const mn = d.querySelector('.mfp-main'), lf = d.querySelector('.mfp-left');
      if (!mn || !lf) return;
      mn.style.marginTop = '0px';
      let haut = 1e9;
      const tw = d.createTreeWalker(lf, 4); let n;
      while ((n = tw.nextNode())) {
        if (!n.textContent.trim()) continue;
        const r = d.createRange(); r.selectNodeContents(n);
        Array.from(r.getClientRects()).forEach(q => { if (q.width > 0 && q.height > 0) haut = Math.min(haut, q.top); });
      }
      if (haut > 1e8) return;
      const ecart = haut - mn.getBoundingClientRect().top - 2;
      if (ecart > 1) mn.style.marginTop = (-ecart) + 'px';
    };
    // Diagrammes d'accords : taille réduite et ajustée pour tenir sur une seule rangée dans l'en-tête
    const hc = d.querySelector('.mfp-diags'), ds = Array.from(d.querySelectorAll('.mfp-d'));
    if (hc && ds.length) {
      ds.forEach(x => { x.style.zoom = 1; });
      const largeur = ds.reduce((a, x) => a + x.getBoundingClientRect().width, 0) + (ds.length - 1) * 8;
      const zd = Math.max(0.35, Math.min(0.5, (hc.clientWidth * 0.98) / largeur));
      ds.forEach(x => { x.style.zoom = zd; });
    }
    // Ligne de contact de l'en-tête : toujours sur UNE seule ligne (police réduite si besoin)
    const coEl = d.querySelector('.mfp-co');
    if (coEl) { for (let fs = 11; fs > 6.5 && coEl.scrollWidth > coEl.clientWidth + 0.5; fs -= 0.5) coEl.style.fontSize = fs + 'px'; }
    if (left) {
      const soloAccords = l => { const cl = l.cloneNode(true); cl.querySelectorAll('.ch,.chb,.accord').forEach(x => x.remove()); return !cl.textContent.replace(/[\s .]+/g, ''); };
      // Lignes d'accords seuls (Intro…) : on resserre le blanc qui les suit
      left.querySelectorAll('.ligne').forEach(l => { if (!l.querySelector('.ligne') && soloAccords(l) && l.querySelector('.ch,.chb,.accord')) l.style.setProperty('margin-bottom', '-0.5em', 'important'); });
      // Accords vraiment collés (ex. AmFG7 en fin de ligne) : on pousse la syllabe AVEC son accord, mais seulement
      // si deux accords se chevauchent réellement ET si la syllabe commence un mot (jamais d'espace au milieu d'un mot)
      const zoomAvant = left.style.zoom; left.style.zoom = 1;
      const glyphe = el => { try { const rg = d.createRange(); rg.selectNodeContents(el); const r = rg.getBoundingClientRect(); return r.width > 0 ? r : el.getBoundingClientRect(); } catch(e) { return el.getBoundingClientRect(); } };
      const debutDeMot = (el, ligne) => {
        let n = el; while (n && n !== ligne && !n.previousSibling) n = n.parentNode;
        n = n && n !== ligne ? n.previousSibling : null;
        while (n) {
          if (n.nodeType === 1 && n.matches && n.matches('.ch,.chb,.accord')) { n = n.previousSibling; continue; }
          const t = (n.textContent || '').replace(/[\u200b]/g, '');
          if (t.length) return /\s$/.test(t);
          n = n.previousSibling;
        }
        return true;
      };
      left.querySelectorAll('.ligne').forEach(l => {
        if (l.querySelector('.ligne')) return;
        const chs = Array.from(l.querySelectorAll('.ch,.chb,.accord')).filter(x => !x.querySelector('.ch,.chb,.accord') && x.getBoundingClientRect().width > 0);
        if (chs.length < 2) return;
        let dernierDroit = -1e9;
        chs.forEach(el => {
          let r = glyphe(el);
          const mini = 4;
          if (r.left < dernierDroit + mini) {
            const dlt = dernierDroit + mini - r.left;
            const proprio = el.closest('.seg') || el.parentElement;
            if (proprio && proprio !== l && debutDeMot(proprio, l)) {
              const m0 = parseFloat(w.getComputedStyle(proprio).marginLeft) || 0;
              proprio.style.setProperty('margin-left', (m0 + dlt) + 'px', 'important');
              r = glyphe(el);
            }
          }
          dernierDroit = Math.max(dernierDroit, r.right);
        });
      });
      left.style.zoom = zoomAvant;
      // Remplit la page : agrandit les paroles tant que tout tient en hauteur et en largeur.
      // La largeur est mesurée sur le texte réellement écrit (paroles + accords), pas sur les boîtes de la fiche.
      const mainEl = d.querySelector('.mfp-main'), rightEl = d.querySelector('.mfp-right');
      if (mainEl) mainEl.classList.add('mfp-fit');
      const etendue = racine => {
        let mn = 1e9, mx = -1e9;
        (racine || left).querySelectorAll('.ligne').forEach(l => {
          if (l.querySelector('.ligne') || w.getComputedStyle(l).display === 'none') return;
          const tw = d.createTreeWalker(l, 4);
          let n;
          while ((n = tw.nextNode())) {
            if (!n.textContent.trim()) continue;
            const r = d.createRange(); r.selectNodeContents(n);
            Array.from(r.getClientRects()).forEach(q => { if (q.width > 0 && q.height > 0) { mn = Math.min(mn, q.left); mx = Math.max(mx, q.right); } });
          }
        });
        return mx < mn ? null : { mn, mx };
      };
      // Colonne de droite au même niveau que la colonne de gauche : les 1res lignes de paroles (hors accords) sont alignées
      if (colsEl) alignerCols = () => {
        const haut = col => {
          for (const l of Array.from(col.querySelectorAll('.ligne'))) {
            if (l.querySelector('.ligne') || w.getComputedStyle(l).display === 'none' || soloAccords(l)) continue;
            const tw = d.createTreeWalker(l, 4); let n;
            while ((n = tw.nextNode())) {
              if (!n.textContent.trim() || (n.parentElement && n.parentElement.closest('.ch,.chb,.accord'))) continue;
              const r = d.createRange(); r.selectNodeContents(n); const q = r.getBoundingClientRect(); if (q.height > 0) return q.top;
            }
          }
          return null;
        };
        colsEl.forEach(cl => { cl.style.marginTop = '0px'; });
        const t1 = haut(colsEl[0]), t2 = haut(colsEl[1]);
        if (t1 === null || t2 === null) return;
        const zf = parseFloat(w.getComputedStyle(left).zoom) || 1, dlt = (t1 - t2) / zf;
        if (dlt > 0.5) colsEl[1].style.marginTop = dlt + 'px'; else if (dlt < -0.5) colsEl[0].style.marginTop = (-dlt) + 'px';
      };
      if (colsEl) colsOk = () => colsEl.every(cl => { const e = etendue(cl); return !e || (e.mx - e.mn) <= cl.getBoundingClientRect().width - 2; });
      // Largeur mesurée sur le texte réellement écrit : le texte ne peut jamais passer sous l'encadré de traduction.
      const deborde = () => {
        const lim = left.getBoundingClientRect().right + 1;
        return Array.from(left.querySelectorAll('.ligne,.ch,.chb,.accord,.seg')).some(x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.right > lim; });
      };
      const ajusterZoomBase = () => {
        left.style.marginLeft = '0px';
        let meilleur = 0.3, ok = false;
        // Taille maximale qui tient en hauteur et en largeur, trouvée par dichotomie (précision ≈ 0,002)
        const tient = t => { left.style.zoom = t; majGap(t); alignerCols(); rogner(); const e = etendue(), lr = left.getBoundingClientRect(); return page.offsetHeight <= dispo && e && (colsOk ? colsOk() : (e.mx - e.mn) <= lr.width - 2); };
        if (tient(5)) { meilleur = 5; ok = true; }
        else if (tient(0.3)) {
          let bas = 0.3, haut = 5;
          for (let i = 0; i < 14; i++) { const mil = (bas + haut) / 2; if (tient(mil)) bas = mil; else haut = mil; }
          meilleur = bas; ok = true;
        }
        left.style.zoom = meilleur; majGap(meilleur); alignerCols(); rogner();
        return ok ? meilleur : 0;
      };
      // Largeur de l'encadré de traduction : le plus étroit possible tant que cela fait grossir les paroles
      // Traduction SOUS la chanson (chant court) : on cherche la plus grande police de traduction qui laisse les paroles
      // nettement plus grosses que la traduction (rapport >= 1,5), la page étant remplie.
      const belowEl = d.querySelector('.mfp-below');
      const hauteurParole = () => {
        for (const l of Array.from(left.querySelectorAll('.ligne'))) {
          if (l.querySelector('.ligne') || w.getComputedStyle(l).display === 'none' || soloAccords(l)) continue;
          const tw = d.createTreeWalker(l, 4); let n;
          while ((n = tw.nextNode())) {
            if (!n.textContent.trim() || (n.parentElement && n.parentElement.closest('.ch,.chb,.accord'))) continue;
            const r = d.createRange(); r.selectNodeContents(n); const q = r.getBoundingClientRect(); if (q.height > 0) return q.height;
          }
        }
        return 0;
      };
      // Traduction sous la chanson : taille FIXÉE à 80 % de celle des paroles (12 px au moins, jamais plus grande que les paroles).
      // On recalcule quelques fois : la taille des paroles dépend de la place prise par la traduction.
      const tailleTrad = hp => { const p = hp / 1.15; return Math.max(Math.min(12, p * 0.9), Math.min(22, p * 0.8)); };
      const ajusterBas = () => {
        refaireDessous();
        let fs = 14; belowEl.style.fontSize = fs + 'px';
        let t = ajusterZoomBase();
        for (let k = 0; k < 5; k++) {
          const hp = hauteurParole(); if (!hp) break;
          const nf = tailleTrad(hp); if (Math.abs(nf - fs) < 0.3) break;
          fs = nf; belowEl.style.fontSize = fs + 'px'; t = ajusterZoomBase();
        }
        while (!t && fs > 12) { fs -= 1; belowEl.style.fontSize = fs + 'px'; t = ajusterZoomBase(); }
        return t;
      };
      const ajusterZoom = () => {
        if (belowEl) return ajusterBas();
        if (!rightEl) return ajusterZoomBase();
        let best = -1, bw = 34;
        (opts.cols3 ? [64, 58, 52, 46] : opts.aligneLigne ? [42] : [34, 30, 26, 22]).forEach(rw => { rightEl.style.flex = '0 0 ' + rw + '%'; const t = ajusterZoomBase(); if (t > best + 0.04) { best = t; bw = rw; } });
        rightEl.style.flex = '0 0 ' + bw + '%';
        return ajusterZoomBase();
      };
      // Texte collé à gauche : supprime le retrait de la fiche
      const decaler = () => {
        left.style.marginLeft = '0px';
        const e = etendue(); if (!e) return;
        const lr = left.getBoundingClientRect(), zf2 = parseFloat(w.getComputedStyle(left).zoom) || 1;
        const sh = e.mn - lr.left - 3;
        if (sh > 1) left.style.marginLeft = (-sh / zf2) + 'px';
      };
      // Mise en page : 2 ou 3 lignes de paroles côte à côte (section par section, jamais à cheval sur deux sections ; les groupes sont équilibrés : 4 lignes en 3 colonnes = 2 + 2)
      const pairer = (N) => {
        N = N || 2;
        const faites = new Set(); let paires = 0, seules = 0;
        const eligible = l => l && l.classList && l.classList.contains('ligne') && !l.classList.contains('mfp-coupee') && !faites.has(l) && !l.querySelector('.ligne') && l.parentElement && w.getComputedStyle(l).display !== 'none' && !soloAccords(l);
        Array.from(left.querySelectorAll('.ligne')).forEach(l => {
          if (!eligible(l)) return;
          // suite de lignes consécutives de la même section
          const run = [l]; let suiv = l.nextElementSibling;
          for (;;) {
            while (suiv && suiv.tagName === 'BR') suiv = suiv.nextElementSibling;
            if (!eligible(suiv)) break;
            run.push(suiv); suiv = suiv.nextElementSibling;
          }
          const g = Math.ceil(run.length / N), base = Math.floor(run.length / g), extra = run.length % g;
          let k = 0;
          for (let i = 0; i < g; i++) {
            const taille = base + (i < extra ? 1 : 0), grp = run.slice(k, k + taille); k += taille;
            grp.forEach(x => faites.add(x));
            if (grp.length > 1) {
              const p = d.createElement('div'); p.className = 'paire';
              grp[0].parentElement.insertBefore(p, grp[0]);
              grp.forEach(x => p.appendChild(x)); paires++;
              // Une virgule entre les lignes collées (sauf si la ligne finit déjà par une ponctuation) : l'élève lit la rangée comme une phrase
              grp.slice(0, -1).forEach(x => {
                const txs = Array.from(x.querySelectorAll('.tx')).filter(t => t.textContent.trim());
                const der = txs[txs.length - 1]; if (!der || /[,;.!?:…]\s*$/.test(der.textContent)) return;
                const v = d.createElement('span'); v.className = 'mfp-virg'; v.textContent = ','; der.appendChild(v);
              });
            } else seules++;
          }
        });
        // Lignes collées l'une à l'autre (pas de colonnes alignées) : l'élève lit la rangée comme une seule phrase
        return { paires, seules };
      };
      const depairer = () => left.querySelectorAll('.paire').forEach(p => { p.querySelectorAll('.mfp-virg').forEach(v => v.remove()); p.querySelectorAll('.ligne').forEach(l => l.style.removeProperty('width')); while (p.firstChild) p.parentElement.insertBefore(p.firstChild, p); p.remove(); });
      // « Auto » garde les lignes de la fiche telles quelles (pas de paires) ; seul le mode « 2 lignes » les range par deux
      if (mode === '1' || mode === 'auto') {
        ajusterZoom();
      } else {
        const st = pairer(mode === '3' ? 3 : 2);
        const zP = ajusterZoom();
        if (mode === 'auto') {
          // Auto : on garde les paires si presque toutes les lignes se rangent par deux ET que le texte reste assez grand
          const total = st.paires * 2 + st.seules, ratioSeules = total ? st.seules / total : 0;
          if (!(zP >= 1.25 && ratioSeules <= 0.15)) { depairer(); ajusterZoom(); }
        }
      }
      decaler();
      rogner();
      if (mainEl) mainEl.classList.remove('mfp-fit');
    }
    // Réglage de taille : % de la taille automatique, limité à ce qui tient dans la page
    if (left && facteurTaille !== 1) {
      const base = parseFloat(w.getComputedStyle(left).zoom) || 1;
      const tropLarge = () => {
        const lim = left.getBoundingClientRect().right + 1;
        return colsOk ? !colsOk() : Array.from(left.querySelectorAll('.ligne,.ch,.chb,.accord,.seg')).some(x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.right > lim; });
      };
      let t = base * facteurTaille;
      // « Taille + / − » : taille demandée ; en « + », on s'arrête dès que le texte toucherait le bord de la page (rien n'est jamais coupé à droite). La hauteur est ajustée ensuite.
      for (; t > 0.3; t -= 0.02) { left.style.zoom = t; majGap(t); alignerCols(); rogner(); if (facteurTaille < 1 || !tropLarge()) break; }
      alignerCols();
      rogner();
    }
    // Alignement global des accords (curseur) : décalage identique pour tous les accords
    if (left && decalAccords) {
      left.querySelectorAll('.ch,.chb,.accord').forEach(el => { if (!el.querySelector('.ch,.chb,.accord')) el.style.setProperty('translate', decalAccords + 'px 0', 'important'); });
    }
    // Diagrammes dans l'en-tête mais de la place en bas de page : ils descendent sur leur propre rangée, sous l'en-tête
    // (comme quand il y a plus de 7 diagrammes). La taille du texte ne change pas ; s'ils ne tiennent pas en bas, ils restent en haut.
    if (left && !deuxPages) {
      const hcD = d.querySelector('.mfp-hc .mfp-diags'), headEl = d.querySelector('.mfp-head');
      if (hcD && headEl) {
        const hcEl = hcD.parentElement;
        headEl.parentElement.insertBefore(hcD, headEl.nextSibling);
        if (page.offsetHeight > dispo) hcEl.appendChild(hcD); // pas assez de place en bas : ils restent dans l'en-tête
      }
    }
    // Répartit l'espace vertical restant entre les lignes (moins de vide en bas de page)
    if (left) {
      const zz = parseFloat(w.getComputedStyle(left).zoom) || 1;
      const unites = Array.from(left.querySelectorAll('.paire,.ligne')).filter(l => !l.parentElement.closest('.paire') && !l.querySelector('.ligne') && w.getComputedStyle(l).display !== 'none');
      const reste = dispo - page.offsetHeight - 6;
      const nU = colsEl ? Math.max(1, ...colsEl.map(cl => unites.filter(u => cl.contains(u)).length)) : unites.length;
      if (unites.length && reste > 0 && !deuxPages) {
        let m = Math.min(reste / nU / zz, 40);
        for (; m > 0.5; m -= 1) {
          unites.forEach(l => l.style.setProperty('margin-bottom', m + 'px', 'important'));
          alignerCols();
          if (page.offsetHeight <= dispo) break;
        }
        if (m <= 0.5) { unites.forEach(l => l.style.removeProperty('margin-bottom')); alignerCols(); }
      }
    }
    // Traduction : chaque ligne traduite en face de sa ligne de paroles, même mise en page
    if (left) {
      Array.from(d.querySelectorAll('.mfp-trad')).forEach(trad => {
        const soloAcc = l => { const cl = l.cloneNode(true); cl.querySelectorAll('.ch,.chb,.accord').forEach(x => x.remove()); return !cl.textContent.replace(/[\s .]+/g, ''); };
        const tls = Array.from(trad.querySelectorAll('.mfp-tl'));
        const lignes = Array.from(left.querySelectorAll('.ligne')).filter(l => !l.classList.contains('mfp-suite') && !l.querySelector('.ligne') && w.getComputedStyle(l).display !== 'none' && !soloAcc(l));
        const lr = left.getBoundingClientRect();
        // Bas du texte des paroles (sans les accords), pour poser la traduction exactement sur la même ligne
        const basTexte = l => {
          let b = -1e9; const tw = d.createTreeWalker(l, 4); let n;
          while ((n = tw.nextNode())) {
            if (!n.textContent.trim() || (n.parentElement && n.parentElement.closest('.ch,.chb,.accord'))) continue;
            const r = d.createRange(); r.selectNodeContents(n);
            Array.from(r.getClientRects()).forEach(q => { if (q.width > 0 && q.height > 0) b = Math.max(b, q.bottom); });
          }
          return b > -1e8 ? b : l.getBoundingClientRect().bottom;
        };
        let alignOk = false;
        const clones = [];
        // Taille de la traduction : jamais sous 13 px (lisible), et toujours plus petite que les paroles (80 % au plus)
        const TRAD_MIN = 13;
        const tailleParoles = (() => {
          for (const l of lignes) {
            const tw = d.createTreeWalker(l, 4); let n;
            while ((n = tw.nextNode())) {
              if (!n.textContent.trim() || (n.parentElement && n.parentElement.closest('.ch,.chb,.accord'))) continue;
              const r = d.createRange(); r.selectNodeContents(n); const q = r.getClientRects()[0]; if (q && q.height > 0) return q.height / 1.15;
            }
          }
          return 0;
        })();
        // Les paroles restent prioritaires : la traduction ne dépasse jamais 80 % de leur taille
        const tradMax = Math.max(12, Math.min(26, tailleParoles ? tailleParoles * 0.92 : 18)); // le plus grand possible, toujours un peu plus petit que les paroles
        if (opts.aligneLigne && tls.length && lignes.length >= tls.length && !left.querySelector('.paire')) {
          // Chaque ligne chantée reçoit SA traduction (reliée par le texte) ; un refrain répété reprend la même traduction ; les lignes sans traduction (couplets français…) restent vides
          const res = assocLignes(lignes, tls.length), L = [], E = [], vus = new Set();
          lignes.forEach((l, i) => {
            const j = res[i]; if (j < 0 || j >= tls.length) return;
            let el = tls[j];
            if (vus.has(j)) { el = tls[j].cloneNode(true); tls[j].parentNode.appendChild(el); clones.push(el); }
            vus.add(j); L.push(l); E.push(el);
          });
          tls.forEach((el, j) => { if (!vus.has(j)) el.style.display = 'none'; });
          if (L.length) {
            const r0 = L[0].getBoundingClientRect(), rN = L[L.length - 1].getBoundingClientRect();
            trad.classList.add('mfp-al');
            trad.style.marginTop = Math.max(0, r0.top - lr.top) + 'px';
            trad.style.height = (Math.max(rN.bottom, basTexte(L[L.length - 1])) - r0.top + 6) + 'px';
            const haut = trad.getBoundingClientRect().top;
            // Taille la plus grande possible (entre 13 px et 80 % des paroles) ; une traduction longue peut passer sur 2 lignes
            for (const maxL of [2]) {
              for (let fs = tradMax; fs >= Math.min(TRAD_MIN, 11) - 0.01 && !alignOk; fs -= 0.5) {
                let bon = true, prevBas = -1e9;
                E.forEach((el, i) => {
                  el.style.fontSize = fs + 'px';
                  const h = el.offsetHeight, bas = basTexte(L[i]) - haut - 1, top = bas - h;
                  el.style.top = top + 'px';
                  if (h > fs * 1.2 * maxL + 2 || top < prevBas - 1 || top < -1) bon = false;
                  prevBas = bas;
                });
                if (bon) alignOk = true;
              }
              if (alignOk) break;
            }
            // Chaque traduction prend la couleur de sa ligne de paroles (couplet noir, refrain rouge…) : même code couleur pour l'élève
            if (alignOk) E.forEach((el, i) => { const col = w.getComputedStyle(L[i]).color; if (col) el.style.setProperty('color', col, 'important'); });
          }
          if (!alignOk) {
            // Alignement impossible (encadré trop étroit pour ces lignes) : retour à l'encadré compact
            clones.forEach(el => el.remove());
            trad.classList.remove('mfp-al'); trad.style.height = '';
            tls.forEach(el => { el.style.top = ''; el.style.fontSize = ''; el.style.display = ''; });
          }
        }
        if (!alignOk) {
          // Encadré compact : commence au niveau de la première ligne de paroles, hauteur = celle de son texte
          trad.style.marginTop = (lignes.length ? Math.max(0, lignes[0].getBoundingClientRect().top - lr.top) : 0) + 'px';
          // Encadré compact : 13 px au moins si la page le permet (on ne descend en dessous que si la traduction dépasserait de la page)
          // Interligne serré (pas de grands blancs) : l'encadré s'arrête à la fin du texte, le blanc éventuel reste en dessous
          // 12 px minimum ; la taille des paroles ne bouge jamais, seule la traduction s'adapte
          const tailleTradMax = () => { let f = tradMax; for (; f >= 12; f -= 0.25) { tls.forEach(el => { el.style.fontSize = f + 'px'; el.style.lineHeight = '1.3'; el.style.marginBottom = '1px'; }); if (page.offsetHeight <= dispo) return f; } return 12; };
          let fsT = tailleTradMax();
          // Encadré élargi tant que les paroles gardent exactement la même place (pas de ligne coupée, rien sous l'encadré)
          const rEl = trad.closest('.mfp-right');
          if (rEl && fsT < tradMax - 0.1) {
            const hautL = () => left.getBoundingClientRect().height;
            const debordeL = () => { const lim = left.getBoundingClientRect().right + 1; return Array.from(left.querySelectorAll('.ligne,.ch,.chb,.accord,.seg')).some(x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.right > lim; }); };
            const m0 = String(rEl.style.flex || '').match(/([\d.]+)%/); let pcOk = m0 ? parseFloat(m0[1]) : 34;
            const h0 = hautL();
            for (let pc = pcOk + 2; pc <= 60; pc += 2) {
              rEl.style.flex = '0 0 ' + pc + '%';
              if (debordeL() || Math.abs(hautL() - h0) > 1) break;
              const f = tailleTradMax(); if (f > fsT + 0.1) { fsT = f; pcOk = pc; } if (f >= tradMax - 0.1) break;
            }
            rEl.style.flex = '0 0 ' + pcOk + '%'; tailleTradMax();
          }
          if (tls.length && lignes.length !== tls.length && !opts.tradComplete) toast('ℹ Traduction : ' + tls.length + ' lignes pour ' + lignes.length + ' lignes de paroles — alignement ligne par ligne impossible');
        }
      });
    }
    if (typeof refaireDessous === 'function') refaireDessous();
    if (left) {
      const belF = d.querySelector('.mfp-below');
      if (belF) {
        let hp = 0;
        for (const l of Array.from(left.querySelectorAll('.ligne'))) {
          if (hp || l.querySelector('.ligne') || w.getComputedStyle(l).display === 'none') continue;
          const tw = d.createTreeWalker(l, 4); let n;
          while ((n = tw.nextNode())) {
            if (!n.textContent.trim() || (n.parentElement && n.parentElement.closest('.ch,.chb,.accord'))) continue;
            const r = d.createRange(); r.selectNodeContents(n); const q = r.getClientRects()[0]; if (q && q.height > 0) { hp = q.height / 1.15; break; }
          }
        }
        // Taille fixée (80 % des paroles, 12 px au moins) : si la page déborde, tout diminue ENSEMBLE juste après (réduction de la page)
        const fsT = hp ? Math.max(Math.min(12, hp * 0.9), Math.min(22, hp * 0.8)) : 14;
        belF.style.fontSize = fsT + 'px'; belF.querySelectorAll('.mfp-bl').forEach(x => { x.style.fontSize = ''; });
      }
    }
    // Tout sur une page A4 : réduction progressive jusqu'à tenir (hauteur utile 277 mm ≈ 1044 px)
    let z = 1;
    while (z > 0.45) {
      page.style.transform = 'scale(' + z + ')'; page.style.width = (755 / z) + 'px';
      if (page.offsetHeight * z <= dispo) break;
      z -= 0.03;
    }
    outer.style.height = (deuxPages ? page.offsetHeight * z : Math.min(dispo, page.offsetHeight * z)) + 'px';
    if (typeof opts.mesure === 'function') {
      // Mode « mesure » : on renvoie la taille réelle des paroles (zoom × réduction éventuelle), sans imprimer
      const zl = left ? (parseFloat(w.getComputedStyle(left).zoom) || 1) : 1;
      iframe.remove();
      opts.mesure(zl * z);
      return;
    }
    if (typeof opts.capture === 'function') {
      // Mode « publier pour les élèves » : on récupère la page finale prête à imprimer, sans lancer l'impression.
      const cloneDoc = d.documentElement.cloneNode(true);
      cloneDoc.querySelectorAll('script').forEach(x => x.remove());
      iframe.remove();
      opts.capture('<!DOCTYPE html>' + cloneDoc.outerHTML);
      return;
    }
    iframe.contentWindow.focus(); iframe.contentWindow.print();
  } catch(e) { toast('⚠ Impression impossible sur cet appareil'); } }, 500); };
  iframe.srcdoc = html;
  if (avecTrad !== false && !trad && opts.langue !== 'fr' && opts.langue !== 'en') toast('ℹ Traduction non ajoutée : ' + (raisonTrad || 'encadré introuvable'));
}

// ── Réglage unique « 2 pages » : choisi par l'admin seulement, pour TOUTES les chansons (enregistré dans config/params) ──
function mfImpression2Pages() { try { return localStorage.getItem('mfhi5_impression_2pages') === '1'; } catch (e) { return false; } }
function mfImpression2PagesChoisir(on) {
  try { localStorage.setItem('mfhi5_impression_2pages', on ? '1' : ''); } catch (e) {}
  if (window.saveConfigFirestore) window.saveConfigFirestore('params', { impression_2pages: !!on });
  if (typeof toast === 'function') toast(on ? '📄 Impression sur 2 pages (gros caractères) pour toutes les chansons' : '📄 Impression sur 1 page pour toutes les chansons');
  document.querySelectorAll('.mf-imp-2p').forEach(x => { x.checked = !!on; });
}
function mfImpression2PagesHtml(style) {
  return '<label title="Réglage pour TOUTES les chansons (admin seulement) : paroles imprimées sur 2 pages, en gros caractères" style="' + (style || 'display:inline-flex;align-items:center;gap:4px;font-size:11px;') + '">'
    + '<input type="checkbox" class="mf-imp-2p"' + (mfImpression2Pages() ? ' checked' : '') + ' onchange="mfImpression2PagesChoisir(this.checked)"> 📄 2 pages (toutes les chansons)</label>';
}

// Traduction ligne par ligne lue dans la fiche Immersion faite par le Générateur (.trad-l : .o = original, .a = « -> traduction »),
// remise au format du JSON (« original => traduction », titres de section) pour que l'impression suive ce que voient les élèves.
function _mfTradTexteImmersion(html) {
  if (!html || html.indexOf('trad-l') < 0) return '';
  try {
    const d = new DOMParser().parseFromString(html, 'text/html');
    const lbl = Array.from(d.querySelectorAll('.trad-lbl')).find(e => /ligne\s+par\s+ligne/i.test(e.textContent || ''));
    const boite = lbl && lbl.parentElement; if (!boite) return '';
    const out = [];
    Array.from(boite.children).forEach(el => {
      if (el === lbl) return;
      if (el.classList.contains('trad-l')) {
        const o = el.querySelector('.o'), a = el.querySelector('.a'); if (!o || !a) return;
        const ot = (o.textContent || '').trim(), t = (a.textContent || '').replace(/^\s*->\s*/, '').trim();
        if (ot && t) out.push(ot + ' => ' + t);
      } else { const t = (el.textContent || '').trim(); if (t) out.push(t); }
    });
    return out.some(l => l.indexOf(' => ') > 0) ? out.join('\n') : '';
  } catch (e) { return ''; }
}

// Traduction imprimée = champ « Traduction du chant » (texte complet), telle qu'elle est écrite, ligne par ligne du texte.
// Les titres (Couplet, Refrain, Pont…) ne s'impriment pas : ils donnent la couleur de la partie ; une ligne vide = un petit espace.
function _mfTradComplete(txt) {
  const out = []; let sec = '', bloc = 0, vide = false;
  String(txt || '').split(/\r?\n/).forEach(raw => {
    const l = raw.trim();
    if (!l) { vide = true; return; }
    if (typeof _mfEstEntete === 'function' && _mfEstEntete(l)) { sec = l.replace(/:$/, ''); bloc++; vide = false; return; }
    if (vide) { bloc++; vide = false; }
    out.push({ t: l, o: '', sec: sec + '#' + bloc, col: (typeof _mfCouleurSection === 'function' ? _mfCouleurSection(sec) : '#000000'), json: true });
  });
  return out;
}

// Couleurs de la traduction complète = couleurs des paroles, ligne par ligne (1re ligne traduite = couleur de la 1re ligne de paroles…).
// Les paroles viennent du champ « Paroles pour vidéo » ; il faut autant de lignes de traduction que de lignes de paroles.
// Sinon on garde les couleurs des titres de la traduction et on renvoie false.
function _mfColorerSelonParoles(trad, ch) {
  const par = (typeof _mfLignesParoles === 'function') ? _mfLignesParoles(ch) : [];
  if (!par.length || par.length !== trad.length) return false;
  let bloc = 0, prec = null;
  const FIN = { '"': '"', '\u201C': '\u201D', '{': '}', '*': '*' };
  const signe = x => { const v = String(x || '').trim(); if (v.length < 3) return ''; const a = v[0]; return (FIN[a] && v[v.length - 1] === FIN[a]) ? a : ''; };
  trad.forEach((l, i) => {
    const s = par[i].sec || ''; if (s !== prec) { bloc++; prec = s; } l.col = _mfCouleurSection(s); l.sec = s + '#' + bloc;
    // Code couleur des voix : texte entre guillemets en bleu (ou rose / vert) comme la ligne de paroles
    if (/["“{*]/.test(par[i].txt)) {
      l.voix = true;
      const sg = signe(par[i].txt); if (sg && !/["“{*]/.test(l.t)) l.t = sg + l.t.trim() + FIN[sg]; // ligne entière chantée par une voix
    }
  });
  return true;
}
