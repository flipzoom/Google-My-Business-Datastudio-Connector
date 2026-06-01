/**
 * Schema.gs — Field catalogue for the GBP connector.
 *
 * Dimensions:
 *   date                  — YEAR_MONTH_DAY
 *
 * Search impressions:
 *   search_views_mobile   — BUSINESS_IMPRESSIONS_MOBILE_SEARCH
 *   search_views_desktop  — BUSINESS_IMPRESSIONS_DESKTOP_SEARCH
 *   search_views          — derived: mobile + desktop search
 *
 * Maps impressions:
 *   maps_views_mobile     — BUSINESS_IMPRESSIONS_MOBILE_MAPS
 *   maps_views_desktop    — BUSINESS_IMPRESSIONS_DESKTOP_MAPS
 *   maps_views            — derived: mobile + desktop maps
 *
 * Actions:
 *   call_clicks           — CALL_CLICKS
 *   website_clicks        — WEBSITE_CLICKS
 *   direction_requests    — BUSINESS_DIRECTION_REQUESTS
 *   conversations         — BUSINESS_CONVERSATIONS
 *   bookings              — BUSINESS_BOOKINGS
 *   food_orders           — BUSINESS_FOOD_ORDERS
 *   food_menu_clicks      — BUSINESS_FOOD_MENU_CLICKS
 */


/** @const {!Array<!Object>} */
var GBP_FIELDS = [
  {
    id:     'date',
    name:   'Date',
    kind:   'dimension',
    looker: { type: 'YEAR_MONTH_DAY' }
  },

  // ── Search impressions ──────────────────────────────────────────────────
  {
    id:        'search_views_mobile',
    name:      'Search Views (Mobile)',
    kind:      'metric',
    apiMetric: 'BUSINESS_IMPRESSIONS_MOBILE_SEARCH',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:        'search_views_desktop',
    name:      'Search Views (Desktop)',
    kind:      'metric',
    apiMetric: 'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:      'search_views',
    name:    'Search Views (Total)',
    kind:    'metric',
    derived: true,
    looker:  { type: 'NUMBER', agg: 'SUM' }
  },

  // ── Maps impressions ────────────────────────────────────────────────────
  {
    id:        'maps_views_mobile',
    name:      'Maps Views (Mobile)',
    kind:      'metric',
    apiMetric: 'BUSINESS_IMPRESSIONS_MOBILE_MAPS',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:        'maps_views_desktop',
    name:      'Maps Views (Desktop)',
    kind:      'metric',
    apiMetric: 'BUSINESS_IMPRESSIONS_DESKTOP_MAPS',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:      'maps_views',
    name:    'Maps Views (Total)',
    kind:    'metric',
    derived: true,
    looker:  { type: 'NUMBER', agg: 'SUM' }
  },

  // ── Actions ─────────────────────────────────────────────────────────────
  {
    id:        'call_clicks',
    name:      'Call Clicks',
    kind:      'metric',
    apiMetric: 'CALL_CLICKS',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:        'website_clicks',
    name:      'Website Clicks',
    kind:      'metric',
    apiMetric: 'WEBSITE_CLICKS',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:        'direction_requests',
    name:      'Direction Requests',
    kind:      'metric',
    apiMetric: 'BUSINESS_DIRECTION_REQUESTS',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:        'conversations',
    name:      'Conversations',
    kind:      'metric',
    apiMetric: 'BUSINESS_CONVERSATIONS',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:        'bookings',
    name:      'Bookings',
    kind:      'metric',
    apiMetric: 'BUSINESS_BOOKINGS',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:        'food_orders',
    name:      'Food Orders',
    kind:      'metric',
    apiMetric: 'BUSINESS_FOOD_ORDERS',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  },
  {
    id:        'food_menu_clicks',
    name:      'Food Menu Clicks',
    kind:      'metric',
    apiMetric: 'BUSINESS_FOOD_MENU_CLICKS',
    looker:    { type: 'NUMBER', agg: 'SUM' }
  }
];


/**
 * Build the Looker Studio Fields builder from GBP_FIELDS.
 *
 * @return {!GoogleAppsScript.Data_Studio.Fields}
 */
function getSchemaFields() {
  var cc     = DataStudioApp.createCommunityConnector();
  var types  = cc.FieldType;
  var aggs   = cc.AggregationType;
  var fields = cc.getFields();

  GBP_FIELDS.forEach(function (f) {
    var b = (f.kind === 'metric') ? fields.newMetric() : fields.newDimension();
    b.setId(f.id).setName(f.name).setType(types[f.looker.type]);
    if (f.kind === 'metric' && f.looker.agg) {
      b.setAggregation(aggs[f.looker.agg]);
    }
  });

  return fields;
}


/**
 * Look up a field descriptor by its Looker field id.
 *
 * @param {string} id
 * @return {?Object}
 */
function getFieldById_(id) {
  for (var i = 0; i < GBP_FIELDS.length; i++) {
    if (GBP_FIELDS[i].id === id) return GBP_FIELDS[i];
  }
  return null;
}
