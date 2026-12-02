# delta-tasques

- Parla sempre en català amb l'Esteve.
- L'estructura de Tasques.csv NO es descriu aquí: es llegeix del bloc JSON de `ESQUEMA_Tasques.md` (carpeta 05-AGENDA de l'OneDrive). `logic.js` només en té una còpia de reserva (`ESQUEMA_PER_DEFECTE`) per si no es pot llegir.
- Qualsevol canvi en com s'escriu el registre ha de respectar les regles d'ús de l'esquema (BK del dia, Id, no esborrar files, moure les tancades a resoltes) i ha de tenir test a `tests/`.
- Les dades reals no entren mai al repositori (`*.csv` és a `.gitignore`).
- Tests: `npm test`. Prova visual: `python3 -m http.server 8765` i `http://localhost:8765/?demo`.
