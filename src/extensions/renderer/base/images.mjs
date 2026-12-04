var BRp = {};

BRp.getCachedImage = function( url, crossOrigin, onLoad ){
  var r = this;
  var imageCache = r.imageCache = r.imageCache || {};
  var cache = imageCache[ url ];

  if( cache ){
    if( !cache.image.complete ){
      cache.image.addEventListener('load', onLoad);
    }

    return cache.image;
  } else {
    cache = imageCache[ url ] = imageCache[ url ] || {};

    var image = cache.image = new Image(); // eslint-disable-line no-undef
    var absoluteUrl = url;

    try {
      absoluteUrl = new URL( url, document.baseURI ).href;
    } catch( e ){
      absoluteUrl = url;
    }

    image.addEventListener('load', onLoad);
    image.addEventListener('error', function(){ image.error = true; });

    // #1582 safari doesn't load data uris with crossOrigin properly
    // https://bugs.webkit.org/show_bug.cgi?id=123978
    // file:// pages also fail when crossOrigin is anonymous, so local
    // screenshots never paint and the node stays a blank shape.
    var dataUriPrefix = 'data:';
    var isDataUri = absoluteUrl.substring( 0, dataUriPrefix.length ).toLowerCase() === dataUriPrefix;
    var isLocalFile = absoluteUrl.substring( 0, 5 ).toLowerCase() === 'file:';
    if( !isDataUri && !isLocalFile ){
      // if crossorigin is 'null'(stringified), then manually set it to null
      crossOrigin = crossOrigin === 'null' ? null : crossOrigin;
      image.crossOrigin = crossOrigin; // prevent tainted canvas
    }

    image.src = absoluteUrl;

    return image;
  }
};

export default BRp;
