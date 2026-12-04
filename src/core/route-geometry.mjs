const ROUTE_COLORS = [ '#1d6fbf', '#c45500', '#d64545', '#1f9d6a', '#6b5bd2', '#9a6b00', '#0e7490' ];
const LANE_GAP = 11;
const STUB = 18;

function laneOffset( index, count ){
  return (index - (count - 1) / 2) * LANE_GAP;
}

function clamp( value, min, max ){
  return Math.max( min, Math.min( max, value ) );
}

function nodePad( ele ){
  let center = ele.position();
  let halfW = ele.width() / 2;
  let halfH = ele.height() / 2;

  return {
    cx: center.x,
    cy: center.y,
    x1: center.x - halfW,
    y1: center.y - halfH,
    x2: center.x + halfW,
    y2: center.y + halfH
  };
}

function pinOnSide( pad, toward, shift ){
  let dx = toward.cx - pad.cx;
  let dy = toward.cy - pad.cy;
  let side = Math.abs( dx ) >= Math.abs( dy )
    ? (dx >= 0 ? 'right' : 'left')
    : (dy >= 0 ? 'bottom' : 'top');

  if( side === 'left' || side === 'right' ){
    return {
      side,
      x: side === 'left' ? pad.x1 : pad.x2,
      y: clamp( pad.cy + shift, pad.y1 + 10, pad.y2 - 10 )
    };
  }

  return {
    side,
    x: clamp( pad.cx + shift, pad.x1 + 10, pad.x2 - 10 ),
    y: side === 'top' ? pad.y1 : pad.y2
  };
}

function outsideStub( pin ){
  let step = { left: [ -1, 0 ], right: [ 1, 0 ], top: [ 0, -1 ], bottom: [ 0, 1 ] }[ pin.side ];

  return { x: pin.x + step[0] * STUB, y: pin.y + step[1] * STUB };
}

function hopPoints( sourcePad, targetPad, shift ){
  let leave = pinOnSide( sourcePad, targetPad, shift );
  let enter = pinOnSide( targetPad, sourcePad, shift );
  let leaveStub = outsideStub( leave );
  let enterStub = outsideStub( enter );
  let points = [ leave, leaveStub ];

  if( Math.abs( leaveStub.x - enterStub.x ) > 0.5 && Math.abs( leaveStub.y - enterStub.y ) > 0.5 ){
    points.push( { x: enterStub.x, y: leaveStub.y } );
  }

  points.push( enterStub, enter );

  return points;
}

function normalizeRouteList( list ){
  if( !Array.isArray( list ) ){
    throw new Error( 'routeList must be an array of { id, path }' );
  }

  return list.map( ( route, index ) => {
    if( route == null || !Array.isArray( route.path ) ){
      throw new Error( 'each route needs path: an array of node id strings' );
    }

    let path = route.path.map( ( step, stepIndex ) => {
      if( typeof step !== 'string' || step === '' ){
        throw new Error( 'route "' + (route.id || index) + '" path[' + stepIndex + '] must be a node id string' );
      }

      return step;
    } );

    return {
      id: route.id != null ? String( route.id ) : ( 'route-' + index ),
      path,
      color: route.color || ROUTE_COLORS[ index % ROUTE_COLORS.length ]
    };
  } );
}

function routePolylines( cy, routes ){
  return routes.map( ( route, index ) => {
    let shift = laneOffset( index, routes.length );
    let hops = [];

    for( let hopIndex = 1; hopIndex < route.path.length; hopIndex++ ){
      let source = cy.getElementById( route.path[ hopIndex - 1 ] );
      let target = cy.getElementById( route.path[ hopIndex ] );

      if( source.empty() || target.empty() || !source.isNode() || !target.isNode() ){
        continue;
      }

      hops.push( hopPoints( nodePad( source ), nodePad( target ), shift ) );
    }

    return { id: route.id, color: route.color, hops };
  } );
}

function distanceToSegment( point, start, end ){
  let dx = end.x - start.x;
  let dy = end.y - start.y;
  let length2 = dx * dx + dy * dy || 1;
  let t = Math.max( 0, Math.min( 1, ( (point.x - start.x) * dx + (point.y - start.y) * dy ) / length2 ) );
  let x = start.x + t * dx;
  let y = start.y + t * dy;

  return Math.hypot( point.x - x, point.y - y );
}

function hitRoute( polylines, x, y, threshold ){
  let point = { x, y };
  let found = null;
  let best = threshold;

  polylines.forEach( route => {
    route.hops.forEach( hop => {
      for( let i = 1; i < hop.length; i++ ){
        let distance = distanceToSegment( point, hop[ i - 1 ], hop[ i ] );

        if( distance <= best ){
          best = distance;
          found = route;
        }
      }
    } );
  } );

  return found;
}

export { normalizeRouteList, routePolylines, hitRoute };
