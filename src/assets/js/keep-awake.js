// Keeps phones and tablets awake while a video is playing, even when it isn't
// full screen, using the Screen Wake Lock API. Player.js reports each Bunny
// player's play / pause / ended events; the lock is taken on play and let go
// on pause, end, or when the viewer leaves the tab.
//
// Touch devices only (matching "mobile"), and a no-op where the API is
// missing or the browser refuses (e.g. battery saver). Other lib files use
// window.glKeepAwake.watch(player) to track a Player.js player.
(function () {
    var PLAYERJS_SRC = '//assets.mediadelivery.net/playerjs/player-0.1.0.min.js';
    var supported = 'wakeLock' in navigator &&
        window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

    var playing = new Set();
    var sentinel = null;
    var requesting = false;

    function acquire() {
        if (!supported || sentinel || requesting || document.visibilityState !== 'visible') return;
        requesting = true;
        navigator.wakeLock.request('screen').then(function (lock) {
            requesting = false;
            if (!playing.size) {
                lock.release().catch(function () {});
                return;
            }
            sentinel = lock;
            lock.addEventListener('release', function () {
                if (sentinel === lock) sentinel = null;
            });
        }).catch(function () {
            // Refused (battery saver, permissions policy) - the screen just
            // behaves as it would without us.
            requesting = false;
        });
    }

    function release() {
        if (!sentinel) return;
        var lock = sentinel;
        sentinel = null;
        lock.release().catch(function () {});
    }

    function sync() {
        if (playing.size) {
            acquire();
        } else {
            release();
        }
    }

    // The browser drops the lock whenever the tab is hidden; take it back on
    // return if something is still playing.
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') sync();
    });

    var nextId = 0;

    // Tracks one Player.js player. Returns a function that stops tracking
    // (call it when the player's iframe is replaced).
    function watch(player) {
        if (!supported) return function () {};
        var id = 'player-' + (nextId += 1);
        function on() { playing.add(id); sync(); }
        function off() { playing.delete(id); sync(); }
        player.on('play', on);
        player.on('pause', off);
        player.on('ended', off);
        return off;
    }

    var playerJsRequest = null;

    function loadPlayerJs() {
        if (playerJsRequest) return playerJsRequest;
        playerJsRequest = new Promise(function (resolve) {
            if (window.playerjs) {
                resolve(true);
                return;
            }
            var script = document.createElement('script');
            script.src = PLAYERJS_SRC;
            script.onload = function () { resolve(Boolean(window.playerjs)); };
            script.onerror = function () { resolve(false); };
            document.head.appendChild(script);
        });
        return playerJsRequest;
    }

    // Videos embedded in post and page content (Bunny iframes).
    document.addEventListener('DOMContentLoaded', function () {
        if (!supported) return;
        var frames = document.querySelectorAll('.gh-content iframe[src*="mediadelivery.net/embed"]');
        if (!frames.length) return;
        loadPlayerJs().then(function (ok) {
            if (!ok) return;
            frames.forEach(function (frame) {
                var player = new window.playerjs.Player(frame);
                player.on('ready', function () { watch(player); });
            });
        });
    });

    window.glKeepAwake = { watch: watch, loadPlayerJs: loadPlayerJs };
})();
