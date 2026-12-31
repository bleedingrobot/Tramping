import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// The tops around Mount Hector as layers of cut paper, in colours that follow the sun, with the time cut out of cream
// paper and laid on top.
class PaperDigitalView extends WatchUi.WatchFace {
    private const MIN = 60;
    private const CREAM = 0xFAF4E6;
    private const MOONLIT = 0xCAD4E0; // cream paper by night
    private const MIDDLE = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
    // Where everything moves each minute with the wrist down, so that no part of the screen stays lit.
    private const SHIFTS = [[0, 0], [8, 6], [-8, -6], [5, -10], [-5, 10]];

    private var _middle as Number = Fit.px(233);
    private var _ink as Number = CREAM;
    private var _timeFont as FontResource?;
    private var _shadowFont as FontResource?;
    private var _thinFont as FontResource?;
    private var _font as FontResource?;
    private var _picture as BitmapResource?;
    private var _pictureId as ResourceId?;

    function initialize() {
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _font = WatchUi.loadResource(Rez.Fonts.WordsFont) as FontResource;
        _timeFont = WatchUi.loadResource(Rez.Fonts.TimeFont) as FontResource;
        _shadowFont = WatchUi.loadResource(Rez.Fonts.ShadowFont) as FontResource;
        _thinFont = WatchUi.loadResource(Rez.Fonts.ThinFont) as FontResource;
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
        dc.drawBitmap(0, 0, picture(id));
        _ink = id == Rez.Drawables.Night ? MOONLIT : CREAM;
        var time = Readings.clock();
        Readings.paint(dc, Graphics.COLOR_BLACK);
        dc.drawText(_middle, Fit.px(220), _shadowFont as FontResource, time, MIDDLE);
        Readings.paint(dc, _ink);
        dc.drawText(_middle, Fit.px(220), _timeFont as FontResource, time, MIDDLE);
        drawWords(dc, _middle, Fit.px(320), Readings.date(now), MIDDLE);
        drawBeatsAndCharge(dc);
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

    //! Words with a dark edge below, to lift them off the paper.
    private function drawWords(dc as Dc, x as Number, y as Number, words as String, how as Number) as Void {
        Readings.paint(dc, 0x101814);
        dc.drawText(x + 1, y + 1, _font as FontResource, words, how);
        Readings.paint(dc, _ink);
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
        var x = _middle - (toCharge + dc.getTextWidthInPixels(charge, font)) / 2;
        var y = Fit.px(346);
        Readings.drawHeart(dc, x, y - Fit.px(8));
        drawWords(dc, x + toBeats, y, beats, left);
        Readings.drawBattery(dc, x + toBattery, y - Fit.px(6));
        drawWords(dc, x + toCharge, y, charge, left);
    }

    //! Wrist down: two thin contours and thin numbers.
    private function drawAsleep(dc as Dc) as Void {
        var shift = SHIFTS[System.getClockTime().min % SHIFTS.size()] as Array<Number>;
        dc.drawBitmap(shift[0], shift[1], picture(Rez.Drawables.Asleep));
        Readings.paint(dc, 0xD6D0C2);
        dc.drawText(_middle + shift[0], Fit.px(220) + shift[1], _thinFont as FontResource, Readings.clock(), MIDDLE);
    }
}
