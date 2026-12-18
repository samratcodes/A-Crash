// The HUD / menus / bag markup. The game finds its elements by id (document.getElementById), so this is kept as plain markup.
// To move a piece of it to React later: render it as a component and delete it from here (keep the same ids).
export default `<canvas id="view" tabindex="0"></canvas>

<div id="intro">
  <canvas id="titleCv"></canvas><div class="shade"></div><div id="titleFade"></div>
  <div class="tmain">
    <header class="ttl"><small>Raven-6 &middot; 13 soldiers &middot; one survivor</small><h1><em>THE</em>CRASH</h1></header>
    <div id="tmenuWrap">
      <nav id="tmenu">
        <button data-go="open"><b>Open World</b><small>Roam freely. You cannot die.</small></button>
        <button data-go="story"><b>Story Mode</b><small>Survive the crash and find a way home.</small></button>
        <button data-go="settings"><b>Settings</b></button>
        <button data-go="controls"><b>Controls</b></button>
        <button data-go="credits"><b>Credits</b></button>
      </nav>
      <div id="tmood"><small>Mode</small><div class="seg" id="segMoodT"><button data-v="0" title="Peace: calm music, clear skies. Animals keep their distance and hit softly. Nothing walks at night.">Peace</button><button data-v="1" title="Normal: music and real danger. Predators press their attacks. The dead walk after dark.">Normal</button><button data-v="2" title="Horror: no music. Storms and thick dark. The dead come earlier and faster. Everything hits harder.">Horror</button></div><p id="tmoodD"></p></div>
      <section id="tsub" class="hidden">
        <div id="pMode" class="hidden"><h2 id="pmT"></h2><p id="pmD"></p>
          <button class="opt" id="bCont"><b>Continue</b><small id="bContS"></small></button>
          <button class="opt" id="bNew"><b>New game</b><small id="bNewS"></small></button>
          <button class="back"><i>&larr;</i> Back <kbd class="pc-only">Esc</kbd></button></div>
        <div id="pSettings" class="hidden"><h2>Settings</h2><div id="tsRows"></div><button class="back"><i>&larr;</i> Back <kbd class="pc-only">Esc</kbd></button></div>
        <div id="pControls" class="hidden"><h2>Controls</h2>
          <div class="ctl pc-only">
            <h4>Move</h4><div><kbd>W A S D</kbd> walk</div><div><kbd>Shift</kbd> sprint</div><div><kbd>Space</kbd> jump / swim up</div><div><kbd>C</kbd> crouch / dive</div><div><kbd>Mouse</kbd> look</div><div><kbd>T</kbd> / <kbd>F</kbd> torch</div><div><kbd>Q</kbd> push back an attacker</div>
            <h4>Weapons</h4><div><kbd>Click</kbd> fire</div><div><kbd>Right-click</kbd> aim</div><div><kbd>1</kbd> first weapon</div><div><kbd>2</kbd> second weapon</div><div><kbd>3</kbd> pistol / revolver</div><div><kbd>R</kbd> reload</div><div><kbd>Wheel</kbd> next weapon</div><div><kbd>Tab</kbd> bag: arrange guns</div>
            <h4>Healing</h4><div><kbd>M</kbd> use a medkit</div><div><kbd>B</kbd> use a bandage</div><div style="grid-column:1/3">Stand still while it works. Moving, shooting or being hit stops it, and you have to start again.</div>
            <h4>World</h4><div><kbd>N</kbd> map</div><div><kbd>J</kbd> journal (story)</div><div><kbd>Y</kbd> switch goal (story)</div><div><kbd>P</kbd> photo</div><div><kbd>H</kbd> hide HUD</div><div><kbd>Esc</kbd> pause menu</div>
            <h4>Vehicles</h4><div><kbd>Enter</kbd> drive / ride / board / leave</div><div><kbd>V</kbd> camera view</div><div><kbd>Space</kbd> handbrake</div><div><kbd>Shift</kbd> boost</div><div><kbd>R</kbd> upright</div><div><kbd>Q</kbd> <kbd>X</kbd> wheelie / stoppie</div>
            <h4>Open World only</h4><div><kbd>G</kbd> fly</div><div><kbd>T</kbd> freeze time</div><div><kbd>[</kbd> <kbd>]</kbd> change time</div><div><kbd>K</kbd> rain</div>
          </div>
          <div class="ctl touch-only"><h4>Touch</h4><div style="grid-column:1/3">Left stick to walk, drag the right side to look. FIRE shoots, tap a weapon card to switch, tap the cross or the bandage to heal (stand still). BAG opens the inventory, tap the minimap to switch goal.</div></div>
          <button class="back"><i>&larr;</i> Back <kbd class="pc-only">Esc</kbd></button></div>
        <div id="pCredits" class="hidden"><h2>Credits</h2><div id="tcRows" class="credits"></div><button class="back"><i>&larr;</i> Back <kbd class="pc-only">Esc</kbd></button></div>
      </section>
    </div>
    <div id="tload" class="hidden"><div class="lt" id="tLoadT"></div><div class="bar"><i id="bar"></i></div><p class="st" id="status"></p><button id="go" class="hidden">Enter the island</button></div>
  </div>
  <button id="tFull" class="tfull" type="button"><i>&#x26F6;</i> Full screen</button>
  <div class="tfoot"><span class="pc-only"><kbd>&uarr;</kbd> <kbd>&darr;</kbd> Navigate <i>/</i> <kbd>Enter</kbd> Select <i>/</i></span><span>Use headphones</span></div>
</div>

<div id="hud" class="off">
  <div id="cross"></div>
  <div id="compass"><canvas width="1040" height="68"></canvas></div>
  <div id="pillC" title="Coins: spend them at the stations in the homestead"><i></i><b id="cN">0</b><kbd class="pc-only">U</kbd></div><div id="coinPop"></div>
  <div id="coinsPanel"><div class="sh"><h3>Supply locker</h3><span class="bal"><i></i><b id="shopCoins">0</b> coins</span><button id="shopClose" class="x" aria-label="Close">&times;</button></div><p class="sub"></p><div id="shopList"></div><p class="ft"><kbd>E</kbd> or <kbd>Esc</kbd> to close</p></div>
  <div id="pillK" title="Kills"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg><b id="kN">0</b></div>
  <div id="mini"><canvas width="440" height="440"></canvas><div class="info" id="miniInfo"></div></div>
  <div id="clock"><svg id="clockIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></svg><div><span id="clockT">08:00</span><small id="clockW">Clear</small></div></div>
  <div id="place"></div>
  <div id="feed"></div>
  <div id="toast"></div>
  <div id="slowFx"></div><div id="ehp"><i></i></div><div id="hsBanner"></div><div id="cut"><div id="cutArt"></div><div class="bar top"></div><div class="bar bot"><div id="cutPort"></div><div class="tx"><div id="cutWho"></div><div id="cutTxt"></div></div><div class="hint"><kbd>Space</kbd> next &nbsp; <kbd>Esc</kbd> skip</div></div></div><div id="radio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><b>The Sight</b><span></span></div><div id="pushHint"><kbd>Q</kbd> Push back</div>
  <div id="prompt" class="hidden"></div>
  <div id="xh"></div>
  <div id="jz"></div>
  <div id="where"></div>
  <div id="useBar"><span id="useTxt"></span><div class="tr"><i id="useFill"></i></div><small>Stand still &middot; moving cancels it</small></div>
  <div id="hb">
    <div id="inv"></div>
    <div id="wrow"><div id="slots"></div><div id="wpn" class="hidden"><div id="wMode"></div><div id="wName"></div><div id="wAmmo"></div></div></div>
    <div id="vitals">
      <button class="sup none" id="supM" title="Medkit (M)"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg><kbd>M</kbd><b id="nM">0</b></button>
      <div id="hpWrap"><div id="armor"><span id="armorNum"></span><div class="at"><i id="armorBar"></i></div></div><div class="hrow"><span id="hpNum">100</span><div id="hp"><i id="hpBar"></i></div></div><div class="hrow strow" title="Stamina: eat to keep it up"><span class="stl">FOOD</span><div id="stam"><i id="stBar"></i></div><span id="stNum">80</span></div><div id="foodHint"><kbd>X</kbd> eat a ration <b id="nX">0</b> &nbsp;·&nbsp; <kbd>Tab</kbd> open bag</div></div>
      <button class="sup none" id="supB" title="Bandage (B)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="8.5" width="20" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="M10 10.5l4 3M12.5 9.3l3 4.2" transform="rotate(-35 12 12)"/></svg><kbd>B</kbd><b id="nB">0</b></button>
    </div>
  </div>
  <div id="stunt"></div>
  <div id="bars"><u></u><u></u></div>
  <div id="wp"><div class="d"></div><div class="l"><b></b><small></small></div><div class="a"></div></div>
  <div id="card"><small></small><b></b><i></i></div>
  <div id="sub"><span></span></div>
  <div id="quest" class="hidden"><span id="qCh"></span><div id="qTx"></div><div id="qDist"></div><div id="qSh"></div></div>
  <div id="boss" class="hidden"><div class="bn" id="bossN">Elder Rex</div><div class="bb"><i id="bossB"></i></div></div>
  <div id="banner"><small id="bnSub"></small><b id="bnTx"></b></div>
  <div id="note" class="hidden"><small id="ntBy"></small><b id="ntT"></b><p id="ntX"></p></div>
  <div id="veh" class="hidden"><div class="vsp"><b id="vSpd">0</b><small>km/h</small></div><div class="vrow"><span id="vGear">N</span><i class="vboost" id="vBoostW"><u id="vBoost"></u></i></div><div class="vfoot"><span id="vTrick"></span><span id="vScore"></span></div></div>
  <div id="tips"><b>Esc</b> menu &nbsp; <b>N</b> map &nbsp; <b>Tab</b> bag &nbsp; <b>1 2 3</b> weapons &nbsp; <b>M</b> medkit &nbsp; <b>B</b> bandage<span class="open-only"><br><b>K</b> rain &nbsp; <b>T</b> freeze time &nbsp; <b>[ ]</b> time &nbsp; <b>G</b> fly</span></div>
</div>
<div id="scope"><svg viewBox="-50 -50 100 100" preserveAspectRatio="xMidYMid meet"><g stroke="#000" fill="none"><circle r="45" stroke-width=".6"/><line x1="-45" y1="0" x2="-3.5" y2="0" stroke-width=".35"/><line x1="3.5" y1="0" x2="45" y2="0" stroke-width=".35"/><line x1="0" y1="-45" x2="0" y2="-3.5" stroke-width=".35"/><line x1="0" y1="3.5" x2="0" y2="45" stroke-width=".35"/><line x1="-45" y1="0" x2="-14" y2="0" stroke-width=".9"/><line x1="14" y1="0" x2="45" y2="0" stroke-width=".9"/><line x1="0" y1="-45" x2="0" y2="-14" stroke-width=".9"/><line x1="0" y1="14" x2="0" y2="45" stroke-width=".9"/></g><g fill="#000"><circle cx="8" r=".5"/><circle cx="16" r=".5"/><circle cx="24" r=".5"/><circle cx="-8" r=".5"/><circle cx="-16" r=".5"/><circle cx="-24" r=".5"/><circle cy="8" r=".5"/><circle cy="16" r=".5"/><circle cy="24" r=".5"/><circle r=".35" fill="#d22"/></g></svg></div>
<div id="dread"></div><div id="scare"></div><div id="flash"></div>
<div id="fade"></div><div id="uw"></div><div id="rainfx"></div><div id="vig"></div><div id="hurt"></div>
<div id="dead"><h2 id="deadT">You were mauled</h2><p id="deadS">Waking up at the cabin…</p></div>

<div id="bag" class="hidden">
  <div class="bgTop">
    <div class="bgTab"><b>INVENTORY</b><kbd>Tab</kbd></div>
    <div class="bgMid"><span id="bgS1"></span><div class="bgClock"><b id="bgClk">12:00</b><div class="bgZone"><i id="bgZoneBar"></i></div><small id="bgZoneT"></small></div><span id="bgS2"></span></div>
    <button id="bagX">Close &middot; Tab</button>
  </div>
  <div class="bgBody">
    <section class="bgL"><h4>Equipment</h4><div id="bChar"></div><h4>Weapons <span style="font-weight:500;letter-spacing:.04em;color:var(--dim);text-transform:none">drag to arrange &middot; keys 1 2 3</span></h4><div id="bSlots"></div><h4>Quick use</h4><div id="bQuick"></div></section>
    <section class="bgM" data-drop="bag"><div class="bgH"><b>INVENTORY</b><span id="bWeight"></span></div><div class="capbar"><i id="bCapBar"></i></div><div id="bList"></div><div class="story-only"><h4 class="story-h">Story items</h4><div id="bgStory"></div></div><div id="bDetail"></div></section>
    <section class="bgR" data-drop="ground"><div class="bgH"><b>VICINITY</b><span id="bNearN"></span></div><div id="bGround"></div><button id="bTakeAll" class="hidden">TAKE ALL</button></section>
  </div>
</div>
<div id="journal" class="hidden"><div class="panel" id="jBody"></div></div>
<div id="ending" class="hidden"><div class="box"><small id="enS">The Crash</small><h1 id="enH">You Escaped</h1>
  <p id="enP1"></p>
  <p class="rad" id="enP2"></p>
  <div id="endStats"></div><div class="acts"><button id="eKeep">Keep exploring</button><button id="eAgain" class="alt">Play the story again</button><button id="eCred" class="alt">Credits</button></div></div></div>
<div id="credRoll" class="hidden"><div class="cr-inner"></div><div class="cr-skip"><span class="pc-only">Space to skip</span><span class="touch-only">Tap to skip</span></div></div>
<div id="menu" class="hidden">
  <div class="mTop">
    <div class="mTab"><b>ESC</b> PAUSED</div>
    <div class="sub" id="mSub">The Crash &middot; survive the island</div>
    <button class="mX" id="bResumeTop" type="button">Resume</button>
    <div class="sub" id="lockNote" style="display:none;color:#f2c879;line-height:1.4"></div>
  </div>
  <div class="mBody">
    <section class="mp open-only"><h4>Game</h4>
      <div class="row open-only"><label>Time of day</label><input id="sTime" type="range" min="0" max="24" step="0.05"><span class="v" id="vTime"></span></div>
      <div class="row sg open-only"><label>Time speed</label><div class="seg" id="segSpeed"><button data-v="0">Frozen</button><button data-v="1">Normal</button><button data-v="6">Fast</button><button data-v="30">Very fast</button></div></div>
      <div class="row sg open-only"><label>Weather</label><div class="seg" id="segWeather"><button data-v="0">Clear</button><button data-v="0.55">Overcast</button><button data-v="1">Rain</button></div></div>
      <div class="row sg open-only"><label>Horror events</label><div class="seg" id="segHorror"><button data-v="0">Off</button><button data-v="0.5">Mild</button><button data-v="1">Full</button></div></div>
    </section>
    <section class="mp"><h4>Controls &amp; audio</h4>
      <div class="row"><label>Mouse sensitivity</label><input id="sSens" type="range" min="0.3" max="2.5" step="0.05"><span class="v" id="vSens"></span></div>
      <div class="row"><label>Field of view</label><input id="sFov" type="range" min="55" max="100" step="1"><span class="v" id="vFov"></span></div>
      <div class="row"><label>Volume</label><input id="sVol" type="range" min="0" max="1" step="0.02"><span class="v" id="vVol"></span></div>
      <div class="row sg"><label>Mode</label><div class="seg" id="segMood"><button data-v="0" title="Bright days, calm music, no scary sounds">Peaceful</button><button data-v="1" title="Music, with a tense sound when predators are coming">Medium</button><button data-v="2" title="No music. Dark, only the island and what lives on it">Horror</button></div></div>
      <div class="row sg"><label>Music</label><div class="seg" id="segMusic"><button data-v="0">Off</button><button data-v="1">On</button></div></div>
      <div class="row sg"><label>Nature sounds</label><div class="seg" id="segAmbient"><button data-v="0">Off</button><button data-v="1">On</button></div></div>
      <div class="row sg"><label>HUD</label><div class="seg" id="segHud"><button data-v="0">Minimal</button><button data-v="1">Full</button></div></div>
    </section>
    <section class="mp"><h4>Graphics</h4>
      <div class="row"><label>Render distance</label><input id="sDist" type="range" min="350" max="1800" step="50"><span class="v" id="vDist"></span></div>
      <div class="row"><label>Render scale</label><input id="sScale" type="range" min="0.5" max="2" step="0.05"><span class="v" id="vScale"></span></div>
      <div class="row"><label>Grass density</label><input id="sGrass" type="range" min="0" max="1" step="0.05"><span class="v" id="vGrass"></span></div>
      <div class="row sg"><label>Shadows</label><div class="seg" id="segShadow"><button data-v="0">Off</button><button data-v="1">On</button></div></div>
      <div class="row sg"><label>Film look</label><div class="seg" id="segFx"><button data-v="0">Off</button><button data-v="1">On</button></div></div>
    </section>
    <section class="mp wide" id="mpAct"><h4>Actions</h4>
      <div class="actions"><button id="bJournal" class="story-only">Journal (J)</button><button id="bMap">Map (N)</button><button id="bBag">Bag (Tab)</button><button id="bStory" class="story-only">Restart story</button><button id="bTele" class="open-only">Teleport to cabin</button><button id="bPhoto">Take photo</button><button id="bFull" type="button"><i></i> Full screen</button><button id="bMode">Main menu</button><button class="primary" id="bResume">Resume</button></div>
    </section>
    <section class="mp wide" id="mpKeys"><h4>Keys</h4>
      <div class="help"><div><b>WASD</b>move</div><div><b>Arrows</b>look if no mouse lock</div><div><b>Shift</b>sprint</div><div><b>Space</b>jump</div><div><b>C</b>crouch</div><div><b>T</b>torch</div><div class="open-only"><b>G</b>fly</div><div><b>Tab</b>bag</div><div><b>N</b>map</div><div><b>H</b>hide HUD</div><div class="story-only"><b>J</b>journal</div><div class="story-only"><b>Y</b>switch goal</div><div><b>1 2 3</b>weapons</div><div><b>RMB</b>aim</div><div><b>R</b>reload</div><div><b>M</b>medkit</div><div><b>B</b>bandage</div><div><b>P</b>photo</div><div><b>E</b>drive / exit</div><div><b>V</b>view</div><div><b>Space</b>handbrake</div><div><b>Shift</b>boost</div><div><b>R</b>flip upright</div></div>
    </section>
  </div>
</div>
<div id="lids"><u></u><u></u></div>
<div id="bigmap" class="hidden"><canvas width="1400" height="1400"></canvas><div id="mapObj"></div><div class="cap">N or Esc to close &middot; click a goal to track it &middot; Y switches goal in game<span class="open-only"> &middot; double-click the map to teleport</span></div></div>

<div id="shot" class="hidden"><img id="shotImg" alt="Screenshot of the island"><div class="cap">Right-click or long-press the picture to save it &middot; click anywhere to close</div></div>

<div id="touch" class="hidden"><button id="tMenu" aria-label="Menu"><i></i><i></i></button><button id="tTorch" class="hidden">LIGHT</button><button id="tPush" class="hidden">PUSH</button><div id="stick"><i></i></div><div id="tbtns"><button id="tEnter" class="hidden">DRIVE</button><button id="tJump">JUMP</button><button id="tRun">RUN</button><button id="tFire" class="hidden">FIRE</button><button id="tBag">BAG</button></div></div>`;
