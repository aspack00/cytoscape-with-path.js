import { normalizeRouteList } from './route-geometry.mjs';

const SHARE_X = 0.1;
const POPUP_ROW_H = 34;
const POPUP_VISIBLE_ROWS = 5;
const POPUP_H = POPUP_ROW_H * POPUP_VISIBLE_ROWS;
const POPUP_WIDTH_PAD = 10;
const POPUP_RESIZE_MAX_W = 640;

function shareScale( pathCount ){
  if( pathCount <= 1 ){
    return 1;
  }

  return (pathCount - 1) * (1 + SHARE_X);
}

function routesThroughNode( routes, nodeId ){
  return routes.filter( route => route.path.indexOf( nodeId ) !== -1 );
}

function routeUsesEdge( route, sourceId, targetId ){
  for( let i = 1; i < route.path.length; i++ ){
    if( route.path[ i - 1 ] === sourceId && route.path[ i ] === targetId ){
      return true;
    }
  }

  return false;
}

function routesThroughEdge( routes, sourceId, targetId ){
  return routes.filter( route => routeUsesEdge( route, sourceId, targetId ) );
}

function ensureRouteEdges( cy, routes ){
  let seen = new Set();

  routes.forEach( route => {
    for( let i = 1; i < route.path.length; i++ ){
      let sourceId = route.path[ i - 1 ];
      let targetId = route.path[ i ];
      let key = sourceId + '\n' + targetId;

      if( seen.has( key ) ){
        continue;
      }

      seen.add( key );

      let exists = cy.edges().some( edge => {
        return edge.source().id() === sourceId && edge.target().id() === targetId;
      } );

      if( exists ){
        continue;
      }

      if( cy.getElementById( sourceId ).empty() || cy.getElementById( targetId ).empty() ){
        continue;
      }

      cy.add( {
        group: 'edges',
        data: {
          id: 'route:' + sourceId + '>' + targetId,
          source: sourceId,
          target: targetId
        }
      } );
    }
  } );
}

function applyRouteVisuals( cy ){
  if( !cy._private.styleEnabled ){
    return;
  }

  let routes = cy._private.routeList;
  let activeId = cy._private.activeRouteId;
  let active = routes.filter( route => route.id === activeId )[ 0 ] || null;

  cy.nodes().forEach( node => {
    if( node.isParent() ){
      return;
    }

    if( node.scratch( '_routeBaseW' ) == null ){
      node.scratch( '_routeBaseW', node.width() );
      node.scratch( '_routeBaseH', node.height() );
    }

    let passing = routesThroughNode( routes, node.id() );
    let scale = shareScale( passing.length );
    let onActive = active && passing.some( route => route.id === active.id );

    node.style( 'width', node.scratch( '_routeBaseW' ) * scale );
    node.style( 'height', node.scratch( '_routeBaseH' ) * scale );

    if( onActive ){
      node.style( 'border-color', active.color );
      node.style( 'border-width', 3 );
    } else if( active ){
      node.style( 'border-color', '#c5c8ce' );
      node.style( 'border-width', 1 );
    }
  } );

  cy.edges().forEach( edge => {
    let passing = routesThroughEdge( routes, edge.source().id(), edge.target().id() );

    if( passing.length === 0 ){
      return;
    }

    let onActive = active && passing.some( route => route.id === active.id );

    edge.style( 'width', 2.2 * shareScale( passing.length ) );
    edge.style( 'target-arrow-shape', 'triangle' );
    edge.style( 'curve-style', 'round-taxi' );
    edge.style( 'taxi-direction', 'auto' );
    edge.style( 'taxi-turn', 28 );
    edge.style( 'taxi-turn-min-distance', 16 );
    edge.style( 'taxi-radius', 8 );
    edge.style( 'line-color', onActive ? active.color : '#5c6370' );
    edge.style( 'target-arrow-color', onActive ? active.color : '#5c6370' );
    edge.style( 'opacity', active && !onActive ? 0.28 : 1 );
  } );
}

