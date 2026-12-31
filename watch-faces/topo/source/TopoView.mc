import Toybox.Application;
import Toybox.Application.WatchFaceConfig;
import Toybox.Complications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// A map of the tops around a hut, pale by day and dark by night, with hands or digital time.
class TopoView extends WatchUi.WatchFace {
    private const SHIFTS = [[0, 0], [10, 8], [-10, -8], [6, -14], [-6, 14]];
    private const MIDDLE = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;

    var left as Reading;
    var right as Reading;
    var lifted as Reading?; // the number that the watch's editor is drawing for itself

    private var _middle as Number = Fit.px(233);
    private var _hut as Number = 0;
    private var _hands as Boolean = false;
    private var _accent as Number = 0xF37021;
    private var _map as BitmapResource?;
    private var _mapId as ResourceId?;
    private var _timeFont as FontResource?;
    private var _thinFont as FontResource?;
    private var _labelFont as FontResource?;
    private var _dateFont as FontResource?;

    function initialize() {
        WatchFace.initialize();
        left = new Reading(true, Complications.COMPLICATION_TYPE_ALTITUDE);
        right = new Reading(false, Complications.COMPLICATION_TYPE_STEPS);
        useSettings(WatchFaceConfig.getSettings(null));
    }

    function onLayout(dc as Dc) as Void {
        _timeFont = WatchUi.loadResource(Rez.Fonts.TimeFont) as FontResource;
        _thinFont = WatchUi.loadResource(Rez.Fonts.ThinFont) as FontResource;
        _labelFont = WatchUi.loadResource(Rez.Fonts.LabelFont) as FontResource;
        _dateFont = WatchUi.loadResource(Rez.Fonts.DateFont) as FontResource;
        placeReadings();
    }

    //! Takes on what was picked in the watch's editor. Anything not picked stays as it was.
    function useSettings(settings as WatchFaceConfig.Settings?) as Void {
        if (settings == null) {
            return;
        }
        var style = settings.styleId;
        if (style != null && style >= 1 && style <= 12) {
            _hut = (style - 1) / 2; // the order of the styles in resources.xml
            _hands = style % 2 == 0;
        }
        var accent = settings.accentColor;
        if (accent != null && accent.color != null) {
            _accent = accent.color as Number;
        }
        var picked = settings.complicationSettings;
        if (picked != null) {
            for (var i = 0; i < picked.size(); i++) {
                var id = picked[i].complicationId;
                if (id != null) {
                    var reading = picked[i].uniqueIdentifier == 2 ? right : left;
                    reading.type = id.getType();
                }
            }
        }
        placeReadings();
        WatchUi.requestUpdate();
    }

    private function placeReadings() as Void {
        var font = _hands ? _dateFont : _labelFont;
        if (font == null) {
            return; // not laid out yet
        }
        left.font = font;
        right.font = font;
        var y = Fit.px(_hands ? 358 : 405);
        left.setLocation(left.locX, y);
        right.setLocation(right.locX, y);
    }

