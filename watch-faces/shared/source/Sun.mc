import Toybox.Lang;
import Toybox.Math;

// When the sun rises and sets, and the shape of the moon, worked out on the watch so it never needs a phone.
// The low-precision method from the Astronomical Almanac: good to a minute or two for the sun.
module Sun {
    const DAY = 86400;

    function rad(degrees as Double) as Double {
        return degrees * Math.PI / 180.0d;
    }

    //! Sunrise and sunset, as seconds since 1970, for the day from one solar midnight to the next that holds this moment.
    //! Null where the sun doesn't rise or set that day.
    function times(now as Number, lat as Double, lon as Double) as [Number, Number]? {
        var east = (lon * 240).toNumber(); // seconds that this place's sun is ahead of Greenwich
        var local = now + east;
        var noon = local - local % DAY + DAY / 2 - east;
        var n = (noon - 946728000).toDouble() / DAY;
        var q = 280.459d + 0.98564736d * n;
        var g = rad(357.529d + 0.98560028d * n);
        var l = rad(q + 1.915d * Math.sin(g) + 0.020d * Math.sin(2 * g));
        var tilt = rad(23.439d);
        var ra = Math.toDegrees(Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)));
        var sinDec = Math.sin(tilt) * Math.sin(l);
        var ahead = q - ra;
        ahead = ahead - 360 * Math.round(ahead / 360);
        noon = noon - (ahead * 240).toNumber();
        var cosDec = Math.sqrt(1 - sinDec * sinDec);
        var h = (Math.sin(rad(-0.833d)) - Math.sin(rad(lat)) * sinDec) / (Math.cos(rad(lat)) * cosDec);
        if (h <= -1 || h >= 1) {
            return null;
        }
        var half = (Math.toDegrees(Math.acos(h)) * 240).toNumber();
        return [noon - half, noon + half];
    }

    //! How long until the sun next sets or rises, in words.
    function left(now as Number) as String {
        var place = Readings.whereabouts();
        var sun = times(now, place[0], place[1]);
        if (sun == null) {
            return "sunset --";
        }
        if (now >= sun[0] && now < sun[1]) {
            return "sunset " + Readings.howLong(sun[1] - now);
        }
        if (now >= sun[1]) {
            sun = times(now + DAY, place[0], place[1]);
        }
        return "sunrise " + (sun == null ? "--" : Readings.howLong(sun[0] - now));
    }

    //! How far through its month the moon is: 0 new, 0.25 first quarter, 0.5 full.
    function moon(now as Number) as Double {
        var months = (now - 947182440).toDouble() / (29.530589d * DAY); // since the new moon of 6 January 2000
        return months - Math.floor(months);
    }
}
