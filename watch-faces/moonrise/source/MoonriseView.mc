import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// A huge moon in the shape it really has, behind the tops. While the moon is up it climbs and sinks across the sky. The
// rest of the time it waits half hidden behind the tops.
class MoonriseView extends WatchUi.WatchFace {
    private const HIGH = [Rez.Drawables.High0, Rez.Drawables.High1, Rez.Drawables.High2, Rez.Drawables.High3, Rez.Drawables.High4, Rez.Drawables.High5,
        Rez.Drawables.High6, Rez.Drawables.High7, Rez.Drawables.High8, Rez.Drawables.High9, Rez.Drawables.High10, Rez.Drawables.High11];
    private const LOW = [Rez.Drawables.Low0, Rez.Drawables.Low1, Rez.Drawables.Low2, Rez.Drawables.Low3, Rez.Drawables.Low4, Rez.Drawables.Low5,
        Rez.Drawables.Low6, Rez.Drawables.Low7, Rez.Drawables.Low8, Rez.Drawables.Low9, Rez.Drawables.Low10, Rez.Drawables.Low11];
    private const MIDDLE = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
    // Where everything moves each minute with the wrist down, so that no part of the screen stays lit.
    private const SHIFTS = [[0, 0], [8, 6], [-8, -6], [5, -10], [-5, 10]];

    private var _middle as Number = Fit.px(233);
    private var _timeFont as FontResource?;
    private var _thinFont as FontResource?;
    private var _dateFont as FontResource?;
    private var _wordsFont as FontResource?;
    private var _sky as BitmapResource?;
    private var _hills as BitmapResource?;
    private var _glow as BitmapResource?;
    private var _asleep as BitmapResource?;
    private var _moon as BitmapResource?;
    private var _moonId as ResourceId?;

    function initialize() {
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _timeFont = WatchUi.loadResource(Rez.Fonts.TimeFont) as FontResource;
        _thinFont = WatchUi.loadResource(Rez.Fonts.ThinFont) as FontResource;
        _dateFont = WatchUi.loadResource(Rez.Fonts.DateFont) as FontResource;
        _wordsFont = WatchUi.loadResource(Rez.Fonts.WordsFont) as FontResource;
        _sky = WatchUi.loadResource(Rez.Drawables.Sky) as BitmapResource;
        _hills = WatchUi.loadResource(Rez.Drawables.Hills) as BitmapResource;
        _glow = WatchUi.loadResource(Rez.Drawables.Glow) as BitmapResource;
        _asleep = WatchUi.loadResource(Rez.Drawables.Asleep) as BitmapResource;
    }

    function onUpdate(dc as Dc) as Void {
        var mode = System.getDisplayMode();
        dc.clearClip();
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        if (mode == System.DISPLAY_MODE_LOW_POWER) {
            var shift = SHIFTS[System.getClockTime().min % SHIFTS.size()] as Array<Number>;
            dc.drawBitmap(shift[0], shift[1], _asleep as BitmapResource);
            Readings.paint(dc, 0xCEC8BE);
            dc.drawText(_middle + shift[0], Fit.px(358) + shift[1], _thinFont as FontResource, Readings.clock(), MIDDLE);
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER) {
            drawAwake(dc, Time.now().value());
        }
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        dc.drawBitmap(0, 0, _sky as BitmapResource);
        drawMoon(dc, now);
        dc.drawBitmap(0, 0, _hills as BitmapResource);
        Readings.paint(dc, 0xAAAAA8);
        dc.drawText(_middle, Fit.px(403), _dateFont as FontResource, Readings.date(now).toUpper(), MIDDLE);
        Readings.paint(dc, 0xF0ECE0);
        dc.drawText(_middle, Fit.px(358), _timeFont as FontResource, Readings.clock(), MIDDLE);
        Readings.drawBeatsAndCharge(dc, _middle, Fit.px(427), _wordsFont as FontResource, 0xAAAAA8, 0xAAAAA8);
    }

    private function drawMoon(dc as Dc, now as Number) as Void {
        var place = Readings.whereabouts();
        var sun = Sun.times(now, place[0], place[1]);
        var part = sun == null ? null : Sun.moonPart(now, sun);
        var shape = Math.round(Sun.moon(now) * HIGH.size()).toNumber() % HIGH.size();
        var x = _middle;
        var y = 215.0;
        var warm = true;
        if (part != null) {
            var climb = Math.sin(Math.PI * part);
            x += Fit.px(70 * (part - 0.5));
            y -= 60 * climb;
            warm = climb < 0.45;
        }
        var id = (warm ? LOW : HIGH)[shape] as ResourceId;
        if (_moon == null || _moonId != id) {
            _moon = null; // let go of the old picture before loading the next
            _moon = WatchUi.loadResource(id) as BitmapResource;
            _moonId = id;
        }
        var moon = _moon as BitmapResource;
        var glow = _glow as BitmapResource;
        if (shape >= 2 && shape <= HIGH.size() - 2) {
            dc.drawBitmap(x - glow.getWidth() / 2, Fit.px(y) - glow.getHeight() / 2, glow);
        }
        dc.drawBitmap(x - moon.getWidth() / 2, Fit.px(y) - moon.getHeight() / 2, moon);
    }
}
