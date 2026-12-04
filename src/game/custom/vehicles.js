// =====================================================================================================================
//  YOUR OWN CAR, BIKE AND MONSTER TRUCK
//  Leave a block as it is and the built-in vehicle is used. Fill in  file  (or  build)  and your model replaces it. Handling is not changed:
//  the physics (weight, wheel positions, suspension, climbing) always belongs to the vehicle, only what you SEE is yours.
//
//  A - IMPORT A MODEL
//    1. Put the .glb in  public/models/   (in this single-file build: next to the HTML file, in a  models  folder).
//    2. Type its name:   file: 'my-car.glb'
//    3. Open  /models  (the Models Lab) to see it next to a size guide, find the right  facing / size / offset  and copy the block it prints.
//    Several files:   files: ['car-red.glb', 'car-blue.glb']  - the first car gets the red one, the next one the blue one, and so on.
//
//  B - BUILD ONE YOURSELF   (like the animals' build())
//    build: ({ THREE, mat, box, cyl, wheel }) => { const g = new THREE.Group(); ... return g; }
//    Return a group that faces +x (forward), is +y up, +z right, with its origin on the ground in the middle of the wheels.
//    See  _vehicle_template.js  for a complete little pick-up truck you can copy.
//
//  WHEELS   - Name your wheel nodes  wheel_fl wheel_fr wheel_rl wheel_rr  (bike: wheel_f wheel_r). Anything with "wheel", "tyre" or "tire" in its name
//    is found automatically, and matched to the nearest real wheel. Found wheels spin, steer and move with the suspension.
//    A model without wheel nodes still works: it just keeps its wheels still.   wheels: 'builtin'  keeps the game's own wheels instead.
//  SIZE GUIDE (the physics wheels):  car  wheelbase 2.4 m, track 1.7 m, wheel radius 0.41 m      bike  wheelbase 1.5 m, wheel radius 0.34 m
//                                    truck  wheelbase 3.4 m, track 3.0 m, wheel radius 0.86 m (huge)

import { color } from "three/tsl";

// =====================================================================================================================
const BASE = {
  file: null,            // 'my-car.glb'
  files: null,           // or one file per vehicle of this kind: ['a.glb', 'b.glb']
  build: null,           // or a function that builds the model in code (see above)
  facing: '+z',          // the way the model looks inside its own file: '+x' '-x' '+z' '-z'  (glTF's own convention is +z)
  fit: 'length',         // 'length' = scale so nose-to-tail is `size` metres | 'height' | 'none' (use the file's own metres)
  size: null,            // metres for `fit` - null = the same as the built-in vehicle (car 4.1, bike 2.1, truck 5.4)
  scale: 1,              // extra multiplier after fitting
  offset: [0, 0, 0],     // metres after fitting: [forward, up, sideways]
  yaw: 0,                // extra turn in degrees
  wheels: 'auto',        // 'auto' (find the wheel nodes) | 'builtin' (keep the game's own wheels) | 'static' (leave the model's wheels still)
  driver: false,         // true = also show the built-in driver (car/truck) or rider (bike); they are built for the built-in body
  camera: null,          // { height: 1.4, distance: 6.5 } chase-camera override, e.g. for a very tall or long model
  eye: null,             // [x, y, z] first-person eye position inside the vehicle (centre of mass origin), null = built-in
  shadows: true,
};

export const VEHICLE_MODELS = {
  // ---------------------------------------------------------------- the car (the jeep)
    car: {
    ...BASE,
    //file: 'cicada_-_retro_cartoon_car.glb',      // (a cartoon car: the built-in jeep is the realistic one)
    //fit: 'height',
    //scale: 1.15,
    //yaw: 90,
  },
  // ---------------------------------------------------------------- the dirt bike
    bike: {
    ...BASE,
    //file: '2022_yamaha_yz450f.glb',
    //yaw: -90,
  },
  // ---------------------------------------------------------------- the monster truck
     truck: {
    ...BASE,
    //file: 'monster-pickup.glb',
  },
};

/** length (m) of the built-in bodies = the default of `size`, and the physics wheels (model frame: +x forward, +z right) used to match wheel nodes */
export const VEHICLE_GUIDE = {
  car: { length: 4.1, height: 1.9, wheels: [[1.22, -0.86], [1.22, 0.86], [-1.2, -0.86], [-1.2, 0.86]], radius: 0.41 },
  bike: { length: 2.1, height: 1.2, wheels: [[0.8, 0], [-0.72, 0]], radius: 0.34 },
  truck: { length: 5.4, height: 2.7, wheels: [[1.7, -1.5], [1.7, 1.5], [-1.7, -1.5], [-1.7, 1.5]], radius: 0.86 },
};
