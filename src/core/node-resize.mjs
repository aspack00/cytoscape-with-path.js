// Click a node to show eight resize handles. Dragging a handle changes that
// node's width and height, keeping the opposite edge in place. The handles
// hide when the drag ends, or when the same node is clicked again.

let HANDLES = [ 'nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w' ];
let MIN_SIZE = 48;

function cursorFor( name ){
  if( name === 'n' || name === 's' ){
    return 'ns-resize';
  }

  if( name === 'e' || name === 'w' ){
    return 'ew-resize';
  }

  if( name === 'ne' || name === 'sw' ){
    return 'nesw-resize';
  }

  return 'nwse-resize';
}

function resizeFromHandle( start, name, dx, dy ){
  let width = start.width;
  let height = start.height;
  let x = start.x;
  let y = start.y;

  if( name.indexOf( 'e' ) !== -1 ){
    width = Math.max( MIN_SIZE, start.width + dx );
    x = start.x + (width - start.width) / 2;
  }

  if( name.indexOf( 'w' ) !== -1 ){
    width = Math.max( MIN_SIZE, start.width - dx );
    x = start.x - (width - start.width) / 2;
  }

  if( name.indexOf( 's' ) !== -1 ){
    height = Math.max( MIN_SIZE, start.height + dy );
    y = start.y + (height - start.height) / 2;
  }

  if( name.indexOf( 'n' ) !== -1 ){
    height = Math.max( MIN_SIZE, start.height - dy );
    y = start.y - (height - start.height) / 2;
  }

  return { width: width, height: height, x: x, y: y };
}

function bindNodeResize( cy ){
  if( cy.headless() ){
    return;
  }

  let container = cy.container();

  if( !container || typeof document === 'undefined' ){
    return;
  }

  if( !container.style.position || container.style.position === 'static' ){
    container.style.position = 'relative';
  }

  let layer = document.createElement( 'div' );
  layer.style.position = 'absolute';
  layer.style.left = '0';
  layer.style.top = '0';
  layer.style.right = '0';
  layer.style.bottom = '0';
  layer.style.pointerEvents = 'none';
  layer.style.zIndex = '5';
  layer.style.display = 'none';
  container.appendChild( layer );

  let active = null;
  let handleElements = {};

  HANDLES.forEach( function( name ){
    let handle = document.createElement( 'div' );
    handle.dataset.handle = name;
    handle.style.position = 'absolute';
    handle.style.width = '14px';
    handle.style.height = '14px';
    handle.style.marginLeft = '-7px';
    handle.style.marginTop = '-7px';
    handle.style.boxSizing = 'border-box';
    handle.style.background = '#f2f2f7';
    handle.style.border = '2px solid #141416';
    handle.style.borderRadius = '2px';
    handle.style.pointerEvents = 'auto';
    handle.style.cursor = cursorFor( name );
    handle.addEventListener( 'pointerdown', onHandleDown );
    layer.appendChild( handle );
    handleElements[ name ] = handle;
  } );

  function hideHandles(){
    active = null;
    layer.style.display = 'none';
  }

  function placeHandles(){
    if( !active || active.removed() ){
      hideHandles();
      return;
    }

    let box = active.renderedBoundingBox();
    let midX = (box.x1 + box.x2) / 2;
    let midY = (box.y1 + box.y2) / 2;
    let points = {
      nw: [ box.x1, box.y1 ],
      n: [ midX, box.y1 ],
      ne: [ box.x2, box.y1 ],
      e: [ box.x2, midY ],
      se: [ box.x2, box.y2 ],
      s: [ midX, box.y2 ],
      sw: [ box.x1, box.y2 ],
      w: [ box.x1, midY ]
    };

    HANDLES.forEach( function( name ){
      handleElements[ name ].style.left = points[ name ][0] + 'px';
      handleElements[ name ].style.top = points[ name ][1] + 'px';
    } );
  }

  function showHandles( node ){
    active = node;
    layer.style.display = 'block';
    placeHandles();
  }

  function onHandleDown( event ){
    if( !active ){
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    let name = event.currentTarget.dataset.handle;
    let start = {
      x: active.position( 'x' ),
      y: active.position( 'y' ),
      width: active.width(),
      height: active.height(),
      px: event.clientX,
      py: event.clientY
    };
    let node = active;

    function onMove( moveEvent ){
      let zoom = cy.zoom() || 1;
      let next = resizeFromHandle(
        start,
        name,
        (moveEvent.clientX - start.px) / zoom,
        (moveEvent.clientY - start.py) / zoom
      );

      node.style( { width: next.width, height: next.height } );
      node.position( { x: next.x, y: next.y } );
      placeHandles();
    }

    function onUp(){
      window.removeEventListener( 'pointermove', onMove );
      window.removeEventListener( 'pointerup', onUp );
      cy.emit( 'persist-view' );
      hideHandles();
    }

    window.addEventListener( 'pointermove', onMove );
    window.addEventListener( 'pointerup', onUp );
  }

  cy.on( 'tap', 'node', function( event ){
    let node = event.target;

    if( active && active.id() === node.id() ){
      hideHandles();
      return;
    }

    showHandles( node );
  } );

  cy.on( 'tap', function( event ){
    if( event.target === cy ){
      hideHandles();
    }
  } );

  cy.on( 'pan zoom', placeHandles );
  cy.on( 'drag', 'node', function( event ){
    if( active && event.target.id() === active.id() ){
      placeHandles();
    }
  } );

  cy.on( 'destroy', function(){
    layer.remove();
  } );
}

export default bindNodeResize;
export { resizeFromHandle };
