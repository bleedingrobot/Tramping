import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.WatchUi;

// A postage stamp for each of ten huts in the Tararuas, a different one each day, with the date in its postmark.
class StampsView extends WatchUi.WatchFace {
    private const HUTS = [Rez.Drawables.Hut0, Rez.Drawables.Hut1, Rez.Drawables.Hut2, Rez.Drawables.Hut3, Rez.Drawables.Hut4,
        Rez.Drawables.Hut5, Rez.Drawables.Hut6, Rez.Drawables.Hut7, Rez.Drawables.Hut8, Rez.Drawables.Hut9];
    private const MIDDLE = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
    // Where everything moves each minute with the wrist down, so that no part of the screen stays lit.
    private const SHIFTS = [[0, 0], [8, 6], [-8, -6], [5, -10], [-5, 10]];

    private var _middle as Number = Fit.px(233);
    private var _timeFont as FontResource?;
    private var _thinFont as FontResource?;
    private var _markFont as FontResource?;
    private var _wordsFont as FontResource?;
    private var _desk as BitmapResource?;
    private var _picture as BitmapResource?;
    private var _pictureId as ResourceId?;

    function initialize() {
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _timeFont = WatchUi.loadResource(Rez.Fonts.TimeFont) as FontResource;
        _thinFont = WatchUi.loadResource(Rez.Fonts.ThinFont) as FontResource;
        _markFont = WatchUi.loadResource(Rez.Fonts.MarkFont) as FontResource;
        _wordsFont = WatchUi.loadResource(Rez.Fonts.WordsFont) as FontResource;
        _desk = WatchUi.loadResource(Rez.Drawables.Desk) as BitmapResource;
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
            dc.drawText(_middle + shift[0], Fit.px(343) + shift[1], _thinFont as FontResource, Readings.clock(), MIDDLE);
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER) {
            drawAwake(dc, Time.now().value());
        }
    }

    private function drawAwake(dc as Dc, now as Number) as Void {
        dc.drawBitmap(0, 0, _desk as BitmapResource);
        var day = (now + System.getClockTime().timeZoneOffset) / 86400;
        dc.drawBitmap(Fit.px(78), Fit.px(30), picture(HUTS[day % HUTS.size()] as ResourceId));
        var date = Gregorian.info(new Time.Moment(now), Time.FORMAT_MEDIUM);
        var mark = _markFont as FontResource;
        Readings.paint(dc, 0x18181E);
        dc.drawText(Fit.px(318), Fit.px(89), mark, date.day_of_week.toString().toUpper(), MIDDLE);
        dc.drawText(Fit.px(318), Fit.px(107), mark, date.day + " " + date.month.toString().toUpper(), MIDDLE);
        Readings.paint(dc, 0xFAF2E0);
        dc.drawText(_middle, Fit.px(343), _timeFont as FontResource, Readings.clock(), MIDDLE);
        Readings.drawBeatsAndCharge(dc, _middle, Fit.px(406), _wordsFont as FontResource, 0xECE2CE, 0xECE2CE);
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
