Voice-overs for the story cutscenes, the story's spoken lines and the journal pages.

The lines were generated with Kokoro-82M (open model, Apache-2.0 licence, https://github.com/thewh1teagle/kokoro-onnx),
one voice per character, then given a radio / public-address / cockpit-warning treatment with ffmpeg where it fits.

Every spoken line has an id:  <scene>_<line number>  (spirit_2, spirit_15 ...) for the cutscenes, or  s_<8 hex digits>  for every other line.
The text and the voice of each character are in  src/game/cutscript.js .
Two lines of the opening stand outside the cutscenes:  mayday  (the crew's call as the aircraft loses all power at the island's barrier; its words are MAYDAY in
src/game/crash.js) and  wake_a  (Rana's one line as he gets to his feet; story.js).

To replace a line with a real actor: record it, save it here as  <id>.mp3  (same name), deploy. Nothing else changes.
To add a recording for a new line, also add its id to  index.json .

Lines spoken during play (the subtitles: Rana's thoughts, the narrator, headquarters on the walkie-talkie, the journal pages read out by
their writers) are keyed by their words:  s_<8 hex digits>,  the FNV-1a hash of the line's text (src/game/vo.js, voKey). A line is
voiced when its id is listed in index.json; reword a line and it simply plays as text until it is recorded again under its new id.
Terminal text, tips and tracking hints are never voiced.

The sense (the warnings that come over the old walkie-talkie chip once the altar has woken it in you: "A cold pull ahead. Tiger.") is voiced
the same way, every possible line word for word in the narrator's voice (radio.js senseLines() lists them all for the generator).

Generating: tools/vo_lines.mjs collects every line (fixed text, lines picked from a list of fixed strings, and the short built-up lines:
rune counts, the altar count, the nights) into lines.json; tts/gen2.py speaks them with Kokoro. Words the model said wrong are respelled
for it only (the subtitle keeps the real spelling): 'tears open', 'watchtowers', '40 mm', 'rotor'. Every file was then listened to by
Whisper (small.en) and compared word for word with its subtitle; the spirit's voice keeps its depth with far less echo so every word is clear.
