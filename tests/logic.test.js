'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../logic.js');
const Magatzem = require('../magatzem.js');

const E = L.ESQUEMA_PER_DEFECTE;
const ARA = new Date(2026, 11, 1, 10, 0, 0);

function fila(dades) {
  const t = {};
  E.columnes.forEach((c) => { t[c] = ''; });
  return Object.assign(t, { Estat: 'Pendent', Tipus: 'Productivitat', Tipus_Tasca: 'Confeccio Document', Prioritat: 'Mitja' }, dades);
}

function csv(files) { return L.serialitzaCSV(E.columnes, files); }

// Sistema de fitxers en memòria que imita OneDrive (eTag i conflictes).
function fsMemoria(inicial) {
  const fitxers = {}; let n = 0;
  Object.keys(inicial).forEach((k) => { fitxers[k] = { text: inicial[k], eTag: 'e' + (++n) }; });
  return {
    fitxers,
    async llegeix(nom) { const f = fitxers[nom]; return f ? { text: f.text, eTag: f.eTag } : null; },
    async escriu(nom, text, o = {}) {
      if (o.nomesSiNoExisteix && fitxers[nom]) return null;
      if (o.eTag && fitxers[nom] && fitxers[nom].eTag !== o.eTag) { const e = new Error('412'); e.status = 412; throw e; }
      fitxers[nom] = { text, eTag: 'e' + (++n) };
      return { eTag: fitxers[nom].eTag };
    },
    async llista() { return Object.keys(fitxers).filter((k) => k.indexOf('/') < 0); }
  };
}

const ESQUEMA_MD = '# Esquema\n\n```json\n' + JSON.stringify(E, null, 2) + '\n```\n';

function magatzemDeProva(obertes, resoltes, historic) {
  const fs = fsMemoria({
    'ESQUEMA_Tasques.md': ESQUEMA_MD,
    'Tasques.csv': csv(obertes),
    'Tasques_resoltes_2026.csv': csv(resoltes || []),
    'Tasques_historic_fins_20261105.csv': csv(historic || [])
  });
  return { fs, m: new Magatzem(fs, { ara: () => ARA }) };
}

test('CSV: anada i tornada amb BOM, ;, cometes, salts de línia i CRLF', () => {
  const files = [fila({ Id: '1', Descripcio: 'Diu "hola"; i\nsalta', Accio: 'Fer', Client_Projecte_Expedient: 'CLIENT 0499 / 02@X' })];
  const text = csv(files);
  assert.ok(text.startsWith('﻿"Id";"Data_Apunt"'));
  assert.ok(text.endsWith('\r\n'));
  assert.ok(!/[^\r]\n/.test(text.replace('i\nsalta', '')), 'totes les línies acaben amb CRLF');
  const p = L.parseCSV(text);
  assert.deepStrictEqual(p.capcalera, E.columnes);
  assert.strictEqual(p.files[0].Descripcio, 'Diu "hola"; i\nsalta');
});

test('CSV: accepta LF i camps sense cometes', () => {
  const p = L.parseCSV('Id;Accio\n1;Fer\n"2";"Altre"\n');
  assert.strictEqual(p.files.length, 2);
  assert.strictEqual(p.files[1].Accio, 'Altre');
});

test('CSV: rebutja files amb nombre de camps diferent', () => {
  assert.throws(() => L.parseCSV('"Id";"Accio"\r\n"1"\r\n'), /fila 2/);
});

test("esquema: es llegeix el bloc JSON de l'ESQUEMA", () => {
  assert.deepStrictEqual(L.llegirEsquema(ESQUEMA_MD).columnes, E.columnes);
});

test('validació segons esquema', () => {
  const t = fila({ Id: '5', Client_Projecte_Expedient: 'X', Descripcio: 'd', Accio: 'a', Prioritat: 'Urgent', Data_Limit: '2026-02-30', Id_Client: '499', Durada: '3h', Precedents: '5' });
  const e = L.valida(t, E);
  assert.ok(e.some((x) => /Prioritat/.test(x)));
  assert.ok(e.some((x) => /Data_Limit/.test(x)));
  assert.ok(e.some((x) => /Id_Client/.test(x)));
  assert.ok(e.some((x) => /Durada/.test(x)));
  assert.ok(e.some((x) => /si mateixa/.test(x)));
  assert.deepStrictEqual(L.valida(fila({ Client_Projecte_Expedient: 'X', Descripcio: 'd', Accio: 'a', Durada: '00:10', Data_Limit: '2026-12-31' }), E), []);
});

