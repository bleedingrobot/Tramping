import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// Photos of the Tararuas that change with the sun: blue ridges at dawn and by night, Mitre Peak by day with the time
// standing behind it, and Kāpiti Island at sunset. Photos by Geoff McKay, CC BY 2.0.
class LightView extends WatchUi.WatchFace {
    private const MIN = 60;
    private const CREAM = 0xFFFAF0;
    private const MOONLIT = 0xCED8EA; // the time by night
    private const MIDDLE = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
    private const PEAK = 150; // where the peak picture starts. Keep in step with bake_light.py
    // Where everything moves each minute with the wrist down, so that no part of the screen stays lit.
    private const SHIFTS = [[0, 0], [8, 6], [-8, -6], [5, -10], [-5, 10]];

    private var _middle as Number = Fit.px(233);
    private var _timeFont as FontResource?;
    private var _boldFont as FontResource?;
    private var _thinFont as FontResource?;
    private var _dateFont as FontResource?;
    private var _wordsFont as FontResource?;
    private var _picture as BitmapResource?;
    private var _pictureId as ResourceId?;
    private var _peak as BitmapResource?;

    function initialize() {
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _timeFont = WatchUi.loadResource(Rez.Fonts.TimeFont) as FontResource;
        _boldFont = WatchUi.loadResource(Rez.Fonts.BoldFont) as FontResource;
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
            Readings.paint(dc, 0xD2CABC);
            dc.drawText(_middle + shift[0], Fit.px(300) + shift[1], _thinFont as FontResource, Readings.clock(), MIDDLE);
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER) {
            drawAwake(dc, Time.now().value());
        }
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        var id = light(now);
        dc.drawBitmap(0, 0, picture(id));
        var words = 386; // how far down the date goes
        if (id == Rez.Drawables.Day) {
            drawBehindPeak(dc);
            words = 396;
        } else {
            Readings.paint(dc, id == Rez.Drawables.Night ? MOONLIT : CREAM);
            var y = id == Rez.Drawables.Dusk ? 178 : 118;
            dc.drawText(_middle, Fit.px(y), _timeFont as FontResource, Readings.clock(), MIDDLE);
            if (id == Rez.Drawables.Dusk) {
                words = 366;
            }
        }
        Readings.paint(dc, CREAM);
        dc.drawText(_middle, Fit.px(words), _dateFont as FontResource, Readings.date(now).toUpper(), MIDDLE);
        Readings.drawBeatsAndCharge(dc, _middle, Fit.px(words + 25), _wordsFont as FontResource, CREAM, CREAM);
    }

    //! The hour and the minutes stand on each side of the summit, with their feet behind the ridge.
    private function drawBehindPeak(dc as Dc) as Void {
        var time = Readings.clock();
        var split = time.find(":") as Number;
        var font = _boldFont as FontResource;
        Readings.paint(dc, CREAM);
        dc.drawText(Fit.px(219), Fit.px(134), font, time.substring(0, split) as String, Graphics.TEXT_JUSTIFY_RIGHT | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.drawText(Fit.px(247), Fit.px(134), font, time.substring(split + 1, time.length()) as String, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
        if (_peak == null) {
            _peak = WatchUi.loadResource(Rez.Drawables.Peak) as BitmapResource;
        }
        dc.drawBitmap(0, Fit.px(PEAK), _peak as BitmapResource);
    }

    //! Which photo suits the light. If the sun can't be worked out, it goes by the clock.
    private function light(now as Number) as ResourceId {
        var place = Readings.whereabouts();
        var sun = Sun.times(now, place[0], place[1]);
        if (sun == null) {
            var hour = System.getClockTime().hour;
            return hour >= 7 && hour < 19 ? Rez.Drawables.Day : Rez.Drawables.Night;
        }
        var up = now - sun[0];
        var left = sun[1] - now;
        if (up < -60 * MIN || left < -45 * MIN) {
            return Rez.Drawables.Night;
        } else if (up < 45 * MIN) {
            return Rez.Drawables.Dawn;
        }
        return left < 75 * MIN ? Rez.Drawables.Dusk : Rez.Drawables.Day;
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
