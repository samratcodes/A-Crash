// =====================================================================================================================
//  YOUR OWN STONES
//  Leave it alone and the game's procedural boulders are used. Fill in  file  (or  files)  and every rock in the world becomes your model, scaled and
//  turned randomly like the built-in ones.   You can give up to 5 files - the world mixes them.
//
//    1. Put the .glb in  public/models/   (single-file build: a  models  folder next to the HTML file).
//    2. Type its name:   file: 'my-rock.glb'      or      files: ['rock-a.glb', 'rock-b.glb', 'rock-c.glb']
//    3. Open  /models  (the Models Lab) to preview it on the ground next to a built-in rock.
//
//  The model's origin does not matter: it is centred, sized (`size`) and put on the ground automatically, so any orientation / position in the file works.
//  Keep each rock under ~12 000 triangles - hundreds of them are drawn at once.  (A rock with more is refused and the built-in one stays.)
//  Collision uses the built-in rock size, so keep `size` close to 2 if you want to bump into it where it looks solid.
// =====================================================================================================================
export const ROCKS = {
  // (two earlier tries, kept for reference; they were overridden by the values below, which are what the game uses:
  //   file: 'obj_nat_rock_01.glb', size: 2.65, sink: 0.15, look: 'file', flatten: 3.05
  //   file: 'rock_d.glb', size: 3.25, sink: 0.4, look: 'file', flatten: 1.35)
  file: 'rock_d.glb',    // 'my-rock.glb'
  files: null,           // or several shapes: ['a.glb', 'b.glb']
  size: 2.0,             // metres across (widest side) at scale 1 - the game scales each rock 0.5x - 4x on top
  sink: 0.12,            // 0..0.5: part of the rock's height that is buried in the ground
  look: 'game',          // 'game' = the game's stone texture (+ moss on top) is painted over your shape  |  'file' = keep your file's own materials and textures
  yaw: true,             // true: every rock is turned randomly  |  false: all keep the way they face in the file
  flatten: 1,            // 0.3 .. 1.5: squash (<1) or stretch (>1) the height
};
