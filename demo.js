/*
 * Mode de prova (?demo): fitxers d'exemple guardats al navegador (localStorage), sense OneDrive.
 * Serveix per provar l'app abans de registrar-la a Microsoft. Les dades són inventades.
 */
(function () {
  'use strict';
  var L = window.TasquesLogic, E = L.ESQUEMA_PER_DEFECTE, CLAU = 'tasques.demo.';

  function fila(d) {
    var t = {}; E.columnes.forEach(function (c) { t[c] = ''; });
    return Object.assign(t, { Estat: 'Pendent', Data_Apunt: '2026-11-20' }, d);
  }

  var EXEMPLE = [
    fila({ Id: '201', Id_Client: '0101', Id_Projecte: '01', Id_Expedient: '05', Client_Projecte_Expedient: 'CLIENT 0101 / 01@NAU EXEMPLE / 05@BOMBERS', Tipus: 'Productivitat', Tipus_Tasca: 'Confeccio Document', Descripcio: "Informe desfavorable de Bombers amb tres deficiències de sectorització.", Accio: 'Redactar la resposta a l’informe de Bombers', Prioritat: 'Critica', Data_Limit: '2026-12-03', Ordre: '1' }),
    fila({ Id: '202', Id_Client: '0102', Id_Projecte: '01', Client_Projecte_Expedient: 'CLIENT 0102 / 01@LOCAL EXEMPLE', Tipus: 'Productivitat', Tipus_Tasca: 'Repas Document', Descripcio: 'Memòria de l’activitat preparada a 00EDICIO.', Accio: 'Revisar Memoria_Activitat-v02.docx', Prioritat: 'Alta', Data_Limit: '2026-12-05', Ordre: '2' }),
    fila({ Id: '203', Id_Client: '0103', Client_Projecte_Expedient: 'CLIENT 0103', Tipus: 'Productivitat', Tipus_Tasca: 'Establir contacte', Descripcio: 'Oferta enviada el 2026-11-18.', Accio: 'Fer seguiment de l’oferta', Prioritat: 'Mitja', Notes: 'Espera resposta del client; reclamar el 2026-11-25', Extern: 'Si' }),
    fila({ Id: '204', Id_Client: '0101', Id_Projecte: '01', Id_Expedient: '07', Client_Projecte_Expedient: 'CLIENT 0101 / 01@NAU EXEMPLE / 07@AJUNTAMENT', Tipus: 'Productivitat', Tipus_Tasca: 'Establir contacte', Descripcio: 'Comunicació prèvia presentada.', Accio: 'Esperar la resolució de l’ajuntament', Prioritat: 'Baixa', Extern: 'Si', Notes: '[RECORDATORI TEMA TANCAT] Només falta la resolució' }),
    fila({ Id: '205', Client_Projecte_Expedient: 'MILLORES IA', Tipus: 'Qualitat', Tipus_Tasca: 'Confeccio Document', Descripcio: 'Plantilla d’acta amb estils antics.', Accio: 'Actualitzar la plantilla de l’acta de visita', Prioritat: 'Baixa' }),
    fila({ Id: '206', Client_Projecte_Expedient: 'PERSONAL', Tipus: 'Personal', Tipus_Tasca: 'Establir contacte', Descripcio: 'Revisió anual del parapent.', Accio: 'Demanar hora per revisar la vela', Prioritat: 'Mitja', Data_Limit: '2026-11-28' })
  ];

  function fs() {
    var ls = window.localStorage;
    if (!ls.getItem(CLAU + 'Tasques.csv')) {
      ls.setItem(CLAU + 'ESQUEMA_Tasques.md', '```json\n' + JSON.stringify(E) + '\n```');
      ls.setItem(CLAU + 'Tasques.csv', L.serialitzaCSV(E.columnes, EXEMPLE));
      ls.setItem(CLAU + 'Tasques_resoltes_2026.csv', L.serialitzaCSV(E.columnes, [fila({ Id: '150', Estat: 'Finalitzada', Data_Finalitzacio: '2026-11-10', Client_Projecte_Expedient: 'X', Tipus: 'Productivitat', Tipus_Tasca: 'Confeccio Document', Descripcio: 'd', Accio: 'a' })]));
      ls.setItem(CLAU + 'Tasques_historic_fins_20261105.csv', L.serialitzaCSV(E.columnes, [fila({ Id: '180' })]));
    }
    function etag(text) { var h = 0; for (var i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0; return 'd' + h; }
    return {
      llegeix: async function (nom) { var t = ls.getItem(CLAU + nom); return t == null ? null : { text: t, eTag: etag(t) }; },
      escriu: async function (nom, text, o) {
        o = o || {};
        var actual = ls.getItem(CLAU + nom);
        if (o.nomesSiNoExisteix && actual != null) return null;
        if (o.eTag && actual != null && etag(actual) !== o.eTag) { var e = new Error('Conflicte'); e.status = 412; throw e; }
        ls.setItem(CLAU + nom, text); return { eTag: etag(text) };
      },
      llista: async function () {
        return Object.keys(ls).filter(function (k) { return k.indexOf(CLAU) === 0; }).map(function (k) { return k.slice(CLAU.length); }).filter(function (n) { return n.indexOf('/') < 0; });
      }
    };
  }

  function reinicia() { Object.keys(localStorage).filter(function (k) { return k.indexOf(CLAU) === 0; }).forEach(function (k) { localStorage.removeItem(k); }); }

  window.Demo = { actiu: /[?&]demo\b/.test(location.search), fs: fs, reinicia: reinicia };
})();
