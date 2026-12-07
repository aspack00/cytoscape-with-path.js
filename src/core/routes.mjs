import { normalizeRouteList } from './route-geometry.mjs';

const SHARE_X = 0.1;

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

    edge.style( 'line-opacity', 0 );
    edge.style( 'target-arrow-opacity', 0 );
    edge.style( 'text-opacity', 1 );
  } );
}

function bindRouteUi( cy ){
  if( cy._private.routeUiBound || !cy.container() ){
    return;
  }

  cy._private.routeUiBound = true;
  cy.on( 'tap', event => {
    let renderer = cy.renderer();
    let position = event.position;

    if( !renderer || !renderer.hitRoute || !position ){
      return;
    }

    let found = renderer.hitRoute( position.x, position.y );

    if( found ){
      cy.activeRoute( found.id );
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