function injectPopupCss(){
  if( typeof document === 'undefined' || document.getElementById( 'cy-route-pop-css' ) ){
    return;
  }

  let style = document.createElement( 'style' );

  style.id = 'cy-route-pop-css';
  style.textContent = [
    '.cy-route-pop{position:absolute;z-index:20;box-sizing:border-box;display:flex;flex-direction:column;background:#fff;color:#1c1c1e;border:1px solid #c5c8ce;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.12);overflow:hidden;font:13px/1.4 "Segoe UI","Microsoft YaHei",sans-serif;}',
    '.cy-route-pop-list{overflow-x:hidden;overflow-y:auto;flex:1 1 auto;min-height:0;}',
    '.cy-route-pop-item{display:flex;align-items:center;gap:8px;box-sizing:border-box;height:34px;padding:0 12px;cursor:pointer;border:0;background:#fff;width:max-content;white-space:nowrap;text-align:left;font:inherit;color:inherit;}',
    '.cy-route-pop-item:hover{background:#f3f6fb;}',
    '.cy-route-pop-item.is-active{background:#e7f0ff;}',
    '.cy-route-pop-swatch{flex:0 0 auto;width:28px;height:8px;border-radius:4px;}',
    '.cy-route-pop-h{position:absolute;z-index:2;}',
    '.cy-route-pop-h.n{left:10px;right:10px;top:-3px;height:8px;cursor:ns-resize;}',
    '.cy-route-pop-h.s{left:10px;right:10px;bottom:-3px;height:8px;cursor:ns-resize;}',
    '.cy-route-pop-h.e{top:10px;bottom:10px;right:-3px;width:8px;cursor:ew-resize;}',
    '.cy-route-pop-h.w{top:10px;bottom:10px;left:-3px;width:8px;cursor:ew-resize;}',
    '.cy-route-pop-h.nw{left:-3px;top:-3px;width:12px;height:12px;cursor:nwse-resize;}',
    '.cy-route-pop-h.se{right:-3px;bottom:-3px;width:12px;height:12px;cursor:nwse-resize;}',
    '.cy-route-pop-h.ne{right:-3px;top:-3px;width:12px;height:12px;cursor:nesw-resize;}',
    '.cy-route-pop-h.sw{left:-3px;bottom:-3px;width:12px;height:12px;cursor:nesw-resize;}'
  ].join( '' );
  document.head.appendChild( style );
}

function clamp( value, min, max ){
  return Math.max( min, Math.min( max, value ) );
}

function ensurePopup( cy ){
  if( cy._private.routePopup ){
    return cy._private.routePopup;
  }

  let container = cy.container();

  if( !container ){
    return null;
  }

  injectPopupCss();

  if( window.getComputedStyle( container ).position === 'static' ){
    container.style.position = 'relative';
  }

  let pop = document.createElement( 'div' );

  pop.className = 'cy-route-pop';
  pop.style.display = 'none';
  pop.innerHTML = '<div class="cy-route-pop-list"></div>';
  [ 'n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se' ].forEach( dir => {
    let handle = document.createElement( 'div' );

    handle.className = 'cy-route-pop-h ' + dir;
    handle.addEventListener( 'pointerdown', event => startResize( cy, pop, container, dir, event ) );
    pop.appendChild( handle );
  } );
  pop.addEventListener( 'mousedown', event => event.stopPropagation() );
  pop.addEventListener( 'wheel', event => event.stopPropagation(), { passive: true } );
  container.appendChild( pop );
  cy._private.routePopup = pop;

  return pop;
}

function startResize( cy, pop, container, dir, event ){
  event.preventDefault();
  event.stopPropagation();

  let parent = container.getBoundingClientRect();
  let rect = pop.getBoundingClientRect();
  let startX = event.clientX;
  let startY = event.clientY;
  let startLeft = rect.left - parent.left;
  let startTop = rect.top - parent.top;
  let startW = rect.width;
  let startH = rect.height;

  function move( ev ){
    let dx = ev.clientX - startX;
    let dy = ev.clientY - startY;
    let width = startW;
    let height = startH;

    if( dir.indexOf( 'e' ) !== -1 ){ width = startW + dx; }
    if( dir.indexOf( 's' ) !== -1 ){ height = startH + dy; }
    if( dir.indexOf( 'w' ) !== -1 ){ width = startW - dx; }
    if( dir.indexOf( 'n' ) !== -1 ){ height = startH - dy; }

    width = clamp( width, Number( pop.dataset.contentWidth ) || 120, POPUP_RESIZE_MAX_W );
    height = POPUP_H;

    let left = dir.indexOf( 'w' ) !== -1 ? startLeft + (startW - width) : startLeft;
    let top = dir.indexOf( 'n' ) !== -1 ? startTop + (startH - height) : startTop;

    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    pop.style.width = width + 'px';
    pop.style.height = height + 'px';
  }

  function up(){
    window.removeEventListener( 'pointermove', move );
    window.removeEventListener( 'pointerup', up );
  }

  window.addEventListener( 'pointermove', move );
  window.addEventListener( 'pointerup', up );
}

