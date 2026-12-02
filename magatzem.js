/*
 * Magatzem: llegeix i escriu el registre seguint les regles d'ús de l'esquema.
 *  - Abans de cada canvi torna a llegir els fitxers (dades fresques) i escriu amb l'eTag llegit.
 *  - Còpia a BK abans del primer canvi del dia (BK/Tasques_AAAAMMDD.csv i BK/Tasques_resoltes_2026_AAAAMMDD.csv).
 *  - Tancar mou la fila a l'arxiu de resoltes (primer s'escriu l'arxiu, després s'esborra de les obertes).
 *  - Mai s'esborra cap fila.
 * `fs` és l'accés als fitxers (OneDrive a l'app, un objecte en memòria als tests).
 */
(function (root) {
  'use strict';
  var L = root.TasquesLogic || (typeof require !== 'undefined' ? require('./logic.js') : null);

  function Magatzem(fs, opcions) {
    this.fs = fs;
    this.ara = (opcions && opcions.ara) || function () { return new Date(); };
    this.cache = (opcions && opcions.cache) || null; // localStorage o similar
    this.esquema = null;
    this.obertes = []; this.resoltes = []; this.capcalera = null;
    this.eTags = {}; this.textos = {};
    this.maxHistoric = 0;
    this.avisos = [];
  }

  Magatzem.prototype.fitxer = function (clau) { return this.esquema.fitxers[clau]; };

  Magatzem.prototype.carregaEsquema = async function () {
    var f = await this.fs.llegeix('ESQUEMA_Tasques.md');
    try {
      this.esquema = f ? L.llegirEsquema(f.text) : null;
    } catch (e) { this.avisos.push(e.message); }
    if (!this.esquema) {
      this.esquema = L.ESQUEMA_PER_DEFECTE;
      this.avisos.push("No s'ha pogut llegir ESQUEMA_Tasques.md: s'usa l'estructura de la versió " + this.esquema.versio + '.');
    }
  };

  Magatzem.prototype.llegeixCSV = async function (nom) {
    var f = await this.fs.llegeix(nom);
    if (!f) throw new Error("No s'ha trobat " + nom + ' a la carpeta 05-AGENDA');
    var p;
    try { p = L.parseCSV(f.text); } catch (e) { throw new Error(nom + ': ' + e.message); }
    var falten = this.esquema.columnes.filter(function (c) { return p.capcalera.indexOf(c) < 0; });
    if (falten.length) throw new Error(nom + " no té les columnes de l'esquema: " + falten.join(', '));
    this.eTags[nom] = f.eTag; this.textos[nom] = f.text;
    return p;
  };

  Magatzem.prototype.carregaHistoric = async function () {
    var patro = this.fitxer('historic');
    var re = new RegExp('^' + patro.replace(/[.]/g, '\\.').replace('*', '.*') + '$');
    var noms = (await this.fs.llista()).filter(function (n) { return re.test(n); });
    var max = 0;
    for (var i = 0; i < noms.length; i++) {
      var clau = 'tasques.maxId.' + noms[i], guardat = this.cache && this.cache.getItem(clau);
      if (guardat) { max = Math.max(max, parseInt(guardat, 10)); continue; }
      var f = await this.fs.llegeix(noms[i]);
      if (!f) continue;
      var m;
      try {
        // L'històric té l'estructura antiga: només en cal l'Id (columna Id o, si no hi és, la primera).
        var p = L.parseCSV(f.text, { tolerant: true }), col = p.capcalera.indexOf('Id') >= 0 ? 'Id' : p.capcalera[0];
        m = L.maxId(p.files.map(function (t) { return { Id: t[col] }; }));
      } catch (e) {
        this.avisos.push("No s'ha pogut llegir " + noms[i] + ' (' + e.message + "): l'Id nou només té en compte obertes i resoltes.");
        continue;
      }
      if (this.cache) this.cache.setItem(clau, String(m)); // l'històric no s'edita mai
      max = Math.max(max, m);
    }
    this.maxHistoric = max;
  };

  Magatzem.prototype.carrega = async function () {
    this.avisos = [];
    if (!this.esquema) await this.carregaEsquema();
    var o = await this.llegeixCSV(this.fitxer('obertes'));
    var r = await this.llegeixCSV(this.fitxer('resoltes'));
    this.capcalera = o.capcalera; this.capResoltes = r.capcalera;
    this.obertes = o.files; this.resoltes = r.files;
    await this.carregaHistoric();
    var idsR = {};
    this.resoltes.forEach(function (t) { idsR[t.Id] = true; });
    var dobles = this.obertes.filter(function (t) { return idsR[t.Id]; }).map(function (t) { return '#' + t.Id; });
    if (dobles.length) this.avisos.push('Tasques que són alhora a obertes i a resoltes: ' + dobles.join(', ') + '. Revisa-les.');
    var tancades = this.obertes.filter(function (t) { return t.Estat && t.Estat !== 'Pendent'; }).map(function (t) { return '#' + t.Id; });
    if (tancades.length) this.avisos.push('A Tasques.csv hi ha tasques que no estan Pendent: ' + tancades.join(', ') + '.');
    return this;
  };

  function aaaammdd(d) { return L.avui(d).replace(/-/g, ''); }

  // Còpia a BK del text llegit, només si avui encara no n'hi ha.
  Magatzem.prototype.copiaBK = async function (nom) {
    var bk = this.fitxer('backup') + '/' + nom.replace(/\.csv$/i, '') + '_' + aaaammdd(this.ara()) + '.csv';
    if (nom === this.fitxer('obertes')) bk = this.fitxer('backup') + '/Tasques_' + aaaammdd(this.ara()) + '.csv';
    await this.fs.escriu(bk, this.textos[nom], { nomesSiNoExisteix: true });
  };

  Magatzem.prototype.desa = async function (nom, capcalera, files) {
    await this.copiaBK(nom);
    var text = L.serialitzaCSV(capcalera, files);
    var r = await this.fs.escriu(nom, text, { eTag: this.eTags[nom] });
    this.eTags[nom] = r.eTag; this.textos[nom] = text;
  };

  Magatzem.prototype.context = function () {
    return { esquema: this.esquema, obertes: this.obertes, resoltes: this.resoltes, maxHistoric: this.maxHistoric, ara: this.ara() };
  };

  // Retorna { errors, duplicats, tasca } sense escriure res.
  Magatzem.prototype.preparaNova = function (dades) {
    var t = L.novaTasca(dades, this.context());
    return { tasca: t, errors: L.valida(t, this.esquema), duplicats: L.possiblesDuplicats(t, this.obertes) };
  };

  Magatzem.prototype.crea = async function (dades, ignoraDuplicats) {
    await this.carrega();
    var p = this.preparaNova(dades);
    if (p.errors.length) throw Object.assign(new Error(p.errors.join('\n')), { errors: p.errors });
    if (p.duplicats.length && !ignoraDuplicats) throw Object.assign(new Error('Possible duplicat'), { duplicats: p.duplicats });
    await this.desa(this.fitxer('obertes'), this.capcalera, this.obertes.concat([p.tasca]));
    this.obertes = this.obertes.concat([p.tasca]);
    return p.tasca;
  };

  // Aplica només els camps canviats sobre la fila fresca (no trepitja canvis d'altres camps fets entretant).
  Magatzem.prototype.modifica = async function (id, canvis) {
    await this.carrega();
    var idx = this.obertes.findIndex(function (t) { return String(t.Id) === String(id); });
    if (idx < 0) throw new Error('La tasca #' + id + ' ja no és a Tasques.csv (potser algú l’ha tancada).');
    var prohibits = ['Id', 'Data_Apunt', 'Estat', 'Data_Finalitzacio'];
    var t = Object.assign({}, this.obertes[idx]);
    Object.keys(canvis).forEach(function (c) { if (prohibits.indexOf(c) < 0) t[c] = String(canvis[c] == null ? '' : canvis[c]).trim(); });
    var errors = L.valida(t, this.esquema);
    if (errors.length) throw Object.assign(new Error(errors.join('\n')), { errors: errors });
    var noves = this.obertes.slice(); noves[idx] = t;
    await this.desa(this.fitxer('obertes'), this.capcalera, noves);
    this.obertes = noves;
    return t;
  };

  Magatzem.prototype.tanca = async function (id, estat, nota) {
    await this.carrega();
    var r = L.tanca(id, estat, this.obertes, this.resoltes, this.esquema, this.ara(), nota);
    // Primer l'arxiu: si falla el segon pas, la tasca queda als dos fitxers (es detecta en carregar), mai perduda.
    await this.desa(this.fitxer('resoltes'), this.capResoltes, r.resoltes);
    this.resoltes = r.resoltes;
    await this.desa(this.fitxer('obertes'), this.capcalera, r.obertes);
    this.obertes = r.obertes;
    return r.tasca;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Magatzem;
  else root.Magatzem = Magatzem;
})(typeof self !== 'undefined' ? self : this);
