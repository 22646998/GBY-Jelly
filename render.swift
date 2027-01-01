import AppKit
let input = URL(fileURLWithPath:CommandLine.arguments[1])
guard let image = NSImage(contentsOf:input),
      let bitmap = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:128,pixelsHigh:128,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)
else { fatalError("Missing SVG") }
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:bitmap)
image.draw(in:NSRect(x:0,y:0,width:128,height:128))
NSGraphicsContext.restoreGraphicsState()
try bitmap.representation(using:.png,properties:[:])!.write(to:input.deletingPathExtension().appendingPathExtension("png"))
