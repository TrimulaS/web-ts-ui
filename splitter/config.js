/**
 * TSH-WebUI: Splitter Module Configuration
 * All tunable parameters and defaults are located here.
 */
window.TSH_SPLITTER_CONFIG = {
  // Visual dimensions & styling
  SPLITTER_THICKNESS_PX: 6,
  SPLITTER_COLOR: '#444444',
  SPLITTER_HOVER_COLOR: '#0078D7',
  SPLITTER_ACTIVE_COLOR: '#005A9E',

  // Layout constraints
  MIN_PANEL_SIZE_PX: 30,

  // UI Controls & Interaction
  SHOW_BUTTONS_DEFAULT: false,
  REQUIRE_CTRL_FOR_RMB: false, // Set to true in production to require Ctrl + Right-Click

  // Debugging & Testing
  DEBUG_RANDOM_COLORS: true,
  DEBUG_LOG_ERRORS: true
};

// Initialize global module namespace
window.TSH_Splitter = window.TSH_Splitter || {};