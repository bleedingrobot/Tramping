import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class StampsApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new StampsView([Rez.Drawables.Hut0, Rez.Drawables.Hut1, Rez.Drawables.Hut2, Rez.Drawables.Hut3, Rez.Drawables.Hut4,
            Rez.Drawables.Hut5, Rez.Drawables.Hut6, Rez.Drawables.Hut7, Rez.Drawables.Hut8, Rez.Drawables.Hut9])];
    }
}
