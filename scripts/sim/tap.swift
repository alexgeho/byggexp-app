import Foundation
import CoreGraphics
// usage: tap <origPxX> <origPxY>  (simulator screenshot pixels, 1206x2622)
let ox = 710.0, oy = 124.0, s = 297.0/1206.0
let x = ox + Double(CommandLine.arguments[1])! * s
let y = oy + Double(CommandLine.arguments[2])! * s
let p = CGPoint(x: x, y: y)
for t in [CGEventType.mouseMoved, .leftMouseDown, .leftMouseUp] {
  CGEvent(mouseEventSource: nil, mouseType: t, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap)
  usleep(60000)
}
