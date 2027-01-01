import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class EyeApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new PaintedView(341, 401, 426, 0xFAECCE)];
    }
}
