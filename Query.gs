/**
 * Query.gs — Response pivot and row construction for the GBP Performance API.
 *
 * The Business Profile Performance API returns data in metric-major order:
 *
 *   multiDailyMetricTimeSeries: [
 *     { dailyMetric: "CALL_CLICKS",
 *       timeSeries: { datedValues: [{date: {year,month,day}, value: "5"}, ...] } },
 *     { dailyMetric: "WEBSITE_CLICKS",
 *       timeSeries: { datedValues: [{date: {year,month,day}, value: "3"}, ...] } },
 *     ...
 *   ]
 *
 * Looker Studio expects date-major rows:
 *   { values: ["20260101", 5, 3, 16, 12, 4] }
 *
 * This file handles the pivot, fills null API values as 0, and computes
 * the derived `maps_views` (Maps mobile + desktop) and `search_views`
 * (Search mobile + desktop) fields.
 */


/**
 * Determine which API metrics must be fetched for the given requested fields.
 *
 * `maps_views` is derived from mobile + desktop, so requesting it forces
 * both source metrics to be included. Deduplicates across all requested fields.
 *
 * @param {!Array<string>} requestedFieldIds
 * @return {!Array<string>}  Deduplicated list of API metric enum strings.
 */
function resolveApiMetrics_(requestedFieldIds) {
  var seen    = {};
  var metrics = [];

  function addMetric(m) {
    if (!seen[m]) { seen[m] = true; metrics.push(m); }
  }

  requestedFieldIds.forEach(function (id) {
    var f = getFieldById_(id);
    if (!f || f.kind !== 'metric') return;

    if (f.derived) {
      if (f.id === 'search_views') {
        addMetric('BUSINESS_IMPRESSIONS_MOBILE_SEARCH');
        addMetric('BUSINESS_IMPRESSIONS_DESKTOP_SEARCH');
      } else if (f.id === 'maps_views') {
        addMetric('BUSINESS_IMPRESSIONS_MOBILE_MAPS');
        addMetric('BUSINESS_IMPRESSIONS_DESKTOP_MAPS');
      }
    } else if (f.apiMetric) {
      addMetric(f.apiMetric);
    }
  });

  // If only the date dimension was requested (no metrics), fetch everything.
  if (metrics.length === 0) {
    GBP_FIELDS.forEach(function (f) {
      if (f.apiMetric) addMetric(f.apiMetric);
    });
  }

  return metrics;
}


/**
 * Pivot the API response from metric-major to date-major and build
 * Looker-format rows.
 *
 * @param {!Object}         apiResponse       Parsed JSON from fetchPerformanceTimeSeries_.
 * @param {!Array<string>}  requestedFieldIds Field ids in Looker's requested order.
 * @return {!Array<{values: !Array<*>}>}
 */
function pivotResponseToRows_(apiResponse, requestedFieldIds) {
  // Step 1: build a date-keyed index.
  // dateIndex["20260101"] = { CALL_CLICKS: 5, WEBSITE_CLICKS: 3, ... }
  var dateIndex = {};

  // The API wraps each sub-entity's metrics in a nested "dailyMetricTimeSeries"
  // array inside each "multiDailyMetricTimeSeries" item.
  var outerSeries = (apiResponse.multiDailyMetricTimeSeries) || [];
  outerSeries.forEach(function (outer) {
    var innerSeries = outer.dailyMetricTimeSeries || [];
    innerSeries.forEach(function (entry) {
      var metricName  = entry.dailyMetric;
      var datedValues = (entry.timeSeries && entry.timeSeries.datedValues) || [];

      datedValues.forEach(function (dv) {
        var dateKey = apiDateToLooker_(dv.date);
        if (!dateIndex[dateKey]) dateIndex[dateKey] = {};
        var rawVal = dv.value;
        dateIndex[dateKey][metricName] = (rawVal == null) ? 0 : parseInt(rawVal, 10);
      });
    });
  });

  // Step 2: sort date keys and build rows in requestedFieldIds order.
  return Object.keys(dateIndex).sort().map(function (dateKey) {
    var dayData = dateIndex[dateKey];

    var values = requestedFieldIds.map(function (id) {
      if (id === 'date') return dateKey;

      var f = getFieldById_(id);
      if (!f) return null;

      if (f.derived && f.id === 'maps_views') {
        var mobile  = dayData['BUSINESS_IMPRESSIONS_MOBILE_MAPS']  || 0;
        var desktop = dayData['BUSINESS_IMPRESSIONS_DESKTOP_MAPS'] || 0;
        return mobile + desktop;
      }

      if (f.derived && f.id === 'search_views') {
        var mobile  = dayData['BUSINESS_IMPRESSIONS_MOBILE_SEARCH']  || 0;
        var desktop = dayData['BUSINESS_IMPRESSIONS_DESKTOP_SEARCH'] || 0;
        return mobile + desktop;
      }

      if (f.apiMetric) {
        var v = dayData[f.apiMetric];
        return (v == null) ? 0 : v;
      }

      return null;
    });

    return { values: values };
  });
}
