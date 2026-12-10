// Tutorials shown on the Tutorials page. Add or edit guides here.
// Each guide: id, title, desc, cat, icon, mins, steps[] ({ t: title, d: text }), optional video (YouTube link), optional go (page to open).
window.TUTORIALS = [
  {
    id: 'start', cat: 'Getting started', icon: 'radio', mins: 2, go: 'live',
    title: 'Connect your TikTok LIVE',
    desc: 'Link CreatorOne to your stream so gifts, likes and viewers come in live.',
    steps: [
      { t: 'Go LIVE first', d: 'Start your LIVE on TikTok (phone or TikTok LIVE Studio). CreatorOne can only connect to a stream that is already live.' },
      { t: 'Type your @username', d: 'On the Home or LIVE page, type your TikTok username (without the @) in the box.' },
      { t: 'Press Connect', d: 'After a few seconds the pill at the top turns pink and says "LIVE · @you". Gifts, likes and chat now show up on the LIVE page.' },
      { t: 'Turn on auto-connect (optional)', d: 'In Settings, save your username and switch on "Connect automatically when CreatorOne opens".' },
    ],
  },
  {
    id: 'studio', cat: 'Overlays', icon: 'layers', mins: 3, go: 'overlays',
    title: 'Add overlays to TikTok LIVE Studio',
    desc: 'Put the Coin Jar, goals, alerts and more on your stream.',
    steps: [
      { t: 'Copy an overlay link', d: 'Open the Overlays page and press the copy button next to the overlay you want.' },
      { t: 'Add a Link source', d: 'In TikTok LIVE Studio, click Add Source → Link and paste the link.' },
      { t: 'Size and place it', d: 'Drag the corners to resize it and move it where you want on your scene.' },
      { t: 'Keep CreatorOne open', d: 'The overlays get their live data from CreatorOne, so keep the app open and connected while you stream.' },
    ],
  },
  {
    id: 'obs', cat: 'Overlays', icon: 'layers', mins: 2, go: 'overlays',
    title: 'Add overlays to OBS',
    desc: 'Using OBS instead? Overlays work as a Browser source.',
    steps: [
      { t: 'Copy an overlay link', d: 'On the Overlays page, press the copy button next to the overlay.' },
      { t: 'Add a Browser source', d: 'In OBS, click + in Sources → Browser, give it a name and paste the link into URL.' },
      { t: 'Set the size', d: 'Set the width and height (for example 800 × 600) and press OK. Drag it into place.' },
      { t: 'Refresh if needed', d: 'If an overlay stops updating, right-click it in OBS and choose Refresh cache of current page.' },
    ],
  },
  {
    id: 'goals-overlay', cat: 'Overlays', icon: 'heart', mins: 3, go: 'overlays',
    title: 'Set up a Like Goal or Coin Goal',
    desc: 'Choose a target, a style and your colours.',
    steps: [
      { t: 'Set the goal', d: 'On the Like Goal card, type your target (for example 10000) and a title.' },
      { t: 'Choose what happens when it is reached', d: '"Increase goal" raises the target by the amount you choose. "Stay at goal" shows Goal reached.' },
      { t: 'Pick a style', d: 'Use the ‹ › arrows on the preview to flip between the 5 styles.' },
      { t: 'Customize it', d: 'Press Customize to change the font, size and colours, or turn the progress bar, title or percentage on and off.' },
      { t: 'Change it any time', d: 'Changes you make in CreatorOne show up on your stream straight away. You only add the link to TikTok LIVE Studio once.' },
    ],
  },
  {
    id: 'jar', cat: 'Overlays', icon: 'gift', mins: 2, go: 'overlays',
    title: 'Use the Coin Jar',
    desc: 'Watch gifts pile up in a jar on your stream.',
    steps: [
      { t: 'Add it to your stream', d: 'Copy the Coin Jar link from the Overlays page and add it as a Link source.' },
      { t: 'Test it', d: 'Press Test on the Coin Jar card to drop a fake gift in and check it looks right.' },
      { t: 'Bigger gifts, bigger pieces', d: 'Every gift drops in as its own picture. More expensive gifts are bigger in the jar.' },
      { t: 'Empty it', d: 'The jar keeps filling between streams. Press Reset jar (twice) to empty it.' },
    ],
  },
  {
    id: 'monthly', cat: 'Streaming', icon: 'target', mins: 2, go: 'live',
    title: 'Monthly goals and valid days',
    desc: 'Track your hours, valid days, coins and followers each month.',
    steps: [
      { t: 'Where to find them', d: 'Your monthly goals are on the Home and LIVE pages.' },
      { t: 'What a valid day is', d: 'A day counts as valid once you have been LIVE for at least 1 hour that day.' },
      { t: 'On track or behind', d: 'The white tick on each bar shows where you should be today. Green "On track" means you are ahead of it.' },
      { t: 'Change your goals', d: 'Press Edit goals to set your own targets. Everything resets on the 1st of each month.' },
      { t: 'Only counts when connected', d: 'Progress only counts while CreatorOne is connected to your LIVE.' },
    ],
  },
  {
    id: 'past', cat: 'Streaming', icon: 'clock', mins: 1, go: 'live',
    title: 'See your past LIVEs',
    desc: 'Look back at how each stream went.',
    steps: [
      { t: 'Scroll down on the LIVE page', d: 'Past LIVEs are listed under Activity and Top gifters.' },
      { t: 'Open a stream', d: 'Click a stream to see gifts, comments, shares, coins per hour and the top 5 gifters.' },
      { t: 'This month or all time', d: 'Use the switch at the top right of the list.' },
    ],
  },
  {
    id: 'drink-ocean', cat: 'Games', icon: 'gamepad', mins: 3, go: 'library',
    title: 'Play Drink the Ocean on your LIVE',
    desc: 'Walk the island, drink the ocean through a straw, collect treasure and don’t forget to pee.',
    steps: [
      { t: 'Open the game', d: 'Go to Library → LIVE games and press Play on Drink the Ocean. It opens fullscreen (press F11 to switch to a window).' },
      { t: 'Add it to TikTok LIVE Studio', d: 'Add Source → Window Capture → pick "CreatorOne - Drink the Ocean".' },
      { t: 'Move and look', d: 'Click to play. W A S D to walk, mouse to look, Shift to run, Space to jump. Esc opens the menu.' },
      { t: 'Drink!', d: 'Walk to the edge of the lagoon in the middle of the island, look at the water and hold left click. As it drops, walk further down to reach it. Drink it all and the next level starts after a 10 second countdown, with more water.' },
      { t: 'Pee when you’re full', d: 'When the bladder bar is full you can’t drink. Walk into the blue porta potty, look at the hole and hold E.' },
      { t: 'Collect treasure', d: 'Treasure washes up on the beach as the sea goes down. Look at it and press E to put it in your bag.' },
      { t: 'Trade at the Sip Shop', d: 'Press E at the merchant. Sell your bag, then buy better straws and upgrades like Suction Power, Iron Bladder and Quick Flush.' },
      { t: 'Gift events', d: 'Press Gift events on the game to choose which gift does what: add water, lock the porta-potty, jail, blindness, reset… or help you with turbo sips, treasure drops and saves.' },
    ],
  },
  {
    id: 'library', cat: 'App', icon: 'gamepad', mins: 1, go: 'library',
    title: 'Add games to your Library',
    desc: 'Launch the games you stream in one click.',
    steps: [
      { t: 'Press Add game', d: 'On the Library page, press Add game.' },
      { t: 'Choose the game', d: 'Press Browse and pick the game’s .exe, or paste a link like roblox:// or steam://rungameid/730.' },
      { t: 'Add cover art (optional)', d: 'Click the cover box to choose a picture, and add a group like "Stream games".' },
      { t: 'Play', d: 'Hover a game and press the play button, or double-click it.' },
    ],
  },
  {
    id: 'update', cat: 'App', icon: 'refresh', mins: 1, go: 'settings',
    title: 'Updating CreatorOne',
    desc: 'New features arrive automatically.',
    steps: [
      { t: 'It checks by itself', d: 'CreatorOne checks for updates when it opens and every few hours.' },
      { t: 'Restart to update', d: 'When a bar says "Update ready", press Restart to update. The app closes, updates and opens again.' },
      { t: 'Check now', d: 'You can also press Check for updates in Settings.' },
    ],
  },
  {
    id: 'help', cat: 'Getting started', icon: 'bell', mins: 2,
    title: 'Troubleshooting',
    desc: 'Fixes for the most common problems.',
    steps: [
      { t: '"isn\'t LIVE right now"', d: 'Go LIVE on TikTok first, then press Connect. Check the username has no spaces or typos.' },
      { t: 'Too many connection attempts / blocked', d: 'TikTok sometimes blocks for a moment if you connect many times in a row. Wait a minute and try again.' },
      { t: 'Overlays not moving', d: 'Make sure CreatorOne is open and connected. In OBS, refresh the browser source.' },
      { t: 'Gift pictures missing', d: 'On the Overlays page, press Update gifts.' },
      { t: 'Still stuck?', d: 'Ask in the agency Discord with a screenshot of the problem.' },
    ],
  },
];
