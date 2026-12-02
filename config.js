/*
 * Configuració de l'app. L'únic valor que cal omplir és clientId, que dona
 * Microsoft Entra quan es registra l'app (vegeu docs/REGISTRE_AZURE.md).
 */
window.TASQUES_CONFIG = {
  clientId: '41d03f05-f936-4b83-bcae-2871b2e60ba0',
  // Directori (tenant) de DELTA: només hi poden entrar comptes de DELTA.
  authority: 'https://login.microsoftonline.com/6458ba74-9286-4342-8899-745171161bec',
  scopes: ['User.Read', 'Files.ReadWrite'],
  // Carpeta de 05-AGENDA dins de l'OneDrive (camí des de l'arrel de "Documents").
  carpeta: '0-DELTA/ADMIN/05-AGENDA'
};
