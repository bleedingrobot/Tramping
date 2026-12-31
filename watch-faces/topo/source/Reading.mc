import Toybox.ActivityMonitor;
import Toybox.Complications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

//! One of the two numbers at the bottom that can be changed. The words are worked out here, not taken from Garmin's
//! complications, so that they read the same as on the other faces. Each keeps to its own side of the middle, so nothing
//! has to be measured: the watch's editor draws a changed number before the face does.
class Reading extends WatchUi.Drawable {
    var type as Complications.Type;
    var font as FontType = Graphics.FONT_XTINY;

    private var _onLeft as Boolean;

    function initialize(onLeft as Boolean, what as Complications.Type) {
        Drawable.initialize({ :identifier => onLeft ? "left" : "right", :locX => Fit.px(onLeft ? 226 : 240) });
        _onLeft = onLeft;
        type = what;
    }

    function words() as String {
        switch (type) {
            case Complications.COMPLICATION_TYPE_STEPS:
                return Readings.steps() + " steps";
            case Complications.COMPLICATION_TYPE_CALORIES:
                return Readings.count(ActivityMonitor.getInfo().calories) + " kcal";
            case Complications.COMPLICATION_TYPE_FLOORS_CLIMBED:
                return Readings.count(ActivityMonitor.getInfo().floorsClimbed) + " floors";
            case Complications.COMPLICATION_TYPE_SUNSET:
                return Sun.left(Time.now().value());
            default:
                return Readings.height();
        }
    }

    function draw(dc as Dc) as Void {
        dc.setColor(0xD6D6CC, Graphics.COLOR_TRANSPARENT);
        dc.drawText(locX, locY, font, words(), (_onLeft ? Graphics.TEXT_JUSTIFY_RIGHT : Graphics.TEXT_JUSTIFY_LEFT) | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    function box() as Graphics.BoundingBox {
        var box = new Graphics.BoundingBox();
        box.addRectangle(Fit.px(_onLeft ? 98 : 236), locY.toNumber() - Fit.px(16), Fit.px(132), Fit.px(32));
        return box;
    }
}