    function onUpdate(dc as Dc) as Void {
        var mode = System.getDisplayMode();
        dc.clearClip();
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        dc.setAntiAlias(true);
        if (mode == System.DISPLAY_MODE_LOW_POWER) {
            drawAsleep(dc);
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER) {
            drawAwake(dc, Time.now().value());
        }
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        dc.drawBitmap(0, 0, map(now));
        Readings.paint(dc, _accent);
        dc.fillRectangle(Fit.px(43), Fit.px(299), Fit.px(380), 3);
        Readings.paint(dc, Graphics.COLOR_WHITE);
        if (_hands) {
            dc.drawText(_middle, Fit.px(326), _dateFont as FontResource, Readings.date(now), MIDDLE);
            drawReadings(dc);
            drawBeats(dc, 160, 382, 186, 391, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
            drawCharge(dc, 228, 385, 262, 391, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
            drawHands(dc);
        } else {
            dc.drawText(_middle, Fit.px(337), _timeFont as FontResource, Readings.clock(), MIDDLE);
            Readings.paint(dc, _accent);
            dc.drawText(_middle, Fit.px(380), _dateFont as FontResource, Readings.date(now), MIDDLE);
            drawReadings(dc);
            drawBeats(dc, 103, 318, 112, 353, MIDDLE);
            drawCharge(dc, 341, 320, 354, 353, MIDDLE);
        }
    }

    private function drawReadings(dc as Dc) as Void {
        if (left != lifted) {
            left.draw(dc);
        }
        if (right != lifted) {
            right.draw(dc);
        }
    }

    private function drawBeats(dc as Dc, x as Number, y as Number, wordsX as Number, wordsY as Number, how as Number) as Void {
        Readings.drawHeart(dc, Fit.px(x), Fit.px(y));
        Readings.paint(dc, Graphics.COLOR_WHITE);
        dc.drawText(Fit.px(wordsX), Fit.px(wordsY), _dateFont as FontResource, Readings.heartRate(), how);
    }

    private function drawCharge(dc as Dc, x as Number, y as Number, wordsX as Number, wordsY as Number, how as Number) as Void {
        Readings.drawBattery(dc, Fit.px(x), Fit.px(y));
        Readings.paint(dc, Graphics.COLOR_WHITE);
        dc.drawText(Fit.px(wordsX), Fit.px(wordsY), _dateFont as FontResource, Readings.battery(), how);
    }

    //! Pale from sunrise to sunset, dark for the rest. If the sun can't be worked out, it goes by the clock.
    private function map(now as Number) as BitmapResource {
        var place = Readings.whereabouts();
        var sun = Sun.times(now, place[0], place[1]);
        var hour = System.getClockTime().hour;
        var day = sun == null ? hour >= 7 && hour < 19 : now >= sun[0] && now < sun[1];
        var maps = day
            ? [Rez.Drawables.PowellDay, Rez.Drawables.JumboDay, Rez.Drawables.KimeDay, Rez.Drawables.MaungahukaDay, Rez.Drawables.AreteDay, Rez.Drawables.TeMatawaiDay]
            : [Rez.Drawables.PowellNight, Rez.Drawables.JumboNight, Rez.Drawables.KimeNight, Rez.Drawables.MaungahukaNight, Rez.Drawables.AreteNight, Rez.Drawables.TeMatawaiNight];
        var id = maps[_hut];
        if (_map == null || _mapId != id) {
            _map = null; // let go of the old map before loading the next
            _map = WatchUi.loadResource(id) as BitmapResource;
            _mapId = id;
        }
        return _map as BitmapResource;
    }

    //! A hand's outline, fitted to the screen, turned by an angle and moved across and down.
    private function turned(shape as Array<[Numeric, Numeric]>, angle as Double, x as Number, y as Number) as Array<Graphics.Point2D> {
        var s = Math.sin(angle) * Fit.size();
        var c = Math.cos(angle) * Fit.size();
        var out = [] as Array<Graphics.Point2D>;
        for (var i = 0; i < shape.size(); i++) {
            var p = shape[i];
            out.add([x + p[0] * c + p[1] * s, y + p[0] * s - p[1] * c]);
        }
        return out;
    }

    private function hourShape() as Array<[Numeric, Numeric]> {
        return [[-7, -24], [7, -24], [10, 84], [0, 122], [-10, 84]];
    }

    private function minuteShape() as Array<[Numeric, Numeric]> {
        return [[-5, -28], [5, -28], [6.5, 150], [0, 194], [-6.5, 150]];
    }

    private function angles() as [Double, Double] {
        var t = System.getClockTime();
        return [Math.PI * (t.hour % 12 * 60 + t.min) / 360.0d, Math.PI * t.min / 30.0d];
    }

    private function drawHands(dc as Dc) as Void {
        var turn = angles();
        var shapes = [hourShape(), minuteShape()];
        if (dc has :setFill) { // a soft shadow, where the watch can draw one
            dc.setFill(Graphics.createColor(100, 0, 0, 0));
            for (var i = 0; i < 2; i++) {
                dc.fillPolygon(turned(shapes[i], turn[i], _middle + 4, _middle + 6));
            }
        }
        for (var i = 0; i < 2; i++) {
            var hand = turned(shapes[i], turn[i], _middle, _middle);
            Readings.paint(dc, _accent);
            dc.fillPolygon(hand);
            Readings.paint(dc, 0x3C1606);
            dc.setPenWidth(2);
            outline(dc, hand);
            var stripe = turned(i == 0 ? [[0, 30], [0, 82]] : [[0, 40], [0, 146]], turn[i], _middle, _middle);
            Readings.paint(dc, 0xFFF0DC);
            dc.setPenWidth(3);
            dc.drawLine(stripe[0][0], stripe[0][1], stripe[1][0], stripe[1][1]);
        }
        Readings.paint(dc, _accent);
        dc.fillCircle(_middle, _middle, Fit.px(13));
        Readings.paint(dc, 0x1A1E1C);
        dc.fillCircle(_middle, _middle, Fit.px(10));
    }

    private function outline(dc as Dc, points as Array<Graphics.Point2D>) as Void {
        for (var i = 0; i < points.size(); i++) {
            var a = points[i];
            var b = points[(i + 1) % points.size()];
            dc.drawLine(a[0], a[1], b[0], b[1]);
        }
    }

    //! Wrist down: black but for the time and the hut's name, moved a little each minute to look after the screen.
    private function drawAsleep(dc as Dc) as Void {
        var shift = SHIFTS[System.getClockTime().min % SHIFTS.size()] as Array<Number>;
        var x = _middle + shift[0];
        var y = _middle + shift[1];
        if (_hands) {
            var turn = angles();
            Readings.paint(dc, _accent);
            dc.setPenWidth(2);
            outline(dc, turned(hourShape(), turn[0], x, y));
            outline(dc, turned(minuteShape(), turn[1], x, y));
        } else {
            Readings.paint(dc, 0xC8C8C8);
            dc.drawText(x, y - Fit.px(20), _thinFont as FontResource, Readings.clock(), MIDDLE);
        }
        var names = [Rez.Strings.Powell, Rez.Strings.Jumbo, Rez.Strings.Kime, Rez.Strings.Maungahuka, Rez.Strings.Arete, Rez.Strings.TeMatawai];
        Readings.paint(dc, 0x9C5A34);
        dc.drawText(x, y + Fit.px(_hands ? 150 : 60), _dateFont as FontResource, WatchUi.loadResource(names[_hut]) as String, MIDDLE);
    }
}
