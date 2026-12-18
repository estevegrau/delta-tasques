/*
 * Accés a la carpeta 05-AGENDA de l'OneDrive amb Microsoft Graph.
 * Inici de sessió amb MSAL (redirecció, va bé a l'ordinador i al mòbil).
 * Les escriptures porten If-Match amb l'eTag llegit: si algú (una skill, el Gantt,
 * un altre dispositiu) ha canviat el fitxer entretant, Graph respon 412 i no es trepitja res.
 */
(function () {
  'use strict';
  var cfg = window.TASQUES_CONFIG;
  var GRAPH = 'https://graph.microsoft.com/v1.0';
  var msalApp = null, compte = null;

  function configurat() { return cfg.clientId && cfg.clientId.indexOf('POSA-AQUI') < 0; }

  async function inicia() {
    if (!configurat()) return null;
    var redirect = location.origin + location.pathname.replace(/index\.html$/, '');
    msalApp = new msal.PublicClientApplication({
      auth: { clientId: cfg.clientId, authority: cfg.authority, redirectUri: redirect, postLogoutRedirectUri: redirect },
      cache: { cacheLocation: 'localStorage' }
    });
    await msalApp.initialize();
    var r = await msalApp.handleRedirectPromise();
    if (r && r.account) compte = r.account;
    if (!compte) compte = msalApp.getAllAccounts()[0] || null;
    if (compte) msalApp.setActiveAccount(compte);
    return compte;
  }

  function entra() { return msalApp.loginRedirect({ scopes: cfg.scopes, prompt: 'select_account' }); }
  function surt() { return msalApp.logoutRedirect({ account: compte }); }

  // Errors de xarxa reals: no cal tornar a entrar, només reintentar.
  function esErrorDeXarxa(e) { return e && (e.errorCode === 'no_network_connectivity' || e.errorCode === 'endpoints_resolution_error'); }

  async function token() {
    try {
      var r = await msalApp.acquireTokenSilent({ scopes: cfg.scopes, account: compte });
      sessionStorage.removeItem('tasques.reentrada');
      return r.accessToken;
    } catch (e) {
      // La sessió de Microsoft caduca (a les apps web, al cap d'unes 24 h sense ús) i la renovació silenciosa
      // pot fallar amb interaction_required, timed_out (iframe bloquejat pel navegador) o altres errors.
      // En tots aquests casos es torna a entrar amb redirecció, una sola vegada per evitar bucles.
      if (!esErrorDeXarxa(e) && !sessionStorage.getItem('tasques.reentrada')) {
        sessionStorage.setItem('tasques.reentrada', '1');
        await msalApp.acquireTokenRedirect({ scopes: cfg.scopes, account: compte });
        return new Promise(function () {}); // la pàgina se'n va a Microsoft
      }
      sessionStorage.removeItem('tasques.reentrada');
      throw new Error("No s'ha pogut renovar la sessió de Microsoft (" + (e.errorCode || e.message) + '). Prem 👤 per sortir i torna a entrar.');
    }
  }

  function camí(nom) {
    return (cfg.carpeta + '/' + nom).split('/').map(encodeURIComponent).join('/');
  }

  function ErrorGraph(status, missatge) { var e = new Error(missatge); e.status = status; return e; }

  async function crida(url, opcions) {
    opcions = opcions || {};
    opcions.headers = Object.assign({ Authorization: 'Bearer ' + (await token()) }, opcions.headers || {});
    var r = await fetch(url, opcions);
    if (!r.ok) {
      var detall = '';
      try { detall = (await r.json()).error.message; } catch (e) { /* sense cos */ }
      throw ErrorGraph(r.status, 'OneDrive ' + r.status + (detall ? ': ' + detall : ''));
    }
    return r;
  }

  // Llegeix un fitxer de text. Retorna { text, eTag } o null si no existeix.
  async function llegeix(nom) {
    var meta;
    try {
      meta = await (await crida(GRAPH + '/me/drive/root:/' + camí(nom) + '?select=id,eTag,size')).json();
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
    var r = await crida(GRAPH + '/me/drive/items/' + meta.id + '/content', { cache: 'no-store' });
    var bytes = await r.arrayBuffer();
    return { text: new TextDecoder('utf-8').decode(bytes), eTag: meta.eTag, id: meta.id };
  }

  // Escriu un fitxer. Amb eTag, només si no ha canviat; amb nomesSiNoExisteix, només si és nou.
  async function escriu(nom, text, opcions) {
    opcions = opcions || {};
    var capc = { 'Content-Type': 'text/csv; charset=utf-8' };
    if (opcions.eTag) capc['If-Match'] = opcions.eTag;
    var url = GRAPH + '/me/drive/root:/' + camí(nom) + ':/content';
    if (opcions.nomesSiNoExisteix) url += '?@microsoft.graph.conflictBehavior=fail';
    try {
      var r = await crida(url, { method: 'PUT', headers: capc, body: new TextEncoder().encode(text) });
      var meta = await r.json();
      return { eTag: meta.eTag, id: meta.id };
    } catch (e) {
      if (e.status === 412) throw ErrorGraph(412, nom + " ha canviat mentrestant (potser una skill o un altre dispositiu). Torna a carregar i repeteix el canvi.");
      if (e.status === 409 && opcions.nomesSiNoExisteix) return null;
      throw e;
    }
  }

  async function existeix(nom) {
    try { await crida(GRAPH + '/me/drive/root:/' + camí(nom) + '?select=id'); return true; } catch (e) { if (e.status === 404) return false; throw e; }
  }

  // Fitxers de la carpeta (per trobar l'històric Tasques_historic_fins_*.csv).
  async function llista() {
    var r = await (await crida(GRAPH + '/me/drive/root:/' + camí('') .replace(/\/$/, '') + ':/children?select=name,size&$top=200')).json();
    return r.value.map(function (f) { return f.name; });
  }

  window.OneDrive = {
    configurat: configurat, inicia: inicia, entra: entra, surt: surt,
    compte: function () { return compte; },
    llegeix: llegeix, escriu: escriu, existeix: existeix, llista: llista
  };
})();
