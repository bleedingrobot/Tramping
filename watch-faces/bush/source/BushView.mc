import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// A photo of a small waterfall in the Tararua bush, in light that follows the sun, with hands. Photo by Geoff McKay,
// CC BY 2.0.
class BushView extends WatchUi.WatchFace {
    private const MIN = 60;
    private const CREAM = 0xF8F4E2;
    private const MOONLIT = 0xD6DEE2; // cream by night
    private const MIDDLE = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
    // Where everything moves each minute with the wrist down, so that no part of the screen stays lit.
    private const SHIFTS = [[0, 0], [8, 6], [-8, -6], [5, -10], [-5, 10]];

    private var _middle as Number = Fit.px(233);
    private var _dateFont as FontResource?;
    private var _wordsFont as FontResource?;
    private var _picture as BitmapResource?;
    private var _pictureId as ResourceId?;

    function initialize() {
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _dateFont = WatchUi.loadResource(Rez.Fonts.DateFont) as FontResource;
        _wordsFont = WatchUi.loadResource(Rez.Fonts.WordsFont) as FontResource;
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
        var id = light(now);
        var cream = id == Rez.Drawables.Night ? MOONLIT : CREAM;
        dc.drawBitmap(0, 0, picture(id));
        Readings.paint(dc, cream);
        dc.drawText(_middle, Fit.px(345), _dateFont as FontResource, Readings.date(now).toUpper(), MIDDLE);
        Readings.drawBeatsAndCharge(dc, _middle, Fit.px(370), _wordsFont as FontResource, cream, cream);
        drawHands(dc, cream);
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

    private function shapes() as Array<Array<[Numeric, Numeric]> > {
        return [
            [[-6, -28], [6, -28], [5, 109], [0, 116], [-5, 109]],
            [[-4, -28], [4, -28], [3.2, 179], [0, 186], [-3.2, 179]]
        ];
    }

    private function drawHands(dc as Dc, cream as Number) as Void {
        var turn = Hands.angles();
        var hands = shapes();
        for (var i = 0; i < 2; i++) {
            Hands.shadow(dc, Hands.turned(hands[i], turn[i], _middle + 4, _middle + 6));
        }
        for (var i = 0; i < 2; i++) {
            Readings.paint(dc, cream);
            dc.fillPolygon(Hands.turned(hands[i], turn[i], _middle, _middle));
        }
        dc.fillCircle(_middle, _middle, Fit.px(10));
        Readings.paint(dc, 0xF37021);
        dc.fillCircle(_middle, _middle, Fit.px(5));
    }

    //! Wrist down: the hour dots and the hands in outline.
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
