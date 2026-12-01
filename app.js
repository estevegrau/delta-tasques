/* Interfície de l'app de tasques. */
(function () {
  'use strict';
  var L = window.TasquesLogic;
  var $ = function (id) { return document.getElementById(id); };
  var avisFix = [], mag = null, editant = null, confirmacio = null, duplicatsAcceptats = false;

  var ETIQUETES = {
    Client_Projecte_Expedient: 'Client / projecte / expedient', Tipus: 'Tipus', Tipus_Tasca: "Mena d'acció", Descripcio: 'Què ha passat',
    Accio: 'Què cal fer', Prioritat: 'Prioritat', Data_Limit: 'Data límit', Notes: 'Notes', Ordre: 'Ordre a la cua', Extern: 'Externa',
    Id_Client: 'Id client (4 xifres)', Id_Projecte: 'Id projecte (2 xifres)', Id_Expedient: 'Id expedient (2 xifres)', Relacionada: 'Relacionada (Ids)',
    Origen: 'Origen', Enllac: 'Enllaç (carpeta)', Data_Inici: 'Data inici', Hora_Inici: 'Hora inici', Durada: 'Durada (HH:MM)', Precedents: 'Precedents (Ids)'
  };
  var PRINCIPALS = ['Client_Projecte_Expedient', 'Accio', 'Descripcio', 'Tipus', 'Tipus_Tasca', 'Prioritat', 'Data_Limit', 'Ordre', 'Extern', 'Notes'];
  var LLARGS = ['Client_Projecte_Expedient', 'Accio', 'Descripcio', 'Notes', 'Enllac', 'Origen'];
  var AREES = ['Accio', 'Descripcio', 'Notes'];
  var NO_EDITABLES = ['Id', 'Data_Apunt', 'Estat', 'Data_Finalitzacio'];

  /* ---------- Utilitats ---------- */

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(text) { var t = $('toast'); t.textContent = text; t.classList.add('visible'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('visible'); }, 3500); }
  function estat(text) { $('estat').textContent = text || ''; }
  function mostra(id, si) { $(id).hidden = !si; }
  function dataCurta(s) { if (!s) return ''; var p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0].slice(2); }

  function avisos(llista, esError) {
    $('avisos').innerHTML = (llista || []).map(function (a) { return '<div class="avis' + (esError ? ' error' : '') + '">' + esc(a) + '</div>'; }).join('');
  }

  /* ---------- Llista ---------- */

  function omplirFiltres() {
    var e = mag.esquema;
    function opcions(sel, valors, primer) {
      var actual = sel.value;
      sel.innerHTML = '<option value="">' + esc(primer) + '</option>' + valors.map(function (v) { return '<option value="' + esc(v.valor) + '">' + esc(v.text) + '</option>'; }).join('');
      sel.value = actual;
    }
    var clients = {};
    mag.obertes.forEach(function (t) {
      if (!t.Id_Client) return;
      var nom = (t.Client_Projecte_Expedient || '').split('/')[0].trim();
      if (!clients[t.Id_Client] || nom.length > clients[t.Id_Client].length) clients[t.Id_Client] = nom;
    });
    opcions($('f-client'), Object.keys(clients).sort().map(function (k) { return { valor: k, text: clients[k] || k }; }), 'Tots els clients');
    opcions($('f-prioritat'), e.valors.Prioritat.map(function (v) { return { valor: v, text: v }; }), 'Totes les prioritats');
    opcions($('f-tipus-tasca'), e.valors.Tipus_Tasca.map(function (v) { return { valor: v, text: v }; }), "Tota mena d'acció");
  }

  function filtresActuals() {
    return {
      text: $('f-text').value, client: $('f-client').value, prioritat: $('f-prioritat').value, tipusTasca: $('f-tipus-tasca').value,
      extern: $('f-extern').value, vencudes: $('f-vencudes').checked, amagaRecordatoris: !$('f-recordatoris').checked, avui: L.avui()
    };
  }

  function targeta(t) {
    var hui = L.avui(), xips = [];
    if (t.Ordre) xips.push('<span class="xip ordre">' + esc(t.Ordre) + 'a</span>');
    if (t.Prioritat === 'Critica' || t.Prioritat === 'Alta') xips.push('<span class="xip p-' + esc(t.Prioritat) + '">' + esc(t.Prioritat) + '</span>');
    if (t.Data_Limit) {
      var cls = t.Data_Limit < hui ? 'vencuda' : (t.Data_Limit === hui ? 'avui' : '');
      xips.push('<span class="xip ' + cls + '">' + (t.Data_Limit < hui ? 'Vençuda ' : t.Data_Limit === hui ? 'Avui ' : 'Límit ') + dataCurta(t.Data_Limit) + '</span>');
    }
    xips.push('<span class="xip">' + esc(t.Tipus_Tasca) + '</span>');
    if (t.Extern === 'Si') xips.push('<span class="xip">Externa</span>');
    return '<li class="tasca p-' + esc(t.Prioritat) + (t.Extern === 'Si' ? ' extern' : '') + '" data-id="' + esc(t.Id) + '" tabindex="0">' +
      '<div class="t-cap"><span class="id">#' + esc(t.Id) + '</span><span class="proj">' + esc(t.Client_Projecte_Expedient) + '</span></div>' +
      '<div class="t-accio">' + esc(t.Accio) + '</div>' +
      (t.Descripcio ? '<div class="t-desc">' + esc(t.Descripcio) + '</div>' : '') +
      '<div class="xips">' + xips.join('') + '</div></li>';
  }

  function pinta() {
    var f = filtresActuals(), files = L.filtra(mag.obertes, f), e = mag.esquema;
    var obertesAbans = {};
    document.querySelectorAll('details.seccio').forEach(function (d) { obertesAbans[d.dataset.tipus] = d.open; });
    var html = e.valors.Tipus.map(function (tipus, i) {
      var de = files.filter(function (t) { return t.Tipus === tipus; });
      if (!de.length) return '';
      var obert = obertesAbans[tipus] != null ? obertesAbans[tipus] : (i === 0 || !!f.text);
      return '<details class="seccio" data-tipus="' + esc(tipus) + '"' + (obert ? ' open' : '') + '><summary>' + esc(tipus) + '<span class="num">' + de.length + '</span></summary>' +
        '<ul class="tasques">' + de.map(targeta).join('') + '</ul></details>';
    }).join('');
    var altres = files.filter(function (t) { return e.valors.Tipus.indexOf(t.Tipus) < 0; });
    if (altres.length) html += '<details class="seccio" open><summary>Sense tipus vàlid<span class="num">' + altres.length + '</span></summary><ul class="tasques">' + altres.map(targeta).join('') + '</ul></details>';
    $('seccions').innerHTML = html || '<p class="petit">Cap tasca amb aquests filtres.</p>';
    $('recompte').textContent = files.length + ' de ' + mag.obertes.length + ' tasques obertes';
  }

  /* ---------- Formulari ---------- */

  function camp(c, t, e) {
    var v = t[c] || '', id = 'c-' + c, oblig = e.obligatoris.indexOf(c) >= 0 ? ' class="obligatori"' : '';
    var ample = LLARGS.indexOf(c) >= 0 ? ' ample' : '';
    var ctrl;
    if (c === 'Extern') {
      ctrl = '<select id="' + id + '" name="' + c + '"><option value="">No (feina de DELTA)</option><option value="Si"' + (v === 'Si' ? ' selected' : '') + '>Sí (espera un tercer)</option></select>';
    } else if (e.valors[c]) {
      var buit = c === 'Prioritat' ? '<option value="">' + esc((e.per_defecte.Prioritat || 'Mitja') + ' per defecte') + '</option>' : (e.obligatoris.indexOf(c) >= 0 ? '<option value="">Tria…</option>' : '<option value=""></option>');
      ctrl = '<select id="' + id + '" name="' + c + '">' + buit + e.valors[c].map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    } else if (AREES.indexOf(c) >= 0) {
      ctrl = '<textarea id="' + id + '" name="' + c + '" rows="' + (c === 'Notes' ? 3 : 2) + '">' + esc(v) + '</textarea>';
    } else if (e.dates.indexOf(c) >= 0) {
      ctrl = '<input id="' + id + '" name="' + c + '" type="date" value="' + esc(v) + '">';
    } else if (c === 'Ordre') {
      ctrl = '<input id="' + id + '" name="' + c + '" type="number" min="1" step="1" inputmode="numeric" value="' + esc(v) + '">';
    } else if (c === 'Hora_Inici') {
      ctrl = '<input id="' + id + '" name="' + c + '" type="time" value="' + esc(v) + '">';
    } else {
      var extra = c === 'Client_Projecte_Expedient' ? ' list="llista-cpe" autocomplete="off"' : '';
      ctrl = '<input id="' + id + '" name="' + c + '" type="text" value="' + esc(v) + '"' + extra + '>';
    }
    return '<label class="' + ample.trim() + '"><span' + oblig + '>' + esc(ETIQUETES[c] || c) + '</span>' + ctrl + '</label>';
  }

  function obreFormulari(t) {
    var e = mag.esquema, nova = !t;
    editant = nova ? null : t.Id; confirmacio = null; duplicatsAcceptats = false;
    t = t || {};
    $('dialeg-titol').textContent = nova ? 'Nova tasca' : 'Tasca #' + t.Id;
    var principals = PRINCIPALS.filter(function (c) { return e.columnes.indexOf(c) >= 0; });
    var mes = e.columnes.filter(function (c) { return principals.indexOf(c) < 0 && NO_EDITABLES.indexOf(c) < 0; });
    var cpe = {}; mag.obertes.concat(mag.resoltes.slice(-300)).forEach(function (o) { if (o.Client_Projecte_Expedient) cpe[o.Client_Projecte_Expedient] = 1; });
    $('camps').innerHTML =
      (nova ? '' : '<div class="info">Apuntada el ' + esc(dataCurta(t.Data_Apunt)) + ' · ' + esc(t.Estat) + '</div>') +
      principals.map(function (c) { return camp(c, t, e); }).join('') +
      '<details><summary>Més camps</summary><div class="graella">' + mes.map(function (c) { return camp(c, t, e); }).join('') + '</div></details>' +
      '<datalist id="llista-cpe">' + Object.keys(cpe).sort().map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>';
    $('errors').hidden = true;
    mostra('finalitza', !nova); mostra('anula', !nova);
    $('finalitza').textContent = '✓ Finalitzada'; $('anula').textContent = 'Anul·la';
    $('desa').textContent = nova ? 'Apunta' : 'Desa';
    var cpeInput = $('c-Client_Projecte_Expedient');
    if (cpeInput) cpeInput.addEventListener('change', function () { completaCodis(cpeInput.value); });
    $('dialeg').showModal();
    if (nova && cpeInput) cpeInput.focus();
  }

  // En triar un Client_Projecte_Expedient ja usat, omple els codis buits amb els d'aquella tasca.
  function completaCodis(valor) {
    var font = mag.obertes.concat(mag.resoltes).filter(function (o) { return o.Client_Projecte_Expedient === valor; }).pop();
    if (!font) return;
    ['Id_Client', 'Id_Projecte', 'Id_Expedient', 'Enllac'].forEach(function (c) { var el = $('c-' + c); if (el && !el.value && font[c]) el.value = font[c]; });
  }

  function valorsFormulari() {
    var d = {};
    mag.esquema.columnes.forEach(function (c) { var el = $('c-' + c); if (el) d[c] = el.value.trim(); });
    return d;
  }

  function mostraErrors(text) { $('errors').textContent = text; $('errors').hidden = false; $('errors').scrollIntoView({ block: 'nearest' }); }

  async function ambBloqueig(fn) {
    var botons = document.querySelectorAll('.botons button');
    botons.forEach(function (b) { b.disabled = true; });
    estat('Desant…');
    try { return await fn(); }
    finally { botons.forEach(function (b) { b.disabled = false; }); estat(''); }
  }

  function gestionaError(err) {
    if (err.duplicats) {
      duplicatsAcceptats = true;
      mostraErrors('Ja hi ha una tasca oberta semblant:\n' + err.duplicats.map(function (d) { return '#' + d.Id + ' – ' + d.Accio; }).join('\n') +
        "\nSi és una versió nova del mateix document, obre aquella tasca i actualitza-la. Si de debò és una altra tasca, torna a prémer «Apunta».");
      $('desa').textContent = 'Apunta igualment';
    } else if (err.status === 412) {
      mostraErrors(err.message); carrega();
    } else {
      mostraErrors(err.message || String(err));
    }
  }

  async function desa(ev) {
    ev.preventDefault();
    var dades = valorsFormulari();
    try {
      await ambBloqueig(async function () {
        if (editant) {
          var original = mag.obertes.find(function (o) { return o.Id === editant; }) || {};
          var canvis = {};
          Object.keys(dades).forEach(function (c) { if ((original[c] || '') !== dades[c]) canvis[c] = dades[c]; });
          if (!Object.keys(canvis).length) { $('dialeg').close(); return; }
          var t = await mag.modifica(editant, canvis);
          toast('Desada #' + t.Id);
        } else {
          var n = await mag.crea(dades, duplicatsAcceptats);
          toast('Apuntat a Pendents: #' + n.Id + ' – ' + n.Accio);
        }
        $('dialeg').close(); omplirFiltres(); pinta();
      });
    } catch (err) { gestionaError(err); }
  }

  async function tanca(estatNou, boto) {
    if (confirmacio !== estatNou) {
      confirmacio = estatNou;
      boto.textContent = estatNou === 'Finalitzada' ? 'Confirma: finalitzada' : 'Confirma: anul·lada';
      return;
    }
    var dades = valorsFormulari(), id = editant;
    try {
      await ambBloqueig(async function () {
        var original = mag.obertes.find(function (o) { return o.Id === id; }) || {};
        var canvis = {};
        Object.keys(dades).forEach(function (c) { if ((original[c] || '') !== dades[c]) canvis[c] = dades[c]; });
        if (Object.keys(canvis).length) await mag.modifica(id, canvis);
        await mag.tanca(id, estatNou);
        toast('#' + id + ' ' + (estatNou === 'Finalitzada' ? 'finalitzada' : 'anul·lada') + ' i moguda a resoltes');
        $('dialeg').close(); omplirFiltres(); pinta();
      });
    } catch (err) { confirmacio = null; gestionaError(err); }
  }

  /* ---------- Càrrega ---------- */

  async function carrega() {
    estat('Carregant…');
    try {
      await mag.carrega();
      avisos(avisFix.concat(mag.avisos));
      omplirFiltres(); pinta();
      mostra('pantalla-llista', true); mostra('nova', true); mostra('recarrega', true);
      estat('Actualitzat ' + new Date().toLocaleTimeString('ca', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      estat('');
      avisos(['No s’ha pogut carregar el registre: ' + (err.message || err)], true);
    }
  }

  function enllaça() {
    ['f-text', 'f-client', 'f-prioritat', 'f-tipus-tasca', 'f-extern', 'f-vencudes', 'f-recordatoris'].forEach(function (id) {
      $(id).addEventListener(id === 'f-text' ? 'input' : 'change', pinta);
    });
    $('seccions').addEventListener('click', function (ev) {
      var li = ev.target.closest('li.tasca'); if (!li) return;
      var t = mag.obertes.find(function (o) { return o.Id === li.dataset.id; }); if (t) obreFormulari(t);
    });
    $('seccions').addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.matches('li.tasca')) ev.target.click(); });
    $('nova').addEventListener('click', function () { obreFormulari(null); });
    $('formulari').addEventListener('submit', desa);
    $('finalitza').addEventListener('click', function () { tanca('Finalitzada', this); });
    $('anula').addEventListener('click', function () { tanca('Anulada', this); });
    $('tanca-dialeg').addEventListener('click', function () { $('dialeg').close(); });
    $('recarrega').addEventListener('click', carrega);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && mag && !$('dialeg').open) carrega(); });
  }

  async function inici() {
    enllaça();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
    if (window.Demo.actiu) {
      mag = new Magatzem(window.Demo.fs(), { cache: null });
      avisFix = ['Mode de prova: dades inventades guardades només en aquest navegador.'];
      await carrega();
      return;
    }
    if (!window.OneDrive.configurat()) { mostra('pantalla-config', true); return; }
    try {
      var compte = await window.OneDrive.inicia();
      if (!compte) { mostra('pantalla-entrada', true); $('entra').onclick = function () { window.OneDrive.entra(); }; return; }
      $('compte').hidden = false; $('compte').title = compte.username + ' · prem per sortir';
      $('compte').onclick = function () { window.OneDrive.surt(); };
      mag = new Magatzem(window.OneDrive, { cache: window.localStorage });
      await carrega();
    } catch (err) {
      avisos(['Error en entrar: ' + (err.message || err)], true);
      mostra('pantalla-entrada', true); $('entra').onclick = function () { window.OneDrive.entra(); };
    }
  }

  inici();
})();
