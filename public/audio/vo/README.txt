Voice-overs for the story cutscenes.

Every spoken line in a cutscene has an id:  <scene>_<line number>   (for example  intro_1,  intro_2,  ch2_1,  shard3_2).
The ids and the text are in  src/game/cutscenes.js .

To replace the browser voice with a real recording for a line:
  1. put  <id>.mp3  in this folder (for example intro_1.mp3)
  2. add the id to  index.json , e.g.  ["intro_1", "intro_2"]
  3. deploy
Lines that are not listed in index.json are read by the browser's built-in voice.
