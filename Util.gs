/**
 * Util.gs — Date helpers, resource name parsers, and logging.
 *
 * The Business Profile Performance API uses date objects of the form
 * {year: 2026, month: 1, day: 1} for both request and response. Looker
 * Studio uses compact YYYYMMDD strings for date ranges and the date
 * dimension. Conversions between the two live here.
 */


/**
 * Convert a Looker YYYYMMDD string to a Business Profile API date object.
 *
 * @param {string} yyyymmdd  e.g. "20260101"
 * @return {{year: number, month: number, day: number}}
 */
function lookerDateToApiDate_(yyyymmdd) {
  // Looker Studio may send either YYYYMMDD or YYYY-MM-DD; normalise first.
  var s = String(yyyymmdd).replace(/-/g, '');
  return {
    year:  parseInt(s.slice(0, 4), 10),
    month: parseInt(s.slice(4, 6), 10),
    day:   parseInt(s.slice(6, 8), 10)
  };
}


/**
 * Convert a Business Profile API date object to a Looker YYYYMMDD string.
 *
 * @param {{year: number, month: number, day: number}} apiDate
 * @return {string}  e.g. "20260101"
 */
function apiDateToLooker_(apiDate) {
  if (!apiDate) return '';
  var mm = apiDate.month < 10 ? '0' + apiDate.month : String(apiDate.month);
  var dd = apiDate.day   < 10 ? '0' + apiDate.day   : String(apiDate.day);
  return String(apiDate.year) + mm + dd;
}


/**
 * Extract and validate the location resource name from a config value.
 *
 * @param {?string} val  Raw configParams.locationName value.
 * @return {?string}     Trimmed resource name, or null if falsy.
 */
function parseLocationName_(val) {
  if (!val) return null;
  var s = String(val).trim();
  // Business Information API returns "accounts/{id}/locations/{id}".
  // Performance API only accepts "locations/{id}" — strip the account prefix.
  var idx = s.indexOf('locations/');
  return idx >= 0 ? s.slice(idx) : s;
}


/**
 * Truncate a string with an ellipsis if it exceeds n characters.
 * Used for safe error-body excerpts in user-facing messages.
 *
 * @param {?string} s
 * @param {number}  n
 * @return {string}
 */
function truncate_(s, n) {
  if (!s) return '';
  return s.length > n ? s.slice(0, n) + '…' : s;
}
