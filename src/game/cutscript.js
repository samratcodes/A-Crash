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
  voss: { name: 'Dr. Elara Voss · recording', col: '#c9a8ff', voice: 'bf_isabella', speed: 0.95, radio: true },
};
const L = (who, text, ms) => ({ who, text, ms });
export const CUTS = {
  // about 45 seconds: the gate, seat 14A, the cockpit, the dive
  intro: [
    { art: 'gate', amb: 'amb_airport', lines: [L('cap', 'Port Calder International · 06:10', 7500), L('gate', 'Final call for Meridian Air flight two-zero-nine to Saint Marlow. All passengers to gate four.')] },
    { art: 'airport', amb: 'amb_airport', lines: [L('cap', 'Meridian Air 209 · 47 on board', 5500), L('cap', '', 4500), L('cap', '', 7500)] },
    { art: 'cabin', amb: 'amb_cabin', lines: [L('cap', 'Two hours out', 6000), L('cap', '', 5000)] },
    { art: 'cockpit', amb: 'amb_cabin', lines: [L('cap', 'Autopilot on', 5500), L('cap', 'Nobody is flying flight 209', 5000), L('gpws', 'Terrain. Terrain. Pull up.'), L('gpws', 'Pull up. Pull up.')] },
    { art: 'dive', amb: 'amb_dive', lines: [L('cap', '', 5000), L('cap', '', 4500), L('cap', '', 6500)] },
  ],
  after: [{ art: 'after', amb: 'aftermath', lines: [L('cap', 'Verdant Isle · eleven minutes later', 7000), L('nar', 'Forty-seven people boarded flight two-zero-nine.'), L('nar', 'One of them was thrown clear.')] }],
  wake: [],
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
