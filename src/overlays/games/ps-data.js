/* Shared game definitions for the CreatorOne LIVE games.
   Used by the app (Library -> game page: Gifts & Events, Customize, Lucky Wheel, Settings)
   and by the games themselves (defaults, names for pop-ups). Plain script: sets window.PSGAMES. */
(function () {
  const fmtL = (n) => (n >= 1e6 ? n / 1e6 + 'M' : n >= 1e3 ? n / 1e3 + 'K' : String(n));

  // ---- reusable event builders ----
  const amountEvents = (kind, verb, unitWord, list, cat, group, desc) => [
    { k: `${kind}_custom`, cat, group, n: 'Custom amount', d: 'Type your own number', icon: cat === 'help' ? 'minus' : 'plus',
      opts: [{ k: 'amount', label: 'Amount', type: 'num', def: 10000, unit: unitWord }] },
    ...list.map((a) => ({ k: `${kind}_${a}`, cat, group, n: `${verb} ${fmtL(a)}${unitWord === 'L' ? ' L' : ' ' + unitWord}`, d: desc(a), icon: cat === 'help' ? 'minus' : 'plus', amount: a })),
  ];
  const dur = (def, max = 600) => ({ k: 'duration', label: 'Duration', type: 'num', def, unit: 's', min: 1, max });
  const SAVE = (d) => ({ k: 'save', cat: 'help', group: 'Save', n: 'Save', d: d || 'Cancels a reset while its SAVE? countdown runs; sent with no reset running, it is kept as a shield for the next one', icon: 'shield' });
  const UNJAIL = { k: 'unjail', cat: 'help', group: 'Get out of jail', n: 'Unjail', d: 'Free right away', icon: 'shield' };
  const LESSJAIL = { k: 'lessjail', cat: 'help', group: 'Get out of jail', n: 'Less jail time', d: "Takes one Jail's worth of seconds off (free at zero)", icon: 'clock' };
  const JAIL = (what) => ({ k: 'jail', cat: 'hard', group: 'Jail', n: 'Jail', d: `Locked in a cage for a while, no moving or ${what} (more gifts, more time)`, icon: 'x', opts: [{ k: 'duration', label: 'Lasts', type: 'num', def: 10, unit: 's', min: 1, max: 600 }] });
  const BLIND = { k: 'blind', cat: 'hard', group: 'Vision', n: 'Blindness', d: 'The screen goes black for a few seconds. The counters stay readable.', icon: 'eyeOff', opts: [dur(5, 120)] };
  const FOLLOWS = { k: 'follows', cat: 'hard', group: 'Follows', n: 'Follows on / off', d: 'Switches follows off when on, on when off (follows still count in your stats)', icon: 'shuffle' };
  const RESETS = (resetDesc) => [
    { k: 'reset', cat: 'hard', group: 'Reset', n: 'Reset', d: resetDesc || 'Opens the SAVE? countdown; if nobody sends Save in time, the level starts over', icon: 'refresh', opts: [{ k: 'countdown', label: 'Countdown', type: 'num', def: 60, unit: 's', min: 0, max: 300 }] },
    { k: 'fullreset', cat: 'hard', group: 'Reset', n: 'Full reset', d: 'Opens the SAVE? countdown; if nobody sends Save in time, everything starts over', icon: 'refresh', opts: [{ k: 'countdown', label: 'Countdown', type: 'num', def: 60, unit: 's', min: 0, max: 300 }] },
    { k: 'instreset', cat: 'hard', group: 'Reset', n: 'Instant reset', d: 'The level starts over right away, with no Save timer. A save shield still stops it.', icon: 'refresh' },
    { k: 'instfull', cat: 'hard', group: 'Reset', n: 'Instant full reset', d: 'Back to level 1 right away, with no Save timer. A save shield still stops it.', icon: 'refresh' },
  ];
  const BODY = [
    { k: 'ragdoll', cat: 'hard', group: 'Body', n: 'Ragdoll', d: 'The player tumbles over and gets back up. First person: only the camera falls.', icon: 'user', opts: [{ k: 'strength', label: 'Strength', type: 'num', def: 1, step: 0.1, min: 0.1, max: 5 }, dur(2.5, 20)] },
    { k: 'fling', cat: 'hard', group: 'Body', n: 'Fling', d: 'Throws the player high into the air and away.', icon: 'up', opts: [{ k: 'strength', label: 'Strength', type: 'num', def: 1, step: 0.1, min: 0.1, max: 5 }] },
    { k: 'knockback', cat: 'hard', group: 'Body', n: 'Knockback', d: 'A hard shove that slides the player away.', icon: 'down', opts: [{ k: 'strength', label: 'Strength', type: 'num', def: 1, step: 0.1, min: 0.1, max: 5 }] },
  ];
  const SLAP = { k: 'slap', cat: 'hard', group: 'Body', n: 'Slap', d: 'A slap round the face: the head flicks to one side and springs back.', icon: 'x' };
  const MOVE_HELP = [
    { k: 'lowgrav', cat: 'help', group: 'Gravity', n: 'Low gravity', d: 'Jumps go higher and fall slowly, like on the moon.', icon: 'up', opts: [dur(20)] },
    { k: 'speed', cat: 'help', group: 'Speed', n: 'Super speed', d: 'The player runs much faster.', icon: 'zap', opts: [dur(20)] },
    { k: 'jump', cat: 'help', group: 'Jump', n: 'Super jump', d: 'Jumps go several times higher.', icon: 'up', opts: [dur(20)] },
  ];
  const MOVE_HARD = [
    { k: 'highgrav', cat: 'hard', group: 'Gravity', n: 'High gravity', d: 'The player feels heavy: short jumps and slower walking.', icon: 'down', opts: [dur(20)] },
    { k: 'reverse', cat: 'hard', group: 'Controls', n: 'Reverse controls', d: 'Forward is back and left is right.', icon: 'shuffle', opts: [dur(15)] },
    { k: 'slow', cat: 'hard', group: 'Speed', n: 'Slow walk', d: 'The player can only crawl along.', icon: 'down', opts: [dur(15)] },
  ];
  const WORLD = [
    { k: 'blackout', cat: 'hard', group: 'Vision', n: 'Blackout', d: 'The lights go out: the world turns dark for a while.', icon: 'eyeOff', opts: [dur(15)] },
    { k: 'quake', cat: 'hard', group: 'World', n: 'Earthquake', d: 'The ground shakes and the player stumbles around.', icon: 'refresh', opts: [dur(6, 60), { k: 'intensity', label: 'Intensity', type: 'num', def: 0.6, step: 0.1, min: 0.1, max: 2 }] },
    { k: 'tornado', cat: 'hard', group: 'World', n: 'Tornado', d: 'A twister appears nearby and drags the player around it.', icon: 'refresh', opts: [{ k: 'pull', label: 'Pull', type: 'num', def: 4, unit: 'm/s', min: 1, max: 20 }, dur(10, 60)] },
    { k: 'teleport', cat: 'hard', group: 'World', n: 'Teleport', d: 'The player is sent to another safe spot on the map.', icon: 'target' },
  ];
  const EQUIP = (bigName = 'Giant equipment', smallName = 'Tiny equipment') => [
    { k: 'giant', cat: 'help', group: 'Equipment', n: bigName, d: 'The equipment grows huge.', icon: 'up', opts: [{ k: 'size', label: 'Size', type: 'num', def: 2, unit: 'x', step: 0.5, min: 1.5, max: 5 }, dur(20)] },
    { k: 'tiny', cat: 'hard', group: 'Equipment', n: smallName, d: 'The equipment shrinks to a toy.', icon: 'down', opts: [{ k: 'size', label: 'Size', type: 'num', def: 0.5, unit: 'x', step: 0.1, min: 0.1, max: 0.9 }, dur(20)] },
  ];
  const MYSTERY = { k: 'mystery', cat: 'random', group: 'Random', n: 'Mystery gift', d: 'A surprise: one event from your list, picked by chance.', icon: 'star' };

  // ---- common game Settings tab (per game, counter label differs) ----
  const settingsSchema = (counter, opts = {}) => [
    { sec: 'Game', items: [
      { k: 'window', label: 'Window', d: "Fullscreen covers the whole screen, taskbar too. Borderless has no title bar. Windowed is a normal window you can move and resize. F11 switches Fullscreen and Windowed while you play.", type: 'select', options: [['fullscreen', 'Fullscreen'], ['borderless', 'Borderless'], ['windowed', 'Windowed']], def: 'fullscreen' },
      ...(opts.night ? [{ k: 'night', label: 'Night mode', d: opts.night, type: 'toggle', def: false }] : []),
    ] },
    { sec: 'Jail', items: [
      { k: 'cage', label: 'Cage look', d: 'What the Jail cage looks like.', type: 'select', options: [['iron', 'Iron bars'], ['gold', 'Gold bars'], ['ice', 'Ice block'], ['wood', 'Wooden crate']], def: 'iron' },
      { k: 'jailCard', label: 'Show the JAILED card', d: "JAILED with the time left and who sent it, while you're in jail.", type: 'toggle', def: true },
    ] },
    { sec: 'Gifts', items: [
      { k: 'spread', label: 'Spread big gifts over', d: 'How many seconds a gift is spread over. 0 (the default) shows it straight away; the game still fades it in smoothly.', type: 'num', def: 0, unit: 'sec', min: 0, max: 60 },
      { k: 'maxPer', label: 'Most per gift', d: 'The most one gift row adds or removes after the combo count is multiplied in.', type: 'num', def: 1000000, unit: 'units', min: 1 },
      { k: 'saveTimer', label: 'Save timer', d: 'How long viewers have to send Save after a Reset, before the level starts over. 0 resets at once. For a gift that skips it, pick Instant reset in Gifts & Events.', type: 'num', def: 60, unit: 'sec', min: 0, max: 600 },
    ] },
    { sec: 'Move and size', items: [
      { k: 'pos_counter', label: `${counter} left`, d: `${counter.toUpperCase()} LEFT, the number, the bar and the gift pop-ups under it.`, type: 'layout', def: 80 },
      { k: 'pos_level', label: 'Level and gear', d: 'The level, equipment and saves lines in the top-left corner.', type: 'layout', def: 100 },
      { k: 'pos_save', label: 'SAVE? card', d: "SAVE?, the save gift's picture and the countdown timer. It moves with the counter.", type: 'layout', def: 100 },
      { k: 'pos_resetby', label: 'Reset-by line', d: 'The RESET BY viewer line under the card. It moves with the card.', type: 'layout', def: 100 },
      { k: 'pos_timer', label: 'End-of-level timer', d: 'NEXT LEVEL IN 10 and the like, shown as each level finishes.', type: 'layout', def: 100 },
      { k: 'pos_jail', label: 'JAILED card', d: 'JAILED, the time left and who sent it.', type: 'layout', def: 100 },
      { k: 'pos_follows', label: 'Follows on / off', d: 'FOLLOWS ON or FOLLOWS OFF, when you use the Follows on / off gift.', type: 'layout', def: 100 },
      { k: 'pos_msgs', label: 'Messages', d: 'The game\'s messages in the bottom-left corner, like Level 2 or BLADDER FULL.', type: 'layout', def: 100 },
    ] },
  ];
  const levelsField = (label, unit, defs) => ({ k: 'levels', label, d: 'Applies when the next level starts.', type: 'levels', unit, def: defs });
  const walkField = { k: 'walk', label: 'Walking speed', d: 'How fast the player walks and runs.', type: 'choice', options: [['slower', 'Slower'], ['normal', 'Normal'], ['faster', 'Faster']], def: 'normal' };
  const shieldField = { k: 'shields', label: 'Save gifts can be stored for later', d: 'On: a Save sent when no reset is running is kept as a shield for the next reset. Off: a Save only rescues a reset that is counting down.', type: 'toggle', def: true };
  const counterStyle = { k: 'counterStyle', label: 'Counter style', type: 'counterstyle', def: { font: '', colour: '#ffffff', logo: '' } };
  const diff = (opts) => ({ k: 'difficulty', type: 'difficulty', options: opts, def: 'normal' });

  const GAMES = [
    {
      id: 'clear-snow', name: 'Clear the Snow', unit: 'snow', counter: 'Snow', c1: '#5b7cff', c2: '#c9e6ff', emoji: '❄️',
      desc: 'Blow the snow off the street before your chat buries you again. Gifts pile on snow, clear it, jail you and reset the level.',
      events: [
        ...amountEvents('clear', 'Clear', 'snow', [1500, 5000, 25000, 50000, 100000, 1000000], 'help', 'Clear snow', (a) => `${a.toLocaleString('en-US')} units of snow are cleared for you`),
        ...MOVE_HELP, EQUIP()[0], SAVE(), UNJAIL, LESSJAIL,
        ...amountEvents('add', 'Add', 'snow', [1500, 5000, 25000, 50000, 100000, 1000000], 'hard', 'Add snow', (a) => `${a.toLocaleString('en-US')} units of snow fall back`),
        ...BODY, ...MOVE_HARD, BLIND, ...WORLD, EQUIP()[1], FOLLOWS, ...RESETS().filter((e) => e.k !== 'fullreset'), JAIL('clearing'), MYSTERY,
      ],
      customize: [
        diff([['easy', 'Easy', 'Half the snow', 0.5], ['normal', 'Normal', 'Standard', 1], ['hard', 'Hard', 'More snow', 1.5], ['extreme', 'Extreme', 'Three times the snow', 3]]),
        levelsField('How much snow per level', 'snow', [1e6, 2e6, 3e6, 4e6, 5e6]), walkField, shieldField, counterStyle,
      ],
      settings: settingsSchema('Snow', { night: 'The game is played at night: moon and stars, lit windows and lamps, and a work light on your tool.' }),
    },
    {
      id: 'cut-grass', name: 'Cut the Grass', unit: 'grass', counter: 'Grass', c1: '#1f9d4c', c2: '#9be15d', emoji: '\u{1F33F}',
      desc: 'Mow an endless yard while your chat grows the grass back, cuts it for you, jails you and resets the level. Five yards to clear, from the back yard up.',
      events: [
        ...amountEvents('cut', 'Cut', 'grass', [1500, 5000, 25000, 50000, 100000, 1000000], 'help', 'Cut grass', (a) => `${a.toLocaleString('en-US')} blades are cut for you`),
        SAVE(), UNJAIL, LESSJAIL,
        ...amountEvents('grow', 'Grow', 'grass', [1500, 5000, 25000, 50000, 100000, 1000000], 'hard', 'Grow grass', (a) => `${a.toLocaleString('en-US')} blades grow back`),
        FOLLOWS, ...RESETS('Opens the SAVE? countdown; if nobody sends Save in time, the level starts over (cash and tiers kept)').filter((e) => e.k !== 'fullreset'), JAIL('cutting'),
        { ...BLIND, group: 'Mess with you', d: 'Their screen goes dark for a while (more gifts, more time)' },
      ],
      customize: [
        diff([['easy', 'Easy', 'Half the grass', 0.5], ['normal', 'Normal', 'Standard', 1], ['hard', 'Hard', 'More grass', 1.5], ['extreme', 'Extreme', 'Three times the grass', 3]]),
        levelsField('How much grass per level', 'grass', [1e6, 1.5e6, 2e6, 3e6, 4e6]), walkField, shieldField, counterStyle,
      ],
      settings: settingsSchema('Grass', { night: 'The game is played at night: moon and stars, lit windows and lamps, and a work light on your tool.' }),
    },
    {
      id: 'clean-skyscraper', name: 'Clean the Skyscraper', unit: 'dirt', counter: 'Dirt', c1: '#2a8fd6', c2: '#bfe8ff', emoji: '\u{1F3E2}',
      desc: 'Squeegee every dirty window on a tower, floor by floor, while your chat throws the dirt back on, jails you and resets the level.',
      events: [
        ...amountEvents('clean', 'Clean', 'dirt', [1500, 5000, 25000, 100000, 1000000], 'help', 'Clean dirt', (a) => `${a.toLocaleString('en-US')} dirt is cleaned off for you`),
        { k: 'drone', cat: 'help', group: 'Helpers', n: 'Cleaning Drone', d: 'Drones fly in and spray-clean windows near the player.', icon: 'star', opts: [dur(20)] },
        { k: 'sponge', cat: 'help', group: 'Helpers', n: 'Mega Sponge', d: 'A giant sponge sweeps down the tower and wipes whole floors.', icon: 'minus' },
        { k: 'rain', cat: 'help', group: 'Helpers', n: 'Super Rain', d: 'A cleaning downpour washes the floors around the player.', icon: 'minus', opts: [dur(15)] },
        { k: 'floorclean', cat: 'help', group: 'Helpers', n: 'Floor Clean', d: 'A sparkle wave cleans whole floors at once.', icon: 'star' },
        SAVE('Golden chains catch the falling platform and stop the reset while its countdown runs'), UNJAIL, LESSJAIL,
        ...amountEvents('add', 'Add', 'dirt', [1500, 5000, 25000, 100000, 1000000], 'hard', 'Add dirt', (a) => `${a.toLocaleString('en-US')} dirt lands back on the windows`),
        { k: 'drop', cat: 'hard', group: 'Platform', n: 'Platform Drop', d: 'The cradle drops a few floors before the emergency brake catches it.', icon: 'down' },
        { k: 'rope', cat: 'hard', group: 'Platform', n: 'Broken Rope', d: 'One rope slips: the cradle tilts and swings until it is fixed.', icon: 'x', opts: [dur(15)] },
        { k: 'wind', cat: 'hard', group: 'Platform', n: 'Extreme Wind', d: 'A gale swings the cradle on its ropes.', icon: 'x', opts: [dur(12)] },
        { k: 'motor', cat: 'hard', group: 'Platform', n: 'Broken Motor', d: 'The hoist motor fails: the cradle cannot move up or down.', icon: 'lock', opts: [dur(20)] },
        { k: 'theft', cat: 'hard', group: 'Tool', n: 'Equipment Theft', d: 'The cleaning tool is snatched away and brought back later.', icon: 'lock', opts: [dur(12)] },
        { k: 'tiny', cat: 'hard', group: 'Tool', n: 'Tool Shrink', d: 'The tool shrinks: smaller and slower until the timer ends.', icon: 'down', opts: [dur(20)] },
        { k: 'soap', cat: 'hard', group: 'Pranks', n: 'Soap Explosion', d: 'A soap canister bursts and foams over nearby windows.', icon: 'plus' },
        { k: 'eggs', cat: 'hard', group: 'Pranks', n: 'Egg Attack', d: 'Eggs fly at the tower and splat across the glass.', icon: 'plus' },
        { k: 'ragdoll', cat: 'hard', group: 'Pranks', n: 'Ragdoll', d: 'The cleaner topples over on the deck (left, right, forwards or backwards), then gets back up.', icon: 'x', opts: [dur(2.5, 20)] },
        { k: 'paint', cat: 'hard', group: 'Pranks', n: 'Paint Bomb', d: 'A paint bomb bursts and splashes colour over nearby windows.', icon: 'plus' },
        { ...SLAP, group: 'Pranks' }, FOLLOWS,
        ...RESETS('A cable snaps and the platform hangs by the last one; if nobody sends Save before the countdown ends, the level starts over'),
        JAIL('cleaning'), { ...BLIND, group: 'Mess with you', d: 'Their screen goes dark for a while (more gifts, more time)' },
        { k: 'randomtool', cat: 'random', group: 'Tool', n: 'Random Tool', d: 'A random cleaning tool for a while: Mega Cleaner, Power Scrubber, Pressure Washer, Foam Cannon or Sky Blaster.', icon: 'star', opts: [dur(20)] },
      ],
      customize: [
        diff([['easy', 'Easy', 'Less dirt, gentle pranks, more help', 0.5], ['normal', 'Normal', 'Standard', 1], ['hard', 'Hard', 'More dirt, strong pranks', 1.5], ['extreme', 'Extreme', 'Twice the dirt, wild pranks, less help', 2]]),
        levelsField('How much dirt per level', 'dirt', [2e5, 4e5, 6e5, 8e5, 1e6]),
        { k: 'cashPerWindow', label: 'Cash per window', d: 'Cash a player earns for each window they clean, on every level. Dirt viewers add pays the same.', type: 'num', unit: 'cash', def: 500, min: 0 },
        { k: 'prank', label: 'Prank strength', d: 'How strong the viewer pranks are: soap, eggs, paint, wind, a dropping platform, a stolen tool, a slap.', type: 'choice', options: [['gentle', 'Gentle'], ['normal', 'Normal'], ['strong', 'Strong'], ['wild', 'Wild']], def: 'normal' },
        { k: 'help', label: 'Help strength', d: 'How much the viewer helpers clean: drones, the mega sponge, rain and floor cleans.', type: 'choice', options: [['less', 'Less'], ['normal', 'Normal'], ['more', 'More']], def: 'normal' },
        { ...shieldField, label: 'Save shields', def: false },
        { k: 'delayComp', label: 'Stream delay compensation', d: 'TikTok LIVE shows your stream a few seconds late. When the Reset countdown reaches zero, the last cable holds a little longer (AWAITING FINAL RESCUE...) so a Save sent in the last seconds still counts.', type: 'toggle', def: true },
        { k: 'delaySecs', label: 'Compensation duration', d: 'How long the last cable holds after the countdown reaches zero, waiting for a late Save (0 to 60 seconds).', type: 'num', unit: 's', def: 10, min: 0, max: 60 },
        walkField, counterStyle,
      ],
      settings: settingsSchema('Dirt'),
    },
    {
      id: 'vacuum-marshmallows', name: 'Vacuum the Marshmallows', unit: 'marshmallows', counter: 'Marshmallows', c1: '#e0407b', c2: '#ffd1e3', emoji: '\u{1F36C}',
      desc: 'Vacuum a whole Christmas candy factory clean while your chat spills marshmallows, jams your vacuum and sets the Christmas Nightmare on you. Empty your canister into the silo, earn coins and upgrade to bigger vacuums.',
      events: [
        ...amountEvents('vac', 'Vacuum', 'marshmallows', [1500, 5000, 25000, 50000, 100000, 1000000], 'help', 'Vacuum marshmallows', (a) => `${a.toLocaleString('en-US')} marshmallows are vacuumed up for you`),
        { k: 'turbo', cat: 'help', group: 'Vacuum', n: 'Turbo suction', d: 'Double suction for 30 s per gift (adds up to 180 s)', icon: 'plus', opts: [{ k: 'per', label: 'Seconds per gift', type: 'num', def: 30, unit: 's' }, { k: 'max', label: 'Most', type: 'num', def: 180, unit: 's' }] },
        { k: 'better', cat: 'help', group: 'Vacuum', n: 'Better vacuum', d: 'The next vacuum', icon: 'plus' },
        { k: 'emptycan', cat: 'help', group: 'Canister', n: 'Empty the canister', d: 'The canister empties into the silo at once (its marshmallows count as delivered)', icon: 'minus' },
        { k: 'biggercan', cat: 'help', group: 'Canister', n: 'Bigger canister', d: 'A bigger canister until the level ends (up to x3)', icon: 'plus' },
        { k: 'levelup', cat: 'help', group: 'Level', n: 'Level up', d: 'Skip to the next factory', icon: 'plus' },
        SAVE('Cancels a reset while its SAVE? countdown runs (sent with no countdown running, it is kept as a shield)'), UNJAIL, LESSJAIL,
        ...amountEvents('spill', 'Spill', 'marshmallows', [1500, 5000, 25000, 50000, 100000, 1000000], 'hard', 'Spill marshmallows', (a) => `${a.toLocaleString('en-US')} marshmallows spill onto the factory floor`),
        { k: 'avalanche', cat: 'hard', group: 'Spill marshmallows', n: 'Marshmallow avalanche', d: '800 marshmallows pour down right in front of the player', icon: 'plus' },
        { k: 'refill', cat: 'hard', group: 'Spill marshmallows', n: 'Refill the factory', d: "Every marshmallow comes back (the level's own layout)", icon: 'refresh' },
        { k: 'jam', cat: 'hard', group: 'Vacuum', n: 'Jam the vacuum', d: 'The vacuum sucks nothing for 10 s per gift (adds up to 120 s)', icon: 'zap', opts: [{ k: 'per', label: 'Seconds per gift', type: 'num', def: 10, unit: 's' }, { k: 'max', label: 'Most', type: 'num', def: 120, unit: 's' }] },
        { k: 'worse', cat: 'hard', group: 'Vacuum', n: 'Worse vacuum', d: 'The previous vacuum', icon: 'zap' },
        { k: 'stuff', cat: 'hard', group: 'Canister', n: 'Stuff the canister', d: 'The canister is filled to the top: the player has to walk to the silo and empty', icon: 'plus' },
        { k: 'smallercan', cat: 'hard', group: 'Canister', n: 'Smaller canister', d: 'A smaller canister until the level ends (down to x0.5)', icon: 'zap' },
        { k: 'leveldown', cat: 'hard', group: 'Level', n: 'Level down', d: 'Back to the previous factory', icon: 'zap' },
        FOLLOWS,
        { k: 'reset', cat: 'hard', group: 'Reset', n: 'Reset level', d: 'The Christmas Nightmare comes: if nobody sends Save in time, the level starts over', icon: 'refresh', opts: [{ k: 'countdown', label: 'Countdown', type: 'num', def: 60, unit: 's', min: 0, max: 300 }] },
        { k: 'fullreset', cat: 'hard', group: 'Reset', n: 'Full reset', d: 'Back to level 1 with nothing (SAVE? countdown first)', icon: 'refresh', opts: [{ k: 'countdown', label: 'Countdown', type: 'num', def: 60, unit: 's', min: 0, max: 300 }] },
        RESETS()[2], RESETS()[3], JAIL('vacuuming'),
        { ...BLIND, group: 'Mess with you', d: 'Their screen goes dark for a while (more gifts, more time)' },
        { k: 'fling', cat: 'hard', group: 'Mess with you', n: 'Fling', d: 'The player is flung into the air and lands on their feet', icon: 'plus' },
        { k: 'ragdoll', cat: 'hard', group: 'Mess with you', n: 'Ragdoll', d: 'The player collapses onto the marshmallows and lies there, then gets back up', icon: 'x' },
        { k: 'flingrag', cat: 'hard', group: 'Mess with you', n: 'Fling + Ragdoll', d: 'The player is flung, tumbles through the air, lands and lies there', icon: 'x' },
        { ...SLAP, group: 'Mess with you' },
      ],
      customize: [
        diff([['easy', 'Easy', 'Half the marshmallows', 0.5], ['normal', 'Normal', 'Standard', 1], ['hard', 'Hard', 'A fifth more marshmallows', 1.2]]),
        levelsField('Marshmallows per level', 'marshmallows', [157500, 300000, 545000, 860000, 1240000]), walkField, shieldField, counterStyle,
      ],
      settings: settingsSchema('Marshmallows'),
    },
    {
      id: 'drain-volcano', name: 'Drain the Volcano', unit: 'L', counter: 'Lava', c1: '#e2521b', c2: '#ffc16b', emoji: '\u{1F30B}',
      desc: 'Suck a whole volcano dry with your extraction tools while your chat pours the lava back in, sets off eruptions and chains you over the lava. Five volcanoes to drain, from a cinder bowl to an underground magma cave.',
      events: [
        ...amountEvents('drain', 'Drain', 'L', [100000, 1000000, 10000000], 'help', 'Remove lava', (a) => `${a.toLocaleString('en-US')} litres of lava vanish`),
        { k: 'upgrade', cat: 'help', group: 'Tool', n: 'Upgrade tool', d: 'Next extraction tool (owned for this level)', icon: 'up' },
        SAVE('A sword of ice cuts the chains and carries you back, nothing lost'), UNJAIL, LESSJAIL,
        ...amountEvents('add', 'Add', 'L', [100000, 1000000, 10000000], 'hard', 'Add lava', (a) => `${a.toLocaleString('en-US')} litres of lava pour back in`),
        { k: 'downgrade', cat: 'hard', group: 'Tool', n: 'Downgrade tool', d: 'Back one extraction tool for this level', icon: 'down' },
        { k: 'eruption', cat: 'hard', group: 'Live events', n: 'Eruption', d: 'The volcano erupts: the ground shakes, lava bombs fly out of the lake and lava pours back in', icon: 'plus', opts: [{ k: 'share', label: "Share of the level's lava", type: 'num', def: 5, unit: '%', min: 0, max: 100 }, { k: 'litres', label: 'Exact litres (0 = use the share)', type: 'num', def: 0, unit: 'L', min: 0 }] },
        { k: 'fling', cat: 'hard', group: 'Live events', n: 'Fling', d: 'The player is flung into the air and lands on their feet (never into the lava).', icon: 'up' },
        { k: 'ragdoll', cat: 'hard', group: 'Live events', n: 'Ragdoll', d: 'The player collapses to the ground and lies there, then gets back up.', icon: 'down' },
        { k: 'flingrag', cat: 'hard', group: 'Live events', n: 'Fling + Ragdoll', d: 'The player is flung, tumbles through the air, hits the ground and lies there.', icon: 'up' },
        { ...SLAP, group: 'Live events' },
        { k: 'knockback', cat: 'hard', group: 'Live events', n: 'Knockback', d: 'A blast knocks the player backwards off their feet (always away from the lava).', icon: 'zap' },
        FOLLOWS,
        { k: 'fullreset', cat: 'hard', group: 'Reset', n: 'Full reset', d: 'Opens the SAVE? countdown; then everything starts over', icon: 'refresh', opts: [{ k: 'countdown', label: 'Countdown', type: 'num', def: 60, unit: 's', min: 0, max: 300 }] },
        { k: 'reset', cat: 'hard', group: 'Reset', n: 'Reset', d: 'Magma chains drag you toward the lava. If no one sends Save in time, the volcano resets', icon: 'refresh', opts: [{ k: 'countdown', label: 'Countdown', type: 'num', def: 60, unit: 's', min: 0, max: 300 }, { k: 'showCountdown', label: 'Show countdown', type: 'toggle', def: true }] },
        RESETS()[2], RESETS()[3],
        { ...JAIL('draining'), group: 'Viewer effects', d: 'Locked in a cage for a while (more gifts, more time); no moving, no draining' },
        { ...BLIND, group: 'Viewer effects', d: 'Their screen goes dark for a while (more gifts, more time)' },
      ],
      customize: [
        diff([['easy', 'Easy', 'Half the lava', 0.5], ['normal', 'Normal', 'Standard', 1], ['hard', 'Hard', 'One and a half times the lava', 1.5], ['extreme', 'Extreme', 'Twice the lava', 2]]),
        levelsField('How much lava per level', 'L', [1.05e6, 4.99e6, 9.99e6, 2e7, 5.04e7]), walkField, shieldField, counterStyle,
      ],
      settings: settingsSchema('Lava'),
    },
    {
      id: 'drink-water', name: 'Drink the Water', unit: 'L', counter: 'Water', c1: '#0b6bd3', c2: '#00d4ff', emoji: '\u{1F964}',
      desc: 'Drink a whole lagoon dry with a straw. Your chat pours the water back in, fills your bladder, locks the porta-potties and resets the level.',
      events: [
        ...amountEvents('drink', 'Drink', 'L', [100000, 1000000, 10000000], 'help', 'Remove water', (a) => `${a.toLocaleString('en-US')} litres vanish from the ocean`),
        { k: 'empty', cat: 'help', group: 'Bladder', n: 'Empty bladder', d: 'The bladder empties at once', icon: 'minus' },
        { k: 'bigger', cat: 'help', group: 'Bladder', n: 'Bigger bladder', d: 'Bladder size x1.25 per gift (until the level ends)', icon: 'plus' },
        { k: 'unlock', cat: 'help', group: 'Porta-potty', n: 'Unlock porta-potties', d: 'Opens them again at once', icon: 'lock' },
        { k: 'turbo', cat: 'help', group: 'Straw', n: 'Turbo sips', d: 'Drinking speed x1.5 per gift for 30 s each', icon: 'plus', opts: [{ k: 'per', label: 'Seconds per gift', type: 'num', def: 30, unit: 's' }] },
        { k: 'upgrade', cat: 'help', group: 'Straw', n: 'Upgrade straw', d: 'Next straw (owned for this level)', icon: 'up' },
        { k: 'treasure', cat: 'help', group: 'Treasure', n: 'Treasure drop', d: 'Treasure appears around the player (up to 10 per combo)', icon: 'star' },
        { k: 'levelup', cat: 'help', group: 'Level', n: 'Level up', d: 'The level is finished at once (its coins paid) and the next one starts; one level per gift', icon: 'up' },
        { k: 'plug', cat: 'help', group: 'Live events', n: 'Pull the Plug', d: 'A drain plug on the seabed is pulled: a whirlpool drains water, then the plug goes back', icon: 'minus', opts: [{ k: 'share', label: "Share of the level's water", type: 'num', def: 5, unit: '%' }] },
        { k: 'sponge', cat: 'help', group: 'Live events', n: 'Mega Sponge', d: 'A giant sponge drops into the sea, soaks up water and swells, then is lifted away', icon: 'minus', opts: [{ k: 'share', label: "Share of the level's water", type: 'num', def: 5, unit: '%' }] },
        { k: 'golden', cat: 'help', group: 'Live events', n: 'Golden Straw', d: 'The straw turns to polished gold and drinks faster for a while.', icon: 'up', opts: [dur(20)] },
        MOVE_HELP[0], SAVE('Cancels a reset during its SAVE? countdown (or a shield for the next one)'), UNJAIL, LESSJAIL,
        ...amountEvents('add', 'Add', 'L', [100000, 1000000, 10000000], 'hard', 'Add water', (a) => `${a.toLocaleString('en-US')} litres pour back into the ocean`),
        { k: 'fill', cat: 'hard', group: 'Bladder', n: 'Fill bladder', d: "The player's bladder fills by 35 % per gift (time for the porta-potty!)", icon: 'plus' },
        { k: 'tinybl', cat: 'hard', group: 'Bladder', n: 'Tiny bladder', d: 'Bladder size ÷1.25 per gift (until the level ends)', icon: 'minus' },
        { k: 'lock', cat: 'hard', group: 'Porta-potty', n: 'Lock porta-potties', d: 'Every porta-potty is locked for 20 s per gift (up to 180 s)', icon: 'lock' },
        { k: 'slowsip', cat: 'hard', group: 'Straw', n: 'Slow sips', d: 'Drinking speed ÷1.5 per gift for 30 s each', icon: 'minus' },
        { k: 'downgrade', cat: 'hard', group: 'Straw', n: 'Downgrade straw', d: 'Back one straw for this level', icon: 'down' },
        { k: 'leveldown', cat: 'hard', group: 'Level', n: 'Level down', d: 'Back to the level before, full again (coins and straws kept); one level per gift', icon: 'down' },
        { k: 'tsunami', cat: 'hard', group: 'Live events', n: 'Tsunami', d: 'A huge wave rolls in from the open sea and floods water back into the bay.', icon: 'plus', opts: [{ k: 'share', label: "Share of the level's water", type: 'num', def: 10, unit: '%' }] },
        { k: 'shrink', cat: 'hard', group: 'Live events', n: 'Straw Shrink', d: 'The straw shrinks: slower drinking and a shorter reach until the timer ends.', icon: 'down', opts: [dur(20)] },
        { k: 'clog', cat: 'hard', group: 'Live events', n: 'Clogged Straw', d: 'A fish gets stuck in the straw: no drinking until it pops out.', icon: 'x', opts: [dur(8)] },
        { k: 'theft', cat: 'hard', group: 'Live events', n: 'Straw Theft', d: 'A seagull steals the straw and flies off with it, then brings it back.', icon: 'x', opts: [dur(10)] },
        { k: 'fling', cat: 'hard', group: 'Live events', n: 'Fling', d: 'The player is flung into the air and lands on their feet.', icon: 'up' },
        { k: 'ragdoll', cat: 'hard', group: 'Live events', n: 'Ragdoll', d: 'The player collapses to the ground and lies there, then gets back up.', icon: 'down' },
        { k: 'flingrag', cat: 'hard', group: 'Live events', n: 'Fling + Ragdoll', d: 'The player is flung, tumbles through the air, hits the ground and lies there.', icon: 'up' },
        { ...SLAP, group: 'Live events' },
        BODY[2], MOVE_HARD[1], MOVE_HARD[2], BLIND, WORLD[2], FOLLOWS,
        { k: 'fullreset', cat: 'hard', group: 'Reset', n: 'Full reset', d: 'The Kraken grabs the player for the SAVE? countdown; if nobody sends Save in time, everything starts over', icon: 'refresh', opts: [{ k: 'countdown', label: 'Countdown', type: 'num', def: 60, unit: 's' }] },
        { k: 'reset', cat: 'hard', group: 'Reset', n: 'Reset', d: 'The Kraken rises in a storm, grabs the player and holds them for the countdown; if nobody sends Save, the water refills', icon: 'refresh', opts: [{ k: 'countdown', label: 'Countdown', type: 'num', def: 60, unit: 's' }, { k: 'showCountdown', label: 'Show countdown', type: 'toggle', def: true }, { k: 'kraken', label: 'Kraken size', type: 'num', def: 115, unit: '%' }] },
        RESETS()[2], RESETS()[3], JAIL('drinking'), MYSTERY,
      ],
      customize: [
        diff([['easy', 'Easy', 'Half the water, faster sips', 0.5], ['normal', 'Normal', 'Standard', 1], ['hard', 'Hard', 'Slower sips, pricier straws', 1.5], ['extreme', 'Extreme', 'Very slow sips, tiny bladder', 2]]),
        levelsField('How much water per level', 'L', [1.05e6, 4.99e6, 9.99e6, 2e7, 5.04e7]),
        { k: 'bladder', label: 'Starting bladder', d: 'Litres you can drink before a porta-potty trip, before upgrades. Applies when the next level starts.', type: 'num', unit: 'L', def: 560000, min: 1000 },
        { k: 'bladderMax', label: 'Biggest bladder', d: 'The most the bladder can grow to with upgrades and gifts.', type: 'num', unit: 'L', def: 73920000, min: 1000 },
        { k: 'drinkSpeed', label: 'Drinking speed', d: 'How fast every straw drinks. 1 is normal.', type: 'num', unit: 'x', def: 1, step: 0.1, min: 0.1, max: 10 },
        { k: 'straws', label: 'Straws', d: 'Applies when the game starts again.', type: 'shoplist', unit: 'coins', def: [['Party Straw', 0], ['Super Sipper', 750], ['Clear Gulper', 5400], ['Tide Hose Straw', 28100], ['Ocean Guzzler 9000', 117000], ['Slurpanator 6000', 2000000]] },
        { k: 'coinsPer1000', label: 'Coins per 1,000 litres', d: 'Coins earned for every 1,000 litres drunk. Treasure and the trader are not affected. Applies when the game starts again.', type: 'num', unit: 'coins', def: 3, min: 0 },
        { k: 'startCoins', label: 'Starting coins', d: 'Coins in hand when a new run starts (and after a full reset). Applies when the game starts again.', type: 'num', unit: 'coins', def: 0, min: 0 },
        walkField, shieldField, counterStyle,
      ],
      settings: settingsSchema('Water'),
    },
  ];
  window.PSGAMES = GAMES;
  window.PSTRIGGERS = [['gift', 'Gift'], ['follow', 'New follower'], ['share', 'Share'], ['subscribe', 'Subscriber'], ['like', 'Likes']];
})();
