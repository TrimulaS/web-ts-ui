/**
 * TSH-WebUI: Stacked Layout Configuration
 * All tunable parameters for floating Z-order windows.
 */
window.TSH_STACKED_CONFIG = {
  BASE_Z_INDEX: 100,
  DEFAULT_WIDTH_PX: 320,
  DEFAULT_HEIGHT_PX: 220,
  MIN_WIDTH_PX: 140,
  MIN_HEIGHT_PX: 90,
  CASCADE_OFFSET_PX: 26,
  MIN_VISIBLE_PERCENT: 5, // Allows shoving window past host borders leaving 5% visible
  DEBUG_LOG_ERRORS: true
};

window.TSH_Stacked = window.TSH_Stacked || {};