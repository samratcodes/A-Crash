// The words of the story: who speaks, and every line of every cutscene and radio call. Pure data, so the voice-over generator
// (tools: see public/audio/vo/README.txt) and the game read the same text. A line id is  <scene>_<n>  counting every line in order.
export const CAST = {
  cap: { name: '', col: '#e8e4d8' },                                         // an on-screen caption: not spoken
  nar: { name: '', col: '#e8e4d8', voice: 'bm_george', speed: 0.95 },
  alex: { name: 'Captain Alex Rana', col: '#ffd27a', voice: 'am_michael', speed: 1.0 },
  maya: { name: 'Overwatch · Maya Reyes', col: '#6fe08a', voice: 'af_heart', speed: 1.0, radio: true },
  gate: { name: 'Kestrel tower', col: '#9fd0ff', voice: 'af_sarah', speed: 1.0, radio: true },
  hale: { name: 'Major Hale', col: '#c8d8a0', voice: 'bm_daniel', speed: 0.98 },
  crew: { name: 'Loadmaster', col: '#ffb0c8', voice: 'bf_emma', speed: 1.0 },
  fo: { name: 'Co-pilot Lin', col: '#b8c8ff', voice: 'am_puck', speed: 1.12, radio: true },
  gpws: { name: 'Cockpit warning', col: '#ff6a5a', voice: 'am_adam', speed: 1.15, robot: true },
  guide: { name: '', col: '#ffe9a8', voice: 'bm_george', speed: 0.8, god: true },                 // the one in the light: no name, no face
  voss: { name: 'Dr. Elara Voss · recording', col: '#c9a8ff', voice: 'bf_isabella', speed: 0.95, radio: true },
};
const L = (who, text, ms, amb) => ({ who, text, ms, amb });
export const CUTS = {
  // about 50 seconds: the air base before dawn, the transport on the apron, the flight out seen from outside, the dive
  intro: [
    { art: 'airport', amb: 'amb_airport', lines: [L('cap', 'Kestrel Air Base · 06:10', 3600), L('cap', 'Transport Raven-6 · Operation Recall', 3400), L('gate', 'Raven-six, Kestrel tower. Runway two-seven, wind calm. Cleared for take-off.', 7000, 'amb_takeoff')] },
    { art: 'cabin', amb: 'amb_cabin', lines: [L('hale', 'Two hours out, people. Site 7: an island the army wiped off the maps.', 4800), L('hale', 'Six missions went in before us. None of them came back. We will.', 4200), L('cap', 'Captain Alex Rana · 2nd Platoon · 13 on board', 3800)] },
    { art: 'dive', lines: [L('fo', 'Mayday, mayday, mayday! Raven-six, both engines gone. We are going down!', 8200, 'amb_strike')] },
  ],
  after: [{ art: 'after', amb: 'aftermath', lines: [L('cap', 'Eleven minutes later', 5000), L('nar', 'Thirteen soldiers boarded Raven-six to take back an island the army had abandoned.'), L('nar', 'Six missions before them never came back. Only one of them is still alive.')] }],
  wake: [],
  // the film behind the temple door. He pushes; light pours out; something stands in it with no face. It tells him what this place
  // is and what he has to do, shows him, and then lets him go.
  temple: [],
  // behind the temple door: the spirit of the island questions him, tells him what the military did here, and makes its bargain
  spirit: [{ world: 'temple', amb: 'amb_temple', lines: [
    L('cap', '', 4200),
    L('guide', 'Who are you? Why have you come to this island? What do you seek here?'),
    L('alex', 'Captain Alex Rana. We were sent to take the island back. Our plane went down. Everyone else is dead. I just want to get out.'),
    L('guide', 'Long before your soldiers came, this island was a sacred place. Green forests. Open meadows. A village by the lake, living in peace with the land.'),
    L('guide', 'The mountain burned, and still the people were not afraid. And this temple stands at the centre point of the universe. That is why it was precious to us.'),
    L('guide', 'Then your army came. They said the island was needed for research. They drove the villagers from their homes, and killed those who would not go.'),
    L('guide', 'They cut the forests and hunted the animals. Their scientists learned to open doors in time, here, on this stone, and walked into the past.'),
    L('guide', 'They brought the great beasts of the old world through. They wanted more. They began to break this temple to make room.'),
    L('guide', 'So the guardians woke. The spirits of the jungle, the graves, fire, water, air and land. Your soldiers and your scientists vanished. The portal was broken.'),
    L('guide', 'And we raised a barrier around the island. Nothing enters. Nothing leaves. Six missions have tried. You are fortunate to have lived through the fall.'),
    L('guide', 'But living through the fall does not make you safe. The guardians will come for you too.'),
    L('alex', 'Then help me. Please.'),
    L('guide', 'There is a price. Give this island back what was taken. Burn what your army built, so they can never return to begin again.'),
    L('alex', 'I give you my word.'),
    L('guide', 'Then hear me. The portal can wake again, with six crystals. Your scientists made them. We took them, and hid each one with a guardian.'),
    L('guide', 'Water, at the top of the old lighthouse, where the wolves run. Land, in a house of the ruined village, where the dead do not stay buried.'),
    L('guide', 'Soul, in the graveyard, among the ghosts. Fire, broken in three: on the volcano between the rivers of lava, at the fallen colossus where the bears sleep, and in the sunken colonnade, in the dark.'),
    L('guide', 'Dark, deep in the caves, with three tigers. And Unified, in the blackest heart of the jungle, where every guardian of this island waits.'),
    L('guide', 'Bring them here. Set them in the altar. Then the door will open, but not to your world. To this island, as it was.'),
    L('guide', 'Go, soldier. I will be watching.'),
  ] }],
};
// Overwatch's calls during play (spoken by Maya over the radio). The on-screen text adds the direction; the recording is the bare call.
export const RADIO = {
  greet: 'Captain, this is Overwatch. We have drones over you. We will call it if anything gets close.',
  coins: 'Nice work, Captain. Every threat you take down earns you credit with us. Press U and we will drone you supplies.',
  wolf: 'Wolves, Captain. More than one. Do not let them circle you.',
  tiger: 'Tiger! It is coming in fast.',
  bear: 'Heads up, Captain. Bear.',
  elephant: 'Elephant, and it is charging. Get out of its way!',
  trex: 'That is a rex. Get out of the open, now!',
  raptor: 'Raptors. Keep moving and watch your sides.',
  push: 'Shove it back, then fire.',
  walkers1: 'Walkers on you. Go for the head.',
  walkers2: 'More of them, Captain. Head shots.',
  hurt1: 'You are hurt, Captain. Fall back and patch up.',
  hurt2: 'Your vitals are dropping. Bandage up, now.',
};
