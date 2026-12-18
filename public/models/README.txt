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

----------------------------------------------------------------------------------------------------
Credits for the models the game uses (also shown in the game: title screen > Credits, and at the end of the story)
----------------------------------------------------------------------------------------------------
horse.glb — "Paint Horse" by vinish.dev. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://vinish.dev/free-3d-models/
cow.glb — "Dairy Cow" by vinish.dev. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://vinish.dev/free-3d-models/
bear.glb — "Kodiak Bear" by vinish.dev. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://vinish.dev/free-3d-models/
velociraptor.glb — "Velociraptor" by vinish.dev. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://vinish.dev/free-3d-models/
brachiosaurus.glb — "Brachiosaurus" by vinish.dev. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://vinish.dev/free-3d-models/
stegosaurus.glb — "Stegosaurus" by vinish.dev. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://vinish.dev/free-3d-models/
parasaurolophus.glb — "Parasaurolophus" by vinish.dev. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://vinish.dev/free-3d-models/
pteranodon.glb — "Pteranodon" by vinish.dev. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://vinish.dev/free-3d-models/
trex.glb — "TYRANNO" by seth the yutyrannus (https://sketchfab.com/slang107123456789). CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://sketchfab.com/3d-models/tyranno-a54f6868a63e4c729556d387aa090a43
tiger.glb — "Tiger" by Blender Artist (https://sketchfab.com/moizmuhammad373). CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://sketchfab.com/3d-models/tiger-67bbedd727a047869ef7c7b608445484
elephant.glb — "Elephant" by Rukh3D (https://sketchfab.com/rukh3d). CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://sketchfab.com/3d-models/elephant-4ae161372d6a4219a87340339d1ffe03
bird.glb — "bird" by victory_mirosya (https://sketchfab.com/victory_mirosya). CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://sketchfab.com/3d-models/bird-81fb335478a746c5bc987efebba2bb7b
obj_nat_rock_01.glb — "Obj_Nat_Rock_01" by SaschaHenrichs (https://sketchfab.com/SaschaHenrichs). CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://sketchfab.com/3d-models/obj-nat-rock-01-62d63fd7d1dd416aac1496eb19c43cc0
rock_d.glb — "Rock" by zixisun02 (https://sketchfab.com/zixisun51). CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://sketchfab.com/3d-models/rock-5db596ad02834c45a7cb3fe3a7e1cd49
sk92_triceratops.glb — the triceratops. Converted from Telltale's "Jurassic Park: The Game" (its source file is sk92_triceratops.d3dmesh, a Telltale format); no licence to use it was recorded, so it is not in the credits. To use the game's own built-in triceratops instead, delete the model { ... } block's file name in src/game/creatures/trike.js (file: null).
The licence notes for wolf_grey.glb, zombie.glb and people/*.glb are above.
