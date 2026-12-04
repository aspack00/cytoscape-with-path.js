import { expect } from 'chai';
import cytoscape from '../src/test.mjs';

describe('routeList', function(){

  it('stores a path as node id strings', function(done){
    cytoscape({
      headless: true,
      elements: {
        nodes: [
          { data: { id: 'splash' } },
          { data: { id: 'init' } },
          { data: { id: 'step_add' } }
        ]
      },
      routeList: [
        { id: 'cook with error', path: [ 'splash', 'init', 'step_add' ] }
      ],
      ready: function(){
        var cy = this;
        var stored = cy.routeList();

        expect( stored ).to.have.length( 1 );
        expect( stored[0].id ).to.equal( 'cook with error' );
        expect( stored[0].path ).to.deep.equal( [ 'splash', 'init', 'step_add' ] );
        var hops = [];
        cy.edges().forEach( function( edge ){
          hops.push( edge.source().id() + '>' + edge.target().id() );
        } );
        expect( hops ).to.deep.equal( [ 'splash>init', 'init>step_add' ] );
        expect( cy.activeRoute() ).to.equal( null );

        cy.activeRoute( 'cook with error' );
        expect( cy.activeRoute() ).to.equal( 'cook with error' );
        cy.activeRoute( 'cook with error' );
        expect( cy.activeRoute() ).to.equal( null );

        done();
      }
    });
  });

  it('rejects a path entry that is not a node id string', function(){
    expect( function(){
      cytoscape({
        headless: true,
        elements: [ { data: { id: 'splash' } } ],
        routeList: [ { id: 'bad', path: [ { id: 'splash' } ] } ]
      });
    } ).to.throw( /node id string/ );
  });

});
