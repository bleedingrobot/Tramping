import Toybox.Application;
import Toybox.Communications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.PersistedContent;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Lists the routes sent from the site and saves the chosen one with the watch's own courses.
// The watch is linked once: it shows a code, and the person types it into the site.
const SERVER = "https://iiyvjiorwfsroejrevdr.supabase.co/functions/v1/watch";
const KEY = "key";
const LOOK_EVERY = 5000; // ms between checks while a code is showing

//! Asks the server for something as this watch.
function ask(params as Dictionary<Object, Object>, type as Communications.HttpResponseContentType,
        done as Method(code as Number, data as Dictionary or String or PersistedContent.Iterator or Null) as Void) as Void {
    var key = Application.Storage.getValue(KEY);
    Communications.makeWebRequest(SERVER, params, {
        :method => Communications.HTTP_REQUEST_METHOD_GET,
        :headers => key instanceof String ? { "X-Watch-Key" => key } : {},
        :responseType => type
    }, done);
}

//! What to say when an answer is not 200.
function trouble(code as Number) as String {
    if (!System.getDeviceSettings().phoneConnected) {
        return "No phone nearby.\nOpen Garmin Connect\nand press START.\n\nRoutes you already\nhave are in Courses";
    }
    if (code == Communications.STORAGE_FULL) {
        return "The watch is full.\nDelete a course\nand try again";
    }
    return "It didn't work.\nCode " + code + "\n\nSTART to try again";
}

class RouteApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        var view = new HomeView();
        return [view, new StartDelegate(view)];
    }
}

//! A page of words that does something when START is pressed.
class WordsView extends WatchUi.View {
    private var _words as String;

    function initialize(words as String) {
        View.initialize();
        _words = words;
    }

