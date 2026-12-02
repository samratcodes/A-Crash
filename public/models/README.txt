YOUR 3D MODELS GO HERE
======================

Drop a .glb file in this folder (for example horse.glb), then tell the creature to use it:

  1. Open  http://localhost:3000/lab  , choose the creature, and drop the file on the page.
     You see the model next to the built-in animal, so you can fix its facing and size and see which animation clips it has.
  2. Press "Copy block" and paste it into  src/game/creatures/<creature>.js  (replace the  model: { ... }  part at the bottom).
  3. Reload the game.

If the file is missing or broken, the built-in animal is used instead and the browser console explains why.
Full guide with every option:  src/game/creatures/README.md

sample_quadruped.glb is a tiny animated test dummy (idle / walk / run / attack / death). To see the importer work right away, open
src/game/creatures/horse.js and set   model: { file: 'sample_quadruped.glb' }   - the horses become blocky four-legged dummies that
walk and run. Set it back to null to get the normal horse. Delete this file whenever you like.

----------------------------------------------------------------------------------------------------
Also here: models for the game's own things (cars, bikes, trucks, birds, stones, grass)
----------------------------------------------------------------------------------------------------
Open  http://localhost:3000/models  (the Models Lab), choose what the model is for and drop the file on the page. Then copy the block it prints into
the matching file in  src/game/custom/  (vehicles.js, birds.js, rocks.js, grass.js). Ground pictures go in  public/textures/  and  land.js.
Guide: src/game/custom/README.md

The sample_car / sample_bike / sample_truck / sample_bird / sample_rock / sample_tuft .glb files are tiny test models.
Try one: in src/game/custom/vehicles.js set the car's   file: 'sample_car.glb'   and drive it. You can delete these files whenever you like.

zombie.glb — "Male City Zombie" by Rikindle3D, CC0 1.0 (public domain).
  https://opengameart.org/content/male-city-zombie-ready-for-use-in-game-engines
  GLB conversion with the 11 animation clips merged taken from github.com/bumbeishvili/green-diamond (assets/models/zombies/zombie_city_male.glb);
  textures re-encoded to WebP and animations resampled here.

wolf_grey.glb — "Grey Wolf Rebuilt" by kenchoo (https://sketchfab.com/3d-models/grey-wolf-rebuilt-c0fd1738fa31413b906e2914f5a332b9),
  based on "Grey Wolf" by Xfdfgd (https://sketchfab.com/3d-models/grey-wolf-6a9f281a9fb344f3a7b8bcab3c6f4c9a). Licensed CC BY 4.0
  (https://creativecommons.org/licenses/by/4.0/). Animated GLB taken from github.com/miskibin/warbell (assets/animals/wolf.glb);
  textures resized to 1024 px WebP and animations resampled here.

people/*.glb — pilots, cabin crew and passengers of the opening scenes
  Microsoft Rocketbox Avatar Library (https://github.com/microsoft/Microsoft-Rocketbox), MIT License, (c) 2020 Microsoft.
  Converted from FBX to glTF, textures reduced to 1024 px.
