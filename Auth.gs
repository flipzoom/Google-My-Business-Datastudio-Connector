/**
 * Auth.gs — Auth type declaration and OAuth token helper.
 *
 * Apps Script handles the full Google OAuth 2.0 consent flow automatically
 * when oauthScopes are declared in appsscript.json. Looker Studio therefore
 * receives AuthType NONE from this connector — the framework never shows a
 * custom credential form.
 *
 * ScriptApp.getOAuthToken() returns a valid Bearer token at request time.
 * No credential storage, no setCredentials / resetAuth flow is needed.
 */


/**
 * Looker Studio entry point. Declares the authentication scheme.
 *
 * @return {!GoogleAppsScript.Data_Studio.AuthTypeResponse}
 */
function getAuthType() {
  var cc = DataStudioApp.createCommunityConnector();
  return cc.newAuthTypeResponse()
    .setAuthType(cc.AuthType.NONE)
    .build();
}


/**
 * Build the Authorization header object for UrlFetchApp calls.
 *
 * @return {!Object}
 */
function getAuthHeaders_() {
  return { 'Authorization': 'Bearer ' + ScriptApp.getOAuthToken() };
}
