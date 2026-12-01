Put your own sound files here (.mp3 .wav .ogg .m4a).

Then open  src/game/audio.js  and type the file name next to the sound you want to replace in the SOUNDS table at the top, e.g.

    roar: 'tiger-roar.mp3',

Files in this folder are served from /audio/ (public/audio/roar.mp3 -> /audio/roar.mp3).
Leave a sound as '' to keep the built-in generated one.

calm.mp3 — background music loop written for this game (generated from scratch by script, no samples). Free to use, no attribution needed.
