/* Espace pompe à chaleur — Julu
   Une seule page : accueil, calculateur et atelier.
   Les données restent dans le téléphone (localStorage). */

  // ---------- Clés de stockage ----------
  var KEY_CALC = 'espace-pac:calculateur:projets:v1';
  var KEY_ATELIER = 'espace-pac:atelier:coches:v1';
  var KEY_ATELIER_MATERIEL = 'espace-pac:atelier:materiel:v1';

  function readStore(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      var data = JSON.parse(raw);
      return data == null ? fallback : data;
    } catch (e) {
      return fallback;
    }
  }
  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- Navigation par onglets (hash) ----------
  var VIEWS = ['accueil', 'calculateur', 'atelier'];
  function showView() {
    var name = (window.location.hash || '#accueil').replace('#', '');
    if (VIEWS.indexOf(name) === -1) name = 'accueil';
    VIEWS.forEach(function (v) {
      var el = document.getElementById('view-' + v);
      if (el) el.hidden = v !== name;
    });
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', showView);

  // ======================================================
  //  CALCULATEUR
  // ======================================================
  var calcEls = {
    nom: document.getElementById('calc-nom'),
    surface: document.getElementById('calc-surface'),
    hauteur: document.getElementById('calc-hauteur'),
    isolation: document.getElementById('calc-isolation'),
    zone: document.getElementById('calc-zone'),
    interieur: document.getElementById('calc-interieur'),
    energie: document.getElementById('calc-energie'),
    prixEnergie: document.getElementById('calc-prix-energie'),
    prixElec: document.getElementById('calc-prix-elec'),
    pac: document.getElementById('calc-pac'),
    aides: document.getElementById('calc-aides'),
    revenus: document.getElementById('calc-revenus')
  };

  var RES = {
    power: document.getElementById('res-power'),
    advice: document.getElementById('res-advice'),
    deperditions: document.getElementById('res-deperditions'),
    besoins: document.getElementById('res-besoins'),
    conso: document.getElementById('res-conso'),
    coutActuel: document.getElementById('res-cout-actuel'),
    coutPac: document.getElementById('res-cout-pac'),
    economie: document.getElementById('res-economie'),
    installation: document.getElementById('res-installation'),
    aides: document.getElementById('res-aides'),
    coutReel: document.getElementById('res-cout-reel'),
    retour: document.getElementById('res-retour')
  };
  var calcError = document.getElementById('calc-error');
  var calcMsg = document.getElementById('calc-msg');

  var ENERGIES = {
    gaz: { label: 'Gaz naturel', rendement: 0.85, prix: 0.11 },
    fioul: { label: 'Fioul', rendement: 0.80, prix: 0.13 },
    elec: { label: 'Électricité', rendement: 1.0, prix: 0.20 },
    bois: { label: 'Bois', rendement: 0.70, prix: 0.08 }
  };
  var PACS = {
    aireau: { label: 'Air / eau', scop: 3.6, prixKw: 1300 },
    airair: { label: 'Air / air', scop: 3.8, prixKw: 900 },
    geo: { label: 'Géothermique', scop: 4.2, prixKw: 2200 }
  };

  var AIDS = {
    aireau: { mpr: { tresmodeste: 5000, modeste: 4000, intermediaire: 3000, superieur: 0 }, cee: 3500 },
    airair: { mpr: { tresmodeste: 0, modeste: 0, intermediaire: 0, superieur: 0 }, cee: 1500 },
    geo: { mpr: { tresmodeste: 10000, modeste: 8000, intermediaire: 6000, superieur: 0 }, cee: 5000 }
  };

  function num(el) {
    var v = parseFloat(String(el.value).replace(',', '.'));
    return isFinite(v) ? v : NaN;
  }
  function fmt0(n) { return Math.round(n).toLocaleString('fr-FR'); }
  function fmtEur(n) { return fmt0(n) + ' €'; }
  function fmtKw(n) {
    return (Math.round(n * 2) / 2).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  }
  function roundHalf(n) { return Math.ceil(n * 2) / 2; }

  function readCalcInput() {
    return {
      nom: calcEls.nom.value.trim(),
      surface: num(calcEls.surface),
      hauteur: num(calcEls.hauteur),
      isolation: parseFloat(calcEls.isolation.value),
      isolationLabel: calcEls.isolation.options[calcEls.isolation.selectedIndex].textContent,
      zone: parseFloat(calcEls.zone.value),
      zoneLabel: calcEls.zone.options[calcEls.zone.selectedIndex].textContent,
      interieur: num(calcEls.interieur),
      energie: calcEls.energie.value,
      prixEnergie: num(calcEls.prixEnergie),
      prixElec: num(calcEls.prixElec),
      pac: calcEls.pac.value,
      aides: !!(calcEls.aides && calcEls.aides.checked),
      revenus: calcEls.revenus ? calcEls.revenus.value : 'modeste'
    };
  }

  function validateCalc(inp) {
    if (!isFinite(inp.surface) || inp.surface < 10 || inp.surface > 600) {
      return 'La surface doit être comprise entre 10 et 600 m².';
    }
    if (!isFinite(inp.hauteur) || inp.hauteur < 2 || inp.hauteur > 4) {
      return 'La hauteur sous plafond doit être comprise entre 2 et 4 m.';
    }
    if (!isFinite(inp.interieur) || inp.interieur < 15 || inp.interieur > 24) {
      return 'La température intérieure doit être comprise entre 15 et 24 °C.';
    }
    if (!isFinite(inp.prixEnergie) || inp.prixEnergie < 0) {
      return 'Le prix de l’énergie doit être un nombre positif.';
    }
    if (!isFinite(inp.prixElec) || inp.prixElec < 0) {
      return 'Le prix de l’électricité doit être un nombre positif.';
    }
    return '';
  }

  function computeCalc(inp) {
    var volume = inp.surface * inp.hauteur;    var deltaT = inp.interieur - inp.zone;    var deperditions = (inp.isolation * volume * deltaT) / 1000; // kW
    var puissance = roundHalf(deperditions * 1.20);            // marge de 20 %

    var besoins = deperditions * 1800; // kWh thermiques par an (estimation)
    var pac = PACS[inp.pac] || PACS.aireau;
    var energie = ENERGIES[inp.energie] || ENERGIES.gaz;

    var consoPac = besoins / pac.scop;
    var coutPac = consoPac * inp.prixElec;
    var coutActuel = (besoins / energie.rendement) * inp.prixEnergie;
    var economie = coutActuel - coutPac;
    var installation = Math.round((puissance * pac.prixKw) / 100) * 100;
    var aidTable = AIDS[inp.pac] || AIDS.aireau;
    var aidMpr = inp.aides ? (aidTable.mpr[inp.revenus] || 0) : 0;
    var aidCee = inp.aides ? aidTable.cee : 0;
    var aides = aidMpr + aidCee;
    var coutReel = Math.max(0, installation - aides);
    var retour = economie > 0 ? coutReel / economie : null;

    var taille;
    if (puissance <= 6) taille = 'une PAC de 5 à 7 kW';
    else if (puissance <= 9) taille = 'une PAC de 7 à 10 kW';
    else if (puissance <= 12) taille = 'une PAC de 10 à 13 kW';
    else if (puissance <= 16) taille = 'une PAC de 13 à 17 kW';
    else taille = 'une PAC de plus de 17 kW (ou deux modules)';

    return {
      puissance: puissance,
      deperditions: deperditions,
      besoins: besoins,
      consoPac: consoPac,
      coutPac: coutPac,
      coutActuel: coutActuel,
      economie: economie,
      installation: installation,
      aides: aides,
      coutReel: coutReel,
      retour: retour,
      advice: 'Pour ce logement, préférez ' + taille + ' (' + pac.label + ').'
    };
  }

  var lastResult = null;

  function renderCalc() {
    var inp = readCalcInput();
    var err = validateCalc(inp);
    if (err) {
      calcError.textContent = err;
      calcError.hidden = false;
      lastResult = null;
      RES.power.textContent = '—';
      RES.advice.textContent = 'Vérifiez les valeurs saisies.';
      ['deperditions', 'besoins', 'conso', 'coutActuel', 'coutPac', 'economie', 'installation', 'aides', 'coutReel', 'retour'].forEach(function (k) {
        RES[k].textContent = '–';
      });
      return;
    }
    calcError.hidden = true;
    var r = computeCalc(inp);
    lastResult = { input: inp, result: r };

    RES.power.textContent = fmtKw(r.puissance);
    RES.advice.textContent = r.advice;
    RES.deperditions.textContent = fmtKw(r.deperditions) + ' kW';
    RES.besoins.textContent = fmt0(r.besoins) + ' kWh/an';
    RES.conso.textContent = fmt0(r.consoPac) + ' kWh/an';
    RES.coutActuel.textContent = fmtEur(r.coutActuel);
    RES.coutPac.textContent = fmtEur(r.coutPac);
    RES.economie.textContent = (r.economie >= 0 ? '+' : '') + fmtEur(r.economie);
    RES.installation.textContent = fmtEur(r.installation);
    RES.aides.textContent = fmtEur(r.aides);
    RES.coutReel.textContent = fmtEur(r.coutReel);
    RES.retour.textContent = r.retour == null ? '—' : (Math.round(r.retour * 10) / 10).toLocaleString('fr-FR') + ' ans';
  }

  function fillCalc(inp) {
    calcEls.nom.value = inp.nom || '';
    calcEls.surface.value = inp.surface;
    calcEls.hauteur.value = inp.hauteur;    calcEls.isolation.value = String(inp.isolation);
    calcEls.zone.value = String(inp.zone);
    calcEls.interieur.value = inp.interieur;    calcEls.energie.value = inp.energie;
    calcEls.prixEnergie.value = inp.prixEnergie;
    calcEls.prixElec.value = inp.prixElec;
    calcEls.pac.value = inp.pac;
    renderCalc();
  }

  function setCalcMsg(text, isError) {
    calcMsg.textContent = text;
    calcMsg.classList.toggle('is-error', !!isError);
    if (text && !isError) {
      window.setTimeout(function () {
        if (calcMsg.textContent === text) calcMsg.textContent = '';
      }, 3000);
    }
  }

  // ---------- Projets enregistrés ----------
  function getProjects() {
    var list = readStore(KEY_CALC, []);
    return Array.isArray(list) ? list : [];
  }

  function renderProjects() {
    var list = getProjects();
    var ul = document.getElementById('saved-list');
    var empty = document.getElementById('saved-empty');
    ul.innerHTML = '';
    empty.hidden = list.length > 0;

    list.forEach(function (p) {
      var li = document.createElement('li');
      li.className = 'saved-item';

      var head = document.createElement('div');
      head.className = 'saved-head';
      var name = document.createElement('strong');
      name.className = 'saved-name';
      name.textContent = p.nom || 'Projet sans nom';
      var date = document.createElement('span');
      date.className = 'saved-date';
      date.textContent = p.date || '';
      head.appendChild(name);
      head.appendChild(date);

      var detail = document.createElement('p');
      detail.className = 'saved-detail';
      detail.textContent = fmtKw(p.result.puissance) + ' kW à ' + (p.result.advice || '');

      var actions = document.createElement('div');
      actions.className = 'saved-actions';

      var loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-ghost';
      loadBtn.textContent = 'Charger';
      loadBtn.addEventListener('click', function () {
        fillCalc(p.input);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setCalcMsg('Projet à ' + (p.nom || ' sans nom') + ' chargé.');
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger';
      delBtn.textContent = 'Supprimer';
      delBtn.addEventListener('click', function () {
        var rest = getProjects().filter(function (x) { return x.id !== p.id; });
        writeStore(KEY_CALC, rest);
        renderProjects();
        setCalcMsg('Projet supprimé.');
      });

      actions.appendChild(loadBtn);
      actions.appendChild(delBtn);

      li.appendChild(head);
      li.appendChild(detail);
      li.appendChild(actions);
      ul.appendChild(li);
    });
  }

  function saveProject() {
    renderCalc();
    if (!lastResult) {
      setCalcMsg('Corrigez d’abord les champs signalés.', true);
      return;
    }
    var inp = lastResult.input;
    var r = lastResult.result;
    var list = getProjects();
    var now = new Date();
    var dateStr = now.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
      ' ' + now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    list.unshift({
      id: String(Date.now()) + '-' + Math.floor(Math.random() * 1000),
      nom: inp.nom || 'Ma maison',
      date: dateStr,
      input: inp,
      result: {
        puissance: r.puissance,
        advice: r.advice,
        deperditions: r.deperditions,
        besoins: r.besoins,
        consoPac: r.consoPac,
        coutPac: r.coutPac,
        coutActuel: r.coutActuel,
        economie: r.economie,
        installation: r.installation,
        aides: r.aides,
        coutReel: r.coutReel,
        retour: r.retour
      }
    });
    if (list.length > 30) list = list.slice(0, 30);
    if (!writeStore(KEY_CALC, list)) {
      setCalcMsg('Impossible d’enregistrer : le stockage du navigateur est plein ou bloqué.', true);
      return;
    }
    renderProjects();
    setCalcMsg('Projet enregistré dans le téléphone.');
  }

  function renderComparison() {
    var base = readCalcInput();
    var err = validateCalc(base);
    var box = document.getElementById('compare-result');
    if (!box) return;
    if (err) { box.hidden = false; box.textContent = err; return; }
    var keys = ['aireau', 'airair', 'geo'];
    var rows = keys.map(function (key) {
      var inp = {};
      Object.keys(base).forEach(function (k) { inp[k] = base[k]; });
      inp.pac = key;
      return { key: key, label: PACS[key].label, r: computeCalc(inp) };
    });
    var best = rows[0];
    rows.forEach(function (row) { if (row.r.economie > best.r.economie) best = row; });
    var html = '<div class="compare-grid">';
    rows.forEach(function (row) {
      var isBest = row.key === best.key;
      html += '<div class="compare-item' + (isBest ? ' is-best' : '') + '">' +
        '<p class="compare-name">' + row.label + (isBest ? ' ★' : '') + '</p>' +
        '<dl class="compare-dl">' +
        '<div><dt>Puissance</dt><dd>' + fmtKw(row.r.puissance) + ' KW</dd></div>' +
        '<div><dt>Conso PAC/an</dt><dd>' + fmt0(row.r.consoPac) + ' kWh</dd></div>' +
        '<div><dt>Coût PAC/an</dt><dd>' + fmtEur(row.r.coutPac) + '</dd></div>' +
        '<div><dt>Économie/an</dt><dd>' + (row.r.economie >= 0 ? '+' : '') + fmtEur(row.r.economie) + '</dd></div>' +
        '<div><dt>Installation</dt><dd>' + fmtEur(row.r.installation) + '</dd></div>' +
        '<div><dt>Coût réel</dt><dd>' + fmtEur(row.r.coutReel) + '</dd></div>' +
        '<div><dt>Retour</dt><dd>' + (row.r.retour == null ? '—' : (Math.round(row.r.retour * 10) / 10).toLocaleString('fr-FR') + ' ans') + '</dd></div>' +
        '</dl></div>';
    });
    html += '</div>';
    html += '<p class="compare-note">★ = économie annuelle la plus élevée. Estimation indicative.</p>';
    box.innerHTML = html;
    box.hidden = false;
  }

  // ---------- Atelier ----------
  var MATERIEL = [
    { id: 'm1', label: 'Groupe extérieur (pompe à chaleur adaptée à la puissance calculée)' },
    { id: 'm2', label: 'Ballon tampon de 100 à 200 L' },
    { id: 'm3', label: 'Vase d’expansion' },
    { id: 'm4', label: 'Filtre à tamis et purgeurs automatiques' },
    { id: 'm5', label: 'Liaisons frigorifiques (tuyaux cuivre)' },
    { id: 'm6', label: 'Isolation des tuyaux (Armaflex)' },
    { id: 'm7', label: 'Circulateur (pompe de chauffage)' },
    { id: 'm8', label: 'Thermostat / régulation' },
    { id: 'm9', label: 'Vannes d’isolement et manomètre' },
    { id: 'm10', label: 'Supports et fixations murales' }
  ];

  var PHASES = [
    { num: 1, titre: 'Préparation', desc: 'Vérifier le lieu d’installation, l’alimentation électrique et l’évacuation des condensats.' },
    { num: 2, titre: 'Fixation du groupe', desc: 'Poser le groupe extérieur sur supports stables, à distance des voisins.' },
    { num: 3, titre: 'Raccordement hydraulique', desc: 'Relier le groupe au ballon tampon avec les liaisons cuivre isolées.' },
    { num: 4, titre: 'Raccordement électrique', desc: 'Câbler selon le schéma du fabricant, disjoncteur dédié.' },
    { num: 5, titre: 'Mise en service', desc: 'Purger, mettre sous tension, vérifier les pressions et les températures.' },
    { num: 6, titre: 'Contrôle final', desc: 'Tester le chauffage et l’eau chaude, régler la courbe de chauffe.' }
  ];

  var SVG_NORMAL = '<svg viewBox="0 0 500 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma normal"><rect x="40" y="40" width="120" height="60" rx="12" fill="#d8e9fa" stroke="#2b6cb0" stroke-width="2"/><text x="100" y="75" text-anchor="middle" font-size="13" font-weight="700" fill="#10345a">1 Groupe</text><rect x="40" y="120" width="120" height="60" rx="12" fill="#d8e9fa" stroke="#2b6cb0" stroke-width="2"/><text x="100" y="155" text-anchor="middle" font-size="13" font-weight="700" fill="#10345a">2 Ballon</text><line x1="100" y1="100" x2="100" y2="120" stroke="#2b6cb0" stroke-width="2"/><text x="100" y="115" text-anchor="middle" font-size="10" fill="#3d5a76">Liaison</text><rect x="200" y="80" width="80" height="40" rx="8" fill="#fff6e5" stroke="#7a4a12" stroke-width="2"/><text x="240" y="105" text-anchor="middle" font-size="12" font-weight="700" fill="#7a4a12">3 Circulateur</text><line x1="160" y1="150" x2="200" y2="100" stroke="#2b6cb0" stroke-width="2"/><circle cx="320" cy="90" r="24" fill="#e8f5e9" stroke="#2e7d32" stroke-width="2"/><text x="320" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#2e7d32">4 Thermostat</text><line x1="280" y1="100" x2="296" y2="90" stroke="#2b6cb0" stroke-width="2"/><rect x="380" y="60" width="90" height="160" rx="12" fill="#f3e5f5" stroke="#6a1b9a" stroke-width="2"/><text x="425" y="145" text-anchor="middle" font-size="12" font-weight="700" fill="#6a1b9a">5 Radiateurs</text><line x1="344" y1="90" x2="380" y2="120" stroke="#2b6cb0" stroke-width="2"/></svg>';

  var SVG_ECLATEE = '<svg viewBox="0 0 520 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma éclaté"><rect x="20" y="20" width="80" height="50" rx="10" fill="#d8e9fa" stroke="#2b6cb0" stroke-width="2"/><text x="60" y="50" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">1 Groupe</text><rect x="130" y="80" width="70" height="40" rx="8" fill="#fff6e5" stroke="#7a4a12" stroke-width="2"/><text x="165" y="105" text-anchor="middle" font-size="11" font-weight="700" fill="#7a4a12">2 Compresseur</text><rect x="210" y="120" width="100" height="16" rx="8" fill="#9a2c1f"/><text x="260" y="132" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">5 Liaisons</text><rect x="360" y="50" width="70" height="150" rx="16" fill="#ffffff" stroke="#2b6cb0" stroke-width="2"/><text x="395" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">6 Ballon</text><rect x="375" y="75" width="40" height="20" rx="4" fill="#d8e9fa" stroke="#2b6cb0"/><text x="395" y="90" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">7</text><text x="395" y="115" text-anchor="middle" font-size="10" fill="#3d5a76">Circulateur</text><circle cx="470" cy="80" r="18" fill="#fff6e5" stroke="#7a4a12" stroke-width="2"/><text x="470" y="85" text-anchor="middle" font-size="12" font-weight="700" fill="#7a4a12">9</text><text x="470" y="112" text-anchor="middle" font-size="10" fill="#3d5a76">Vase</text><rect x="360" y="225" width="70" height="35" rx="6" fill="#ffffff" stroke="#2b6cb0" stroke-width="2"/><text x="395" y="247" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">8 Thermostat</text></svg>';

  function renderDiagrams() {
    var n = document.getElementById('diagram-normal');
    var e = document.getElementById('diagram-eclatee');
    if (n) n.innerHTML = SVG_NORMAL;
    if (e) e.innerHTML = SVG_ECLATEE;
  }

  function init() {
    showView();
    renderCalc();
    renderProjects();
    renderMateriel();
    renderAtelier();
    renderDiagrams();

    document.querySelectorAll('.diagram-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var view = btn.getAttribute('data-view');
        document.querySelectorAll('.diagram-tab').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        var n = document.getElementById('diagram-normal');
        var e = document.getElementById('diagram-eclatee');
        if (n) n.hidden = view !== 'normal';
        if (e) e.hidden = view !== 'eclatee';
      });
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { /* hors ligne indisponible, l'appli marche quand même */ });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ---------- Partie 2 sera chargée après ----------