// Remember node positions, sizes, zoom, and pan.
// The caller passes options.storageKey (a UUID). The record follows that
// key, not the file path, so moving the HTML on the same origin keeps it.
// Without storageKey, nothing is written.

function storageKey( cy ){
  let key = cy._private.options.storageKey;

  if( typeof key !== 'string' ){
    return '';
  }

  key = key.trim();

  if( !key ){
    return '';
  }

  return 'cytoscape-with-path:' + key;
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
  let sizes = {};

  cy.nodes().forEach( function( node ){
    positions[ node.id() ] = node.position();
    sizes[ node.id() ] = {
      width: node.width(),
      height: node.height()
    };
  } );

  try {
    localStorage.setItem( key, JSON.stringify( {
      zoom: cy.zoom(),
      pan: cy.pan(),
      positions: positions,
      sizes: sizes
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

  if( saved.sizes ){
    cy.nodes().forEach( function( node ){
      let size = saved.sizes[ node.id() ];

      if( size && typeof size.width === 'number' && typeof size.height === 'number' ){
        node.style( { width: size.width, height: size.height } );
      }
    } );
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

  if( !key ){
    return;
  }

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
  cy.on( 'persist-view', save );
}

export default bindViewportMemory;
