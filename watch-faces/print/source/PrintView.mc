import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// The Tararua ridges as an old travel poster, with mist in the valleys and a hut whose light comes on at dusk.
class PrintView extends WatchUi.WatchFace {
    private const MIN = 60;
    private const CREAM = 0xFFFAEE;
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
    private var _light as BitmapResource?; // the sun or moon
    private var _lightId as ResourceId?;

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
            dc.drawText(_middle + shift[0], Fit.px(368) + shift[1], _thinFont as FontResource, Readings.clock(), MIDDLE);
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER) {
            drawAwake(dc, Time.now().value());
        }
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        var place = Readings.whereabouts();
        var sun = Sun.times(now, place[0], place[1]);
        var id = look(now, sun);
        dc.drawBitmap(0, 0, picture(id));
        // The rising and setting suns are part of their pictures, as they are half behind the tops.
        if (sun != null && id == Rez.Drawables.Day) {
            drawLight(dc, Rez.Drawables.Sun, (now - sun[0]).toFloat() / (sun[1] - sun[0]));
        } else if (sun != null && (id == Rez.Drawables.Night || id == Rez.Drawables.Nightfall)) {
            var part = Sun.moonPart(now, sun);
            if (part != null) {
                var shapes = [Rez.Drawables.Moon1, Rez.Drawables.Moon2, Rez.Drawables.Moon3, Rez.Drawables.Moon4,
                    Rez.Drawables.Moon5, Rez.Drawables.Moon6, Rez.Drawables.Moon7];
                drawLight(dc, shapes[Sun.moonShape(now) - 1], part);
            }
        }
        Readings.paint(dc, CREAM);
        dc.drawText(_middle, Fit.px(368), _timeFont as FontResource, Readings.clock(), MIDDLE);
        dc.drawText(_middle, Fit.px(415), _dateFont as FontResource, Readings.date(now).toUpper(), MIDDLE);
        Readings.drawBeatsAndCharge(dc, _middle, Fit.px(437), _wordsFont as FontResource, CREAM, CREAM);
    }

    //! Which picture suits the light. If the sun can't be worked out, it goes by the clock.
    private function look(now as Number, sun as [Number, Number]?) as ResourceId {
        if (sun == null) {
            var hour = System.getClockTime().hour;
            return hour >= 7 && hour < 19 ? Rez.Drawables.Day : Rez.Drawables.Night;
        }
        var up = now - sun[0];
        var left = sun[1] - now;
        if (up < -70 * MIN || left < -70 * MIN) {
            return Rez.Drawables.Night;
        } else if (up < -25 * MIN || left < -20 * MIN) {
            return Rez.Drawables.Nightfall;
        } else if (up < 50 * MIN) {
            return Rez.Drawables.Dawn;
        }
        return left < 50 * MIN ? Rez.Drawables.Dusk : Rez.Drawables.Day;
    }

    private function picture(id as ResourceId) as BitmapResource {
        if (_picture == null || _pictureId != id) {
            _picture = null; // let go of the old picture before loading the next
            _picture = WatchUi.loadResource(id) as BitmapResource;
            _pictureId = id;
        }
        return _picture as BitmapResource;
    }

    //! The sun and moon cross from left to right in an arc over the tops. Its ends are near the suns in the dawn and dusk
    //! pictures, so that the sun doesn't jump when the picture changes. Part 0 is its left end.
    private function drawLight(dc as Dc, id as ResourceId, part as Float) as Void {
        if (_light == null || _lightId != id) {
            _light = WatchUi.loadResource(id) as BitmapResource;
            _lightId = id;
        }
        var light = _light as BitmapResource;
        var a = Math.PI * (1 - part);
        dc.drawBitmap(Fit.px(222 + 104 * Math.cos(a)) - light.getWidth() / 2, Fit.px(172 - 100 * Math.sin(a)) - light.getHeight() / 2, light);
    }
}
