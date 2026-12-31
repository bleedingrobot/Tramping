import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// A face that is one picture for each part of the day, with the time, date and readings below. Each face that uses it
// has pictures called Dawn, Day, Dusk, Night and Asleep, and says how far down its words go.
class PaintedView extends WatchUi.WatchFace {
    private const MIN = 60;
    private const MIDDLE = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
    // Where everything moves each minute with the wrist down, so that no part of the screen stays lit.
    private const SHIFTS = [[0, 0], [8, 6], [-8, -6], [5, -10], [-5, 10]];

    private var _middle as Number = Fit.px(233);
    private var _timeFont as FontResource?;
    private var _thinFont as FontResource?;
    private var _dateFont as FontResource?;
    private var _wordsFont as FontResource?;
    private var _picture as BitmapResource?;
    private var _pictureId as ResourceId?;

    private var _timeY as Number;
    private var _dateY as Number;
    private var _wordsY as Number;
    private var _ink as Number;

    function initialize(timeY as Number, dateY as Number, wordsY as Number, ink as Number) {
        _timeY = Fit.px(timeY);
        _dateY = Fit.px(dateY);
        _wordsY = Fit.px(wordsY);
        _ink = ink;
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _timeFont = WatchUi.loadResource(Rez.Fonts.TimeFont) as FontResource;
        _thinFont = WatchUi.loadResource(Rez.Fonts.ThinFont) as FontResource;
        _dateFont = WatchUi.loadResource(Rez.Fonts.DateFont) as FontResource;
        _wordsFont = WatchUi.loadResource(Rez.Fonts.WordsFont) as FontResource;
    }

    function onUpdate(dc as Dc) as Void {
        var mode = System.getDisplayMode();
        dc.clearClip();
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        if (mode == System.DISPLAY_MODE_LOW_POWER) {
            var shift = SHIFTS[System.getClockTime().min % SHIFTS.size()] as Array<Number>;
            dc.drawBitmap(shift[0], shift[1], picture(Rez.Drawables.Asleep));
            Readings.paint(dc, 0xCEC8BE);
            dc.drawText(_middle + shift[0], _timeY + shift[1], _thinFont as FontResource, Readings.clock(), MIDDLE);
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER) {
            drawAwake(dc, Time.now().value());
        }
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        dc.drawBitmap(0, 0, picture(look(now)));
        Readings.paint(dc, _ink);
        dc.drawText(_middle, _dateY, _dateFont as FontResource, Readings.date(now).toUpper(), MIDDLE);
        dc.drawText(_middle, _timeY, _timeFont as FontResource, Readings.clock(), MIDDLE);
        Readings.drawBeatsAndCharge(dc, _middle, _wordsY, _wordsFont as FontResource, _ink, _ink);
    }

    //! Which picture suits the light. If the sun can't be worked out, it goes by the clock.
    private function look(now as Number) as ResourceId {
        var place = Readings.whereabouts();
        var sun = Sun.times(now, place[0], place[1]);
        if (sun == null) {
            var hour = System.getClockTime().hour;
            return hour >= 7 && hour < 19 ? Rez.Drawables.Day : Rez.Drawables.Night;
        }
        var up = now - sun[0];
        var left = sun[1] - now;
        if (up < -40 * MIN || left < -40 * MIN) {
            return Rez.Drawables.Night;
        } else if (up < 90 * MIN) {
            return Rez.Drawables.Dawn;
        }
        return left < 90 * MIN ? Rez.Drawables.Dusk : Rez.Drawables.Day;
    }

    private function picture(id as ResourceId) as BitmapResource {
        if (_picture == null || _pictureId != id) {
            _picture = null; // let go of the old picture before loading the next
            _picture = WatchUi.loadResource(id) as BitmapResource;
            _pictureId = id;
        }
        return _picture as BitmapResource;
    }
}
