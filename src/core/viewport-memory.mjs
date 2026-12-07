// Remember node positions, zoom, and pan for this page.
// localStorage is per origin. The key includes the full path and the
// container id, so two HTML files with the same name do not share a record
// when their paths differ, and two graphs on one page stay separate.

function storageKey( cy ){
  let path = '';

  if( typeof location !== 'undefined' && location.pathname ){
    path = location.pathname;
  }

  let container = cy.container();
  let containerId = container && container.id ? container.id : '';

  return 'cytoscape-with-path:' + path + '#' + containerId;
}

function readMemory( key ){
  try {
    return JSON.parse( localStorage.getItem( key ) || 'null' );
  } catch( err ){
    return null;
  }
}

function writeMemory( cy, key ){
  let positions = {};

  cy.nodes().forEach( function( node ){
    positions[ node.id() ] = node.position();
  } );

  try {
    localStorage.setItem( key, JSON.stringify( {
      zoom: cy.zoom(),
      pan: cy.pan(),
      positions: positions
    } ) );
  } catch( err ){
    // Storage can be full or blocked. The graph still works for this visit.
  }
}

function restoreMemory( cy, saved ){
  if( !saved ){
    return;
  }

  if( saved.positions ){
    cy.nodes().forEach( function( node ){
      let position = saved.positions[ node.id() ];

      if( position ){
        node.position( position );
      }
    } );
  }

  if( typeof saved.zoom === 'number' ){
    cy.zoom( saved.zoom );
  }

  if( saved.pan ){
    cy.pan( saved.pan );
  }
}

function bindViewportMemory( cy ){
  let storage;

  try {
    storage = localStorage;
  } catch( err ){
    return;
  }

  if( !storage || cy.headless() ){
    return;
  }

  let key = storageKey( cy );
  let ready = false;

  function save(){
    if( !ready ){
      return;
    }

    writeMemory( cy, key );
  }

  // The first layout places nodes. Restore after that, then start saving.
  cy.one( 'layoutstop', function(){
    restoreMemory( cy, readMemory( key ) );
    ready = true;
  } );

  cy.on( 'dragfree', 'node', save );
  cy.on( 'zoom', save );
  cy.on( 'pan', save );
}

export default bindViewportMemory;
