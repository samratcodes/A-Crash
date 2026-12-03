// The words of the story: who speaks, and every line of every cutscene and radio call. Pure data, so the voice-over generator
// (tools: see public/audio/vo/README.txt) and the game read the same text. A line id is  <scene>_<n>  counting every line in order.
export const CAST = {
  cap: { name: '', col: '#e8e4d8' },                                         // an on-screen caption: not spoken
  nar: { name: '', col: '#e8e4d8', voice: 'bm_george', speed: 0.95 },
  alex: { name: 'Captain Alex Rana', col: '#ffd27a', voice: 'am_michael', speed: 1.0 },
  maya: { name: 'Overwatch · Maya Reyes', col: '#6fe08a', voice: 'af_heart', speed: 1.0, radio: true },
  gate: { name: 'Gate agent', col: '#9fd0ff', voice: 'af_sarah', speed: 1.0, pa: true },
  crew: { name: 'Flight attendant', col: '#ffb0c8', voice: 'bf_emma', speed: 1.0 },
  fo: { name: 'First Officer Lin', col: '#b8c8ff', voice: 'am_puck', speed: 1.12 },
  gpws: { name: 'Cockpit warning', col: '#ff6a5a', voice: 'am_adam', speed: 1.15, robot: true },
  guide: { name: '', col: '#ffe9a8', voice: 'bm_george', speed: 0.8, god: true },                 // the one in the light: no name, no face
  voss: { name: 'Dr. Elara Voss · recording', col: '#c9a8ff', voice: 'bf_isabella', speed: 0.95, radio: true },
};
const L = (who, text, ms, amb) => ({ who, text, ms, amb });
export const CUTS = {
  // about 45 seconds: the gate, seat 14A, the cockpit, the dive
  intro: [
    { art: 'airport', amb: 'amb_airport', lines: [L('cap', 'Port Calder International · 06:10', 3600), L('cap', 'Meridian Air 209 · 47 on board', 3000), L('cap', '', 7000, 'amb_takeoff')] },
    { art: 'cabin', amb: 'amb_cabin', lines: [L('cap', 'Two hours out', 4200)] },
    { art: 'dive', lines: [L('cap', '', 8200, 'amb_strike')] },
  ],
  after: [{ art: 'after', amb: 'aftermath', lines: [L('cap', 'Eleven minutes later', 5000), L('nar', 'Forty-seven people boarded flight two-zero-nine.'), L('nar', 'Only one of them is still alive.')] }],
  wake: [],
  // the film behind the temple door. He pushes; light pours out; something stands in it with no face. It tells him what this place
  // is and what he has to do, shows him, and then lets him go.
  temple: [{ world: 'temple', amb: 'amb_temple', lines: [
    L('cap', '', 4600),
    L('alex', 'Who... who are you?'),
    L('guide', 'I am here to help you.'),
    L('guide', 'No one lives on this island. No one has, for a very long time.'),
    L('guide', 'Those who built this door sealed it, and broke its key into five pieces. Five Sun Shards.'),
    L('guide', 'One lies at the cabin. One at the lighthouse. One in the caves. One in the ruins. And one in the dark jungle.'),
    L('guide', 'Find all five. Bring them here, and set them in the altar.'),
    L('guide', 'When the fifth is home, the seal will break, and the gateway will open.'),
    L('guide', 'Beyond it lies a lost world. And in that world, your way home.'),
    L('guide', 'I am bound to this place until the end of this world. But you... you, I will help go home.'),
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
