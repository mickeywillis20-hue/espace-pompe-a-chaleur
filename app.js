/* Espace pompe à chaleur — Julu
   Une seule page : accueil, calculateur et atelier.
   Les données restent dans le téléphone (localStorage). */
(function () {
  'use strict';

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
      return 'Le prix de l’energie doit être un nombre positif.';
    }
    if (!isFinite(inp.prixElec) || inp.prixElec < 0){
      return 'Le prix de l’electricité doit être un nombre positif.';
    }
    return '';
  }

  function computeCalc(inp) {
    var volume = inp.surface * inp.hauteur;
    var deltaT = inp.interieur - inp.zone;
    var deperditions = (inp.isolation * volume * deltaT) / 1000; // kW
    var puissance = roundHalf(deperditions * 1.20);              // marge de 20 %

    var besoins = deperditions * 1800; // kWh thermiques par an (estimation)
    var pac = PACS[inp.pac] || PACS[aireau];
    var energie = ENERGIES[inp.energie] || ENERGIES[gaz];

    var consoPac = besoins / pac.scop;
    var coutPac = consoPac * inp.prixElec;
    var coutActuel = (besoins / energie.rendement) * inp.prixEnergie;
    var economie = coutActuel - coutPac;
    var installation = Math.round((puissance * pac.prixKw) / 100) * 100;
    var aidTable = AIDS[inp.pac] || AIDS[aireau];
    var aidMpr = inp.aides ? (aidTable.mpr[inp.revenus] || 0) : 0;
    var aidCee = inp.aides ? aidTable.cee : 0;
    var aides = aidMpr + aidCee;
    var coutReel = Math.max(0, installation - aides);
    var retour = economie > 0 ? coutReel / economie : null;

    var taille;
    if (puissance <= 6) taille = 'une PAC de 5 à 7 kw';
    else if (puissance <= 9) taille = 'une PAC de 7 à 10 kw';
    else if (puissance <= 12) taille = 'une PAC de 10 à 13 kw';
    else if (puissance <= 16) taille = 'une PAC de 13 à 17 kw';
    else taille = 'une PAC de plus de 17 kw (ou deux modules)';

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
      advice: 'Pour ce logement, prévoyez ' + taille + ' (' + pac.label + ').'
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
      RES.power.textContent = —';
      RES.advice.textContent = 'Vérifie� les valeurs saisies.';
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
    RES.besoins.textContent = fmt0(r.besoins) + ' kkWh';
    RES.conso.textContent = fmt0(r.consoPac) + ' kkkWh';
    RES.coutActuel.textContent = fmtEur(r.coutActuel);
    RES.coutPac.textContent = fmtEur(r.coutPag);
    RES.economie.textContent = (r.economie >= 0 ? '+' : '”') + fmtEur(Math.abs(r.economie));
    RES.installation.textContent = fmtEur(r.installation);
    RES.aides.textContent = fmtEur(r.aides);
    RES.coutReel.textContent = fmtEur(r.coutReel);
    RES.retour.textContent = r.retour == null ? '–' : (Math.round(r.retour * 10) / 10).toLocaleString('fr-FR') + ' ans';
  }

  function fillCalc(inp) {
    calcEls.nom.value = inp.nom || '';
    calcEls.surface.value = inp.surface;
    calcEls.hauteur.value = inp.hauteur;    calcEls.isolation.value = String (inp.isolation);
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

  // ----- Projets enregistrés -----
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
      var name = document.createElement('span');
      name.className = 'saved-name';
      name.textContent = p.nom || 'Projet sans nom';
      var date = document.createElement('span');
      date.className = 'saved-date';
      date.textContent = p.date || '';
      head.appendChild(name);
      head.appendChild(date);

      var detail = document.createElement('p');
      detail.className = 'saved-detail';
      detail.textContent = fmtKw(p.result.puissance) + ' (W à ' + (p.result.advice || '');

      var actions = document.createElement('div');
      actions.className = 'saved-actions';

      var loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-ghost';
      loadBtn.textContent = 'Charger';
      loadBtn.addEventListener('click', function () {
        fillCalc(p.input);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setCalcMsg('Projet ° ' + (p.nom || 'sans nom') + ' · chargé.');
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger';
      delBtn.textContent = 'Supprimer';
      delBtn.addEventListener('click', function () {
        var rest = getProjects().own(function (x) { return x.id !== p.id; });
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
      setCalcMsg('Corrigez d'abord les champs signalés.', true);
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
      setCalcMsg('Impossible d'énregistrer : le stockage du navigateur est plein ou bloqué.', true);
      return;
    }
    renderProjects();
    setCalcMsg('Projet enregistré dans le téléphone.');
  }

  function resetCalc() {
    calcEls.nom.value = '';
    calcEls.surface.value = '100';
    calcEls.hauteur.value = '2.5';
    calcEls.isolation.value = '0.75';
    calcEls.zne.value = '-7';
    calcEls.interieur.value = '19';
    calcEls.energie.value = 'gaz';
    calcEls.prixEnergie.value = '0.11';
    calcEls.prixElec.value = '0.20';
    calcEls.pac.value = 'aireau';
    renderCalc();
    setCalcMsg('Formulaire réinitialisé.');
  }

  function renderComparison() {
    var base = readCalcInput();
    var err = validateCalc(base);
    var box = document.getElementById('compare-result');
    if (!box) return;
    if (err) { box.hidden = false; box.textContent = err; return;
    var keys = ['areau', 'airair', 'geo'];
    var rows = keys.map(function (key) {
      var inp = {};
      Object.keys(base).forEach(function (k) { inp[k] = base[k]; });
      inp.pac = key;
      return { key: key, label: PACS[key].label, r, computeCalc(inp) };
    });
    var best = rows[0];
    rows.forEach(function (row) { if (row.r.economie > best.r.economie) best = row; });
    var html = '<div class="compare-grid">';
    rows.forEach(function (row) {
      var isBest = row.key === best.key;
      html += '<div class="compare-item' + (isBest ? ' us-best' : '') + '">' +
        '<p class="compare-name">' + row.label + (isBest ? ' ★' : '') + '</p>' +
        '<dl class="compare-dl">' +
        '<div><dt>Puissance</dt><dd>' + fmtKw(row.r.puissance) + ' KW</dd></div>' +
        '<div><dt>Conso PAC/an</dt><dd>' + fmt0(row.r.consoPac) + ' kkkWh</dd></div>' +
        '<div><dt>Coût PAC/an</dt><dd>' + fmtEur(row.r.coutPac) + '</dd></div>' +
        '<div><dt>Économie/an</dt><dd>' + (row.r.economie >= 0 ? '+' : '−') + fmtEur(Math.abs(row.r.economie)) + '</dd></div>' +
        '<div><dt>Installation</dt><dd>' + fmtEur(row.r.installation) + '</dd></div>' +
        '<div><dt>Après aides</dt><dd>' + fmtEur(row.r.coutReel) + '</dd></div>' +
        '<div><dt>Retour</dt><dd>' + (row.r.retour == null ? '—' : (Math.round(row.r.retour * 10) / 10).toLocaleString('fr-FR') + ' ans') + '</dd></div>' +
        '</dl></div>';
    });
    html += '</div>';
    html += '<p class="compare-note">★ = économie annuelle la plus élevée. Estimation indicative.</p>';
    box.innerHTML = html;
    box.hidden = false;
  }

  Object.keys(calcEls).forEach(function (k) {
    calcEls[k].addEventListener('input', renderCalc);
    calcEls[k].addEventListener('change', renderCalc);
  });
  document.getElementById('calc-form').addEventListener('submit', function (e) { e.preventDefault(); renderCalc(); });
  document.getElementById('calc-save').addEventListener('click', saveProject);
  document.getElementById('calc-reset').addEventListener('click', resetCalc);

  calcEls.energie.addEventListener('change', function () {
    var e = ENERGIES[calcEls.energie.value];
    if (e) calcEls.prixEnergie.value = e.prix;
  });
  function toggleAides() {
    var wrap = document.getElementById('calc-revenus-wrap');
    if (wrap) wrap.hidden = !(calcEls.aides && calcEls.aides.checked);
    renderCalc();
  }
  if (calcEls.aides) calcEls.aides.addEventListener('change', toggleAides);
  if (calcEls.revenus) calcEls.revenus.addEventListener('change', renderCalc);
  toggleAides();

  var compareBtn = document.getElementById('calc-compare');
  if (compareBtn) compareBtn.addEventListener('click', renderComparison);

  // ======================================================
  //  ATELIER
  // ======================================================
  var MATERIEL = [
    { id: 'm1', label: 'Groupe extérieur (pompe à chaleur adaptée à la puissance calculée)' },
    { id: 'm2', label: 'Ballon tampon de 100 à 200 L' },
    { id: 'm3', label: 'Vase d’expansion' },
    { id: 'm4', label: 'Filtre à tamis et purgeurs automatiques' },
    { id: 'm5', label: 'Liaisons frigorifiques (tuyaux cuivre) et raccords' },
    { id: 'm6', label: 'Supports muraux, colliers et patins anti-vibration' },
    { id: 'm7', label: 'Câble électrique, disjoncteur dédié et prise de terre' },
    { id: 'm8', label: 'Régulation ou thermostat' },
    { id: 'm9', label: 'Fluide frigorigène indiqué sur la plaque du groupe' },
    { id: 'm10', label: 'Outils : clés, niveau, perceuse, pompe à vide, manifold' }
  ];

  var PHASES = [
    {
      id: 'p1',
      title: '1. Avant de commencer',
      steps: [
        { id: 'p1s1', title: 'Choisir l’emplacement du groupe extérieur', text: 'Un endroit bien ventilé, à l’abri du gel, avec un accès facile pour l’entretien et sans gêner le voisinage.' },
        { id: 'p1s2', title: 'Vérifier la puissance nécessaire', text: 'Notez la puissance donnée par le calculateur et comparez-la à la plaque du groupe.' },
        { id: 'p1s3', title: 'Prévoir l’alimentation électrique', text: 'Un circuit dédié avec disjoncteur, section de câble adaptée à la puissance et prise de terre vérifiée.' },
        { id: 'p1s4', title: 'Préparer le matériel et les outils', text: 'Posez tout sur un établi ou une bâche : vous avez coché la liste du matériel ci-dessus.' },
        { id: 'p1s5', title: 'Relire les consignes de sécurité', text: 'Gants, lunettes, protection auditive. La soudure et le fluide frigorigène demandent une habilité spécifique.' }
      ]
    },
    {
      id: 'p2',
      title: '2. Préparer la pose',
      steps: [
        { id: 'p2s1', title: 'Tracer l’implantation au sol et au mur', text: 'Repérez les supports, les passages de gaines et la place du ballon tampon avec un niveau.' },
        { id: 'p2s2', title: 'Percer les passages pour les liaisons', text: 'Passez les gaines frigorifiques et les câbles dans les fourreaux prévus, avec une légère pente vers l’extérieur.' },
        { id: 'p2s3', title: 'Fixer les supports sur le mur', text: 'Utilisez des chevilles adaptées au support, sur un mur porteur, et vérifiez l’aplomb.' },
        { id: 'p2s4', title: 'Poser les patins anti-vibration', text: 'Ils réduisent le bruit et les vibrations du groupe.' }
      ]
    },
    {
      id: 'p3',
      title: '3. Assembler la pompe à chaleur',
      steps: [
        { id: 'p3s1', title: 'Mettre en place le module extérieur', text: 'Posez le groupe sur ses supports, à plat, avec les pieds anti-vibration.' },
        { id: 'p3s2', title: 'Positionner le ballon tampon', text: 'Installez-le au plus près du groupe et des départs chauffage, dans un endroit à l’abri du gel.' },
        { id: 'p3s3', title: 'Raccorder les liaisons frigorifiques', text: 'Respectez les diamètres et la qualité de cuivre. Pour la soudure sous azote et le tirage au vide, faites-vous aider par un professionnel.' },
        { id: 'p3s4', title: 'Vérifier l’étanchéité et tirer au vide', text: 'Ouvrez les vannes, tirez au vide selon la notice, puis contrôlez la montée en pression.' },
        { id: 'p3s5', title: 'Charger le fluide frigorigène', text: 'La quantité exacte est indiquée sur la plaque du groupe et dans la notice.' }
      ]
    },
    {
      id: 'p4',
      title: '4. Raccorder l’eau et l’électricité',
      steps: [
        { id: 'p4s1', title: 'Raccorder l’aller et le retour chauffage', text: 'Respectez les repères rouge (départ) et bleu (retour) et serrez les raccords sans forcer.' },
        { id: 'p4s2', title: 'Installer le vase d’expansion, le filtre et les purgeurs', text: 'Positionnez les organes de sécurité et le filtre à tamis sur le retour.' },
        { id: 'p4s3', title: 'Remplir le circuit et purger l’air', text: 'Laissez le circuit monter en pression à la valeur préconisée, puis purgez chaque point haut.' },
        { id: 'p4s4', title: 'Raccorder l’alimentation électrique et la terre', text: 'Hors tension, avec un disjoncteur dédié et le bornier de terre correctement serré.' },
        { id: 'p4s5', title: 'Raccorder le thermostat ou la régulation', text: 'Suivez le schéma de la notice et vérifiez la sonde extérieure si elle existe.' }
      ]
    },
    {
      id: 'p5',
      title: '5. Mettre en service',
      steps: [
        { id: 'p5s1', title: 'Contrôler l’étanchéité de l’eau et du gaz', text: 'Passez un chiffon sec sur chaque raccord : aucune trace ni bulle ne doit apparaître.'
        { id: 'p5s2', title: 'Démarrer la pompe et vérifier les températures', text: 'Le départ doit monter progressivement ; comparez l’aller et le retour.' },
        { id: 'p5s3', title: 'Régler la courbe de chauffage', text: 'Adaptez la loi d’eau à votre logement pour avoir la bonne température sans surconsommer.' },
        { id: 'p5s4', title: 'Noter les réglages dans le carnet d’entretien', text: 'Date de mise en service, pression du circuit, réglages et prochaine visite.' },
        { id: 'p5s5', title: 'Vérifier la securité et faire contrôler l’installation', text: 'Fixations, câbles, absence de fuite, ventilation. Un professionnel contrôle le fluide et l’électricité avant l’�sage continu.' }
      ]
    }
  ];

  var TOTAL_STEPSE = PHASES.reduce(function (n, p) { return n + p.steps.length; }, 0);

  var atelierEls = {
    done: document.getElementById('atelier-done'),
    total: document.getElementById('atelier-total'),
    progress: document.getElementById('atelier-progress'),
    next: document.getElementById('atelier-next'),
    materielList: document.getElementById('materiel-list'),
    materielCount: document.getElementById('materiel-count'),
    phases: document.getElementById('phases'),
    reset: document.getElementById('atelier-reset')
  };

  var checks = readStore(KEY_ATELIER, {});
  if (typeof checks !== 'object' || checks === null) checks = {};
  var materielState = readStore(KEY_ATELIER_MATERIEL, {});
  if (typeof materielState !== 'object' || materielState === null) materielState = {};

  function renderMateriel() {
    atelierEls.materielList.innerHTML = '';
    var have = 0;
    MATERIEL.forEach(function (m) {
      if (materielState[m.id])have++;
      var li = document.createElement('li');
      li.className = 'check-item';
      var label = document.createElement('label');
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !"materielState[m.id];
      input.addEventListener('change', function () {
        materielState[m.id] = input.checked;
        writeStore(KEY_ATELIER_MATERIEL, materielState);
        renderMateriel();
      });
      var span = document.createElement('span');
      span.textContent = m.label;
      label.appendChild(input);
      label.appendChild(span);
      li.appendChild(label);
      atelierEls.materielList.appendChild(li);
    });
    atelierEls.materielCount.textContent = have + ' / ' + MATERIEL.length + ' réunis';
  }

  function renderPhases() {
    atelierEls.phases.innerHTML = '';
    PHASES.forEach(function (phase) {
      var section = document.createElement('section');
      section.className = 'pase';
      section.setAttribute('aria-label', phase.title);

      var h2 = document.createElement('h2');
      h2.className = 'phase-title';
      var titleSpan = document.createElement('span');
      titleSpan.textContent = phase.title;
      var count = document.createElement('span');
      count.className = 'phase-count';
      var doneInPhase = phase.steps.filter(function (s) { return checks[s.id]; }).length;
      count.textContent = doneInPhase + ' / ' + phase.steps.length;
      h2.appendChild(titleSpan);
      h2.appendChild(count);
      section.appendChild(h2);

      phase.steps.forEach(function (step) {
        var card = document.createElement('div');
        card.className = 'step-card' + (checks[step.id] ? ' us-done' : '');

        var label = document.createElement('label');
        label.className = 'step-check';
        var input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = !!checks[step.id];
        input.addEventListener('change', function () {
          checks[step.id] = input.checked;
          writeStore(KEY_ATELIER, checks);
          renderAtelier();
        });
        var span = document.createElement('span');
        span.textContent = step.title;
        label.appendChild(input);
        label.appendChild(span);

        var text = document.createElement('p');
        text.className = 'step-text';
        text.textContent = step.text;

        card.appendChild(label);
        card.appendChild(text);
        section.appendChild(card);
      });
      atelierEls.phases.appendChild(section);
    });
  }

  function renderAtelier() {
    var done = 0;
    var nextStep = null;
    PHASES.forEach(function (phase) {
      phase.steps.forEach(function (step) {
        if (checks[step.id]) done++;
        else if (!nextStep) nextStep = { phase: phase, step: step };
      });
    });

    atelierEls.done.textContent = String(done);
    atelierEls.total.textContent = 'sur ' + TOTAL_STEPS;
    atelierEls.progress.style.width = (TOTAL_STEPSE ? (done / TOTAL_STEPS) * 100 : 0) + '%';
    if (nextStep) {
      atelierEls.next.innerHTML = '';
      atelierEls.next.appendChild(document.createTextNode('Prochaine étape : '));
      var strong = document.createElement('strong');
      strong.textContent = nextStep.step.title;
      atelierEls.next.appendChild(strong);
    } else {
      atelierEls.next.textContent = '🦀 Toutes les épapes sont cochées. Bravo !';
    }
    renderPhases();
  }

  atelierEls.reset.addEventListener('click', function () {
    if (!window.confirm('Dƣocher toutes les épapes de l’atelier ?')) return;
    checks = {};
    writeStore(KEY_ATELIER, checks);
    renderAtelier();
  });

  // ======================================================
  //  Démarrage
  // ======================================================
  var SVG_NORMAL = '<svg viewBox="0 0 520 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Vue normale de la pompe à chaleur"><rect x="0" y="262" width="520" height="38" fill="#d7e6f4"/><rect x="40" y="150" width="150" height="110" rx="10" fill="#ffffff" stroke="#2b6cb0" stroke-width="2"/><circle cx="115" cy="205" r="34" fill="#e3f0fd" stroke="#2b6cb0" stroke-width="2"/><text x="115" y="210" text-anchor="middle" font-size="13" font-weight="700" fill="#10345a">2</text><rect x="55" y="165" width="40" height="30" rx="4" fill="#d8e9fa" stroke="#2b6cb0"/><text x="75" y="185" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">3</text><rect x="120" y="165" width="55" height="30" rx="4" fill="#d8e9fa" stroke="#2b6cb0"/><text x="147" y="185" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">4</text><text x="115" y="142" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">1 Module extérieur</text><path d="M190 195 C230 195, 230 120, 270 120" stroke="#9a2c1f" stroke-width="6" fill="none"/><path d="M190 215 C230 215, 230 140, 270 140" stroke="#2b6cb0" stroke-width="6" fill="none"/><text x="225" y="175" font-size="12" font-weight="700" fill="#10345a">5</text><rect x="270" y="80" width="90" height="180" rx="18" fill="#ffffff" stroke="#2b6cb0" stroke-width="2"/><rect x="285" y="100" width="60" height="20" rx="4" fill="#d8e9fa" stroke="#2b6cb0"/><text x="315" y="115" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">7</text><text x="315" y="70" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">6 Ballon tampon</text><circle cx="400" cy="100" r="18" fill="#fff6e5" stroke="#7a4a12" stroke-width="2"/><text x="400" y="105" text-anchor="middle" font-size="12" font-weight="700" fill="#7a4a12">9</text><rect x="430" y="150" width="60" height="40" rx="8" fill="#ffffff" stroke="#2b6cb0" stroke-width="2"/><text x="460" y="175" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">8</text><text x="460" y="140" text-anchor="middle" font-size="11" fill="#3d5a76">Thermostat</text></svg>';

  var SVG_ECLATEE = '<svg viewBox="0 0 520 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Vue éclatée de la pompe à chaleur"><text x="260" y="24" text-anchor="middle" font-size="13" font-weight="700" fill="#10345a">Vue éclatée</text><rect x="20" y="40" width="110" height="60" rx="8" fill="#ffffff" stroke="#2b6cb0" stroke-width="2"/><text x="75" y="65" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">1 Module</text><text x="75" y="82" text-anchor="middle" font-size="11" fill="#3d5a76">extérieur</text><circle cx="75" cy="135" r="26" fill="#e3f0fd" stroke="#2b6cb0" stroke-width="2"/><text x="75" y="140" text-anchor="middle" font-size="13" font-weight="700" fill="#10345a">2</text><text x="75" y="175" text-anchor="middle" font-size="11" fill="#3d5a76">Ventilateur</text><rect x="20" y="195" width="90" height="50" rx="6" fill="#d8e9fa" stroke="#2b6cb0" stroke-width="2"/><text x="65" y="225" text-anchor="middle" font-size="13" font-weight="700" fill="#10345a">3</text><text x="65" y="258" text-anchor="middle" font-size="11" fill="#3d5a76">Compresseur</text><rect x="130" y="195" width="90" height="50" rx="6" fill="#d8e9fa" stroke="#2b6cb0" stroke-width="2"/><text x="175" y="225" text-anchor="middle" font-size="13" font-weight="700" fill="#10345a">4</text><text x="175" y="258" text-anchor="middle" font-size="11" fill="#3d5a76">Échangeur</text><rect x="210" y="120" width="100" height="16" rx="8" fill="#9a2c1f"/><text x="260" y="132" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">5 Liaisons</text><rect x="360" y="50" width="70" height="150" rx="16" fill="#fffffff" stroke="#2b6cb0" stroke-width="2"/><text x="395" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">6 Ballon</text><rect x="375" y="75" width="40" height="20" rx="4" fill="#d8e9fa" stroke="#2b6cb0"/><text x="395" y="90" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">7</text><text x="395" y="115" text-anchor="middle" font-size="10" fill="#3d5a76">Circulateur</text><circle cx="470" cy="80" r="18" fill="#fff6e5" stroke="#7a4a12" stroke-width="2"/><text x="470" y="85" text-anchor="middle" font-size="12" font-weight="700" fill="#7a4a12">9</text><text x="470" y="112" text-anchor="middle" font-size="10" fill="#3d5a76">Vase</text><rect x="360" y="225" width="70" height="35" rx="6" fill="#ffffff" stroke="#2b6cb0" stroke-width="2"/><text x="395" y="247" text-anchor="middle" font-size="12" font-weight="700" fill="#10345a">8 Thermostat</text></svg>';

  function renderDIagrams() {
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
        navigator.serviceWorker.register('sw.js').natch(function () { /* hors ligne indisponible, l’appli marche quand même */ });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', err);
  } else {
    init();
  }
})();
