const ROUTE_COLORS = [ '#1d6fbf', '#c45500', '#d64545', '#1f9d6a', '#6b5bd2', '#9a6b00', '#0e7490' ];
const CURVE_STEP = 0.2;

function routeCurveness( index, count ){
  return (index - (count - 1) / 2) * CURVE_STEP;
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

function borderToward( pad, other ){
  let dx = other.cx - pad.cx;
  let dy = other.cy - pad.cy;

  if( dx === 0 && dy === 0 ){
    return { x: pad.cx, y: pad.cy };
  }

  // A zero component must not be used. 0 * Infinity is NaN, which drops that hop.
  let sx = dx === 0 ? Infinity : (dx > 0 ? pad.x2 - pad.cx : pad.x1 - pad.cx) / dx;
  let sy = dy === 0 ? Infinity : (dy > 0 ? pad.y2 - pad.cy : pad.y1 - pad.cy) / dy;
  let t = Math.min( sx, sy );

  return { x: pad.cx + dx * t, y: pad.cy + dy * t };
}

// Same control point as ECharts graph edges (src/chart/helper/Line.ts):
// the midpoint of the chord, pushed along its perpendicular by curveness.
function curveControl( start, end, curveness ){
  return {
    x: (start.x + end.x) / 2 - (start.y - end.y) * curveness,
    y: (start.y + end.y) / 2 - (end.x - start.x) * curveness
  };
}

function hopCurve( sourcePad, targetPad, curveness ){
  let start = borderToward( sourcePad, targetPad );
  let end = borderToward( targetPad, sourcePad );

  return {
    start,
    ctrl: curveControl( start, end, curveness ),
    end
  };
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
    let curveness = routeCurveness( index, routes.length );
    let hops = [];

    for( let hopIndex = 1; hopIndex < route.path.length; hopIndex++ ){
      let source = cy.getElementById( route.path[ hopIndex - 1 ] );
      let target = cy.getElementById( route.path[ hopIndex ] );

      if( source.empty() || target.empty() || !source.isNode() || !target.isNode() ){
        continue;
      }

      if( source.id() === target.id() ){
        continue;
      }

      hops.push( hopCurve( nodePad( source ), nodePad( target ), curveness ) );
    }

    return { id: route.id, color: route.color, hops };
  } );
}

function quadraticPoint( start, ctrl, end, t ){
  let u = 1 - t;

  return {
    x: u * u * start.x + 2 * u * t * ctrl.x + t * t * end.x,
    y: u * u * start.y + 2 * u * t * ctrl.y + t * t * end.y
  };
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
      let previous = hop.start;

      for( let step = 1; step <= 24; step++ ){
        let next = quadraticPoint( hop.start, hop.ctrl, hop.end, step / 24 );
        let distance = distanceToSegment( point, previous, next );

        if( distance <= best ){
          best = distance;
          found = route;
        }

        previous = next;
      }
    } );
  } );

  return found;
}

export { normalizeRouteList, routePolylines, hitRoute };
