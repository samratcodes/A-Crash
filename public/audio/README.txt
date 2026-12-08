Put your own sound files here (.mp3 .wav .ogg .m4a).

Then open  src/game/audio.js  and type the file name next to the sound you want to replace in the SOUNDS table at the top, e.g.

    roar: 'tiger-roar.mp3',

Files in this folder are served from /audio/ (public/audio/roar.mp3 -> /audio/roar.mp3).
Leave a sound as '' to keep the built-in generated one.

calm.mp3 — background music loop written for this game (generated from scratch by script, no samples). Free to use, no attribution needed.

aftermath.mp3 — sound bed of the cabin after the crash (no music): made for this game from Kokoro-82M voices (Apache-2.0) and
  generated noise (fire, wind). vo/after_*.mp3: same voice model.

amb_airport.mp3, amb_takeoff.mp3, amb_cabin.mp3 — the army opening: a four-engine turboprop idling at the stand, its take-off, and the
  drone inside the hold. Generated for this game from scratch by script (propeller harmonics and noise, no samples). Free to use.
