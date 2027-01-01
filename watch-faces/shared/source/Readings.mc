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

// What the watch faces show, as words. "--" means the watch doesn't know.
module Readings {
    const PLACE = "place"; // the last known [latitude, longitude]

    var edge as Number = 0xB4B4B4; // the battery's outline, which a face on pale paper makes dark
    var heightLikeDistance as Boolean = false; // for a watch with no setting for the height's units

    function clock() as String {
        var t = System.getClockTime();
        var hour = t.hour;
        if (!System.getDeviceSettings().is24Hour) {
            hour = hour % 12 == 0 ? 12 : hour % 12;
        }
        return hour + ":" + t.min.format("%02d");
    }

    function date(now as Number) as String {
        var d = Gregorian.info(new Time.Moment(now), Time.FORMAT_MEDIUM);
        return d.day_of_week + " " + d.day + " " + d.month;
    }

    function howLong(seconds as Number) as String {
        var minutes = (seconds + 59) / 60;
        return minutes < 60 ? minutes + " min" : minutes / 60 + " h " + (minutes % 60).format("%02d");
    }

    function height() as String {
        var info = Activity.getActivityInfo();
        var metres = info == null ? null : info.altitude;
        if (metres == null) {
            return "--";
        }
        var settings = System.getDeviceSettings();
        if ((heightLikeDistance ? settings.distanceUnits : settings.elevationUnits) == System.UNIT_STATUTE) {
            return Math.round(metres * 3.28084).toNumber() + " ft";
        }
        return Math.round(metres).toNumber() + " m";
    }

    //! A whole number with a space in the thousands from 10 000 up.
    function count(n as Number?) as String {
        if (n == null) {
            return "--";
        }
        return n < 10000 ? n.toString() : n / 1000 + " " + (n % 1000).format("%03d");
    }

    function steps() as String {
        return count(ActivityMonitor.getInfo().steps);
    }

    //! The heart rate now, or the last one the watch recorded in the past few minutes.
    function heartRate() as String {
        var info = Activity.getActivityInfo();
        if (info != null && info.currentHeartRate != null) {
            return (info.currentHeartRate as Number).toString();
        }
        var last = ActivityMonitor.getHeartRateHistory(new Time.Duration(300), true).next();
        if (last != null && last.heartRate != null && last.heartRate != ActivityMonitor.INVALID_HR_SAMPLE) {
            return (last.heartRate as Number).toString();
        }
        return "--";
    }

    function battery() as String {
        var stats = System.getSystemStats();
        var days = stats.batteryInDays;
        return days >= 1 ? days.toNumber() + (days < 2 ? " day" : " days") : stats.battery.toNumber() + "%";
    }

    //! Sets the colour for words, lines and shapes. A fill colour, once set, wins over setColor, so set both. Some
    //! watches have no fill colour, and use this one for shapes as well.
    function paint(dc as Dc, colour as Number) as Void {
        dc.setColor(colour, Graphics.COLOR_TRANSPARENT);
        if (dc has :setFill) {
            dc.setFill(0xFF000000 | colour);
        }
    }

    //! A heart 18 wide and 17 high, from its top left corner. This and the battery are given in pixels.
    function drawHeart(dc as Dc, x as Number, y as Number) as Void {
        var r = Fit.px(5);
        paint(dc, 0xFF5A46);
        dc.fillCircle(x + r, y + r, r);
        dc.fillCircle(x + Fit.px(13), y + r, r);
        dc.fillPolygon([[x, y + Fit.px(7)], [x + Fit.px(18), y + Fit.px(7)], [x + Fit.px(9), y + Fit.px(17)]]);
    }

    //! A battery 27 wide and 13 high, from its top left corner, filled as far as the watch's own is.
    function drawBattery(dc as Dc, x as Number, y as Number) as Void {
        var charge = System.getSystemStats().battery;
        var wide = Fit.px(24);
        var high = Fit.px(13);
        paint(dc, edge);
        dc.setPenWidth(2);
        dc.drawRoundedRectangle(x, y, wide, high, 3);
        dc.fillRectangle(x + wide + 1, y + 4, 2, high - 8);
        paint(dc, charge > 20 ? 0x96D66E : 0xFF6A3C);
        dc.fillRectangle(x + 3, y + 3, Math.ceil((wide - 6) * charge / 100).toNumber(), high - 6);
    }

    //! The heart rate and the days of battery with their pictures, on one line around x.
    function drawBeatsAndCharge(dc as Dc, x as Number, y as Number, font as FontType, beatsColour as Number, chargeColour as Number) as Void {
        var left = Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER;
        var beats = heartRate();
        var charge = battery();
        var toBeats = Fit.px(24);
        var toBattery = toBeats + dc.getTextWidthInPixels(beats, font) + Fit.px(26);
        var toCharge = toBattery + Fit.px(34);
        x -= (toCharge + dc.getTextWidthInPixels(charge, font)) / 2;
        drawHeart(dc, x, y - Fit.px(8));
        paint(dc, beatsColour);
        dc.drawText(x + toBeats, y, font, beats, left);
        drawBattery(dc, x + toBattery, y - Fit.px(6));
        paint(dc, chargeColour);
        dc.drawText(x + toCharge, y, font, charge, left);
    }

    //! Where the watch last knew it was, or Masterton. It never turns the GPS on, and the place never leaves the watch.
    function whereabouts() as [Double, Double] {
        var last = saved();
        var info = Activity.getActivityInfo();
        if (info != null && info.currentLocation != null) {
            var at = (info.currentLocation as Position.Location).toDegrees();
            if (at[0].abs() < 90 && at[1].abs() < 180 && (at[0] != 0 || at[1] != 0)) {
                // Save it only after a move of about 10 km, as saving takes power.
                if (last == null || (at[0] - last[0]).abs() > 0.1 || (at[1] - last[1]).abs() > 0.1) {
                    Application.Storage.setValue(PLACE, [at[0], at[1]]);
                }
                return [at[0], at[1]];
            }
        }
        return last == null ? [-40.95d, 175.66d] : last;
    }

    function saved() as [Double, Double]? {
        var place = Application.Storage.getValue(PLACE);
        if (!(place instanceof Array) || place.size() != 2) {
            return null;
        }
        return [place[0] as Double, place[1] as Double];
    }
}
