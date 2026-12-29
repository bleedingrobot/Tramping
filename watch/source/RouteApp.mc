import Toybox.Application;
import Toybox.Communications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.PersistedContent;
import Toybox.System;
import Toybox.WatchUi;

// A test: fetches one route from the site as a FIT course, which the watch saves with its own courses.
const ROUTE_URL = "https://tramping.vercel.app/watch/test-route.fit";

class RouteApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        var view = new RouteView();
        return [view, new RouteDelegate(view)];
    }
}

class RouteView extends WatchUi.View {
    private var _message as String = "Holdsworth to\nPowell Hut\n\nPress START\nto get the route";
    private var _busy as Boolean = false;
    private var _course as PersistedContent.Course?;

    function initialize() {
        View.initialize();
    }

    function onUpdate(dc as Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        dc.drawText(dc.getWidth() / 2, dc.getHeight() / 2, Graphics.FONT_SMALL, _message,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    private function say(text as String) as Void {
        _message = text;
        WatchUi.requestUpdate();
    }

    //! START gets the route, and once it is here opens it.
    function onStart() as Void {
        var course = _course;
        if (course != null) {
            System.exitTo(course.toIntent());
            return;
        }
        if (_busy) {
            return;
        }
        if (!System.getDeviceSettings().phoneConnected) {
            say("Your phone is\nnot connected.\nOpen Garmin Connect\nand press START");
            return;
        }
        _busy = true;
        say("Getting the route...");
        Communications.makeWebRequest(ROUTE_URL, null, {
            :method => Communications.HTTP_REQUEST_METHOD_GET,
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_FIT
        }, method(:onRoute));
    }

    function onRoute(code as Number, data as Dictionary or String or PersistedContent.Iterator or Null) as Void {
        _busy = false;
        if (code == Communications.STORAGE_FULL) {
            say("The watch is full.\nDelete a course\nand try again");
        } else if (code != 200) {
            say("It didn't work.\nCode " + code + "\n\nSTART to try again");
        } else {
            var saved = data instanceof PersistedContent.Iterator ? data.next() : null;
            if (saved instanceof PersistedContent.Course) {
                _course = saved;
                say("Route saved\n\nPress START\nto open it");
            } else {
                say("The watch got the\nfile but found no\nroute in it");
            }
        }
    }
}

class RouteDelegate extends WatchUi.BehaviorDelegate {
    private var _view as RouteView;

    function initialize(view as RouteView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    function onSelect() as Boolean {
        _view.onStart();
        return true;
    }
}
