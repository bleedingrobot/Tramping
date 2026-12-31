import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class WoodblockApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new PaintedView(357, 408, 430, 0xF6ECD4)];
    }
}
