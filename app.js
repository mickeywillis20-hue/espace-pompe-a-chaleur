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
    pac: document.getElementById('calc-pac')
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
      pac: calcEls.pac.value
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
    var volume = inp.surface * inp.hauteur;
    var deltaT = inp.interieur - inp.zone;
    var deperditions = (inp.isolation * volume * deltaT) / 1000; // kW
    var puissance = roundHalf(deperditions * 1.20);              // marge de 20 %

    var besoins = deperditions * 1800; // kWh thermiques par an (estimation)
    var pac = PACS[inp.pac] || PACS.aireau;
    var energie = ENERGIES[inp.energie] || ENERGIES.gaz;

    var consoPac = besoins / pac.scop;
    var coutPac = consoPac * inp.prixElec;
    var coutActuel = (besoins / energie.rendement) * inp.prixEnergie;
    var economie = coutActuel - coutPac;
    var installation = Math.round((puissance * pac.prixKw) / 100) * 100;
    var retour = economie > 0 ? installation / economie : null;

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
      RES.power.textContent = '—';
      RES.advice.textContent = 'Vérifiez les valeurs saisies.';
      ['deperditions', 'besoins', 'conso', 'coutActuel', 'coutPac', 'economie', 'installation', 'retour'].forEach(function (k) {
        RES[k].textContent = '—';
      });
      return;
    }
    calcError.hidden = true;
    var r = computeCalc(inp);
    lastResult = { input: inp, result: r };

    RES.power.textContent = fmtKw(r.puissance);
    RES.advice.textContent = r.advice;
    RES.deperditions.textContent = fmtKw(r.deperditions) + ' kW';
    RES.besoins.textContent = fmt0(r.besoins) + ' kWh';
    RES.conso.textContent = fmt0(r.consoPac) + ' kWh';
    RES.coutActuel.textContent = fmtEur(r.coutActuel);
    RES.coutPac.textContent = fmtEur(r.coutPac);
    RES.economie.textContent = (r.economie >= 0 ? '+' : '−') + fmtEur(Math.abs(r.economie));
    RES.installation.textContent = fmtEur(r.installation);
    RES.retour.textContent = r.retour == null ? '—' : (Math.round(r.retour * 10) / 10).toLocaleString('fr-FR') + ' ans';
  }

  function fillCalc(inp) {
    calcEls.nom.value = inp.nom || '';
    calcEls.surface.value = inp.surface;
    calcEls.hauteur.value = inp.hauteur;
    calcEls.isolation.value = String(inp.isolation);
    calcEls.zone.value = String(inp.zone);
    calcEls.interieur.value = inp.interieur;
    calcEls.energie.value = inp.energie;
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
      detail.textContent = fmtKw(p.result.puissance) + ' kW · ' + (p.result.advice || '');

      var actions = document.createElement('div');
      actions.className = 'saved-actions';

      var loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-ghost';
      loadBtn.textContent = 'Charger';
      loadBtn.addEventListener('click', function () {
        fillCalc(p.input);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setCalcMsg('Projet « ' + (p.nom || 'sans nom') + ' » chargé.');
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

  function resetCalc() {
    calcEls.nom.value = '';
    calcEls.surface.value = '100';
    calcEls.hauteur.value = '2.5';
    calcEls.isolation.value = '0.75';
    calcEls.zone.value = '-7';
    calcEls.interieur.value = '19';
    calcEls.energie.value = 'gaz';
    calcEls.prixEnergie.value = '0.11';
    calcEls.prixElec.value = '0.20';
    calcEls.pac.value = 'aireau';
    renderCalc();
    setCalcMsg('Formulaire réinitialisé.');
  }

  Object.keys(calcEls).forEach(function (k) {
    calcEls[k].addEventListener('input', renderCalc);
    calcEls[k].addEventListener('change', renderCalc);
  });
  document.getElementById('calc-form').addEventListener('submit', function (e) { e.preventDefault(); renderCalc(); });
  document.getElementById('calc-save').addEventListener('click', saveProject);
  document.getElementById('calc-reset').addEventListener('click', resetCalc);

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
        { id: 'p5s1', title: 'Contrôler l’étanchéité de l’eau et du gaz', text: 'Passez un chiffon sec sur chaque raccord : aucune trace ni bulle ne doit apparaître.' },
        { id: 'p5s2', title: 'Démarrer la pompe et vérifier les températures', text: 'Le départ doit monter progressivement ; comparez l’aller et le retour.' },
        { id: 'p5s3', title: 'Régler la courbe de chauffage', text: 'Adaptez la loi d’eau à votre logement pour avoir la bonne température sans surconsommer.' },
        { id: 'p5s4', title: 'Noter les réglages dans le carnet d’entretien', text: 'Date de mise en service, pression du circuit, réglages et prochaine visite.' },
        { id: 'p5s5', title: 'Vérifier la sécurité et faire contrôler l’installation', text: 'Fixations, câbles, absence de fuite, ventilation. Un professionnel contrôle le fluide et l’électricité avant l’usage continu.' }
      ]
    }
  ];

  var TOTAL_STEPS = PHASES.reduce(function (n, p) { return n + p.steps.length; }, 0);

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
      if (materielState[m.id]) have++;
      var li = document.createElement('li');
      li.className = 'check-item';
      var label = document.createElement('label');
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!materielState[m.id];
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
      section.className = 'phase';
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
        card.className = 'step-card' + (checks[step.id] ? ' is-done' : '');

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
    atelierEls.progress.style.width = (TOTAL_STEPS ? (done / TOTAL_STEPS) * 100 : 0) + '%';
    if (nextStep) {
      atelierEls.next.innerHTML = '';
      atelierEls.next.appendChild(document.createTextNode('Prochaine étape : '));
      var strong = document.createElement('strong');
      strong.textContent = nextStep.step.title;
      atelierEls.next.appendChild(strong);
    } else {
      atelierEls.next.textContent = '🎉 Toutes les étapes sont cochées. Bravo !';
    }
    renderPhases();
  }

  atelierEls.reset.addEventListener('click', function () {
    if (!window.confirm('Décocher toutes les étapes de l’atelier ?')) return;
    checks = {};
    writeStore(KEY_ATELIER, checks);
    renderAtelier();
  });

  // ======================================================
  //  Démarrage
  // ======================================================
  function init() {
    showView();
    renderCalc();
    renderProjects();
    renderMateriel();
    renderAtelier();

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
})();
