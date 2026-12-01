
# TSH-WebUI — Modular Tiled & Stacked Workspace Framework

A zero-dependency, local-first (`file://` compatible) UI layout and widget framework built with Vanilla JavaScript, CSS Flexbox, and Shadow DOM.

---

## 1. Core Architectural Concept

TSH-WebUI separates **Spatial Layout Engines** from **Atomic UI Widgets**, allowing any module or widget to be embedded standalone in external projects or composed together into a full recursive desktop-style workspace.

```text
+-----------------------------------------------------------------------------+
|  OVERLAY LAYER (overlay/) — Non-interactive visual feedback (Z: 9000)       |
|  Draws 5-zone drop targets [Left | Right | Top | Bottom | Center] on drag   |
+-----------------------------------------------------------------------------+
      |
      v  (Coordinates transitions via layoutBridge.js & layoutInspector.js)
+-----------------------------------------------------------------------------+
|  STACKED LAYOUT (stacked/) — Floating Z-Order Windows (Z: 100+)             |
|                                                                             |
|    +--------------------------+       +------------------------------+      |
|    | Viewport Layers      ••• |       | Console Output           ••• |      |
|    |--------------------------|       |------------------------------|      |
|    | [x] Geometry Mesh        |       | [System] Ready...            |      |
|    | [x] Wireframe Overlay    |       |                              |      |
|    +--------------------------+       +------------------------------+      |
+-----------------------------------------------------------------------------+
      |
      v  (Floats over or docks inside any Tiled Panel)
+-----------------------------------------------------------------------------+
|  TILED LAYOUT (splitter/) — Recursive Proportional Flexbox Tree             |
|                                                                             |
|  +---------------+---+---------------------------------------------------+  |
|  | Source (2%)   |   |                                                   |  |
|  +---------------+   |                                                   |  |
|  | Object Tree   | S |                 viewDiv (85%)                     |  |
|  | (83%)         | P |   (Can be split H/V recursively or host floating  |  |
|  |               | L |    windows independently)                         |  |
|  +---------------+ I |                                                   |  |
|  | Props (15%)   | T |                                                   |  |
|  +---------------+---+---------------------------------------------------+  |
+-----------------------------------------------------------------------------+
1. is it good idea to write rules for project and AI LLM writing code with such way? correct this document structure if you see the better way to describe application 

2. Check this first step (Module Splitter) to sustainability and non contradiction, fill and add if it is missed

**Prererquisites**:
Developing performing as local web page on PC. Wil be implenemted as isolated functionality added one by one. all configuration variable and key parameters locate  in the header of the script to facilitae tuning 

At first will be developed **splitter module**. Inside the module also try to implement code separation (to simplify understanding how to do - decide by your self use directories tree structures with nested script files etc.)

## Terms
**Widget**: The user-provided HTML forms/controls (buttons, text areas).
Also add div configured as editable taxt area with standard popup (cut copy paste etc.)

**Panel**: The container holding a Widget in the Tiled Layout.

**Layer**: The floating container holding a Widget in the Stacked Layout.



# TSH-WebUI
Desing idea to manage widgets between Layuots strore it state and switch between layuts (tiled (spitters ) stacked - Z order)
areas in layuots should have manage attributes allowing user to assign / reassing widget to it (oly one per tiled area or stacked layer) and implement functionality specsific to layuot (e.g. moving, changeing order in stacked layout). (as suggestion may be yse similar to androiid window managemnt)

All properties mentioned should be declared at the header of code file to facilitate user to configure


## Modules
### Splitter
**General** This module resposible for splitting divs API (is that correct and AP here? change the names you think better fits): review the structure it should be able been used separately for in other projects.
**Splitter**: The draggable separator between 2 Panels.
  Vertical on Horizontal  Could be with buttons (hidden by default ):• Up: ▲ • Right: ▶ • Down: ▼ • Left: ◀  these buttons located near the ends of splitter to  collapse to zero and enlarge to maximum accordingly divs among itself (**collapsePanelBefore(panelId) / enlargePanelAfter(panelId) ?**)

 Right Mouse click processed to show configuartion popup menu (on final project it needs pushing ctrl with RMB, but now this option disabled 
 
  1.create splitter with functions (API if it is correct name these functions will use to embed this script to other projects and create & modify splitters ): :

**splitDiv(divToSplit, orientation , numberOfSplit)** - split provided divToSplit to numberOfSplit divs (in our case 3) create it and return array of it back. In testing purposes and assign random colos default **proportion** - equal

**redistributeSpace(hostDiv, [80%, 2%,18%])** redistributes space between nested area divs with provided proportions 

 
**splitDiv (divToSplit,orientation, nestedDivArray[nestedSDiv, nestedDiv2...], optional NestedDivDistributionArray[80%, 2%,18%])** -  put nestedDiv into divToSplit separating it with splitters

**toggleSplitterOrientation(hostDIv)**: Changes a splitter and its children from horizontal to vertical (or vice versa).


**showSplitterButton(true or false)** Think about it - it is the way to show button to collapse first or second area-div before or after the splitter

**removePanel(panelId)**: Deletes a panel and its associated splitter. Automatically triggers the parent div to redistribute the reclaimed space to sibling panels.



**collapsePanelBefore(panelId) / enlargePanelAfter(panelId) ?**:  puts Splitter minimizing prior area div and maximimizing next (and vice versa)". 

**redistributeSpace(splitter, sizeOfPriorDiv=10%)** aaplicable to splitter it change the postion redistributing current space between prioir (top / left) and next (right/ bottom) div areas according distributuion:
prior = 10% next = 100% - 10% 


**Behavior**
During resizing of host pane all the nested divs should be resized in a way save size prpoprtions they have before the resize 
RMB on area-div shows **popup** with options:
- splitDiv horizontally with spinner [default value 2]
- splitDiv vertically with spinner [default value 2] (spinner could be same)
- toggleSplitterOrientation
- removePanel
RMB on splitter shows its prpoerties and possible operation:
- show/hide buttons
- etc

- add popupmenu to splitter :
-- show / hide buttons (on splitters)

also try for each function expected to use with embeded to other scripts and app also add if reasonable error processing helps debuggging

**Current test implementation** During the dubugging use random fill color for divs-area and some predefined for divs-splitters
Also provide some way to modify sizes and postions of hostDiv
At first lets finifsh Splitter module, after it will be test and all functionality and performance tested we will go to the next module
build test page for splitter to test vertical and horisontal splitting on x2 divs 80%x60% of avalaible size
 to test full functionality:






## Layuouts
Layouts are nested to host div in next order:
- background Tiled layout where divs are separatedby splitters ansd 
- Number of 
### Tiled

### Stacked
Will be processed after spliltter finished
### Highlight
Will be processed after spliltter finished
**TSH-WebUI**



2. Stacked Layout Engine (Z-Sequence Layers)
Manages the free-floating windows.

?mountLayer(widgetId, x, y, width, height, zIndex): Renders a widget as a floating layer.

updateLayerBounds(widgetId, newX, newY, newWidth, newHeight): Handles moving and resizing of layers.

bringToFront(widgetId) / sendToBack(widgetId): Manipulates the Z-order array.

getLayerList(): Returns an ordered array of current layers for a UI menu to manage them.

3. Overlay Layer Engine (Visual Feedback)
You asked what the Overlay Layer should do. It is purely for UI guidance and must not hold Widgets.

drawDropZone(targetRect, layoutType): When dragging a Widget, this draws a colored, semi-transparent box showing exactly where the Widget will land (e.g., highlighting half a panel to indicate a split will occur).

drawDragGhost(widgetId, mouseX, mouseY): Renders a transparent copy of the widget being moved so the user sees what they are dragging.

clearOverlay(): Wipes all visual hints once a drop or action is complete.

4. Global State & Drag-and-Drop Manager
Acts as the traffic controller between Layouts and Widgets.

moveWidget(widgetId, targetLayout, targetParams): Deletes the widget's container in its current layout, updates the Global State Tree, and creates a new container in the target layout.

loadWidgetTemplate(htmlString): Parses the user-provided HTML (buttons, inputs) and stores it in the module registry.

serializeState() / loadState(json): Saves/loads the entire interface configuration.

tsh-webui/
├── test_splitter.html
└── splitter/
    ├── config.js
    ├── splitter.css
    ├── core.js
    └── ui.js

check all the size calculations took into account padding and marging, splitter sizes as well, during all of the manipulations, splitting resizing deleting pane (operation reverse to splitting) nested elements should not exceed intrnal available owning div space. but in this example seen that they go over avalible sizes.

Analyse below part for sustainability , correct names to adoopt to strict systematic if there is any correction confirmed by me ask  - otherwise start to 



Seems ok -welldone. lets consider what we have splitting function
initialPanels = window.TSH_Splitter.split(host, 'horizontal', 2);
and it works fine.  it also manage resizing of nested splitters  so it stores internally all splitters crreated?
2. from the point of view dividing to blocks do you think it could be reasonable to isolate part of functionality to simple e.g simple_splitter.js wihch could be used in other  only for one level nested divs (for example in cases when developer needs just put splitters between 2 existing divs and have functionality toggle orientation, manage resizing host div but not embeded nesting divs) to take just this script file and import it to its web page? or it is not reasonable and could break the cuurent code structure and make it more complex?


write one more interface web page: objectViewer generate empty html page (with minimum css presets) locate hostDiv and keep with it sizes 95 of avaliable page size and adoptinf while resizing
split it to:
hostDiv, vertical split:
      15% leftDiv horizontal split:
        5% sourceDiv - [listViewCheckBox]
        80% ObjectDiv [ObjBarWidget]
        15% properties - [trextAreaWidget]
      85% viewdiv [empty div]

Widgets  blueprints provided as arguments(stored in the separate folder: [you may fill it arbitrary]
- trextAreaWidget - not editable but avalible to containing text selection & and copy   (equivalent to text area)  
 
- listView (equivalent to ListView)  (configure multiselection)
- listViewCheckBox (equivalent to ListView with checkboxes on the start of each row)  (configure multiselection)
- ObjBarWidget (4 buttons separated with separators atn the top):
-- reload
-- save
-- add
-- delete
and [listView] at thebottom
widgets should be used  like separate entity each time created from widget tampalte as separate embeded entity   
to simlify interface on the button use Unicode symbols most fit to functionality rather than labels

next step to wrap to UI - add control element to load-/ reload widets


It really impressive very nice.
lets make some modifications:
- now interface have dark theme. lets add bright and gray as well.
- update UI: 
add one more widget:
tabView.
add it to leftDiv (or insted it), configure 2 tabs:
1. all -[active by default] and put there what was before in leftDiv:
        5% sourceDiv - [listViewCheckBox]
        80% ObjectDiv [ObjBarWidget]
        15% properties - [trextAreaWidget]
2. settings and put there combobx with themes, by default  light
configure tabs position on left bottom


hostDiv (95vw × 95vh, horizontal split)
├── leftDiv (15%) ──► [TabViewWidget] (tabs aligned: left-bottom)
│   ├── Tab 1: "all" (active by default)
│   │   └── Vertical Split:
│   │       ├── 5%  sourceDiv ──► [ListViewCheckBoxWidget]
│   │       ├── 80% objectDiv ──► [ObjBarWidget] (Toolbar + ListViewWidget)
│   │       └── 15% propertiesDiv ──► [TextAreaWidget]
│   └── Tab 2: "settings"
│       └── Theme Selector ComboBox: [Light (default) | Gray | Dark]
└── viewDiv (85%) ──► [empty viewport div]       


tsh-webui/
├── objectViewer.html
├── test_splitter.html
├── splitter/
│   ├── config.js
│   ├── splitter.css
│   ├── core.js
│   └── ui.js
└── widgets/
    ├── themes.css
    ├── widgets.css
    ├── textAreaWidget.js
    ├── listViewWidget.js
    ├── listViewCheckBoxWidget.js
    ├── objBarWidget.js
    └── tabViewWidget.js



Excellent lets bring some order to the settings
1. correct sizes of hostDiv to be less than avalible space to 10px from left top bottom and right 
2. add widget table (equivqlent to table GUI element)
3. on TabViewWidget:
a. change tab labels from text to UNIcode symbols
b.add nested tab widget to Tab 2 "settings". COnfigure it to 3 tabs "General", UI, All(contains all the paramteres could duplicate other tab. values should be syncronized) (and may be other you think neccessary)
  (tabs postion on top left)
 c, to All tab add allSettings widget containig:
 - [on top and occupuing all free space]table widget with just 2 columns(parameter value) to show and modify settings proprties values. fot hte values is it possible to have cells with appropriate types? (text, numbers, comboboxes for limited values?)
 - at the bottom tool pane (also widget?) with the buttons rload, save (may other what fit better) here may be happens problem as far as local web page can't save any information? what overcome for it could be implemented? coocies? (it is desirable to have opportunity to migrate settings to other PC etc.)
d. put all parameters (e.g new hostdiv border) to settings both: apprpriate tab and tab"all"
 4 what do you think about separation basic widgets as construction element (tab, listview, textArea etc) and customized combined (toolBars etc.)


tsh-webui/
├── objectViewer.html
├── test_splitter.html
├── splitter/
│   ├── config.js
│   ├── splitter.css
│   ├── core.js
│   └── ui.js
└── widgets/
    ├── themes.css
    ├── widgets.css
    ├── settingsStore.js
    ├── primitives/
    │   ├── textAreaWidget.js
    │   ├── listViewWidget.js
    │   ├── listViewCheckBoxWidget.js
    │   ├── tabViewWidget.js
    │   ├── tableWidget.js
    │   └── toolBarWidget.js
    └── composites/
        ├── objBarWidget.js
        └── allSettingsWidget.js


Perfect!
is it possibel to add also option to save splitters positions also to have it saved even after reopenning page (this option also add to settings) 

tsh-webui/
├── objectViewer.html
├── test_splitter.html
├── splitter/
│   ├── config.js
│   ├── splitter.css
│   ├── core.js
│   └── ui.js
├── stacked/
│   ├── config.js
│   ├── stacked.css
│   ├── core.js
│   └── ui.js
├── layoutBridge.js
└── widgets/
    └── ...



s

14 directories
dmytro.skopa@WRO1-LDL-P31693:~/Desktop/Dist/html&js/tsh-webui$ tree  -h
[4.0K]  .
├── [   0]  ARCHITECTURE.md
├── [ 586]  index.html
├── [1.3K]  layoutBridge.js
├── [ 13K]  objectViewer.html
├── [ 14K]  README.md
├── [4.1K]  SPEC_01_SPLITTER.md
├── [4.0K]  splitter
│   ├── [ 674]  config.js
│   ├── [ 19K]  core.js
│   ├── [2.9K]  splitter.css
│   └── [ 11K]  ui.js
├── [4.0K]  stacked
│   ├── [ 372]  config.js
│   ├── [8.4K]  core.js
│   ├── [2.7K]  stacked.css
│   └── [   0]  ui.js
├── [5.4K]  test_splitter.html
├── [4.0K]  widgets
│   ├── [4.0K]  composites
│   │   ├── [2.6K]  allSettingsWidget.js
│   │   └── [1.5K]  objBarWidget.js
│   ├── [4.0K]  primitives
│   │   ├── [2.6K]  listViewCheckBoxWidget.js
│   │   ├── [3.5K]  listViewWidget.js
│   │   ├── [4.4K]  tableWidget.js
│   │   ├── [2.3K]  tabViewWidget.js
│   │   ├── [1.2K]  textAreaWidget.js
│   │   └── [1.3K]  toolBarWidget.js
│   ├── [4.7K]  settingsStore.js
│   ├── [1.6K]  themes.css
│   └── [6.4K]  widgets.css