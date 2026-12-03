that's tremendeous.
let's look cleser into the  widgets it should be same idea as with the layouts it should be possible to import them to other projects and use as independent component (do you think any updates will advantage?).
Analyse current structure is it ok:
i$ tree -h
[4.0K]  .
├── [   0]  ARCHITECTURE.md
├── [ 125]  cmd.txt
├── [ 586]  index.html
├── [4.4K]  layoutBridge.js
├── [6.1K]  layoutInspector.js
├── [ 13K]  objectViewer.html
├── [4.0K]  overlay
│   ├── [ 453]  config.js
│   ├── [2.8K]  core.js
│   └── [ 785]  overlay.css
├── [ 14K]  README.md
├── [4.1K]  SPEC_01_SPLITTER.md
├── [4.0K]  splitter
│   ├── [ 674]  config.js
│   ├── [ 19K]  core.js
│   ├── [2.9K]  splitter.css
│   └── [ 11K]  ui.js
├── [4.0K]  stacked
│   ├── [ 372]  config.js
│   ├── [8.9K]  core.js
│   ├── [2.8K]  stacked.css
│   └── [7.7K]  ui.js
├── [5.4K]  test_splitter.html
├── [4.0K]  widgets
│   ├── [4.0K]  composites
│   │   ├── [2.6K]  allSettingsWidget.js
│   │   ├── [1.5K]  objBarWidget.js
│   │   └── [1.7K]  treeBarWidget.js
│   ├── [4.0K]  primitives
│   │   ├── [2.6K]  listViewCheckBoxWidget.js
│   │   ├── [3.5K]  listViewWidget.js
│   │   ├── [4.4K]  tableWidget.js
│   │   ├── [2.3K]  tabViewWidget.js
│   │   ├── [1.2K]  textAreaWidget.js
│   │   ├── [1.3K]  toolBarWidget.js
│   │   ├── [4.0K]  TreeView
│   │   │   ├── [2.9K]  demo.html
│   │   │   ├── [5.2K]  dom-adapter.js
│   │   │   └── [ 28K]  treeViewWidget.js
│   │   └── [4.4K]  treeViewAdapter.js
│   ├── [4.7K]  settingsStore.js
│   ├── [1.6K]  themes.css
│   └── [6.4K]  widgets.css

at its header should have brief instruction how to initiat  configure and embed it (to use it just in fly add script and function to web page and use the fuctionality)
is that bind treeViewWidget.js - treeViewAdapter.js is nice designed?
Can you add idea and Architecture description to README.md (desired with useing graphic e.g. drown with symbols in sake of clarity) and also provide it's russian copy as well.
also describe mechanism to add new elements to tiled and stack layouts, swap between them and switch to different points of hierarchy

2. the possiblities are excellent, we have nice mechanism to dock flying (stacked )
lets use foe 
button show only containers in tree view

properties div

consider, give your estimiation you have something to improove or see collisions or conflicts needs my answer - lets discuss,  otherwise - please implement
I.Please consider bugs:
1. Collapse buttons on splitter rigt after showing displaying as dots (see screnshot), only after changeing orientation and back the are seen as should be whole buttonse (same screensshot)

2. still split wflying window  works wrong (see screenshot with 2 read arrows it shows splitter (vertical line at the left while border between divs is horizontal line) )
II. And suggest next modification, 
3 add option helping differentiate windows  with shading (it could be activated/deactivated with settings) (e.g. beige shade for tiled-shade [t-shade] and  turquoise for flying-shade [s-shade] change to colors you think fit better)

:: Popup menus, now they are:
Tiled area popup Items:
Split Vertically [same]      [t-shade]
Split Horizontally [same]    [t-shade]
Mount Content [same]
New Floating Window   [s-shade]
Remove pannel

:: Stacked area popup Items:
Maximize Window             [s-shade]
Bring Front                 [s-shade]
Send back                   [s-shade]
Split Vertically [same]      [t-shade]
Split Horizontally [same]     [t-shade]
Mount Content [same]
(b.)>> ADD: New Floating Window [same]
Dock into Tiled Viewport     [s-shade]
Close window


  a. seems menu on flying window has no spinners on items split (see screenshot,) but they should be equivalent on both (the items same on stacked  and   tiled marked [same]). [do you think it is reasonable make it some layout (html or js) for same items? and save it as Window (Forms) 
  b. add New Floating Window item to  Stacked area popup
  c. it is not clear where it will docck (item Dock to Tiled viewport do you think ti tis reasonable? to have sauch item?)
  d. Change menu items Split V & H (seems mor inthuitically split vertically it should cut vertically - do you think? let's adopt names )
  e.  Ragarding UI popup menu, add to it background same to empty div pattern to identify it as UI-related menu.




Create new space:
 - flying to the root: hostDiv and empty


UI-config-key:
    a.Lets cosider holding space key (UI-config-key): how to exclude collision with comomn operations: typing text in field 
    a.a. consider same thing for docking key (now Shift). Check if both added to settingss and avaliable to assign
    b.  when UI-config-key activated lets highlight not just titles but whole intrnal div spaces (both stalked [s-shade] and tiled [t-shade], and titles of stacked highlited a bit other color) to hint user all areas it could operate. all higlighted area become draggable (for moving and docking).
    Highlighting should be differ for stacked and tiled areas s-shade t-shade.
    c. add option to ddisable titles for stacked windows (seems all functoinality is now manageble whe all area higlighted by ui-config-key)
    d. as far as all area now is draaagble on stacked window, allow to hide 95% (show 5%) on top border as it  already works on left bottom and right borders
    e. add same shading to items related to stack [s-shade] and tiled [t-shade] has same shade  on its background.
    f. modify itesm Bring Front, Send back put them to item "Order" (or find other name best fit)and add it as shifted with 2 more often met in such kind of application
    Order>> • Bring to Front: Moves the element all the way to the top layer.
            • Bring Forward: Moves the element up by one layer.
            • Send Backward: Moves the element down by one layer.
            • Send to Back: Moves the element all the way to the bottom layer
    g. do you think items  Close window Remove pannel should have same name?
    e. New Floating Window  should creates flying window having root:hostDiv as host but not clicked element as now.





 
 Also reoreder items (and make )
 
  it should be shown:
  - rbm click on flying window title


