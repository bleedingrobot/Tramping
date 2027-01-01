import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class SpellApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new PaintedView(214, 266, 289, 0xFFF8E8)];
    }
}