test('Id nou = màxim dels tres fitxers + 1', () => {
  assert.strictEqual(L.nouId([{ Id: '7' }], [{ Id: '12' }], 30), 31);
  assert.strictEqual(L.nouId([{ Id: '40' }], [], 30), 41);
});

test('nova tasca: Pendent, Data_Apunt avui i prioritat per defecte amb nota', () => {
  const t = L.novaTasca({ Client_Projecte_Expedient: 'X', Tipus: 'Qualitat', Tipus_Tasca: 'Repas Document', Descripcio: 'd', Accio: 'a' },
    { esquema: E, obertes: [{ Id: '3' }], resoltes: [], maxHistoric: 0, ara: ARA });
  assert.strictEqual(t.Id, '4');
  assert.strictEqual(t.Data_Apunt, '2026-12-01');
  assert.strictEqual(t.Estat, 'Pendent');
  assert.strictEqual(t.Prioritat, 'Mitja');
  assert.strictEqual(t.Notes, 'Prioritat Mitja per defecte');
});

test('duplicats: mateixa acció o una altra versió -vNN del mateix document', () => {
  const obertes = [
    fila({ Id: '1', Accio: 'Revisar Memoria_Bombers-v02.docx', Client_Projecte_Expedient: 'A' }),
    fila({ Id: '2', Accio: 'Trucar al client', Client_Projecte_Expedient: 'B' })
  ];
  assert.deepStrictEqual(L.possiblesDuplicats({ Accio: 'Revisar Memoria_Bombers-v03.docx' }, obertes).map((t) => t.Id), ['1']);
  assert.deepStrictEqual(L.possiblesDuplicats({ Accio: 'trucar  al CLIENT', Client_Projecte_Expedient: 'b' }, obertes).map((t) => t.Id), ['2']);
  assert.deepStrictEqual(L.possiblesDuplicats({ Accio: 'Revisar Oferta-v01.docx' }, obertes), []);
});

test('ordre: Ordre, prioritat, termini', () => {
  const fs = [
    fila({ Id: '1', Prioritat: 'Baixa' }),
    fila({ Id: '2', Prioritat: 'Critica', Data_Limit: '2026-12-10' }),
    fila({ Id: '3', Prioritat: 'Critica', Data_Limit: '2026-12-05' }),
    fila({ Id: '4', Prioritat: 'Baixa', Ordre: '1' })
  ];
  assert.deepStrictEqual(L.filtra(fs).map((t) => t.Id), ['4', '3', '2', '1']);
});

test('filtres: text sense accents, client, extern, recordatoris', () => {
  const fs = [
    fila({ Id: '1', Id_Client: '0499', Descripcio: 'Informe de Bombers favorable' }),
    fila({ Id: '2', Id_Client: '0500', Extern: 'Si', Notes: '[RECORDATORI TEMA TANCAT] esperar' })
  ];
  assert.deepStrictEqual(L.filtra(fs, { text: 'bómbers' }).map((t) => t.Id), ['1']);
  assert.deepStrictEqual(L.filtra(fs, { client: '0500' }).map((t) => t.Id), ['2']);
  assert.deepStrictEqual(L.filtra(fs, { extern: 'no' }).map((t) => t.Id), ['1']);
  assert.deepStrictEqual(L.filtra(fs, { amagaRecordatoris: true }).map((t) => t.Id), ['1']);
});

test('magatzem: crear escriu a Tasques.csv, fa BK del dia i calcula Id amb l’històric', async () => {
  const { fs, m } = magatzemDeProva([fila({ Id: '10', Accio: 'x', Client_Projecte_Expedient: 'A', Descripcio: 'd' })], [fila({ Id: '20', Estat: 'Finalitzada' })], [fila({ Id: '50' })]);
  const original = fs.fitxers['Tasques.csv'].text;
  const t = await m.crea({ Client_Projecte_Expedient: 'CLIENT 0499', Tipus: 'Productivitat', Tipus_Tasca: 'Establir contacte', Descripcio: 'd', Accio: 'Trucar' });
  assert.strictEqual(t.Id, '51');
  assert.strictEqual(fs.fitxers['BK/Tasques_20261201.csv'].text, original);
  const ara = L.parseCSV(fs.fitxers['Tasques.csv'].text).files;
  assert.deepStrictEqual(ara.map((f) => f.Id), ['10', '51']);
  // Segon canvi del mateix dia: la BK no es trepitja.
  await m.crea({ Client_Projecte_Expedient: 'CLIENT 0500', Tipus: 'Productivitat', Tipus_Tasca: 'Establir contacte', Descripcio: 'd', Accio: 'Enviar' });
  assert.strictEqual(fs.fitxers['BK/Tasques_20261201.csv'].text, original);
});

