import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class WormholeApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new PaintedView(361, 407, 430, 0xFFF6EC)];
    }
}