    function onUpdate(dc as Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        var fonts = [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<Graphics.FontDefinition>;
        var size = 0;
        while (size < fonts.size() - 1 && !fits(dc, fonts[size])) {
            size++;
        }
        dc.drawText(dc.getWidth() / 2, dc.getHeight() / 2, fonts[size], _words,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    //! Whether every line is inside the screen, which is narrower at the top and bottom when it is round.
    private function fits(dc as Dc, font as Graphics.FontDefinition) as Boolean {
        var radius = dc.getWidth() / 2, high = dc.getFontHeight(font);
        var square = System.getDeviceSettings().screenShape == System.SCREEN_SHAPE_RECTANGLE;
        var top = -dc.getTextDimensions(_words, font)[1] / 2; // from the middle of the screen
        var rest = _words as String?;
        while (rest != null) {
            var end = rest.find("\n");
            var line = (end == null ? rest : rest.substring(0, end)) as String;
            var off = top.abs() > (top + high).abs() ? top.abs() : (top + high).abs(); // the edge of the line furthest from the middle
            if (off > dc.getHeight() / 2) {
                return false;
            }
            var room = square ? radius : (off < radius ? Math.sqrt(radius * radius - off * off) : 0);
            if (line.length() > 0 && dc.getTextWidthInPixels(line, font) / 2 > room) {
                return false;
            }
            rest = end == null ? null : rest.substring(end + 1, rest.length());
            top += high;
        }
        return true;
    }

    function say(words as String) as Void {
        _words = words;
        WatchUi.requestUpdate();
    }

    function onStart() as Void {
    }
}

class StartDelegate extends WatchUi.BehaviorDelegate {
    private var _view as WordsView;

    function initialize(view as WordsView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    function onSelect() as Boolean {
        _view.onStart();
        return true;
    }
}

//! Links the watch if it needs it, then shows the list of routes.
class HomeView extends WordsView {
    private var _busy as Boolean = false;
    private var _code as String?;
    private var _timer as Timer.Timer = new Timer.Timer();

    function initialize() {
        WordsView.initialize("Looking for\nyour routes...");
    }

    function onShow() as Void {
        look();
    }

    function onHide() as Void {
        _timer.stop();
    }

    function onStart() as Void {
        if (_code == null && !_busy) {
            say("Looking for\nyour routes...");
            look();
        }
    }

    function look() as Void {
        if (_busy) {
            return;
        }
        _busy = true;
        if (Application.Storage.getValue(KEY) == null) {
            ask({ "do" => "new" }, Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON, method(:onCode));
        } else {
            ask({ "do" => "list" }, Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON, method(:onList));
        }
    }

    function onCode(code as Number, data as Dictionary or String or PersistedContent.Iterator or Null) as Void {
        _busy = false;
        if (code != 200 || !(data instanceof Dictionary)) {
            say(trouble(code));
            return;
        }
        var letters = data["code"] as String;
        Application.Storage.setValue(KEY, data["key"] as String);
        _code = letters;
        say("On the site, open\na plan and choose\nSend to your watch.\nType this code:\n\n" + letters.substring(0, 3) + " " + letters.substring(3, 6));
        _timer.start(method(:look), LOOK_EVERY, false);
    }

    function onList(code as Number, data as Dictionary or String or PersistedContent.Iterator or Null) as Void {
        _busy = false;
        if (code == 401) { // unlinked on the site, or the code ran out
            Application.Storage.deleteValue(KEY);
            _code = null;
            look();
            return;
        }
        if (code != 200 || !(data instanceof Dictionary)) {
            if (_code != null) { // keep the code on show and try again
                _timer.start(method(:look), LOOK_EVERY, false);
            } else {
                say(trouble(code));
            }
            return;
        }
        if (data["linked"] != true) {
            if (_code == null) { // opened again before the code was used, so it can't be shown any more
                Application.Storage.deleteValue(KEY);
                look();
            } else {
                _timer.start(method(:look), LOOK_EVERY, false);
            }
            return;
        }
        _code = null;
        var routes = data["routes"] as Array<Dictionary>;
        if (routes.size() == 0) {
            say("Linked.\nNo routes yet.\n\nSend one from a plan\non the site, then\npress START");
            return;
        }
        var menu = new WatchUi.Menu2({ :title => "Routes" });
        for (var i = 0; i < routes.size(); i++) {
            var km = routes[i]["km"] as Numeric;
            menu.addItem(new WatchUi.MenuItem(routes[i]["name"] as String, km.format("%.1f") + " km", routes[i]["id"] as String, null));
        }
        WatchUi.switchToView(menu, new RoutesDelegate(), WatchUi.SLIDE_IMMEDIATE);
    }
}

class RoutesDelegate extends WatchUi.Menu2InputDelegate {
    function initialize() {
        Menu2InputDelegate.initialize();
    }

    function onSelect(item as MenuItem) as Void {
        var view = new GetView(item.getId() as String);
        WatchUi.pushView(view, new StartDelegate(view), WatchUi.SLIDE_LEFT);
    }

    function onBack() as Void {
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}

//! Gets one route, then opens it.
class GetView extends WordsView {
    private var _id as String;
    private var _busy as Boolean = false;
    private var _course as PersistedContent.Course?;

    function initialize(id as String) {
        WordsView.initialize("Getting the route...");
        _id = id;
        get();
    }

    function onStart() as Void {
        var course = _course;
        if (course != null) {
            System.exitTo(course.toIntent());
        } else if (!_busy) {
            say("Getting the route...");
            get();
        }
    }

    private function get() as Void {
        _busy = true;
        ask({ "do" => "route", "id" => _id }, Communications.HTTP_RESPONSE_CONTENT_TYPE_FIT, method(:onRoute));
    }

    function onRoute(code as Number, data as Dictionary or String or PersistedContent.Iterator or Null) as Void {
        _busy = false;
        if (code != 200) {
            say(trouble(code));
            return;
        }
        var saved = data instanceof PersistedContent.Iterator ? data.next() : null;
        if (saved instanceof PersistedContent.Course) {
            _course = saved;
            say("Route saved\n\nPress START\nto open it");
        } else {
            say("The watch got the\nfile but found no\nroute in it");
        }
    }
}