test('magatzem: avisa de duplicat i no escriu si no es confirma', async () => {
  const { fs, m } = magatzemDeProva([fila({ Id: '1', Accio: 'Revisar Acta-v01.docx', Client_Projecte_Expedient: 'A', Descripcio: 'd' })]);
  const abans = fs.fitxers['Tasques.csv'].text;
  await assert.rejects(m.crea({ Client_Projecte_Expedient: 'A', Tipus: 'Productivitat', Tipus_Tasca: 'Repas Document', Descripcio: 'd', Accio: 'Revisar Acta-v02.docx' }), (e) => e.duplicats && e.duplicats[0].Id === '1');
  assert.strictEqual(fs.fitxers['Tasques.csv'].text, abans);
});

test('magatzem: modificar només toca els camps canviats sobre dades fresques', async () => {
  const { fs, m } = magatzemDeProva([fila({ Id: '1', Accio: 'a', Client_Projecte_Expedient: 'A', Descripcio: 'd' })]);
  await m.carrega();
  // Una skill canvia Notes entretant.
  const externa = L.parseCSV(fs.fitxers['Tasques.csv'].text).files;
  externa[0].Notes = 'nota de la skill';
  await fs.escriu('Tasques.csv', csv(externa));
  await m.modifica('1', { Prioritat: 'Alta', Data_Limit: '2026-12-15', Estat: 'Finalitzada' });
  const t = L.parseCSV(fs.fitxers['Tasques.csv'].text).files[0];
  assert.strictEqual(t.Prioritat, 'Alta');
  assert.strictEqual(t.Notes, 'nota de la skill');
  assert.strictEqual(t.Estat, 'Pendent', 'Estat no es canvia editant: es tanca amb tanca()');
});

test('magatzem: tancar mou la fila a resoltes amb Data_Finalitzacio', async () => {
  const { fs, m } = magatzemDeProva([fila({ Id: '1', Accio: 'a' }), fila({ Id: '2', Accio: 'b' })], [fila({ Id: '0', Estat: 'Finalitzada' })]);
  await m.tanca('1', 'Finalitzada');
  const ob = L.parseCSV(fs.fitxers['Tasques.csv'].text).files;
  const re = L.parseCSV(fs.fitxers['Tasques_resoltes_2026.csv'].text).files;
  assert.deepStrictEqual(ob.map((t) => t.Id), ['2']);
  assert.deepStrictEqual(re.map((t) => t.Id), ['0', '1']);
  assert.strictEqual(re[1].Estat, 'Finalitzada');
  assert.strictEqual(re[1].Data_Finalitzacio, '2026-12-01');
  assert.ok(fs.fitxers['BK/Tasques_resoltes_2026_20261201.csv']);
  await assert.rejects(m.tanca('2', 'Pendent'), /no vàlid/);
});

test('magatzem: conflicte si el fitxer canvia entre la lectura i l’escriptura', async () => {
  const { fs, m } = magatzemDeProva([fila({ Id: '1', Accio: 'a', Client_Projecte_Expedient: 'A', Descripcio: 'd' })]);
  const escriuOriginal = fs.escriu;
  let primer = true;
  fs.escriu = async function (nom, text, o) {
    if (nom === 'Tasques.csv' && primer) { primer = false; await escriuOriginal.call(fs, nom, fs.fitxers[nom].text + ''); }
    return escriuOriginal.call(fs, nom, text, o);
  };
  await assert.rejects(m.modifica('1', { Prioritat: 'Alta' }), (e) => e.status === 412);
});

test("històric d'estructura antiga: es llegeix tolerant i se'n treu el màxim Id", async () => {
  const historic = '\uFEFF"Id";"Data";"Descripcio"\r\n"300";"2026-10-01";"a"\r\n"301";"2026-10-02";"b";"camp de més"\r\n"299";"x"\r\n';
  const { fs, m } = magatzemDeProva([fila({ Id: '10' })], []);
  fs.fitxers['Tasques_historic_fins_20261105.csv'].text = historic;
  await m.carrega();
  assert.strictEqual(m.maxHistoric, 301);
  assert.deepStrictEqual(m.avisos, []);
});

test("l'error d'un CSV mal format diu quin fitxer és", async () => {
  const { fs, m } = magatzemDeProva([fila({ Id: '10' })], []);
  fs.fitxers['Tasques_resoltes_2026.csv'].text = '"Id";"Accio"\r\n"1"\r\n';
  await assert.rejects(m.carrega(), /^Error: Tasques_resoltes_2026\.csv: La fila 2/);
});
