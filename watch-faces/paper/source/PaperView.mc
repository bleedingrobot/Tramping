import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// The hills around Mitre as layers of cut paper, in colours that follow the sun, with hands.
class PaperView extends WatchUi.WatchFace {
    private const MIN = 60;
    private const CREAM = 0xFAF4E6;
    // Where everything moves each minute with the wrist down, so that no part of the screen stays lit.
    private const SHIFTS = [[0, 0], [8, 6], [-8, -6], [5, -10], [-5, 10]];

    private var _middle as Number = Fit.px(233);
    private var _wordsX as Number = Fit.px(255); // the middle of the words, over the dark valley
    private var _font as FontResource?;
    private var _picture as BitmapResource?;
    private var _pictureId as ResourceId?;

    function initialize() {
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _font = WatchUi.loadResource(Rez.Fonts.WordsFont) as FontResource;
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
        dc.drawBitmap(0, 0, picture(light(now)));
        var middle = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        drawWords(dc, _wordsX, Fit.px(320), Readings.date(now), middle);
        drawBeatsAndCharge(dc);
        drawHands(dc);
    }

    //! Which colours suit the light. If the sun can't be worked out, it goes by the clock.
    private function light(now as Number) as ResourceId {
        var place = Readings.whereabouts();
        var sun = Sun.times(now, place[0], place[1]);
        if (sun == null) {
            var hour = System.getClockTime().hour;
            return hour >= 7 && hour < 19 ? Rez.Drawables.Day : Rez.Drawables.Night;
        }
        var up = now - sun[0];
        var left = sun[1] - now;
        if (up < -30 * MIN || left < -30 * MIN) {
            return Rez.Drawables.Night;
        }
        return up < 60 * MIN || left < 60 * MIN ? Rez.Drawables.Golden : Rez.Drawables.Day;
    }

    private function picture(id as ResourceId) as BitmapResource {
        if (_picture == null || _pictureId != id) {
            _picture = null; // let go of the old picture before loading the next
            _picture = WatchUi.loadResource(id) as BitmapResource;
            _pictureId = id;
        }
        return _picture as BitmapResource;
    }

    //! Cream words with a dark edge below, to lift them off the paper.
    private function drawWords(dc as Dc, x as Number, y as Number, words as String, how as Number) as Void {
        Readings.paint(dc, 0x101814);
        dc.drawText(x + 1, y + 1, _font as FontResource, words, how);
        Readings.paint(dc, CREAM);
        dc.drawText(x, y, _font as FontResource, words, how);
    }

    private function drawBeatsAndCharge(dc as Dc) as Void {
        var left = Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER;
        var font = _font as FontResource;
        var beats = Readings.heartRate();
        var charge = Readings.battery();
        var toBeats = Fit.px(26);
        var toBattery = toBeats + dc.getTextWidthInPixels(beats, font) + Fit.px(16);
        var toCharge = toBattery + Fit.px(35);
        var x = _wordsX - (toCharge + dc.getTextWidthInPixels(charge, font)) / 2;
        var y = Fit.px(346);
        Readings.drawHeart(dc, x, y - Fit.px(8));
        drawWords(dc, x + toBeats, y, beats, left);
        Readings.drawBattery(dc, x + toBattery, y - Fit.px(6));
        drawWords(dc, x + toCharge, y, charge, left);
    }

    private function shapes() as Array<Array<[Numeric, Numeric]> > {
        return [
            [[-6.5, -30], [6.5, -30], [7.5, 110], [0, 120], [-7.5, 110]],
            [[-4.5, -40], [4.5, -40], [5, 180], [0, 193], [-5, 180]]
        ];
    }

    private function drawHands(dc as Dc) as Void {
        var turn = Hands.angles();
        var hands = shapes();
        for (var i = 0; i < 2; i++) {
            Hands.shadow(dc, Hands.turned(hands[i], turn[i], _middle + 4, _middle + 6));
        }
        for (var i = 0; i < 2; i++) {
            Readings.paint(dc, CREAM);
            dc.fillPolygon(Hands.turned(hands[i], turn[i], _middle, _middle));
        }
        dc.fillCircle(_middle, _middle, Fit.px(13));
        Readings.paint(dc, 0xF37021);
        dc.fillCircle(_middle, _middle, Fit.px(6));
    }

    //! Wrist down: two thin contours and the hands in outline.
    private function drawAsleep(dc as Dc) as Void {
        var shift = SHIFTS[System.getClockTime().min % SHIFTS.size()] as Array<Number>;
        dc.drawBitmap(shift[0], shift[1], picture(Rez.Drawables.Asleep));
        var turn = Hands.angles();
        var hands = shapes();
        dc.setPenWidth(2);
        for (var i = 0; i < 2; i++) {
            var hand = Hands.turned(hands[i], turn[i], _middle + shift[0], _middle + shift[1]);
            Readings.paint(dc, Graphics.COLOR_BLACK);
            dc.fillPolygon(hand);
            Readings.paint(dc, 0xD6D0C2);
            Hands.outline(dc, hand);
        }
    }
}
