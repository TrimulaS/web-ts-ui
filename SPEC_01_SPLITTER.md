# MODULE 01: Standalone Splitter Engine (`TSH_Splitter`)

## 1. Prerequisites & Architecture
* **Execution Environment:** Local PC browser (`file://` compatible, zero build tools or servers required).
* **File Separation:**
  * `splitter/config.js` — All tunable constants, default colors, sizes, and feature flags at the top of the file.
  * `splitter/splitter.css` — Isolated styles using `.tsh-` class prefixes to prevent CSS bleeding.
  * `splitter/core.js` — Pure DOM tree manipulation, math, and public API.
  * `splitter/ui.js` — Drag handlers, collapse buttons, and custom RMB context menus.
  * `test_splitter.html` — Standalone test harness.
* **Error Handling:** All public API methods validate inputs (e.g., verifying DOM elements exist, checking proportions sum to ~100%) and throw descriptive `console.error` messages with `[TSH_Splitter]` prefixes.

## 2. Standardized Terminology
* **Host Container (`hostDiv`):** The root element containing the splitter tree.
* **Panel (`panelDiv`):** A leaf or branch area capable of holding content/widgets.
* **Splitter (`splitterDiv`):** The draggable bar separating two adjacent Panels.
* **Orientation:** `'horizontal'` (side-by-side panels, vertical splitter bar) or `'vertical'` (stacked panels, horizontal splitter bar).

## 3. Header Configuration (`config.js`)
Must expose a `TSH_SPLITTER_CONFIG` object at the top of the file:
* `SPLITTER_THICKNESS_PX`: `6`
* `SPLITTER_COLOR`: `'#444444'`
* `SPLITTER_HOVER_COLOR`: `'#0078D7'`
* `MIN_PANEL_SIZE_PX`: `30`
* `SHOW_BUTTONS_DEFAULT`: `false`
* `REQUIRE_CTRL_FOR_RMB`: `false` *(Set to `true` in production)*
* `DEBUG_RANDOM_COLORS`: `true` *(Fills new panels with distinct pastel/random hex colors)*

## 4. Public API (`TSH_Splitter`)
* `init(hostDiv)`: Prepares the root container for proportional flex layout.
* `split(targetPanel, orientation, itemsOrCount, proportions = null)`: 
  * If `itemsOrCount` is a number (e.g., `3`), creates that many new child Panels inside `targetPanel`, separated by Splitters.
  * If `itemsOrCount` is an Array of existing DOM nodes, wraps/places them inside the new Panels.
  * Applies `proportions` (e.g., `[80, 2, 18]`) or defaults to equal distribution. Returns array of created Panel elements.
* `redistributeSpace(parentOrSplitter, proportionsOrPriorPercent)`:
  * If passed a parent Panel and an array (e.g., `[80, 2, 18]`), resizes all direct child panels.
  * If passed a Splitter and a single number (e.g., `10`), sets the prior sibling to `10%` and gives the remainder of their combined space to the next sibling.
* `toggleOrientation(targetPanel)`: Flips a split container and its splitters between `'horizontal'` and `'vertical'` and returns updated status.
* `removePanel(panelDiv)`: Removes the panel and its adjacent splitter, giving 100% of its freed space to the nearest sibling. If only 1 child remains, unwraps it back into the parent.
* `setButtonsVisible(splitterDiv, isVisible)`: Shows/hides the collapse arrows (`▲`/`▼` or `◀`/`▶`) near the ends of the splitter.
* `collapseSplitter(splitterDiv, direction)`: `'before'` or `'after'`. Collapses target adjacent panel to `0px` (maximizing the other). Clicking again restores previous proportions.

## 5. Interactive Behavior & UI
* **Proportional Resizing:** Resizing `hostDiv` automatically scales all nested Panels while preserving their exact percentage ratios.
* **Panel RMB Menu** (ignored inside `contenteditable` areas so native Copy/Paste works):
  * Split Horizontally `[Number Spinner, default: 2]` -> Apply
  * Split Vertically `[Number Spinner, default: 2]` -> Apply
  * Flip Orientation (Horizontal <-> Vertical)
  * Remove Panel
* **Splitter RMB Menu:**
  * Toggle Collapse Buttons (Show / Hide)
  * Flip Parent Orientation
  * Reset Adjacent Panels to 50/50

## 6. Test Page Requirements (`test_splitter.html`)
* Renders a `hostDiv` occupying **80% width x 60% height** of the viewport, initialized with a **2-panel split**.
* Includes a top control bar to dynamically change `hostDiv` width/height and toggle debug modes to verify proportional scaling.
* Includes a sample `contenteditable="true"` text box inside one panel to verify native Cut/Copy/Paste works alongside custom RMB menus.