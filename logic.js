/*
 * Lògica pura de Tasques.csv (sense accés a xarxa ni a la pàgina).
 * Segueix ESQUEMA_Tasques.md: l'estructura es llegeix del bloc JSON de l'esquema;
 * ESQUEMA_PER_DEFECTE només s'usa si no es pot llegir.
 * Funciona al navegador (window.TasquesLogic) i a Node (require) per als tests.
 */
(function (root) {
  'use strict';

  var ESQUEMA_PER_DEFECTE = {
    versio: '2026-11-10',
    fitxers: { obertes: 'Tasques.csv', resoltes: 'Tasques_resoltes_2026.csv', historic: 'Tasques_historic_fins_*.csv', backup: 'BK' },
    columnes: ['Id', 'Data_Apunt', 'Id_Client', 'Id_Projecte', 'Id_Expedient', 'Client_Projecte_Expedient', 'Tipus', 'Tipus_Tasca',
      'Descripcio', 'Accio', 'Estat', 'Prioritat', 'Data_Limit', 'Data_Finalitzacio', 'Relacionada', 'Origen', 'Enllac', 'Notes',
      'Data_Inici', 'Durada', 'Precedents', 'Hora_Inici', 'Ordre', 'Extern'],
    obligatoris: ['Client_Projecte_Expedient', 'Tipus', 'Tipus_Tasca', 'Descripcio', 'Accio'],
    valors: {
      Tipus: ['Productivitat', 'Qualitat', 'Personal'],
      Tipus_Tasca: ['Confeccio Document', 'Repas Document', 'Establir contacte'],
      Estat: ['Pendent', 'Finalitzada', 'Anulada'],
      Prioritat: ['Critica', 'Alta', 'Mitja', 'Baixa'],
      Extern: ['Si']
    },
    formats: { Hora_Inici: '\\d{2}:\\d{2}', Durada: '\\d{1,4}:[0-5]\\d', Ordre: '\\d+', Precedents: '\\d+(,\\d+)*' },
    dates: ['Data_Apunt', 'Data_Limit', 'Data_Finalitzacio', 'Data_Inici'],
    per_defecte: { Estat: 'Pendent', Prioritat: 'Mitja' },
    estats_tancats: ['Finalitzada', 'Anulada'],
    codis: { Id_Client: 4, Id_Projecte: 2, Id_Expedient: 2 }
  };

  var BOM = '﻿';

  /* ---------- Esquema ---------- */

  // Extreu el bloc ```json de ESQUEMA_Tasques.md.
  function llegirEsquema(markdown) {
    var m = /```json\s*([\s\S]*?)```/.exec(markdown || '');
    if (!m) throw new Error("No s'ha trobat el bloc JSON a ESQUEMA_Tasques.md");
    var e = JSON.parse(m[1]);
    if (!Array.isArray(e.columnes) || e.columnes.indexOf('Id') < 0) throw new Error("El bloc JSON de l'esquema no té columnes vàlides");
    return e;
  }

  /* ---------- CSV ---------- */

  // Separador ';', camps entre cometes amb "" com a escapada; accepta CRLF o LF i salts dins de cometes.
  // opcions.tolerant: accepta files amb un nombre de camps diferent (per a l'històric, d'estructura antiga).
  function parseCSV(text, opcions) {
    var tolerant = !!(opcions && opcions.tolerant);
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var files = [], fila = [], camp = '', dins = false, i = 0, n = text.length, c;
    while (i < n) {
      c = text[i];
      if (dins) {
        if (c === '"') {
          if (text[i + 1] === '"') { camp += '"'; i += 2; continue; }
          dins = false; i++; continue;
        }
        camp += c; i++; continue;
      }
      if (c === '"') { dins = true; i++; continue; }
      if (c === ';') { fila.push(camp); camp = ''; i++; continue; }
      if (c === '\r' && text[i + 1] === '\n') { i++; continue; }
      if (c === '\n' || c === '\r') { fila.push(camp); files.push(fila); fila = []; camp = ''; i++; continue; }
      camp += c; i++;
    }
    if (camp !== '' || fila.length) { fila.push(camp); files.push(fila); }
    files = files.filter(function (f) { return !(f.length === 1 && f[0] === ''); });
    if (!files.length) throw new Error('El CSV és buit');
    var capcalera = files[0];
    var registres = files.slice(1).map(function (f, k) {
      if (f.length !== capcalera.length && !tolerant) {
        throw new Error('La fila ' + (k + 2) + ' té ' + f.length + ' camps i la capçalera ' + capcalera.length);
      }
      var o = {};
      capcalera.forEach(function (col, j) { o[col] = f[j]; });
      return o;
    });
    return { capcalera: capcalera, files: registres };
  }

  // UTF-8 amb BOM, ';', tots els camps entre cometes, CRLF (ESQUEMA_Tasques.md › Format).
  function serialitzaCSV(capcalera, files) {
    function q(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
    var linies = [capcalera.map(q).join(';')];
    files.forEach(function (f) { linies.push(capcalera.map(function (c) { return q(f[c]); }).join(';')); });
    return BOM + linies.join('\r\n') + '\r\n';
  }

  /* ---------- Dates ---------- */

  function avui(d) {
    d = d || new Date();
    function p(x) { return (x < 10 ? '0' : '') + x; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function esData(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var d = new Date(s + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === s;
  }

  /* ---------- Id ---------- */

  function maxId(files) {
    return files.reduce(function (m, f) { var v = parseInt(f.Id, 10); return isNaN(v) ? m : Math.max(m, v); }, 0);
  }

  // Id nou = màxim Id entre els tres fitxers + 1.
  function nouId(obertes, resoltes, maxHistoric) {
    return Math.max(maxId(obertes), maxId(resoltes), maxHistoric || 0) + 1;
  }

  /* ---------- Validació ---------- */

  function valida(t, esquema) {
    var errors = [];
    esquema.obligatoris.forEach(function (c) { if (!String(t[c] || '').trim()) errors.push('Falta ' + c); });
    Object.keys(esquema.valors).forEach(function (c) {
      var v = t[c];
      if (v && esquema.valors[c].indexOf(v) < 0) errors.push(c + ' «' + v + '» no és cap dels valors permesos: ' + esquema.valors[c].join(', '));
    });
    Object.keys(esquema.formats || {}).forEach(function (c) {
      var v = t[c];
      if (v && !new RegExp('^(?:' + esquema.formats[c] + ')$').test(v)) errors.push(c + ' «' + v + '» no té el format correcte');
    });
    (esquema.dates || []).forEach(function (c) {
      var v = t[c];
      if (v && !esData(v)) errors.push(c + ' «' + v + '» ha de ser una data AAAA-MM-DD');
    });
    Object.keys(esquema.codis || {}).forEach(function (c) {
      var v = t[c], n = esquema.codis[c];
      if (v && !new RegExp('^\\d{' + n + '}$').test(v)) errors.push(c + ' ha de tenir ' + n + ' xifres');
    });
    if (t.Precedents && t.Id) {
      if (t.Precedents.split(',').indexOf(String(t.Id)) >= 0) errors.push('Una tasca no pot ser precedent de si mateixa');
    }
    return errors;
  }

  /* ---------- Duplicats ---------- */

  function normalitza(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  }

  // Noms de document amb -vNN (p. ex. «Memoria-v03.docx» → «memoria.docx»).
  function documentsVersionats(text) {
    var res = [], re = /([^\s\\/"'«»()]+?)-v(\d{2,3})(\.[A-Za-z0-9]{2,5})?(?=[\s"'«»().,;:]|$)/g, m;
    while ((m = re.exec(text || ''))) res.push({ base: normalitza(m[1] + (m[3] || '')), versio: m[2] });
    return res;
  }

  // Tasques obertes que semblen la mateixa: mateixa acció i projecte, o un altre -vNN del mateix document (regla 6).
  function possiblesDuplicats(t, obertes) {
    var docs = documentsVersionats([t.Accio, t.Notes, t.Enllac].join(' '));
    return obertes.filter(function (o) {
      if (t.Id && String(o.Id) === String(t.Id)) return false;
      if (normalitza(o.Accio) === normalitza(t.Accio) && normalitza(o.Client_Projecte_Expedient) === normalitza(t.Client_Projecte_Expedient)) return true;
      if (!docs.length) return false;
      var altres = documentsVersionats([o.Accio, o.Notes, o.Enllac].join(' '));
      return docs.some(function (d) { return altres.some(function (a) { return a.base === d.base; }); });
    });
  }

  /* ---------- Crear, editar, tancar ---------- */

  function novaTasca(dades, ctx) {
    var e = ctx.esquema, t = {};
    e.columnes.forEach(function (c) { t[c] = dades[c] != null ? String(dades[c]).trim() : ''; });
    t.Id = String(nouId(ctx.obertes, ctx.resoltes, ctx.maxHistoric));
    t.Data_Apunt = avui(ctx.ara);
    t.Estat = e.per_defecte.Estat || 'Pendent';
    t.Data_Finalitzacio = '';
    if (!t.Prioritat) {
      t.Prioritat = e.per_defecte.Prioritat || 'Mitja';
      t.Notes = afegeixNota(t.Notes, 'Prioritat ' + t.Prioritat + ' per defecte');
    }
    return t;
  }

  function afegeixNota(notes, text) {
    notes = String(notes || '').trim();
    return notes ? notes + ' | ' + text : text;
  }

  // Tanca: Estat Finalitzada/Anulada i Data_Finalitzacio = avui. Retorna les dues llistes noves.
  function tanca(id, estat, obertes, resoltes, esquema, ara, nota) {
    if (esquema.estats_tancats.indexOf(estat) < 0) throw new Error('Estat de tancament no vàlid: ' + estat);
    var idx = obertes.findIndex(function (o) { return String(o.Id) === String(id); });
    if (idx < 0) throw new Error('No hi ha cap tasca oberta amb Id ' + id);
    var t = Object.assign({}, obertes[idx], { Estat: estat, Data_Finalitzacio: avui(ara) });
    if (nota) t.Notes = afegeixNota(t.Notes, nota);
    return {
      tasca: t,
      obertes: obertes.slice(0, idx).concat(obertes.slice(idx + 1)),
      resoltes: resoltes.concat([t])
    };
  }

  /* ---------- Ordenar i filtrar ---------- */

  var PES_PRIORITAT = { Critica: 0, Alta: 1, Mitja: 2, Baixa: 3 };

  // Ordre (1 primer, buit al final) › prioritat › Data_Limit (buida al final) › Id.
  function compara(a, b) {
    var oa = a.Ordre ? parseInt(a.Ordre, 10) : Infinity, ob = b.Ordre ? parseInt(b.Ordre, 10) : Infinity;
    if (oa !== ob) return oa - ob;
    var pa = PES_PRIORITAT[a.Prioritat] != null ? PES_PRIORITAT[a.Prioritat] : 9;
    var pb = PES_PRIORITAT[b.Prioritat] != null ? PES_PRIORITAT[b.Prioritat] : 9;
    if (pa !== pb) return pa - pb;
    var da = a.Data_Limit || '9999', db = b.Data_Limit || '9999';
    if (da !== db) return da < db ? -1 : 1;
    return parseInt(a.Id, 10) - parseInt(b.Id, 10);
  }

  function filtra(files, f) {
    f = f || {};
    var text = normalitza(f.text);
    return files.filter(function (t) {
      if (f.client && t.Id_Client !== f.client) return false;
      if (f.projecte && t.Id_Projecte !== f.projecte) return false;
      if (f.prioritat && t.Prioritat !== f.prioritat) return false;
      if (f.tipus && t.Tipus !== f.tipus) return false;
      if (f.tipusTasca && t.Tipus_Tasca !== f.tipusTasca) return false;
      if (f.extern === 'si' && t.Extern !== 'Si') return false;
      if (f.extern === 'no' && t.Extern === 'Si') return false;
      if (f.amagaRecordatoris && /^\[RECORDATORI TEMA TANCAT\]/.test(t.Notes || '')) return false;
      if (f.vencudes && !(t.Data_Limit && t.Data_Limit <= (f.avui || avui()))) return false;
      if (text) {
        var tot = normalitza([t.Id, t.Client_Projecte_Expedient, t.Descripcio, t.Accio, t.Notes, t.Origen].join(' '));
        if (text.split(' ').some(function (p) { return tot.indexOf(p) < 0; })) return false;
      }
      return true;
    }).sort(compara);
  }

  var api = {
    ESQUEMA_PER_DEFECTE: ESQUEMA_PER_DEFECTE,
    llegirEsquema: llegirEsquema,
    parseCSV: parseCSV,
    serialitzaCSV: serialitzaCSV,
    avui: avui,
    esData: esData,
    maxId: maxId,
    nouId: nouId,
    valida: valida,
    documentsVersionats: documentsVersionats,
    possiblesDuplicats: possiblesDuplicats,
    novaTasca: novaTasca,
    afegeixNota: afegeixNota,
    tanca: tanca,
    compara: compara,
    filtra: filtra
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TasquesLogic = api;
})(typeof self !== 'undefined' ? self : this);
