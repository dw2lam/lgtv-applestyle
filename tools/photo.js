// Fits one picture to the TV: 1920x1080, filled and centred, upright, in sRGB, plus a 480x270 thumbnail.
//   osascript -l JavaScript tools/photo.js <picture> <photo.jpg> <thumb.jpg> [smallest width]
// Prints "ok", "small" or "unreadable". Uses only what macOS comes with.
ObjC.import('AppKit');
ObjC.import('ImageIO');

function run(args) {
  var min = +args[3] || 0;
  var source = $.CGImageSourceCreateWithURL($.NSURL.fileURLWithPath(args[0]), $());
  var info = source && $.CGImageSourceGetCount(source) > 0 && ObjC.deepUnwrap(ObjC.castRefToObject($.CGImageSourceCopyPropertiesAtIndex(source, 0, $())));
  if (!info || !info.PixelWidth) return 'unreadable';
  var turned = info.Orientation >= 5, w = turned ? info.PixelHeight : info.PixelWidth, h = turned ? info.PixelWidth : info.PixelHeight;
  if (w < min || h < min * 9 / 16) return 'small';
  // Decoded upright, no bigger than needed, so a 50-megapixel photo is quick.
  var image = $.CGImageSourceCreateThumbnailAtIndex(source, 0, $({
    kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
    kCGImageSourceThumbnailMaxPixelSize: Math.ceil(Math.max(w, h) * Math.max(1920 / w, 1080 / h))
  }));
  if (!image) return 'unreadable';
  var big = fill(image, 1920, 1080);
  return save(big, .8, args[1]) && save(fill(big, 480, 270), .8, args[2]) ? 'ok' : 'unreadable';
}
function fill(image, W, H) {
  var w = $.CGImageGetWidth(image), h = $.CGImageGetHeight(image), k = Math.max(W / w, H / h);
  var c = $.CGBitmapContextCreate(null, W, H, 8, 0, $.CGColorSpaceCreateWithName($.kCGColorSpaceSRGB), 5);
  $.CGContextSetInterpolationQuality(c, 3);
  $.CGContextDrawImage(c, $.CGRectMake((W - w * k) / 2, (H - h * k) / 2, w * k, h * k), image);
  return $.CGBitmapContextCreateImage(c);
}
function save(image, quality, path) {
  var rep = $.NSBitmapImageRep.alloc.initWithCGImage(image);
  return rep.representationUsingTypeProperties(3, $({ NSImageCompressionFactor: quality })).writeToFileAtomically(path, true);
}
