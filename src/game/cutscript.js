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
const L = (who, text) => ({ who, text });
export const CUTS = {
  // about 45 seconds: the gate, seat 14A, the cockpit, the dive
  intro: [
    { art: 'airport', lines: [L('cap', 'Port Calder International · 06:10'), L('gate', 'Final call for Meridian Air two-zero-nine. Captain Rana, they are holding the door for you.'), L('alex', 'Home by noon, I promise. Yes. I will sleep on the plane.')] },
    { art: 'cabin', lines: [L('cap', 'Seat 14A'), L('crew', 'Coffee, Captain? It must be strange, sitting back here for once.'), L('alex', 'Best seat on the aircraft. Somebody else flies, and I finally get some sleep.')] },
    { art: 'cockpit', lines: [L('cap', 'Two hours out · autopilot on'), L('cap', 'Nobody is flying flight 209.'), L('gpws', 'Terrain. Terrain. Pull up.'), L('fo', 'Captain? Captain, wake up! That island is not on the chart!')] },
    { art: 'dive', lines: [L('alex', 'That is the terrain alarm. Why are we not climbing?'), L('gpws', 'Pull up. Pull up.'), L('crew', 'Brace! Heads down! Brace, brace!')] },
  ],
  after: [{ art: 'after', amb: 'aftermath', lines: [L('cap', 'Verdant Isle · eleven minutes later'), L('nar', 'Forty-seven people boarded flight two-zero-nine.'), L('nar', 'One of them opens his eyes.')] }],
  wake: [{ lines: [L('alex', 'Hello? ... Anyone? Can anybody hear me?'), L('alex', 'Get up, Alex. Find a radio. Find anything.')] }],
  ch1: [{ lines: [L('maya', 'Unknown station, this is Port Calder rescue, call sign Overwatch. Who is holding that radio?'), L('alex', 'Alex Rana. Captain, Meridian Air. I was a passenger on two-zero-nine. Everyone else is dead.'), L('maya', 'I am so sorry, Captain. My name is Maya. We have drones over you, and I am not going anywhere.'), L('maya', 'That compass was in your hold, shipped for something called Project Gateway. It points at a temple. Follow it.')] }],
  ch2: [{ lines: [L('maya', 'I pulled the Gateway file. Doctor Elara Voss, twelve researchers, a doorway under that temple. All missing for two years.'), L('alex', 'A doorway to where?'), L('maya', 'It does not say. It says five shards power it. The old cabin is the closest. Start there.')] }],
  ch3: [{ lines: [L('maya', 'Captain, every reading around the temple just went off the scale. The gateway is waking up.'), L('alex', 'If Voss went through it, maybe the way home is through it too.'), L('maya', 'If you step through, I lose your signal. Find her lab. And Alex? Come back.')] }],
  ch4: [{ lines: [L('alex', 'Maya? ... Overwatch, do you read?'), L('voss', 'This is Elara Voss. If you can hear this, you came through alive. My laboratory is north. Do not travel after dark.')] }],
  ch5: [{ lines: [L('voss', 'Our helicopter is still on the pad. It will fly, if you can reach it.'), L('voss', 'We could not. Something very large decided the pad was its nest.'), L('alex', 'Of course it did.')] }],
  ch6: [{ lines: [L('alex', 'It is down. The helicopter is dead though. No power.'), L('voss', 'The power cell was taken to the tar pits for testing. Watch where you put your feet.')] }],
  ch7: [{ lines: [L('voss', 'The flight computer is in the raptor nests. They took anything that blinked.'), L('alex', 'Raptors. Naturally.'), L('voss', 'They hunt in packs. Keep moving, and never let them get to your side.')] }],
  ch8: [{ lines: [L('maya', 'Alex! We have your signal back. Three days, Captain. I thought we had lost you.'), L('alex', 'There is a helicopter over there, Maya. It needs a toolkit and fuel from this side.'), L('maya', 'The old mine and the ranger station. I will mark them for you.')] }],
  ch9: [{ lines: [L('maya', 'That is everything. Take it back through and get her running.'), L('alex', 'Clear me a place to land.'), L('maya', 'Port Calder is already clearing it.')] }],
  ch10: [{ lines: [L('alex', 'Rotors turning. All gauges green.'), L('voss', 'Fly her through the gateway. Take our names home with you, Captain. Somebody should know what happened here.'), L('alex', 'I will, Doctor. All of them.')] }],
  ch11: [{ lines: [L('maya', 'We see you, Alex! Turn east and follow the drones.'), L('alex', 'Overwatch, flight two-zero-nine has one soul on board. Coming home.')] }],
  shard0: [{ lines: [L('alex', 'One. It is warm. It hums when I hold it near the compass.'), L('maya', 'Four to go. The lighthouse is next. Thermal shows wolves around the door, so go in ready.')] }],
  shard1: [{ lines: [L('alex', 'Second shard. I can see the whole island from up here, Maya. I can see our wreck.'), L('maya', 'Do not look at it for long. The caves, Captain. Three big cats inside.')] }],
  shard2: [{ lines: [L('alex', 'Three. The tigers were guarding it. Like they were put there.'), L('maya', 'Alex, the drone over the ruins is showing people. Walking. Dozens of them.'), L('alex', 'Survivors?'), L('maya', 'I do not think so. They are coming from the direction of your crash.')] }],
  shard3: [{ lines: [L('alex', 'That was the man from nine C. He still had his boarding pass in his hand.'), L('alex', 'They are the passengers, Maya. Whatever this island is, it will not let them rest.'), L('maya', 'Then finish this and let them. One more shard. The dark jungle.')] }],
  shard4: [{ lines: [L('alex', 'Five. That is all of them.'), L('maya', 'Take them to the altar in the temple. And Captain, whatever happens next, keep talking to me.')] }],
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
