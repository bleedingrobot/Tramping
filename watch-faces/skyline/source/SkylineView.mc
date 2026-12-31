import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// The Tararua skyline from the Masterton side, lit for the time of day, with the time and a few numbers.
class SkylineView extends WatchUi.WatchFace {
    private const MIN = 60;
    // Where the asleep picture moves each minute, so that no part of the screen stays lit.
    private const SHIFTS = [[0, 0], [10, 8], [-10, -8], [6, -14], [-6, 14]];

    private var _timeFont as FontResource?;
    private var _thinFont as FontResource?;
    private var _valueFont as FontResource?;
    private var _labelFont as FontResource?;
    private var _dateFont as FontResource?;
    private var _sun as BitmapResource?;
    private var _scene as BitmapResource?;
    private var _sceneId as ResourceId?;
    private var _moon as BitmapResource?;
    private var _moonShape as Number = -1;
    private var _asleep as BitmapResource?;

    function initialize() {
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _timeFont = WatchUi.loadResource(Rez.Fonts.TimeFont) as FontResource;
        _thinFont = WatchUi.loadResource(Rez.Fonts.ThinFont) as FontResource;
        _valueFont = WatchUi.loadResource(Rez.Fonts.ValueFont) as FontResource;
        _labelFont = WatchUi.loadResource(Rez.Fonts.LabelFont) as FontResource;
        _dateFont = WatchUi.loadResource(Rez.Fonts.DateFont) as FontResource;
        _sun = WatchUi.loadResource(Rez.Drawables.Sun) as BitmapResource;
        _asleep = WatchUi.loadResource(Rez.Drawables.Asleep) as BitmapResource;
    }

    function onUpdate(dc as Dc) as Void {
        var mode = System.getDisplayMode();
        dc.clearClip();
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        if (mode == System.DISPLAY_MODE_LOW_POWER) {
            drawAsleep(dc);
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER) {
            drawAwake(dc, Time.now().value());
        }
    }

    private function drawAsleep(dc as Dc) as Void {
        var shift = SHIFTS[System.getClockTime().min % SHIFTS.size()] as Array<Number>;
        dc.drawBitmap(shift[0], Fit.px(207) + shift[1], _asleep as BitmapResource);
        dc.setColor(0xC8C8C8, Graphics.COLOR_TRANSPARENT);
        dc.drawText(Fit.px(233) + shift[0], Fit.px(142) + shift[1], _thinFont as FontResource, Readings.clock(), Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        var place = Readings.whereabouts();
        var sun = Sun.times(now, place[0], place[1]);
        dc.drawBitmap(0, 0, scene(now, sun));

        var day = sun != null && now >= sun[0] && now < sun[1];
        if (sun != null && day) {
            drawOnArc(dc, _sun as BitmapResource, (now - sun[0]).toFloat() / (sun[1] - sun[0]));
        } else if (sun != null) {
            drawMoon(dc, now, sun);
        }

        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        var middle = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        dc.drawText(Fit.px(233), Fit.px(72), _dateFont as FontResource, Readings.date(now), middle);
        dc.drawText(Fit.px(233), Fit.px(142), _timeFont as FontResource, Readings.clock(), middle);

        drawValue(dc, 131, Readings.height(), "height");
        drawValue(dc, 233, Readings.steps(), "steps");
        if (sun == null) {
            drawValue(dc, 335, "--", "to sunset");
        } else if (now < sun[0]) {
            drawValue(dc, 335, Readings.howLong(sun[0] - now), "to sunrise");
        } else if (now < sun[1]) {
            drawValue(dc, 335, Readings.howLong(sun[1] - now), "to sunset");
        } else {
            var next = Sun.times(now + Sun.DAY, place[0], place[1]);
            drawValue(dc, 335, next == null ? "--" : Readings.howLong(next[0] - now), "to sunrise");
        }
        Readings.drawBeatsAndCharge(dc, Fit.px(233), Fit.px(430), _labelFont as FontResource, Graphics.COLOR_WHITE, 0xB4B4B4);
    }

    //! Which picture suits the light.
    private function scene(now as Number, sun as [Number, Number]?) as BitmapResource {
        var id = Rez.Drawables.Day;
        if (sun != null) {
            var up = now - sun[0];
            var left = sun[1] - now;
            if (up < -80 * MIN || left < -75 * MIN) {
                id = Rez.Drawables.Night;
            } else if (up < -25 * MIN) {
                id = Rez.Drawables.FirstLight;
            } else if (up < 40 * MIN) {
                id = Rez.Drawables.Sunrise;
            } else if (left < -20 * MIN) {
                id = Rez.Drawables.Nightfall;
            } else if (left < 35 * MIN) {
                id = Rez.Drawables.Sunset;
            } else if (left < 120 * MIN) {
                id = Rez.Drawables.Golden;
            } else if (up < 120 * MIN) {
                id = Rez.Drawables.Morning;
            }
        }
        if (_scene == null || _sceneId != id) {
            _scene = null; // let go of the old picture before loading the next
            _scene = WatchUi.loadResource(id) as BitmapResource;
            _sceneId = id;
        }
        return _scene as BitmapResource;
    }

    //! The sun and moon follow the dotted path painted by scripts/watch_faces/bake.py. Part 0 is its left end and 1 its right.
    private function drawOnArc(dc as Dc, light as BitmapResource, part as Float) as Void {
        var a = Math.PI * (1 - part);
        var x = Fit.size() * (233 + 200 * Math.cos(a));
        var y = Fit.size() * (218 - 188 * Math.sin(a));
        dc.drawBitmap(Math.round(x).toNumber() - light.getWidth() / 2, Math.round(y).toNumber() - light.getHeight() / 2, light);
    }

    private function drawMoon(dc as Dc, now as Number, sun as [Number, Number]) as Void {
        var part = Sun.moonPart(now, sun);
        if (part == null) {
            return;
        }
        var shape = Sun.moonShape(now);
        if (_moon == null || _moonShape != shape) {
            var shapes = [Rez.Drawables.Moon1, Rez.Drawables.Moon2, Rez.Drawables.Moon3, Rez.Drawables.Moon4,
                Rez.Drawables.Moon5, Rez.Drawables.Moon6, Rez.Drawables.Moon7];
            _moon = WatchUi.loadResource(shapes[shape - 1]) as BitmapResource;
            _moonShape = shape;
        }
        drawOnArc(dc, _moon as BitmapResource, part);
    }

    private function drawValue(dc as Dc, x as Number, value as String, label as String) as Void {
        var middle = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(Fit.px(x), Fit.px(366), _valueFont as FontResource, value, middle);
        dc.setColor(0xB4B4B4, Graphics.COLOR_TRANSPARENT);
        dc.drawText(Fit.px(x), Fit.px(393), _labelFont as FontResource, label, middle);
    }
}
