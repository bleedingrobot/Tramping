import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;

// Hands for the faces that have them. A hand is a shape of points, across and up from the middle of the dial.
module Hands {
    //! Where the hour and minute hands point now, in radians from the top.
    function angles() as [Double, Double] {
        var t = System.getClockTime();
        return [Math.PI * (t.hour % 12 * 60 + t.min) / 360.0d, Math.PI * t.min / 30.0d];
    }

    //! A hand's outline, fitted to the screen, turned by an angle and moved across and down.
    function turned(shape as Array<[Numeric, Numeric]>, angle as Double, x as Number, y as Number) as Array<Graphics.Point2D> {
        var s = Math.sin(angle) * Fit.size();
        var c = Math.cos(angle) * Fit.size();
        var out = [] as Array<Graphics.Point2D>;
        for (var i = 0; i < shape.size(); i++) {
            var p = shape[i];
            out.add([x + p[0] * c + p[1] * s, y + p[0] * s - p[1] * c]);
        }
        return out;
    }

    function outline(dc as Dc, points as Array<Graphics.Point2D>) as Void {
        for (var i = 0; i < points.size(); i++) {
            var a = points[i];
            var b = points[(i + 1) % points.size()];
            dc.drawLine(a[0], a[1], b[0], b[1]);
        }
    }

    //! Soft shadows, where the watch can draw them.
    function shadow(dc as Dc, points as Array<Graphics.Point2D>) as Void {
        if (dc has :setFill) {
            dc.setFill(Graphics.createColor(100, 0, 0, 0));
            dc.fillPolygon(points);
        }
    }
}
