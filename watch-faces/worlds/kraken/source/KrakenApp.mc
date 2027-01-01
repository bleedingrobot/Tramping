import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class KrakenApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new PaintedView(355, 409, 432, 0xFFF4E4)];
    }
}
