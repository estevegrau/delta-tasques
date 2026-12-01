/*
 * Configuració de l'app. L'únic valor que cal omplir és clientId, que dona
 * Microsoft Entra quan es registra l'app (vegeu docs/REGISTRE_AZURE.md).
 */
window.TASQUES_CONFIG = {
  clientId: 'POSA-AQUI-EL-CLIENT-ID',
  // Compte de feina o escola (DELTA). Si es coneix, es pot posar l'Id del directori (tenant) en lloc de "organizations".
  authority: 'https://login.microsoftonline.com/organizations',
  scopes: ['User.Read', 'Files.ReadWrite'],
  // Carpeta de 05-AGENDA dins de l'OneDrive (camí des de l'arrel de "Documents").
  carpeta: '0-DELTA/ADMIN/05-AGENDA'
};
