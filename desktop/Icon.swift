// 暮色、晚车与河面。所有坐标按 1024 方格的左上角计算，小尺寸减少车窗和水纹。
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

func ink(_ hex: Int, _ alpha: CGFloat = 1) -> CGColor {
    CGColor(
        red: CGFloat(hex >> 16) / 255, green: CGFloat((hex >> 8) & 255) / 255,
        blue: CGFloat(hex & 255) / 255, alpha: alpha)
}
func draw(_ pixels: Int) -> CGImage {
    let rgb = CGColorSpaceCreateDeviceRGB()
    let g = CGContext(
        data: nil, width: pixels, height: pixels, bitsPerComponent: 8, bytesPerRow: pixels * 4,
        space: rgb, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    let unit = CGFloat(pixels) / 1024
    let small = pixels < 64
    g.translateBy(x: 0, y: CGFloat(pixels))
    g.scaleBy(x: unit, y: -unit)
    func rect(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ c: CGColor, _ r: CGFloat = 0) {
        g.setFillColor(c)
        g.addPath(
            CGPath(
                roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerWidth: r, cornerHeight: r,
                transform: nil))
        g.fillPath()
    }
    func arc(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ c: CGColor) {
        g.setFillColor(c)
        g.fillEllipse(in: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r))
    }
    let plate = CGPath(
        roundedRect: CGRect(x: 100, y: 100, width: 824, height: 824),
        cornerWidth: 192, cornerHeight: 192, transform: nil)
    g.saveGState()
    g.setShadow(offset: CGSize(width: 0, height: -9 * unit), blur: 22 * unit, color: ink(0x170f3b, 0.45))
    g.addPath(plate)
    g.fillPath()
    g.restoreGState()
    g.addPath(plate)
    g.clip()
    let sky = CGGradient(
        colorsSpace: rgb,
        colors: [
            ink(0x372571), ink(0x9b598d), ink(0xf58083),
            ink(0xffcc8c), ink(0xcd6c94), ink(0x674388), ink(0x211c53),
        ] as CFArray,
        locations: [0, 0.14, 0.3, 0.49, 0.63, 0.78, 1])!
    g.drawLinearGradient(sky, start: CGPoint(x: 0, y: 100), end: CGPoint(x: 0, y: 924), options: [])
    let glow = CGGradient(
        colorsSpace: rgb, colors: [ink(0xffed9d, 0.97), ink(0xffad5e, 0)] as CFArray, locations: [0, 1])!
    let sun = CGPoint(x: 551, y: 406)
    g.drawRadialGradient(glow, startCenter: sun, startRadius: 96, endCenter: sun, endRadius: 387, options: [])
    arc(sun.x, sun.y, 154, ink(0xfff9d0))
    if !small {
        for (x, y, w) in [(171, 306, 246), (270, 284, 85), (631, 361, 259), (776, 338, 165), (698, 376, 67)] {
            rect(CGFloat(x), CGFloat(y), CGFloat(w), 7, ink(0xffdfae, 0.56), 3)
        }
        for (x, y, r) in [(245, 240, 5), (362, 186, 8), (775, 274, 6), (704, 161, 5), (186, 373, 3)] {
            let x = CGFloat(x)
            let y = CGFloat(y)
            let r = CGFloat(r)
            rect(x - r * 2.5, y - r * 0.4, r * 5, r * 0.8, ink(0xffefbe), r * 0.4)
            rect(x - r * 0.4, y - r * 2.5, r * 0.8, r * 5, ink(0xfffff7), r * 0.4)
        }
    }
    for (x, y, w, h) in [
        (434, 652, 220, 22), (495, 704, 141, 18), (445, 754, 210, 14), (490, 798, 93, 10), (511, 851, 74, 7),
    ] {
        rect(CGFloat(x), CGFloat(y), CGFloat(w), CGFloat(h), ink(0xffce93, 0.86), CGFloat(h) / 2)
    }
    let navy = ink(0x292053)
    rect(68, 553, 904, 57, navy)
    for x: CGFloat in [179, 747] {
        rect(x, 581, 109, 58, navy, 14)
        rect(x + 24, 624, 61, 116, navy)
        rect(x - 37, 728, 181, 22, navy, 11)
        if !small {
            rect(x - 14, 775, 102, 8, ink(0x32225b, 0.63), 4)
            rect(x + 41, 799, 86, 7, ink(0x32225b, 0.63), 3)
        }
    }
    let car = ink(0x3b245d)
    for i in 0..<2 {
        let x = CGFloat(138 + i * 378)
        rect(x, 430, 366, 110, car, 32)
        rect(x + 48, 416, 170, 26, car, 10)
        let count = small ? 3 : 6
        for j in 0..<count {
            let step = 312 / CGFloat(count)
            rect(x + 32 + step * CGFloat(j), 455, step - (small ? 30 : 13), small ? 58 : 43, ink(0xffdf98), 6)
        }
        if !small { rect(x + 4, 511, 358, 9, ink(0xfb726f), 4) }
    }
    rect(120, 527, 784, 36, car, 16)
    #if KEYAKI
    // 斜从左侧探入的榉树枝。保持太阳、车厢和倒影在小图标上仍可辨认。
    let trunk = ink(0x231c46)
    g.setStrokeColor(trunk)
    g.setLineCap(.round)
    for (x, y, u, v, width) in [
        (122, 368, 176, 240, 49), (176, 240, 312, 142, 38), (128, 335, 302, 282, 23),
        (204, 311, 253, 233, 17), (300, 150, 415, 176, 24)
    ] {
        g.setLineWidth(CGFloat(width))
        g.move(to: CGPoint(x: x, y: y))
        g.addLine(to: CGPoint(x: u, y: v))
        g.strokePath()
    }
    for (x, y, r) in [(126, 204, 109), (186, 154, 95), (308, 114, 114), (405, 130, 62),
                      (480, 110, 59), (262, 258, 48), (317, 266, 33), (343, 289, 21)] {
        arc(CGFloat(x), CGFloat(y), CGFloat(r), trunk)
    }
    if !small {
        for (x, y, r) in [(337, 229, 9), (376, 208, 15), (355, 313, 7), (493, 177, 10),
                          (416, 196, 9), (265, 315, 6), (184, 327, 16), (226, 345, 8)] {
            arc(CGFloat(x), CGFloat(y), CGFloat(r), ink(0x50295b))
        }
    }
    #endif
    g.addPath(plate)
    g.setStrokeColor(ink(0xffefdb, 0.28))
    g.setLineWidth(6)
    g.strokePath()
    return g.makeImage()!
}
let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let name = "icon_\(size)x\(size)" + (scale == 1 ? "" : "@2x") + ".png"
        let file = folder.appendingPathComponent(name)
        let dest = CGImageDestinationCreateWithURL(file as CFURL, UTType.png.identifier as CFString, 1, nil)!
        CGImageDestinationAddImage(dest, draw(size * scale), nil)
        precondition(CGImageDestinationFinalize(dest))
    }
}
