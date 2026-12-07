import { routePolylines, hitRoute } from '../../../core/route-geometry.mjs';

function quadraticMid( hop ){
  return {
    x: hop.start.x * 0.25 + hop.ctrl.x * 0.5 + hop.end.x * 0.25,
    y: hop.start.y * 0.25 + hop.ctrl.y * 0.5 + hop.end.y * 0.25
  };
}

function readableAngle( start, end ){
  let angle = Math.atan2( end.y - start.y, end.x - start.x );

  if( angle > Math.PI / 2 || angle < -Math.PI / 2 ){
    angle += Math.PI;
  }

  return angle;
}

function drawHopLabel( context, hop, text ){
  let mid = quadraticMid( hop );

  context.save();
  context.translate( mid.x, mid.y );
  context.rotate( readableAngle( hop.start, hop.end ) );
  context.font = '600 36px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  let width = context.measureText( text ).width;
  let padX = 10;
  let height = 46;

  context.globalAlpha = 0.94;
  context.fillStyle = '#2c2c2e';
  context.fillRect( -width / 2 - padX, -height / 2, width + padX * 2, height );
  context.fillStyle = '#f2f2f7';
  context.fillText( text, 0, 0 );
  context.restore();
}

function arrowHead( tip, from ){
  let dx = tip.x - from.x;
  let dy = tip.y - from.y;
  let length = Math.hypot( dx, dy ) || 1;
  let ux = dx / length;
  let uy = dy / length;
  let px = -uy;
  let py = ux;
  let baseX = tip.x - ux * 10;
  let baseY = tip.y - uy * 10;

  return [
    tip,
    { x: baseX + px * 5, y: baseY + py * 5 },
    { x: baseX - px * 5, y: baseY - py * 5 }
  ];
}

export default {
  drawRoutes: function( context ){
    let cy = this.cy;
    let routes = cy._private.routeList;

    if( !context || !routes || routes.length === 0 ){
      return;
    }

    let activeId = cy._private.activeRouteId;
    let zoom = cy.zoom() || 1;
    let polylines = routePolylines( cy, routes );

    context.save();
    polylines.forEach( route => {
      let active = activeId === route.id;

      context.beginPath();
      route.hops.forEach( hop => {
        context.moveTo( hop.start.x, hop.start.y );
        context.quadraticCurveTo( hop.ctrl.x, hop.ctrl.y, hop.end.x, hop.end.y );
      } );
      context.lineWidth = (active ? 9 : 2.6) / zoom;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.strokeStyle = route.color;
      context.globalAlpha = 0.95;
      context.stroke();

      context.fillStyle = route.color;
      route.hops.forEach( hop => {
        let head = arrowHead( hop.end, hop.ctrl );

        context.beginPath();
        context.moveTo( head[0].x, head[0].y );
        context.lineTo( head[1].x, head[1].y );
        context.lineTo( head[2].x, head[2].y );
        context.closePath();
        context.fill();
      } );
      route.hops.forEach( hop => {
        drawHopLabel( context, hop, route.id );
      } );
    } );
    context.restore();
  },

  hitRoute: function( x, y ){
    let cy = this.cy;
    let routes = cy._private.routeList;

    if( !routes || routes.length === 0 ){
      return null;
    }

    let zoom = cy.zoom() || 1;

    return hitRoute( routePolylines( cy, routes ), x, y, 16 / zoom );
  }
};
