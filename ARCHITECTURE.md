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