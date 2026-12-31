import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

//! Which stars to draw: each number is the dimmest brightness that is drawn.
enum Showing {
    ALL = 0,
    BRIGHTER = 1,
    FAINT = 2
}

// The real stars turning around the south celestial pole, above the hills due south of Dundas. Each has a trail of the
// last 80 minutes. They are where they are in the sky now, by day too.
class StarsView extends WatchUi.WatchFace {
    private const MIN = 60;
    private const TRAIL = 20; // degrees; the sky turns 15 in an hour
    private const POLE_X = 233; // where the sky turns, and how far apart a degree is, as in scripts/watch_faces/bake_stars.py
    private const POLE_Y = 190;
    private const SPREAD = 4.15;
    private const MIDDLE = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
    // Where everything moves each minute with the wrist down, so that no part of the screen stays lit.
    private const SHIFTS = [[0, 0], [8, 6], [-8, -6], [5, -10], [-5, 10]];

    private var _middle as Number = Fit.px(233);
    private var _timeFont as FontResource?;
    private var _thinFont as FontResource?;
    private var _dateFont as FontResource?;
    private var _wordsFont as FontResource?;
    private var _stars as Array<Number> = [] as Array<Number>;
    private var _sky as BufferedBitmap?; // the sky, stars and hills, kept for a minute as they take a while to draw
    private var _skyMinute as Number = -1;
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
        _stars = WatchUi.loadResource(Rez.JsonData.Stars) as Array<Number>;
    }

    function onUpdate(dc as Dc) as Void {
        var mode = System.getDisplayMode();
        dc.clearClip();
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        if (mode == System.DISPLAY_MODE_LOW_POWER) {
            var shift = SHIFTS[System.getClockTime().min % SHIFTS.size()] as Array<Number>;
            dc.setAntiAlias(true);
            drawStars(dc, Time.now().value(), shift[0], shift[1], FAINT);
            dc.drawBitmap(shift[0], shift[1], picture(Rez.Drawables.Asleep));
            Readings.paint(dc, 0xCEC8BE);
            dc.drawText(_middle + shift[0], Fit.px(378) + shift[1], _thinFont as FontResource, Readings.clock(), MIDDLE);
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER) {
            drawAwake(dc, Time.now().value());
        }
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        dc.drawBitmap(0, 0, sky(now));
        Readings.paint(dc, Graphics.COLOR_WHITE);
        dc.drawText(_middle, Fit.px(378), _timeFont as FontResource, Readings.clock(), MIDDLE);
        Readings.paint(dc, 0xD0DAEA);
        dc.drawText(_middle, Fit.px(417), _dateFont as FontResource, Readings.date(now).toUpper(), MIDDLE);
        Readings.drawBeatsAndCharge(dc, _middle, Fit.px(440), _wordsFont as FontResource, 0xDCE4F0, 0xDCE4F0);
    }

    //! The whole picture behind the words, drawn afresh each minute.
    private function sky(now as Number) as BufferedBitmap {
        var minute = now / MIN;
        if (_sky == null || _skyMinute != minute) {
            if (_sky == null) {
                var size = System.getDeviceSettings().screenWidth;
                _sky = Graphics.createBufferedBitmap({ :width => size, :height => size }).get() as BufferedBitmap;
            }
            var dc = (_sky as BufferedBitmap).getDc();
            dc.setAntiAlias(true);
            var id = look(now);
            dc.drawBitmap(0, 0, picture(id));
            drawStars(dc, now, 0, 0, id == Rez.Drawables.Night ? ALL : BRIGHTER);
            dc.drawBitmap(0, 0, WatchUi.loadResource(id == Rez.Drawables.Day ? Rez.Drawables.HillsDay : Rez.Drawables.Hills) as BitmapResource);
            _skyMinute = minute;
        }
        return _sky as BufferedBitmap;
    }

    //! How far round the sky over the Tararuas has turned, in degrees: the right ascension that is due north overhead.
    private function turn(now as Number) as Double {
        var days = (now - 946728000).toDouble() / Sun.DAY;
        var turns = (280.4606d + 360.98564737d * days + 175.43d) / 360;
        return (turns - Math.floor(turns)) * 360;
    }

    //! The trails, moved across and down. A pale sky gets only the brighter ones, as the dim ones look like smudges on it.
    //! With the wrist down only the brightest are drawn, thin and faint.
    private function drawStars(dc as Dc, now as Number, x as Number, y as Number, showing as Showing) as Void {
        var turned = turn(now);
        x += Fit.px(POLE_X);
        y += Fit.px(POLE_Y);
        var cold = [0x3E5272, showing == ALL ? 0x6C88B2 : 0x9CB4D8, 0xA8C4EA, 0xE6F0FF];
        var warm = [0x5E5048, showing == ALL ? 0x947A66 : 0xC8AA94, 0xD8AE88, 0xFFDCB4];
        for (var i = 0; i < _stars.size(); i++) {
            var star = _stars[i];
            var bright = (star >> 1) & 3;
            if (bright < showing) {
                continue;
            }
            var away = Fit.size() * SPREAD * ((star >> 3) & 8191) / 100;
            var from = 90 + (star >> 16) / 10.0 - turned; // the star itself; the sky turns clockwise, so its trail is behind it
            if (from < 0) {
                from += 360;
            }
            var to = from + TRAIL;
            dc.setPenWidth(showing == FAINT || bright < 2 ? 1 : bright);
            dc.setColor(showing == FAINT ? 0x5A7096 : ((star & 1) == 1 ? warm : cold)[bright], Graphics.COLOR_TRANSPARENT);
            dc.drawArc(x, y, away, Graphics.ARC_COUNTER_CLOCKWISE, from >= 360 ? from - 360 : from, to >= 360 ? to - 360 : to);
        }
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
        if (up < -60 * MIN || left < -60 * MIN) {
            return Rez.Drawables.Night;
        }
        return up < 30 * MIN || left < 30 * MIN ? Rez.Drawables.Twilight : Rez.Drawables.Day;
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
