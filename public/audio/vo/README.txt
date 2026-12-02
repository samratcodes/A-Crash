Voice-overs for the story cutscenes and the Overwatch radio.

The lines were generated with Kokoro-82M (open model, Apache-2.0 licence, https://github.com/thewh1teagle/kokoro-onnx),
one voice per character, then given a radio / public-address / cockpit-warning treatment with ffmpeg where it fits.

Every spoken line has an id:  <scene>_<line number>  (intro_2, ch1_1, shard3_2 ...) or  radio_<call>  for the in-game radio.
The text and the voice of each character are in  src/game/cutscript.js .

To replace a line with a real actor: record it, save it here as  <id>.mp3  (same name), deploy. Nothing else changes.
To add a recording for a new line, also add its id to  index.json .
