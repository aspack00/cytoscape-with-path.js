import { routePolylines, hitRoute } from '../../../core/route-geometry.mjs';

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
