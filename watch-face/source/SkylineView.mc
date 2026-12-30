import Toybox.Activity;
import Toybox.ActivityMonitor;
import Toybox.Application;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.Position;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.WatchUi;

// The Tararua skyline from the Masterton side, lit for the time of day, with the time and a few numbers.
class SkylineView extends WatchUi.WatchFace {
    private const MIN = 60;
    private const PLACE = "place"; // the last known [latitude, longitude]
    private const HOME = [-40.95d, 175.66d]; // Masterton, until the watch knows where it is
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
        dc.drawBitmap(shift[0], 207 + shift[1], _asleep as BitmapResource);
        dc.setColor(0xC8C8C8, Graphics.COLOR_TRANSPARENT);
        dc.drawText(233 + shift[0], 142 + shift[1], _thinFont as FontResource, clock(), Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        var place = whereabouts();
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
        var date = Gregorian.info(new Time.Moment(now), Time.FORMAT_MEDIUM);
        dc.drawText(233, 72, _dateFont as FontResource, date.day_of_week + " " + date.day + " " + date.month, middle);
        dc.drawText(233, 142, _timeFont as FontResource, clock(), middle);

        drawValue(dc, 131, height(), "height");
        drawValue(dc, 233, steps(), "steps");
        if (sun == null) {
            drawValue(dc, 335, "--", "to sunset");
        } else if (now < sun[0]) {
            drawValue(dc, 335, howLong(sun[0] - now), "to sunrise");
        } else if (now < sun[1]) {
            drawValue(dc, 335, howLong(sun[1] - now), "to sunset");
        } else {
            var next = Sun.times(now + Sun.DAY, place[0], place[1]);
            drawValue(dc, 335, next == null ? "--" : howLong(next[0] - now), "to sunrise");
        }
        drawBottom(dc);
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

    //! The sun and moon follow the dotted path painted by scripts/watch_face/bake.py. Part 0 is its left end and 1 its right.
    private function drawOnArc(dc as Dc, light as BitmapResource, part as Float) as Void {
        var a = Math.PI * (1 - part);
        var x = 233 + 200 * Math.cos(a);
        var y = 218 - 188 * Math.sin(a);
        dc.drawBitmap(Math.round(x).toNumber() - light.getWidth() / 2, Math.round(y).toNumber() - light.getHeight() / 2, light);
    }

    //! The moon trails the sun by its share of the month, so a full moon rises about sunset. This is near enough for a
    //! picture, but can be an hour or two from the real moonrise.
    private function drawMoon(dc as Dc, now as Number, sun as [Number, Number]) as Void {
        var month = Sun.moon(now);
        var shape = Math.round(month * 8).toNumber() % 8;
        if (shape == 0) {
            return; // a new moon can't be seen
        }
        var noon = sun[0] + (sun[1] - sun[0]) / 2; // adding the two together is too big a number for the watch
        var angle = (now - noon).toDouble() / Sun.DAY - month; // turns past the moon's highest point
        angle = angle - Math.round(angle);
        if (angle < -0.25 || angle > 0.25) {
            return;
        }
        if (_moon == null || _moonShape != shape) {
            var shapes = [Rez.Drawables.Moon1, Rez.Drawables.Moon2, Rez.Drawables.Moon3, Rez.Drawables.Moon4,
                Rez.Drawables.Moon5, Rez.Drawables.Moon6, Rez.Drawables.Moon7];
            _moon = WatchUi.loadResource(shapes[shape - 1]) as BitmapResource;
            _moonShape = shape;
        }
        drawOnArc(dc, _moon as BitmapResource, (angle * 2 + 0.5).toFloat());
    }

    private function drawValue(dc as Dc, x as Number, value as String, label as String) as Void {
        var middle = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, 366, _valueFont as FontResource, value, middle);
        dc.setColor(0xB4B4B4, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, 393, _labelFont as FontResource, label, middle);
    }

