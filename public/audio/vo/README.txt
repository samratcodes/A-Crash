Voice-overs for the story cutscenes, the story's spoken lines and the journal pages.

The lines were generated with Kokoro-82M (open model, Apache-2.0 licence, https://github.com/thewh1teagle/kokoro-onnx),
one voice per character, then given a radio / public-address / cockpit-warning treatment with ffmpeg where it fits.

Every spoken line has an id:  <scene>_<line number>  (intro_2, ch1_1, shard3_2 ...) or  radio_<call>  for the in-game radio.
The text and the voice of each character are in  src/game/cutscript.js .
Two lines of the opening stand outside the cutscenes:  mayday  (the crew's call as the aircraft loses all power at the island's barrier; its words are MAYDAY in
src/game/crash.js) and  wake_a  (Rana's one line as he gets to his feet; story.js).

To replace a line with a real actor: record it, save it here as  <id>.mp3  (same name), deploy. Nothing else changes.
To add a recording for a new line, also add its id to  index.json .

Lines spoken during play (the subtitles: Rana's thoughts, the narrator, headquarters on the walkie-talkie, the journal pages read out by
their writers) are keyed by their words:  s_<8 hex digits>,  the FNV-1a hash of the line's text (src/game/vo.js, voKey). A line is
voiced when its id is listed in index.json; reword a line and it simply plays as text until it is recorded again under its new id.
Terminal text, tips and tracking hints are never voiced.
