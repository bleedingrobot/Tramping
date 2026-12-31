import Toybox.Lang;
import Toybox.Math;
import Toybox.System;

// The faces are drawn on paper 466 across, the size of the first watch they were made for. This fits them to others.
module Fit {
    var _size as Float = 0.0;

    //! How big this screen is, next to one 466 across.
    function size() as Float {
        if (_size == 0.0) {
            _size = System.getDeviceSettings().screenWidth / 466.0;
        }
        return _size;
    }

    //! A place or length on the paper, as whole pixels on this screen.
    function px(n as Numeric) as Number {
        return Math.round(n * size()).toNumber();
    }
}
