/**
 * Api.gs — UrlFetchApp wrappers for the three Google Business Profile APIs.
 *
 * All requests use Bearer token auth via getAuthHeaders_() from Auth.gs.
 * Errors are surfaced as GbpError instances so Code.gs can map them
 * to user-friendly Looker messages.
 *
 * APIs used:
 *   My Business Account Management API v1
 *     GET https://mybusinessaccountmanagement.googleapis.com/v1/accounts
 *   My Business Business Information API v1
 *     GET https://mybusinessbusinessinformation.googleapis.com/v1/{parent}/locations?readMask=name,title
 *   Business Profile Performance API v1
 *     GET https://businessprofileperformance.googleapis.com/v1/{location}:fetchMultiDailyMetricsTimeSeries
 */


/** @const {string} */
var ACCOUNT_MGMT_BASE = 'https://mybusinessaccountmanagement.googleapis.com/v1';

/** @const {string} */
var BIZ_INFO_BASE = 'https://mybusinessbusinessinformation.googleapis.com/v1';

/** @const {string} */
var PERFORMANCE_BASE = 'https://businessprofileperformance.googleapis.com/v1';


/**
 * Fetch all accounts the authenticated user manages.
 * Paginates until nextPageToken is absent.
 *
 * @return {!Array<{name: string, accountName: string}>}
 * @throws {GbpError}
 */
function listAccounts_() {
  var allAccounts = [];
  var pageToken = null;

  do {
    var url = ACCOUNT_MGMT_BASE + '/accounts';
    if (pageToken) url += '?pageToken=' + encodeURIComponent(pageToken);

    var resp = gbpFetch_(url);
    allAccounts = allAccounts.concat(resp.accounts || []);
    pageToken = resp.nextPageToken || null;
  } while (pageToken);

  return allAccounts;
}


/**
 * Fetch all locations for a given account resource name.
 * Paginates until nextPageToken is absent.
 *
 * @param {string} accountName  e.g. "accounts/123456789"
 * @return {!Array<{name: string, title: string}>}
 * @throws {GbpError}
 */
function listLocations_(accountName) {
  var allLocations = [];
  var pageToken = null;

  do {
    var url = BIZ_INFO_BASE + '/' + accountName + '/locations?readMask=name,title';
    if (pageToken) url += '&pageToken=' + encodeURIComponent(pageToken);

    var resp = gbpFetch_(url);
    allLocations = allLocations.concat(resp.locations || []);
    pageToken = resp.nextPageToken || null;
  } while (pageToken);

  return allLocations;
}


/**
 * Fetch multi-daily-metric time series for a location.
 *
 * Builds the GET URL with repeated `dailyMetrics` query parameters and the
 * `dailyRange.startDate.*` / `dailyRange.endDate.*` date-object params.
 *
 * @param {string} locationName  Full resource name, e.g. "accounts/123/locations/456".
 * @param {!Array<string>} metrics  API metric enum strings, e.g. ["CALL_CLICKS"].
 * @param {{year:number,month:number,day:number}} startDate
 * @param {{year:number,month:number,day:number}} endDate
 * @return {!Object}  Parsed JSON response from the Performance API.
 * @throws {GbpError}
 */
function fetchPerformanceTimeSeries_(locationName, metrics, startDate, endDate) {
  var params = [];

  metrics.forEach(function (m) {
    params.push('dailyMetrics=' + encodeURIComponent(m));
  });

  params.push('dailyRange.startDate.year='  + startDate.year);
  params.push('dailyRange.startDate.month=' + startDate.month);
  params.push('dailyRange.startDate.day='   + startDate.day);
  params.push('dailyRange.endDate.year='    + endDate.year);
  params.push('dailyRange.endDate.month='   + endDate.month);
  params.push('dailyRange.endDate.day='     + endDate.day);

  var url = PERFORMANCE_BASE + '/' + locationName +
            ':fetchMultiDailyMetricsTimeSeries?' + params.join('&');

  return gbpFetch_(url);
}


/**
 * Perform a GET request to a GBP API endpoint with Bearer auth.
 * Retries up to 2 times on 429 with exponential backoff (2 s, 4 s).
 *
 * @param {string} url  Full URL including query string.
 * @return {!Object}    Parsed JSON response.
 * @throws {GbpError}
 */
function gbpFetch_(url) {
  var MAX_RETRIES = 2;
  var RETRY_DELAY_MS = 2000;

  for (var attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    var response;
    try {
      response = UrlFetchApp.fetch(url, {
        method: 'get',
        headers: getAuthHeaders_(),
        muteHttpExceptions: true,
        followRedirects: true
      });
    } catch (e) {
      throw new GbpError('NETWORK', 'GBP endpoint not reachable: ' + e.message, 0, '');
    }

    var status = response.getResponseCode();
    var text   = response.getContentText();

    if (status >= 200 && status < 300) {
      try {
        return JSON.parse(text);
      } catch (e) {
        throw new GbpError('PARSE', 'Response is not valid JSON', status, text);
      }
    }

    if (status === 429 && attempt < MAX_RETRIES) {
      Utilities.sleep(RETRY_DELAY_MS * Math.pow(2, attempt));
      continue;
    }

    if (status === 401 || status === 403) {
      throw new GbpError('AUTH', 'GBP access denied (HTTP ' + status + ')', status, text);
    }
    if (status === 404) {
      throw new GbpError('NOT_FOUND', 'GBP resource not found (HTTP 404)', status, text);
    }
    if (status === 429) {
      throw new GbpError('RATE_LIMIT', 'GBP rate limit exceeded — please wait a minute and try again', status, text);
    }
    throw new GbpError('HTTP', 'GBP API error HTTP ' + status + ': ' + truncate_(text, 500), status, text);
  }
}


/**
 * Tagged-union error type for GBP API failures.
 * kind values: AUTH, NOT_FOUND, RATE_LIMIT, NETWORK, HTTP, PARSE
 *
 * @param {string} kind
 * @param {string} message
 * @param {number} status
 * @param {string} body
 * @constructor
 */
function GbpError(kind, message, status, body) {
  this.kind    = kind;
  this.message = message;
  this.status  = status;
  this.body    = body;
}
GbpError.prototype = Object.create(Error.prototype);
GbpError.prototype.constructor = GbpError;
GbpError.prototype.toString = function () {
  return this.kind + ': ' + this.message;
};
