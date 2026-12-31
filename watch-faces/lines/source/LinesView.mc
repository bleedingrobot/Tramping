import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// The ridges of the Tararuas from above as thin glowing lines, in colours that follow the sun.
class LinesView extends WatchUi.WatchFace {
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

    function initialize() {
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
            dc.drawText(_middle + shift[0], Fit.px(345) + shift[1], _thinFont as FontResource, Readings.clock(), MIDDLE);
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER) {
            drawAwake(dc, Time.now().value());
        }
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        dc.drawBitmap(0, 0, picture(look(now)));
        Readings.paint(dc, 0xC4C4CA);
        dc.drawText(_middle, Fit.px(398), _dateFont as FontResource, Readings.date(now).toUpper(), MIDDLE);
        Readings.paint(dc, Graphics.COLOR_WHITE);
        dc.drawText(_middle, Fit.px(345), _timeFont as FontResource, Readings.clock(), MIDDLE);
        Readings.drawBeatsAndCharge(dc, _middle, Fit.px(423), _wordsFont as FontResource, 0xDCDCE2, 0xDCDCE2);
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
