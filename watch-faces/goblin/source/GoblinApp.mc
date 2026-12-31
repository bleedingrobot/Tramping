import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class GoblinApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new PaintedView(361, 405, 428, 0xF4F4E4)];
    }
}
