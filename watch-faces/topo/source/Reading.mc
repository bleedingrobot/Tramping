import Toybox.ActivityMonitor;
import Toybox.Complications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

//! One of the two numbers at the bottom that can be changed. The words are worked out here, not taken from Garmin's
//! complications, so that they read the same as on the other faces.
class Reading extends WatchUi.Drawable {
    var type as Complications.Type;
    var font as FontType = Graphics.FONT_XTINY;

    function initialize(name as String, what as Complications.Type) {
        Drawable.initialize({ :identifier => name });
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
        dc.drawText(locX, locY, font, words(), Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    function box() as Graphics.BoundingBox {
        var box = new Graphics.BoundingBox();
        box.addRectangle(locX.toNumber() - 6, locY.toNumber() - 16, width.toNumber() + 12, 32);
        return box;
    }
}
