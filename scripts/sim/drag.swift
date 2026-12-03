import Foundation
import CoreGraphics
// drag x1 y1 x2 y2 (screenshot pixels)
let ox = 710.0, oy = 124.0, s = 297.0/1206.0
let a = CommandLine.arguments.dropFirst().map { Double($0)! }
func pt(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: ox + x*s, y: oy + y*s) }
let p1 = pt(a[0], a[1]), p2 = pt(a[2], a[3])
CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: p1, mouseButton: .left)?.post(tap: .cghidEventTap)
for i in 1...20 { let f = Double(i)/20; let p = CGPoint(x: p1.x+(p2.x-p1.x)*f, y: p1.y+(p2.y-p1.y)*f)
  CGEvent(mouseEventSource: nil, mouseType: .leftMouseDragged, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap); usleep(20000) }
usleep(150000)
CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: p2, mouseButton: .left)?.post(tap: .cghidEventTap)