function hidePopup( cy ){
  let pop = cy._private.routePopup;

  if( pop ){
    pop.style.display = 'none';
  }
}

function placePopup( pop, container, clientX, clientY ){
  let parent = container.getBoundingClientRect();
  let clickX = clientX - parent.left;
  let clickY = clientY - parent.top;
  let width = Number( pop.dataset.contentWidth ) || pop.offsetWidth;
  let height = POPUP_H;
  let growLeft = clickX + width > parent.width - 8;
  let growUp = clickY + height > parent.height - 8;
  let left = growLeft ? clickX - width : clickX;
  let top = growUp ? clickY - height : clickY;

  left = clamp( left, 8, Math.max( 8, parent.width - width - 8 ) );
  top = clamp( top, 8, Math.max( 8, parent.height - height - 8 ) );
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  pop.style.width = width + 'px';
  pop.style.height = height + 'px';
}

function showPopup( cy, routes, clientX, clientY ){
  let pop = ensurePopup( cy );
  let container = cy.container();

  if( !pop || !container ){
    return;
  }

  let list = pop.querySelector( '.cy-route-pop-list' );

  list.innerHTML = '';
  routes.forEach( route => {
    let button = document.createElement( 'button' );

    button.type = 'button';
    button.className = 'cy-route-pop-item' + (cy.activeRoute() === route.id ? ' is-active' : '');
    button.innerHTML = '<span class="cy-route-pop-swatch"></span><span></span>';
    button.querySelector( '.cy-route-pop-swatch' ).style.background = route.color;
    button.querySelector( 'span:last-child' ).textContent = route.id;
    button.addEventListener( 'click', event => {
      event.stopPropagation();
      cy.activeRoute( route.id );
      let activeId = cy.activeRoute();

      list.querySelectorAll( '.cy-route-pop-item' ).forEach( item => {
        item.classList.toggle( 'is-active', item.getAttribute( 'data-route' ) === activeId );
      } );
    } );
    button.setAttribute( 'data-route', route.id );
    list.appendChild( button );
  } );

  pop.style.display = 'flex';
  pop.style.width = 'max-content';
  pop.style.height = POPUP_H + 'px';
  pop.style.maxWidth = 'none';
  pop.style.maxHeight = POPUP_H + 'px';

  let contentWidth = POPUP_WIDTH_PAD;

  list.querySelectorAll( '.cy-route-pop-item' ).forEach( item => {
    contentWidth = Math.max( contentWidth, item.scrollWidth + POPUP_WIDTH_PAD );
  } );
  pop.dataset.contentWidth = String( contentWidth );
  pop.style.width = contentWidth + 'px';
  placePopup( pop, container, clientX, clientY );
}

function routesForElement( cy, ele ){
  let routes = cy._private.routeList;

  if( ele.isNode() ){
    return routesThroughNode( routes, ele.id() );
  }

  if( ele.isEdge() ){
    return routesThroughEdge( routes, ele.source().id(), ele.target().id() );
  }

  return [];
}

function bindRouteUi( cy ){
  if( cy._private.routeUiBound || !cy.container() ){
    return;
  }

  cy._private.routeUiBound = true;
  cy.on( 'tap', 'node, edge', event => {
    let passing = routesForElement( cy, event.target );

    if( passing.length === 0 || !event.originalEvent ){
      return;
    }

    showPopup( cy, passing, event.originalEvent.clientX, event.originalEvent.clientY );
  } );
  cy.on( 'tap', event => {
    if( event.target === cy ){
      hidePopup( cy );
    }
  } );
}

export default {
  routeList: function( list ){
    let _p = this._private;

    if( list === undefined ){
      return _p.routeList.map( route => ({
        id: route.id,
        path: route.path.slice(),
        color: route.color
      }) );
    }

    _p.routeList = normalizeRouteList( list );
    _p.activeRouteId = null;
    ensureRouteEdges( this, _p.routeList );
    applyRouteVisuals( this );
    bindRouteUi( this );
    hidePopup( this );

    return this;
  },

  activeRoute: function( id ){
    let _p = this._private;

    if( id === undefined ){
      return _p.activeRouteId;
    }

    let next = id == null ? null : String( id );

    if( next === _p.activeRouteId ){
      next = null;
    }

    _p.activeRouteId = next;
    applyRouteVisuals( this );

    return this;
  }
};
