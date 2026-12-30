import Toybox.Application;
import Toybox.Application.WatchFaceConfig;
import Toybox.Lang;
import Toybox.WatchUi;

class TopoApp extends Application.AppBase {
    private var _editing as Boolean = false;

    function initialize() {
        AppBase.initialize();
    }

    function onStart(state as Dictionary?) as Void {
        _editing = state != null && state[:launchedFromWatchFaceSettingsEditor] == true;
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        var view = new TopoView();
        return _editing ? [view, new TopoEditor(view)] : [view];
    }
}

//! Answers the watch's own editor, which opens when the face is held.
class TopoEditor extends WatchUi.WatchFaceDelegate {
    private var _view as TopoView;

    function initialize(view as TopoView) {
        WatchFaceDelegate.initialize();
        _view = view;
    }

    function onWatchFaceConfigEdited(options as { :configId as WatchFaceConfig.Id, :type as WatchFaceConfigType?, :committed as Boolean }) as Void {
        if (options[:type] != WatchUi.WATCH_FACE_CONFIG_TYPE_COMPLICATION || options[:committed] == true) {
            _view.lifted = null;
        }
        var id = options[:configId] as WatchFaceConfig.Id?;
        if (id != null) {
            _view.useSettings(WatchFaceConfig.getSettings(id));
        }
    }

    function getComplicationDrawable(which as WatchFaceConfig.ComplicationRef) as Drawable or ComplicationDrawableRef or Null {
        var reading = which.uniqueIdentifier == 2 ? _view.right : _view.left;
        _view.lifted = reading;
        WatchUi.requestUpdate();
        return new WatchUi.ComplicationDrawableRef({ :drawable => reading, :boundingBox => reading.box() });
    }

    function onTap(tap as ClickEvent) as Boolean {
        var at = tap.getCoordinates();
        if (at[1] < Fit.px(300)) {
            return false;
        }
        setSelectedComplication(at[0] < Fit.px(233) ? 1 : 2);
        return true;
    }
}
