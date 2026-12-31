import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

// The vívoactive 5 has no setting for the height's units and always says feet, so there the height follows the distance
// units. monkey.jungle picks which of these two each watch gets.
(:heightSetting) const HEIGHT_LIKE_DISTANCE = false;
(:noHeightSetting) const HEIGHT_LIKE_DISTANCE = true;

class SkylineApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
        Readings.heightLikeDistance = HEIGHT_LIKE_DISTANCE;
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new SkylineView()];
    }
}
