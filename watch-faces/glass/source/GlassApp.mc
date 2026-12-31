import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class GlassApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new PaintedView(358, 399, 431, 0xFFF6DC)];
    }
}