    //! The bottom line: heart rate and battery, centred together.
    private function drawBottom(dc as Dc) as Void {
        var left = Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER;
        var font = _labelFont as FontResource;
        var stats = System.getSystemStats();
        var days = stats.batteryInDays;
        var charge = days >= 1 ? days.toNumber() + (days < 2 ? " day" : " days") : stats.battery.toNumber() + "%";
        var beats = heartRate();
        var beatsWide = dc.getTextWidthInPixels(beats, font);
        var x = 233 - (24 + beatsWide + 26 + 34 + dc.getTextWidthInPixels(charge, font)) / 2;

        dc.setColor(0xFF5A46, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(x + 5, 427, 5);
        dc.fillCircle(x + 13, 427, 5);
        dc.fillPolygon([[x, 429], [x + 18, 429], [x + 9, 439]]);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x + 24, 430, font, beats, left);

        x += 24 + beatsWide + 26;
        dc.setColor(0xB4B4B4, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(2);
        dc.drawRoundedRectangle(x, 424, 24, 13, 3);
        dc.fillRectangle(x + 25, 428, 2, 5);
        dc.drawText(x + 34, 430, font, charge, left);
        dc.setColor(stats.battery > 20 ? 0x96D66E : 0xFF6A3C, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(x + 3, 427, Math.ceil(18 * stats.battery / 100).toNumber(), 7);
    }

    //! The heart rate now, or the last one the watch recorded in the past few minutes.
    private function heartRate() as String {
        var info = Activity.getActivityInfo();
        if (info != null && info.currentHeartRate != null) {
            return (info.currentHeartRate as Number).toString();
        }
        var last = ActivityMonitor.getHeartRateHistory(new Time.Duration(5 * MIN), true).next();
        if (last != null && last.heartRate != null && last.heartRate != ActivityMonitor.INVALID_HR_SAMPLE) {
            return (last.heartRate as Number).toString();
        }
        return "--";
    }

    private function clock() as String {
        var t = System.getClockTime();
        var hour = t.hour;
        if (!System.getDeviceSettings().is24Hour) {
            hour = hour % 12 == 0 ? 12 : hour % 12;
        }
        return hour + ":" + t.min.format("%02d");
    }

    private function howLong(seconds as Number) as String {
        var minutes = (seconds + 59) / 60;
        return minutes < 60 ? minutes + " min" : minutes / 60 + " h " + (minutes % 60).format("%02d");
    }

    private function height() as String {
        var info = Activity.getActivityInfo();
        var metres = info == null ? null : info.altitude;
        if (metres == null) {
            return "--";
        }
        if (System.getDeviceSettings().elevationUnits == System.UNIT_STATUTE) {
            return Math.round(metres * 3.28084).toNumber() + " ft";
        }
        return Math.round(metres).toNumber() + " m";
    }

    private function steps() as String {
        var n = ActivityMonitor.getInfo().steps;
        if (n == null) {
            return "--";
        }
        return n < 10000 ? n.toString() : n / 1000 + " " + (n % 1000).format("%03d");
    }

    //! Where the watch last knew it was. It never turns the GPS on, and the place never leaves the watch.
    private function whereabouts() as [Double, Double] {
        var info = Activity.getActivityInfo();
        if (info != null && info.currentLocation != null) {
            var at = (info.currentLocation as Position.Location).toDegrees();
            if (at[0].abs() < 90 && at[1].abs() < 180 && (at[0] != 0 || at[1] != 0)) {
                var known = saved();
                // Save it only after a move of about 10 km, as saving takes power.
                if (known == null || (at[0] - known[0]).abs() > 0.1 || (at[1] - known[1]).abs() > 0.1) {
                    Application.Storage.setValue(PLACE, [at[0], at[1]]);
                }
                return [at[0], at[1]];
            }
        }
        var last = saved();
        return last == null ? [HOME[0], HOME[1]] : last;
    }

    private function saved() as [Double, Double]? {
        var place = Application.Storage.getValue(PLACE);
        if (!(place instanceof Array) || place.size() != 2) {
            return null;
        }
        return [place[0] as Double, place[1] as Double];
    }
}
