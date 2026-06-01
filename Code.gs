/**
 * Code.gs — Looker Studio Community Connector entry points.
 *
 * Google Business Profile Performance → Looker Studio.
 *
 * Auth    : NONE — Apps Script manages Google OAuth transparently.
 * Per source: one GBP location, selected via multi-step dropdown config.
 *
 * Entry points called by the Looker framework (names are fixed):
 *   getAuthType, getConfig, getSchema, getData, isAdminUser
 *
 * All helpers use a trailing underscore to mark them as private.
 */


/**
 * Looker Studio entry point. Controls whether full error detail is visible.
 * Set to true only during development.
 *
 * @return {boolean}
 */
function isAdminUser() {
  return false;
}


/**
 * Looker Studio entry point. Returns the multi-step configuration form.
 *
 * Step 1 (no accountName yet): fetch accounts via API → render dropdown.
 * Step 2 (accountName set):    fetch locations for that account → render dropdown.
 *
 * @param {!Object} request
 * @return {!GoogleAppsScript.Data_Studio.Config}
 */
function getConfig(request) {
  var cc     = DataStudioApp.createCommunityConnector();
  var config = cc.getConfig();
  var params = (request && request.configParams) || {};

  // Account picker — always rendered first
  var accountSelect = config.newSelectSingle()
    .setId('accountName')
    .setName('Google Business Profile Account')
    .setHelpText('Select the account that manages your location.');

  var accounts;
  try {
    accounts = listAccounts_();
  } catch (e) {
    handleGbpConfigError_(cc, e, 'loading accounts');
  }

  if (!accounts || accounts.length === 0) {
    cc.newUserError()
      .setText('No Google Business Profile accounts found. Make sure you are signed in with the correct Google Account and that you have access to at least one account.')
      .throwException();
  }

  accounts.forEach(function (a) {
    accountSelect.addOption(
      config.newOptionBuilder()
        .setLabel(a.accountName || a.name)
        .setValue(a.name)
    );
  });

  // Location picker — only rendered after account is chosen
  if (params.accountName) {
    var locationSelect = config.newSelectSingle()
      .setId('locationName')
      .setName('Location')
      .setHelpText('Select the specific location to report on.');

    var locations;
    try {
      locations = listLocations_(params.accountName);
    } catch (e) {
      handleGbpConfigError_(cc, e, 'loading locations');
    }

    if (!locations || locations.length === 0) {
      cc.newUserError()
        .setText('No locations found in the selected account.')
        .throwException();
    }

    locations.forEach(function (loc) {
      locationSelect.addOption(
        config.newOptionBuilder()
          .setLabel(loc.title || loc.name)
          .setValue(loc.name)
      );
    });
  }

  // Only step when we're still on the first screen (no account chosen yet).
  // Once an account is selected the location dropdown is shown and the user
  // can finish config — keeping stepped=true here loops forever on "Weiter".
  config.setIsSteppedConfig(!params.accountName);
  config.setDateRangeRequired(true);
  return config.build();
}


/**
 * Looker Studio entry point. Returns the data schema.
 *
 * @param {!Object} request
 * @return {{schema: !Array<!Object>}}
 */
function getSchema(request) {
  var configParams = (request && request.configParams) || {};
  validateConfig_(configParams);
  return { schema: getSchemaFields().build() };
}


/**
 * Looker Studio entry point. Fetches data for one chart refresh.
 *
 * @param {!Object} request  Looker getData() request.
 * @return {{schema: !Array, rows: !Array, filtersApplied: boolean}}
 */
function getData(request) {
  var cc           = DataStudioApp.createCommunityConnector();
  var configParams = (request && request.configParams) || {};
  validateConfig_(configParams);

  var locationName = parseLocationName_(configParams.locationName);
  var dateRange    = request.dateRange || {};
  var startDate    = lookerDateToApiDate_(dateRange.startDate || '20260101');
  var endDate      = lookerDateToApiDate_(dateRange.endDate   || '20260131');

  var requestedFieldIds = (request.fields || []).map(function (f) { return f.name; });
  if (requestedFieldIds.length === 0) {
    requestedFieldIds = GBP_FIELDS.map(function (f) { return f.id; });
  }

  var apiMetrics = resolveApiMetrics_(requestedFieldIds);

  var apiResponse;
  try {
    apiResponse = fetchPerformanceTimeSeries_(locationName, apiMetrics, startDate, endDate);
  } catch (e) {
    handleGbpError_(cc, e);
  }

  return {
    schema: requestedFieldIds.map(function (id) {
      var f = getFieldById_(id);
      return { name: id, dataType: (f && f.kind === 'metric') ? 'NUMBER' : 'STRING' };
    }),
    rows: pivotResponseToRows_(apiResponse, requestedFieldIds),
    filtersApplied: false
  };
}


// ─────────────────────────── private helpers ───────────────────────────────


/**
 * Throw a user-friendly Looker error if the mandatory location config is absent.
 *
 * @param {!Object} configParams
 */
function validateConfig_(configParams) {
  var cc = DataStudioApp.createCommunityConnector();
  if (!configParams.locationName || String(configParams.locationName).trim() === '') {
    cc.newUserError()
      .setText('Location not configured. Please complete the data source setup by selecting an account and location.')
      .throwException();
  }
}


/**
 * Translate a GbpError or generic exception into a Looker user error.
 * Always throws.
 *
 * @param {!GoogleAppsScript.Data_Studio.CommunityConnector} cc
 * @param {!Error} e
 * @throws Always.
 */
function handleGbpError_(cc, e) {
  if (e instanceof GbpError && e.kind === 'AUTH') {
    cc.newUserError()
      .setText('Access denied by the Google Business Profile API. Please reconnect the data source to re-authorise.')
      .throwException();
  }

  var kindMessages = {
    NOT_FOUND:  'The selected location was not found. It may have been deleted or you may no longer have access to it.',
    RATE_LIMIT: 'Google Business Profile API rate limit exceeded. Please try again in a few minutes.',
    NETWORK:    'Could not reach the Google Business Profile API. Please check your internet connection.'
  };

  var msg = (e instanceof GbpError)
    ? (kindMessages[e.kind] || 'Google Business Profile API error: ' + e.message)
    : 'Unexpected error: ' + (e && e.message ? e.message : String(e));

  cc.newUserError().setText(msg).throwException();
}


/**
 * Translate a GbpError during config loading into a Looker user error.
 * Always throws.
 *
 * @param {!GoogleAppsScript.Data_Studio.CommunityConnector} cc
 * @param {!Error} e
 * @param {string} context  Short description, e.g. "loading accounts".
 * @throws Always.
 */
function handleGbpConfigError_(cc, e, context) {
  if (e instanceof GbpError && e.kind === 'AUTH') {
    cc.newUserError()
      .setText('Access denied while ' + context + '. Please reconnect the data source.')
      .throwException();
  }
  cc.newUserError()
    .setText('Error while ' + context + ': ' + (e && e.message ? e.message : String(e)))
    .throwException();
}
