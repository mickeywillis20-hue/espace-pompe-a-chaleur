/* Espace pompe \u00e0 chaleur \u2014 Julu
   Une seule page : accueil, calculateur et atelier.
   Les donnÃƒÂ©es restent dans le tÃƒÂ©lÃƒÂ©phone (localStorage). */
(function () {
  'use strict';

  // ---------- ClÃƒÂ©s de stockage ----------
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
    elec: { label: '\u00c9lectricit\u00e9', rendement: 1.0, prix: 0.20 },
    bois: { label: 'Bois', rendement: 0.70, prix: 0.08 }
  };
  var PACS = {
    aireau: { label: 'Air / eau', scop: 3.6, prixKw: 1300 },
    airair: { label: 'Air / air', scop: 3.8, prixKw: 900 },
    geo: { label: 'G\tu00e9othermique', scop: 4.2, prixKw: 2200 }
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
  function fmtEur(n) { return fmt0(n) + ' \u2014'; }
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
      return 'La surface doit \u00etre comprise entre 10 et 600 m\u00b2';
    }
    if (!isFinite(inp.hauteur) || inp.hauteur < 2 || inp.hauteur > 4) {
      return 'La hauteur sous plafond doit \u00etre comprise entre 2 et 4 m.';
    }
    if (!isFinite(inp.interieur) || inp.interieur < 15 || inp.interieur > 24) {
      return 'La temp\u00e9rature int\u00e9rieure doit \u00etre comprise entre 15 et 24 \u00b0C.';
    }
    if (!isFinite(inp.prixEnergie) || inp.prixEnergie < 0) {
      return 'Le prix de l\u00e9nergie doit \u00e9tre un nombre positif.';
    }
    if (!isFinite(inp.prixElec) || inp.prixElec < 0){
      return 'Le prix de l\u00e9lectricit\u00e9 doit \u00e9tre un nombre positif.';
    }
    return '';
  }

  function computeCalc(inp) {
    var volume = inp.surface * inp.hauteur;    var deltaT = inp.interieur - inp.zsne;    var deperditions = (inp.isolation * volume * deltaT) / 1000; // kW
    var puissance = roundHalf(deperditions * 1.20);              // marge de 20 %

    var besoins = deperditions * 1800; // kWh thermiques par an (estimation)
    var pac = PACS[inp.pac] || PACS[aireau];
    var energie = ENERGIES[inp.energie] || ENERGIESYØ^—NÂ‚ˆ˜\ˆÛÛœÛÔXÈH™\ÛÚ[œÈÈXËœØÛÜÂˆ˜\ˆÛÝ]XÈHÛÛœÛÔXÈ
ˆ[œœš^[XÎÂˆ˜\ˆÛÝ]XÝY[H
™\ÛÚ[œÈÈ[™\™ÚYKœ™[™[Y[
H
ˆ[œœš^[™\™ÚYNÂˆ˜\ˆXÛÛ›ÛZYHHÛÝ]XÝY[HÛÝ]XÎÂˆ˜\ˆ[œÝ[][ÛˆHX]œ›Ý[™

Z\ÜØ[˜ÙH
ˆXËœš^ÝÊHÈL
H
ˆLÂˆ˜\ˆZYX›HHRQÖÚ[œœX×HRQÖØZ\™X]WNÂˆ˜\ˆZY\ˆH[œ˜ZY\ÈÈ
ZYX›K›\–Ú[œœ™]™[\×H
HˆÂˆ˜\ˆZYÙYHH[œ˜ZY\ÈÈZYX›K˜ÙYHˆÂˆ˜\ˆZY\ÈHZY\ˆ
ÈZYÙYNÂˆ˜\ˆÛÝ]™Y[HX]›X^
[œÝ[][ÛˆHZY\ÊNÂˆ˜\ˆ™]Ý\ˆHXÛÛ›ÛZYHˆÈÛÝ]™Y[ÈXÛÛ›ÛZYHˆ[Â‚ˆ˜\ˆZ[NÂˆYˆ
Z\ÜØ[˜ÙHHŠHZ[HH	Ý[™HPÈHHLLÈÝÉÎÂˆ[ÙHYˆ
Z\ÜØ[˜ÙHHJHZ[HH	Ý[™HPÈHÈLLLÝÉÎÂˆ[ÙHYˆ
Z\ÜØ[˜ÙHHLŠHZ[HH	Ý[™HPÈHLLLLÈÝÉÎÂˆ[ÙHYˆ
Z\ÜØ[˜ÙHHMŠHZ[HH	Ý[™HPÈHLÈLLMÈÝÉÎÂˆ[ÙHZ[HH	Ý[™HPÈH\ÈHMÈÝÈ
ÝH]^[Ù[\ÊIÎÂ‚ˆ™]\›ˆÂˆZ\ÜØ[˜ÙNˆZ\ÜØ[˜ÙKˆ\\™][ÛœÎˆ\\™][ÛœËˆ™\ÛÚ[œÎˆ™\ÛÚ[œËˆÛÛœÛÔXÎˆÛÛœÛÔXËˆÛÝ]XÎˆÛÝ]XËˆÛÝ]XÝY[ˆÛÝ]XÝY[ˆXÛÛ›ÛZYNˆXÛÛ›ÛZYKˆ[œÝ[][ÛŽˆ[œÝ[][Û‹ˆZY\ÎˆZY\ËˆÛÝ]™Y[ˆÛÝ]™Y[ˆ™]Ý\Žˆ™]Ý\‹ˆYšXÙNˆ	ÔÝ\ˆÙHÙÙ[Y[—LNY—LN\™^ˆ	È
ÈZ[H
È	È
	È
ÈXË›X™[
È	ÊK‰ÂˆNÂˆB‚ˆ˜\ˆ\Ý™\Ý[H[Â‚ˆ[˜Ý[Ûˆ™[™\Ø[Ê
HÂˆ˜\ˆ[œH™XYØ[Ò[œ]

NÂˆ˜\ˆ\œˆH˜[Y]PØ[Ê[œ
NÂˆYˆ
\œŠHÂˆØ[Ñ\œ›Ü‹^ÛÛ[H\œŽÂˆØ[Ñ\œ›Ü‹šY[ˆH˜[ÙNÂˆ\Ý™\Ý[H[Âˆ‘TËœÝÙ\‹^ÛÛ[H	×LŒM	ÎÂˆ‘TË˜YšXÙK^ÛÛ[H	Õ—LN\šYšY^ˆ\È˜[]\œÈØZ\ÚY\Ë‰ÎÂˆÉÜÜ\™][ÛœÉË	Ø™\ÛÚ[œÉË	ØÛÛœÛÉË	ØÛÝ]XÝY[	Ë	ØÛÝ]XÉË	ÙXÛÛ›ÛZYIË	Ú[œÝ[][Û‰Ë	ØZY\ÉË	ØÛÝ]™Y[	Ë	Ü™]Ý\‰×K™›Ü‘XXÚ
[˜Ý[Ûˆ
ÊHÂˆ‘TÖÚ×K^ÛÛ[H	×LŒLÉÎÂˆJNÂˆ™]\›ŽÂˆBˆØ[Ñ\œ›Ü‹šY[ˆHYNÂˆ˜\ˆˆHÛÛ\]PØ[Ê[œ
NÂˆ\Ý™\Ý[HÈ[œ]ˆ[œ™\Ý[ˆˆNÂ‚ˆ‘TËœÝÙ\‹^ÛÛ[H›]ÝÊ‹œZ\ÜØ[˜ÙJNÂˆ‘TË˜YšXÙK^ÛÛ[H‹˜YšXÙNÂˆ‘TËœÜ\™][ÛœË^ÛÛ[H›]ÝÊ‹™\\™][ÛœÊH
È	ÈÕÉÎÂˆ‘TË˜™\ÛÚ[œË^ÛÛ[H›]
‹˜™\ÛÚ[œÊH
È	ÈÚÕÚ	ÎÂˆ‘TË˜ÛÛœÛË^ÛÛ[H›]
‹˜ÛÛœÛÔXÊH
È	ÈÚÚÕÚ	ÎÂˆ‘TË˜ÛÝ]XÝY[^ÛÛ[H›]]\Š‹˜ÛÝ]XÝY[
NÂˆ‘TË˜ÛÝ]XË^ÛÛ[H›]]\Š‹˜ÛÝ]XÊNÂˆ‘TË™XÛÛ›ÛZYK^ÛÛ[H
‹™XÛÛ›ÛZYHHÈ	ÊÉÈˆ	×LŒM‰ÊH
È›]]\ŠX]˜XœÊ‹™XÛÛ›ÛZYJJNÂˆ‘TËš[œÝ[][Û‹^ÛÛ[H›]]\Š‹š[œÝ[][ÛŠNÂˆ‘TË˜ZY\Ë^ÛÛ[H›]]\Š‹˜ZY\ÊNÂˆ‘TË˜ÛÝ]™Y[^ÛÛ[H›]]\Š‹˜ÛÝ]™Y[
NÂˆ‘TËœ™]Ý\‹^ÛÛ[H‹œ™]Ý\ˆOH[È	×LŒM	Èˆ
X]œ›Ý[™
‹œ™]Ý\ˆ
ˆL
HÈL
KÓØØ[TÝš[™Ê	Ùœ‹Q”‰ÊH
È	È[œÉÎÂˆB‚ˆ[˜Ý[Ûˆš[Ø[Ê[œ
HÂˆØ[Ñ[Ë››ÛK˜[YHH[œ››ÛH	ÉÎÂˆØ[Ñ[ËœÝ\™˜XÙK˜[YHH[œœÝ\™˜XÙNÂˆØ[Ñ[Ëš]]]\‹˜[YHH[œš]]]\ŽÈØ[Ñ[Ëš\ÛÛ][Û‹˜[YHHÝš[™È
[œš\ÛÛ][ÛŠNÂˆØ[Ñ[Ëž‹Û™K˜[YHHÝš[™Ê[œž›Û™JNÂˆØ[Ñ[Ëš[\šY]\‹˜[YHH[œš[\šY]\ŽÈØ[Ñ[Ë™[™\™ÚYK˜[YHH[œ™[™\™ÚYNÂˆØ[Ñ[Ëœš^[™\™ÚYK˜[YHH[œœš^[™\™ÚYNÂˆØ[Ñ[Ëœš^[XË˜[YHH[œœš^[XÎÂˆØ[Ñ[ËœXË˜[YHH[œœXÎÂˆ™[™\Ø[Ê
NÂˆB‚ˆ[˜Ý[ÛˆÙ]Ø[Ó\ÙÊ^\Ñ\œ›ÜŠHÂˆØ[Ó\ÙË^ÛÛ[H^ÂˆØ[Ó\ÙË˜Û\ÜÓ\ÝÙÙÛJ	Ú\ËY\œ›Ü‰ËHZ\Ñ\œ›ÜŠNÂˆYˆ
^	‰ˆZ\Ñ\œ›ÜŠHÂˆÚ[™ÝËœÙ][Y[Ý]
[˜Ý[Ûˆ

HÂˆYˆ
Ø[Ó\ÙË^ÛÛ[OOH^
HØ[Ó\ÙË^ÛÛ[H	ÉÎÂˆKÌ
NÂˆBˆB‚ˆËÈKKKKH›Ú™]È[œ™YÚ\Ý°àðª\ÈKKKKBˆ[˜Ý[ÛˆÙ]›Ú™XÝÊ
HÂˆ˜\ˆ\ÝH™XYÝÜ™JÑVWÐÐSË×JNÂˆ™]\›ˆ\œ˜^Kš\Ð\œ˜^J\Ý
HÈ\Ýˆ×NÂˆB‚ˆ[˜Ý[Ûˆ™[™\”›Ú™XÝÊ
HÂˆ˜\ˆ\ÝHÙ]›Ú™XÝÊ
NÂˆ˜\ˆ[HØÝ[Y[™Ù][[Y[žRY
	ÜØ]™Y[\Ý	ÊNÂˆ˜\ˆ[\HHØÝ[Y[™Ù][[Y[žRY
	ÜØ]™YY[\IÊNÂˆ[š[›™\’SH	ÉÎÂˆ[\KšY[ˆH\Ý›[™ÝˆÂ‚ˆ\Ý™›Ü‘XXÚ
[˜Ý[Ûˆ

HÂˆ˜\ˆHHØÝ[Y[˜Ü™X]Q[[Y[
	ÛIÊNÂˆK˜Û\ÜÓ˜[YHH	ÜØ]™YZ][IÎÂ‚ˆ˜\ˆXYHØÝ[Y[˜Ü™X]Q[[Y[
	Ù]‰ÊNÂˆXY˜Û\ÜÓ˜[YHH	ÜØ]™YZXY	ÎÂˆ˜\ˆ˜[YHHØÝ[Y[˜Ü™X]Q[[Y[
	ÜÝ[‰ÊNÂˆ˜[YK˜Û\ÜÓ˜[YHH	ÜØ]™Y[˜[YIÎÂˆ˜[YK^ÛÛ[H››ÛH	Ô›Ú™]Ø[œÈ›ÛIÎÂˆ˜\ˆ]HHØÝ[Y[˜Ü™X]Q[[Y[
	ÜÜ[‰ÊNÂˆ]K˜Û\ÜÓ˜[YHH	ÜØ]™YY]IÎÂˆ]K^ÛÛ[H™]H	ÉÎÂˆXY˜\[™Ú[
˜[YJNÂˆXY˜\[™Ú[
]JNÂ‚ˆ˜\ˆ]Z[HØÝ[Y[˜Ü™X]Q[[Y[
	Ü	ÊNÂˆ]Z[˜Û\ÜÓ˜[YHH	ÜØ]™YY]Z[	ÎÂˆ]Z[^ÛÛ[H›]ÝÊœ™\Ý[œZ\ÜØ[˜ÙJH
È	È
ÈLL	È
È
œ™\Ý[˜YšXÙH	ÉÊNÂ‚ˆ˜\ˆXÝ[ÛœÈHØÝ[Y[˜Ü™X]Q[[Y[
	Ù]‰ÊNÂˆXÝ[ÛœË˜Û\ÜÓ˜[YHH	ÜØ]™YXXÝ[ÛœÉÎÂ‚ˆ˜\ˆØYˆHØÝ[Y[˜Ü™X]Q[[Y[
	Ø]Û‰ÊNÂˆØY‹\HH	Ø]Û‰ÎÂˆØY‹˜Û\ÜÓ˜[YHH	Øˆ‹YÚÜÝ	ÎÂˆØY‹^ÛÛ[H	ÐÚ\™Ù\‰ÎÂˆØY‹˜Y]™[\Ý[™\Š	ØÛXÚÉË[˜Ý[Ûˆ

HÂˆš[Ø[Êš[œ]
NÂˆÚ[™ÝËœØÜ›ÛÊÈÜˆ™Z]š[ÜŽˆ	ÜÛ[ÛÝ	ÈJNÂˆÙ]Ø[Ó\ÙÊ	Ô›Ú™]LL	È
È
››ÛH	ÈØ[œÈ›ÛIÊH
È	ÈLLØÚ\™ñLNK‰ÊNÂˆJNÂ‚ˆ˜\ˆ[ˆHØÝ[Y[˜Ü™X]Q[[Y[
	Ø]Û‰ÊNÂˆ[‹\HH	Ø]Û‰ÎÂˆ[‹˜Û\ÜÓ˜[YHH	Øˆ‹Y[™Ù\‰ÞÂˆ[‹^ÛÛ[H	ÔÝ\š[Y\‰ÎÂˆ[‹˜Y]™[\Ý[™\Š	ØÛXÚÉË[˜Ý[Ûˆ

HÂˆ˜\ˆ™\ÝHÙ]›Ú™XÝÊ
K™š[\Š[˜Ý[Ûˆ

HÈ™]\›ˆšYOOHšYÈJNÂˆÜš]TÝÜ™JÑVWÐÐSËÜ™]\›ŠNÂˆ™[™\”›Ú™XÝÊ
NÂˆÙ]Ø[Ó\ÙÊ	Ô›Ú™]Ý\š[WLNK‰ÊNÂˆJNÂ‚ˆXÝ[ÛœË˜\[™Ú[
ØYŠNÂˆXÝ[ÛœË˜\[™Ú[
[ŠNÂ‚ˆK˜\[™Ú[
XY
NÂˆK˜\[™Ú[
]Z[
NÂˆK˜\[™Ú[
XÝ[ÛœÊNÂˆ[˜\[™Ú[
JNÂˆJNÂˆB‚ˆ[˜Ý[ÛˆØ]™T›Ú™XÝ

HÂˆ™[™\Ø[Ê
NÂˆYˆ
[\Ý™\Ý[
HÂˆÙ]Ø[Ó\ÙÊ	ÐÛÜœšYÙ^ˆ	ØX›Ü™\ÈÚ[\ÈÚYÛ˜[LNK‰ËYJNÂˆ™]\›ŽÂˆBˆ˜\ˆ[œH\Ý™\Ý[š[œ]Âˆ˜\ˆˆH\Ý™\Ý[œ™\Ý[Âˆ˜\ˆ\ÝHÙ]›Ú™XÝÊ
NÂˆ˜\ˆ›ÝÈH™]È]J
NÂˆ˜\ˆ]TÝˆH›ÝËÓØØ[Q]TÝš[™Ê	Ùœ‹Q”‰ËÈ^Nˆ	Ì‹YYÚ]	Ë[Ûˆ	Ì‹YYÚ]	ËYX\Žˆ	Û[Y\šXÉÈJH
Âˆ	È	È
È›ÝËÓØØ[U[YTÝš[™Ê	Ùœ‹Q”‰ËÈÝ\Žˆ	Ì‹YYÚ]	ËZ[]Nˆ	Ì‹YYÚ]	ÈJNÂ‚ˆ\Ý[œÚY
ÂˆYˆÝš[™Ê]K››ÝÊ
JH
È	ËIÈ
ÈX]™›ÛÜŠX]œ˜[™ÛJ
H
ˆL
Kˆ›ÛNˆ[œ››ÛH	ÓXHXZ\ÛÛ‰Ëˆ]Nˆ]TÝ‹ˆ[œ]ˆ[œˆ™\Ý[ˆÂˆZ\ÜØ[˜ÙNˆ‹œZ\ÜØ[˜ÙKˆYšXÙNˆ‹˜YšXÙKˆ\\™][ÛœÎˆ‹™\\™][ÛœËˆ™\ÛÚ[œÎˆ‹˜™\ÛÚ[œËˆÛÛœÛÔXÎˆ‹˜ÛÛœÛÔXËˆÛÝ]XÎˆ‹˜ÛÝ]XËˆÛÝ]XÝY[ˆ‹˜ÛÝ]XÝY[ˆXÛÛ›ÛZYNˆ‹™XÛÛ›ÛZYKˆ[œÝ[][ÛŽˆ‹š[œÝ[][Û‹ˆZY\Îˆ‹˜ZY\ËˆÛÝ]™Y[ˆ‹˜ÛÝ]™Y[ˆ™]Ý\Žˆ‹œ™]Ý\‚ˆBˆJNÂˆYˆ
\Ý›[™ÝˆÌ
H\ÝH\ÝœÛXÙJÌ
NÂˆYˆ
]Üš]TÝÜ™JÑVWÐÐSË\Ý
JHÂˆÙ]Ø[Ó\ÙÊ	Ò[\ÜÜÚX›H	ðàðª[œ™YÚ\Ý™\ˆˆHÝØÚØYÙHH˜]šYØ]]\ˆ\ÝZ[ˆÝH›Ü]pàðªK‰ËYJNÂˆ™]\›ŽÂˆBˆ™[™\”›Ú™XÝÊ
NÂˆÙ]Ø[Ó\ÙÊ	Ô›Ú™][œ™YÚ\Ý°àðªH[œÈHLLÝLN[0àðªÛ™K‰ÊNÂˆB‚ˆ[˜Ý[Ûˆ™\Ù]Ø[Ê
HÂˆØ[Ñ[Ë››ÛK˜[YHH	ÉÎÂˆØ[Ñ[ËœÝ\™˜XÙK˜[YHH	ÌL	ÎÂˆØ[Ñ[Ëš]]]\‹˜[YHH	Ì‹IÎÂˆØ[Ñ[Ëš\ÛÛ][Û‹˜[YHH	ÌÍIÎÂˆØ[Ñ[Ëž‹Û™K˜[YHH	ËMÉÎÂˆØ[Ñ[Ëš[\šY]\‹˜[YHH	ÌNIÎÂˆØ[Ñ[Ë™[™\™ÚYK˜[YHH	ÙØ^‰ÎÂˆØ[Ñ[Ëœš^[™\™ÚYK˜[YHH	ÌŒLIÎÂˆØ[Ñ[Ëœš^[XË˜[YHH	ÌŒŒ	ÎÂˆØ[Ñ[ËœXË˜[YHH	ØZ\™X]IÎÂˆ™[™\Ø[Ê
NÂˆÙ]Ø[Ó\ÙÊ	Ñ›Ü›][Z\™H—LNZ[š]X[\ðàðª\Ë‰ÊNÂˆB‚ˆ[˜Ý[Ûˆ™[™\ÛÛ\\š\ÛÛŠ
HÂˆ˜\ˆ˜\ÙHH™XYØ[Ò[œ]

NÂˆ˜\ˆ\œˆH˜[Y]PØ[Ê˜\ÙJNÂˆ˜\ˆ›ÞHØÝ[Y[™Ù][[Y[žRY
	ØÛÛ\\™K\™\Ý[	ÊNÂˆYˆ
X›Þ
H™]\›ŽÂˆYˆ
\œŠHÈ›ÞšY[ˆH˜[ÙNÈ›Þ^ÛÛ[H\œŽÈ™]\›ŽÂˆ˜\ˆÙ^\ÈHÉØZ\™X]IË	ØZ\˜Z\‰Ë	ÙÙ[É×NÂˆ˜\ˆ›ÝÜÈHÙ^\Ë›X\
[˜Ý[Ûˆ
Ù^JHÂˆ˜\ˆ[œHßNÂˆØš™XÝšÙ^\Ê˜\ÙJK™›Ü‘XXÚ
[˜Ý[Ûˆ
ÊHÈ[œÚ×HH˜\ÙVÚ×NÈJNÂˆ[œœXÈHÙ^NÂˆ™]\›ˆÈÙ^NˆÙ^KX™[ˆPÔÖÚÙ^WK›X™[‹ÛÛ\]PØ[Ê[œ
HNÂˆJNÂˆ˜\ˆ™\ÝH›ÝÜÖÌNÂˆ›ÝÜË™›Ü‘XXÚ
[˜Ý[Ûˆ
›ÝÊHÈYˆ
›ÝËœ‹™XÛÛ›ÛZYHˆ™\Ýœ‹™XÛÛ›ÛZYJH™\ÝH›ÝÎÈJNÂˆ˜\ˆ[H	Ï]ˆÛ\ÜÏH˜ÛÛ\\™KYÜšY‰ÎÂˆ›ÝÜË™›Ü‘XXÚ
[˜Ý[Ûˆ
›ÝÊHÂˆ˜\ˆ\Ð™\ÝH›ÝËšÙ^HOOH™\ÝšÙ^NÂˆ[
ÏH	Ï]ˆÛ\ÜÏH˜ÛÛ\\™KZ][IÈ
È
\Ð™\ÝÈ	È\ËX™\Ý	Èˆ	ÉÊH
È	È‰È
Âˆ	ÏÛ\ÜÏH˜ÛÛ\\™K[˜[YH‰È
È›ÝË›X™[
È
\Ð™\ÝÈ	ÈLŒIÈˆ	ÉÊH
È	ÏÜ‰È
Âˆ	ÏÛ\ÜÏH˜ÛÛ\\™KY‰È
Âˆ	Ï]”Z\ÜØ[˜ÙOÙ‰È
È›]ÝÊ›ÝËœ‹œZ\ÜØ[˜ÙJH
È	ÈÕÏÙÙ]‰È
Âˆ	Ï]ÛÛœÛÈPËØ[Ù‰È
È›]
›ÝËœ‹˜ÛÛœÛÔXÊH
È	ÈÚÚÕÚÙÙ]‰È
Âˆ	Ï]Û×L˜PËØ[Ù‰È
È›]]\Š›ÝËœ‹˜ÛÝ]XÊH
È	ÏÙÙ]‰È
Âˆ	Ï]—LÎXÛÛ›ÛZYKØ[Ù‰È
È
›ÝËœ‹™XÛÛ›ÛZYHHÈ	ÊÉÈˆ	×LM‰ÊH
È›]]\ŠX]˜XœÊ›ÝËœ‹™XÛÛ›ÛZYJJH
È	ÏÙÙ]‰È
Âˆ	Ï]’[œÝ[][ÛÙ‰È
È›]]\Š›ÝËœ‹š[œÝ[][ÛŠH
È	ÏÙÙ]‰È
Âˆ	Ï]\—L\ÈZY\ÏÙ‰È
È›]]\Š›ÝËœ‹˜ÛÝ]™Y[
H
È	ÏÙÙ]‰È
Âˆ	Ï]”™]Ý\Ù‰È
È
›ÝËœ‹œ™]Ý\ˆOH[È	×LM‰Èˆ
X]œ›Ý[™
›ÝËœ‹œ™]Ý\ˆ
ˆL
HÈL
KÓØØ[TÝš[™Ê	Ùœ‹Q”‰ÊH
È	È[œÉÊH
È	ÏÙÙ]‰È
Âˆ	ÏÙÙ]‰ÎÂˆJNÂˆ[
ÏH	ÏÙ]‰ÎÂˆ[
ÏH	ÏÛ\ÜÏH˜ÛÛ\\™K[›ÝH—LLÌˆHLMXÛÛ›ÛZYH[›Y[HH\ÈLN[]—LNYKˆ\Ý[X][Ûˆ[™XØ]]™KÜ‰ÎÂˆ›Þš[›™\’SH[Âˆ›ÞšY[ˆH˜[ÙNÂˆB‚ˆØš™XÝšÙ^\ÊØ[Ñ[ÊK™›Ü‘XXÚ
[˜Ý[Ûˆ
ÊHÂˆØ[Ñ[ÖÚ×K˜Y]™[\Ý[™\Š	Ú[œ]	Ë™[™\Ø[ÊNÂˆØ[Ñ[ÖÚ×K˜Y]™[\Ý[™\Š	ØÚ[™ÙIË™[™\Ø[ÊNÂˆJNÂˆØÝ[Y[™Ù][[Y[žRY
	ØØ[ËY›Ü›IÊK˜Y]™[\Ý[™\Š	ÜÝX›Z]	Ë[˜Ý[Ûˆ
JHÈKœ™]™[Y˜][

NÈ™[™\Ø[Ê
NÈJNÂˆØÝ[Y[™Ù][[Y[žRY
	ØØ[Ë\Ø]™IÊK˜Y]™[\Ý[™\Š	ØÛXÚÉËØ]™T›Ú™XÝ
NÂˆØÝ[Y[™Ù][[Y[žRY
	ØØ[Ë\™\Ù]	ÊK˜Y]™[\Ý[™\Š	ØÛXÚÉË™\Ù]Ø[ÊNÂ‚ˆØ[Ñ[Ë™[™\™ÚYK˜Y]™[\Ý[™\Š	ØÚ[™ÙIË[˜Ý[Ûˆ

HÂˆ˜\ˆHHS‘T‘ÒQTÆØØ[Ñ[Ë™[™\™ÚYK˜[YWNÂˆYˆ
JHØ[Ñ[Ëœš^[™\™ÚYK˜[YHHKœš^ÂˆJNÂˆ[˜Ý[ÛˆÙÙÛPZY\Ê
HÂˆ˜\ˆÜ˜\HØÝ[Y[™Ù][[Y[žRY
	ØØ[Ë\™]™[\Ë]Ü˜\	ÊNÂˆYˆ
Ü˜\
HÜ˜\šY[ˆHJØ[Ñ[Ë˜ZY\È	‰ˆØ[Ñ[Ë˜ZY\Ë˜ÚXÚÙY
NÂˆ™[™\Ø[Ê
NÂˆBˆYˆ
Ø[Ñ[Ë˜ZY\ÊHØ[Ñ[Ë˜ZY\Ë˜Y]™[\Ý[™\Š	ØÚ[™ÙIËÙÙÛPZY\ÊNÂˆYˆ
Ø[Ñ[Ëœ™]™[\ÊHØ[Ñ[Ëœ™]™[\Ë˜Y]™[\Ý[™\Š	ØÚ[™ÙIË™[™\Ø[ÊNÂˆÙÙÛPZY\Ê
NÂ‚ˆ˜\ˆÛÛ\\™PˆHØÝ[Y[™Ù][[Y[žRY
	ØØ[ËXÛÛ\\™IÊNÂˆYˆ
ÛÛ\\™PŠHÛÛ\\™P‹˜Y]™[\Ý[™\Š	ØÛXÚÉË™[™\ÛÛ\\š\ÛÛŠNÂ‚ˆËÈOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOBˆËÈUSQT‚ˆËÈOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOBˆ˜\ˆPUT’QSHÂˆÈYˆ	ÛLIËX™[ˆ	ÑÜ›Ý\H^LN\šY]\ˆ
Û\HLLÚ[]\ˆY\0êYHLLHZ\ÜØ[˜ÙHØ[Ý[LNYIÈKˆÈYˆ	ÛL‰ËX™[ˆ	Ð˜[Ûˆ[\ÛˆHLLLŒ	ÈKˆÈYˆ	ÛLÉËX™[ˆ	Õ˜\ÙHLNY^[œÚ[Û‰ÈKˆÈYˆ	ÛM	ËX™[ˆ	Ñš[™HLL[Z\È]\™Ù]\œÈ]]ÛX]\]Y\ÉÈKˆÈYˆ	ÛMIËX™[ˆ	ÓXZ\ÛÛœÈœšYÛÜšYš\pêY\È
^X]^ÝZ]œ™IÈKˆÈYˆ	ÛM‰ËX™[ˆ	Ò\ÛÛ][Ûˆ\È^X]^
\›XY›^
IÈKˆÈYˆ	ÛMÉËX™[ˆ	ÐÚ\˜Ý[]]\ˆ
Û\HHÚ]Y™˜YÙJIÈKˆÈYˆ	ÛN	ËX™[ˆ	Õ\›[ÜÝ]È—LNYÝ[][Û‰ÈKˆÈYˆ	ÛNIËX™[ˆ	Õ˜[›™\ÈLL\ÛÛ[Y[]X[›ÛqL]™IÈKˆÈYˆ	ÛLL	ËX™[ˆ	ÔÝ\ÜÈ]š^][ÛœÈ]\˜[\ÉÈBˆNÂ‚ˆ˜\ˆTÑTÈHÂˆÈ[NˆK]™Nˆ	Ô—LNX\˜][Û‰Ë\ØÎˆ	Õ°àðª\šYšY\ˆHY]H	Ú[œÝ[][Û‹0àðª[[Y[][ÛˆLN[XÝš\]YH]0àðª[˜XÝX][Ûˆ\ÈÛÛ™[œØ]Ë‰ÈKˆÈ[Nˆ‹]™Nˆ	Ñš^][ÛˆHÜ›Ý\IË\ØÎˆ	ÔÜÙ\ˆHÜ›Ý\H^0êY\šY]\ˆÝ\ˆÝ\ÜÈÝX›\ËLL\Ý[˜ÙH\È›Ú\Ú[œË‰ÈKˆÈ[NˆË]™Nˆ	Ô˜XØÛÜ™[Y[Y˜][\]YIË\ØÎˆ	Ô™[Y\ˆHÜ›Ý\H]H˜[Ûˆ[\Ûˆ]™XÈ\ÈXZ\ÛÛœÈÝZ]œ™H\ÛÛLNY\ÉÈKˆÈ[Nˆ]™Nˆ	Ô˜XØÛÜ™[Y[LN[XÝš\]YIË\ØÎˆ	Ð×LL˜›\ˆÙ[ÛˆHØÚLN[XHH˜XœšXØ[\Ú[˜Ý]\ˆLNYpêIÈKˆÈ[NˆK]™Nˆ	ÓZ\ÙH[ˆÙ\šXÙIË\ØÎˆ	Ô\™Ù\‹Y]™HÛÝ\È[œÚ[Û‹—LN\šYšY\ˆ\È™\ÜÚ[ÛœÈ]\È[\0àðª\]\™\ÉÈKˆÈ[Nˆ‹]™Nˆ	ÐÛÛ—LHš[˜[	Ë\ØÎˆ	Õ\Ý\ˆHÚ]Y™˜YÙH]LMÙX]HÚ]YK—LNYÛ\ˆHÛÝ\˜™HHÚ]Y™™IÈBˆNÂ‚ˆ˜\ˆÕ‘×Ó“Ô“PSH	ÏÝ™ÈšY]Ð›ÞHŒLŽˆ[œÏHš‹ËÝÝÝËÌË›Ü™ËÌŒÜÝ™Èˆ›ÛOHš[YÈˆ\šXK[X™[H”ØÚLN[XH›Ü›X[™XÝHˆOHˆÚYHŒLŒˆZYÚHŒˆžHŒLˆˆš[HˆÙNY˜HˆÝ›ÚÙOHˆÌ˜˜ØŒˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HŒLˆOHÍHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLÈˆ›Û]ÙZYÚHÌˆš[HˆÌLÍXHŒHÜ›Ý\OÝ^™XÝHˆOHŒLŒˆÚYHŒLŒˆZYÚHŒˆžHŒLˆˆš[HˆÙNY˜HˆÝ›ÚÙOHˆÌ˜˜ØŒˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HŒLˆOHŒMMHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLÈˆ›Û]ÙZYÚHÌˆš[HˆÌLÍXHŒˆ˜[ÛÝ^[™HOHŒLˆLOHŒLˆHŒLˆLHŒLŒˆÝ›ÚÙOHˆÌ˜˜ØŒˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HŒLˆOHŒLMHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆš[HˆÌÙXMÍˆ“XZ\ÛÛÝ^™XÝHŒŒˆOHŽˆÚYHŽˆZYÚHˆžHŽˆš[HˆÙ™™™MHˆÝ›ÚÙOHˆÍØMLLˆˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HŒˆOHŒLHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆˆ›Û]ÙZYÚHÌˆš[HˆÍØMLLˆŒÈÚ\˜Ý[]]\Ý^[™HOHŒMŒˆLOHŒMLˆHŒŒˆLHŒLˆÝ›ÚÙOHˆÌ˜˜ØŒˆÝ›ÚÙK]ÚYHŒˆ‹ÏÚ\˜ÛHÞHŒÌŒˆÞOHŽLˆHŒˆš[HˆÙNYNHˆÝ›ÚÙOHˆÌ™MÙÌˆˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HŒÌŒˆOHŽMHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆˆ›Û]ÙZYÚHÌˆš[HˆÌ™MÙÌˆ\›[ÜÝ]Ý^[™HOHŒŽˆLOHŒLˆHŒŽMˆˆLHŽLˆÝ›ÚÙOHˆÌ˜˜ØŒˆÝ›ÚÙK]ÚYHŒˆ‹Ï™XÝHŒÎˆOHŒˆÚYHŽLˆZYÚHŒMŒˆžHŒLˆˆš[HˆÙŒÙMYHˆÝ›ÚÙOHˆÍ˜LXŽXHˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HHˆOHŒMHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆˆ›Û]ÙZYÚHÌˆš[HˆÍ˜LXŽXHH˜YX]]\œÏÝ^[™HOHŒÍˆLOHŽLˆHŒÎˆLHŒLŒˆÝ›ÚÙOHˆÌ˜˜ØŒˆÝ›ÚÙK]ÚYHŒˆ‹ÏÜÝ™Ï‰ÎÂ‚ˆ˜\ˆÕ‘×ÑPÓUQHH	ÏÝ™ÈšY]Ð›ÞHŒLŒÌˆ[œÏHš‹ËÝÝÝËÌË›Ü™ËÌŒÜÝ™Èˆ›ÛOHš[YÈˆ\šXK[X™[H”ØÚLN[XHLNXÛ]LNH™XÝHŒŒˆOHŒŒˆÚYHŽˆZYÚHLˆžHŒLˆš[HˆÙNY˜HˆÝ›ÚÙOHˆÌ˜˜ØŒˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HŒˆOHLˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆˆ›Û]ÙZYÚHÌˆš[HˆÌLÍXHŒHÜ›Ý\OÝ^™XÝHŒLÌˆOHŽˆÚYHÌˆZYÚHˆžHŽˆš[HˆÙ™™™™MHˆÝ›ÚÙOHˆÍØMLLˆˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HŒMHˆOHŒLHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLHˆ›Û]ÙZYÚHÌˆš[HˆÍØMLLˆŒˆÛÛ\™\ÜÙ]\Ý^™XÝHŒŒLˆOHŒLŒˆÚYHŒLˆZYÚHŒMˆˆžHŽˆš[HˆÎXL˜ÌYˆ‹Ï^HŒŒˆOHŒLÌˆˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆˆ›Û]ÙZYÚHÌˆš[HˆÙ™™™™™ˆHXZ\ÛÛœÏÝ^™XÝHŒÍŒˆOHLˆÚYHÌˆZYÚHŒMLˆžHŒMˆˆš[HˆÙ™™™™™ˆˆÝ›ÚÙOHˆÌ˜˜ØŒˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HŒÎMHˆOHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆˆ›Û]ÙZYÚHÌˆš[HˆÌLÍXHˆ˜[ÛÝ^™XÝHŒÍÍHˆOHÍHˆÚYHˆZYÚHŒŒˆžHˆš[HˆÙNY˜HˆÝ›ÚÙOHˆÌ˜˜ØŒ‹Ï^HŒÎMHˆOHŽLˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆˆ›Û]ÙZYÚHÌˆš[HˆÌLÍXHÏÝ^^HŒÎMHˆOHŒLMHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆš[HˆÌÙXMÍˆÚ\˜Ý[]]\Ý^Ú\˜ÛHÞHÌˆÞOHŽˆHŒNˆš[HˆÙ™™™MHˆÝ›ÚÙOHˆÍØMLLˆˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HÌˆOHŽHˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆˆ›Û]ÙZYÚHÌˆš[HˆÍØMLLˆŽOÝ^^HÌˆOHŒLLˆˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆš[HˆÌÙXMÍˆ•˜\ÙOÝ^™XÝHŒÍŒˆOHŒŒHˆÚYHÌˆZYÚHŒÍHˆžHˆˆš[HˆÙ™™™™™ˆˆÝ›ÚÙOHˆÌ˜˜ØŒˆÝ›ÚÙK]ÚYHŒˆ‹Ï^HŒÎMHˆOHŒÈˆ^X[˜ÚÜH›ZYHˆ›Û\Ú^™OHŒLˆˆ›Û]ÙZYÚHÌˆš[HˆÌLÍXHŽ\›[ÜÝ]Ý^ÜÝ™Ï‰ÎÂ‚ˆ[˜Ý[Ûˆ™[™\‘XYÜ˜[\Ê
HÂˆ˜\ˆˆHØÝ[Y[™Ù][[Y[žRY
	ÙXYÜ˜[K[›Ü›X[	ÊNÂˆ˜\ˆHHØÝ[Y[™Ù][[Y[žRY
	ÙXYÜ˜[KYXÛ]YIÊNÂˆYˆ
ŠH‹š[›™\’SHÕ‘×Ó“Ô“PSÂˆYˆ
JHKš[›™\’SHÕ‘×ÑPÓUQNÂˆB‚ˆ[˜Ý[Ûˆ[š]

HÂˆÚÝÕšY]Ê
NÂˆ™[™\Ø[Ê
NÂˆ™[™\”›Ú™XÝÊ
NÂˆ™[™\“X]\šY[

NÂˆ™[™\][Y\Š
NÂˆ™[™\‘XYÜ˜[\Ê
NÂ‚ˆØÝ[Y[œ]Y\žTÙ[XÝÜ[
	Ë™XYÜ˜[K]X‰ÊK™›Ü‘XXÚ
[˜Ý[Ûˆ
ŠHÂˆ‹˜Y]™[\Ý[™\Š	ØÛXÚÉË[˜Ý[Ûˆ

HÂˆ˜\ˆšY]ÈH‹™Ù]]šX]J	Ù]K]šY]ÉÊNÂˆØÝ[Y[œ]Y\žTÙ[XÝÜ[
	Ë™XYÜ˜[K]X‰ÊK™›Ü‘XXÚ
[˜Ý[Ûˆ
ŠHÈ‹˜Û\ÜÓ\ÝÙÙÛJ	Ú\ËXXÝ]™IËˆOOHŠNÈJNÂˆ˜\ˆˆHØÝ[Y[™Ù][[Y[žRY
	ÙXYÜ˜[K[›Ü›X[	ÊNÂˆ˜\ˆHHØÝ[Y[™Ù][[Y[žRY
	ÙXYÜ˜[KYXÛ]YIÊNÂˆYˆ
ŠH‹šY[ˆHšY]ÈOOH	Û›Ü›X[	ÎÂˆYˆ
JHKšY[ˆHšY]ÈOOH	ÙXÛ]YIÎÂˆJNÂˆJNÂ‚ˆYˆ
	ÜÙ\šXÙUÛÜšÙ\‰È[ˆ˜]šYØ]ÜŠHÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ÛØY	Ë[˜Ý[Ûˆ

HÂˆ˜]šYØ]Ü‹œÙ\šXÙUÛÜšÙ\‹œ™YÚ\Ý\Š	ÜÝËšœÉÊK˜Ø]Ú
[˜Ý[Ûˆ

HÈÊˆÜœÈYÛ™H[™\ÜÛšX›K	Ø\HX\˜ÚH]X[™WLLYH
‹ÈJNÂˆJNÂˆBˆB‚ˆYˆ
ØÝ[Y[œ™XYTÝ]HOOH	ÛØY[™ÉÊHÂˆØÝ[Y[˜Y]™[\Ý[™\Š	ÑÓPÛÛ[ØYY	Ë[š]
NÂˆH[ÙHÂˆ[š]

NÂˆBŸJJ
N