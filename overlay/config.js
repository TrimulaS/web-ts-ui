/**
 * TSH-WebUI: Overlay Layer Configuration
 * Controls non-interactive visual feedback, drop-zone highlights, and drag ghosts.
 */
window.TSH_OVERLAY_CONFIG = {
  Z_INDEX: 9000,
  EDGE_THRESHOLD_RATIO: 0.25, // Outer 25% of a panel triggers directional split; inner 50% triggers center fill
  HIGHLIGHT_BG: 'rgba(0, 120, 215, 0.22)',
  HIGHLIGHT_BORDER: '2px solid #0078D7',
  DEBUG_LOG_ERRORS: true
};

window.TSH_Overlay = window.TSH_Overlay || {};