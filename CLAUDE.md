# ZINO TD (folder and address: space-defense; it was called מגיני החלל until 23.12.2026)

A tower defense game for Dad and the family. Dad is not a programmer: answer in simple, warm Hebrew, describe changes
as what changed in the game, and end with a `**בקיצור:**` line.

- Open `index.html` in a browser to play. No packages and no build step; keep it opening by double-click (plain
  scripts, no ES modules).
- `js/maps.js` the 14 stages and their maps · `js/config.js` every number and every on-screen word · `js/engine.js` the rules (no screen) · `js/art.js` fortress and towers · `js/creatures.js` the robots of the first world and `js/cosmic.js` the beings of the dark one, as 3D models · `js/hero.js` the hero · `js/render.js` puts it on screen ·
  `js/main.js` taps, buttons, clock · `js/sound.js` sounds · `test/` run with `npm test`.

## Dad's rules for the game
- **One path, always.** One way in, one way out, never a fork or a second exit. A test guards this.
- **Ground and flying enemies, and every weapon hits both.** A test guards this. Flyers follow the same path.
- **The look** (he sent pictures): seen from above at an angle, flat pastel shapes without outlines, pale stone fortress
  with pointed roofs, tall pillars melting into pink mist, long shadows, pink/crimson/plum robots (every enemy is a robot, flying ones too; no animals or aliens). It floats in space
  (planet, stars). The path is long and winds around and into the fortress like a compound.
- Towers: laser, "רשת חשמל" (the electric net; `particle` in the code, once called particles. Dad: a new net opens in the air above and falls on the path, and with every strike a sheet of light drops on it; an electric net that lies on the path itself, in the shape of the path, and stays there; its pulses strike everyone on it. He did not want a spider web or a rolling ball; before that it was a freeze tower and a cannon with a stream), missiles, tesla coil (instead of the old plasma).
- **Lots of tower upgrades** (now 5 tracks of 5 levels per tower).

- **It is an app for tablets and phones** (`manifest.webmanifest`, `sw.js`, `icons/`). Installing it needs a web
  address (https); by double-click it runs as a plain page. A new file must be added to the list in `sw.js`.
- Fortress, towers and creatures are painted once into small pictures and reused, to stay smooth.
- The map can be slid with one finger and zoomed with two (or the mouse wheel).
- The game is saved between waves on the device. A change to the path or the towers' shape needs a new `v` in `save`.

## When changing things
- After a balance change run `npm test`: a mixed defence must win, a single kind of tower must not.
- Hebrew, right to left. Must stay readable and tappable on a phone, upright and on its side.
- A destroyed robot falls apart into its own parts (`takeApart` in `creatures.js`, falling and bouncing in `render.js`); a hurt one drops a part now and then.
- The missile tower is called "מיסל טאוור" and is tall and slim, with the missiles standing upright on top (never lying); they launch straight up, turn over and dive onto the path, and their smoke shows the whole way. It starts with three missiles at first, one more for every upgrade, and more rockets per shot. The extra rockets are only for show; the damage comes from the upgrade numbers.
- Upgrades open in a ring around the tower on the map (`#ring`), never in a menu below; the map slides to make room. Birds fly only behind the fortress. No vehicles: the heavy enemy is a walking robot with a drill and a claw.
- The installed game checks for a newer version when it opens or comes back to the screen, and loads it only when no wave is running. The opening screen shows the version time.
- Everything that is not play (pause, save, sound, how to play, restart, save and leave) lives in the three-dots menu; only the speed button stays beside it. The menu stops the clock.
- The barrel tower does not shoot: during a wave it makes explosive barrels and throws them by itself onto the path around it (Dad, 25.12.2026; before that the player dragged them by finger). They spread over its whole reach (`range` 3), up to `store` at once, and wait like mines.
- **The guided missile** (Dad, 25.12.2026): "טיל מונחה", `guided` in the code, only from world 2 on (`world: 1` in `config.js`, `offered` in the engine). It must cost at least 300. The missile is small and flies like a real one (Dad, 27.12.2026: natural, no rounds in the air): it rises slowly, goes over in one wide arc and lands nose down on the thickest crowd of enemies, follows it, and blows up in a wide radius. Every level of the upgrade `more` is one more whole missile, identical, standing in the silo and launched separately after the one before, to a crowd of its own; a red mark on the ground shows where.
- Leaving the play (from the menu, saved or not, or with the back button of the tablet) goes to the opening screen with the worlds; only "exit" there leaves the game altogether (Dad). It closes the app with `window.close()`; where that is refused a goodbye screen explains how to leave.
- The towers to buy stand at the top, never on the map (Dad), small and round in a gentle arch: under the top bar when the device is upright, inside the top bar when it lies on its side. The touch area is wider than the circle, so a finger can pick them.
- **Stages and worlds** (Dad): winning opens the next stage, with a completely different map and slightly stronger robots (`STAGE_HP` in `config.js`). Seven maps make a world, then the scenery changes: world 1 is the pink fortress, world 2 is dark space. Maps are in `js/maps.js`, the look of each world is `WORLDS` in `art.js` plus `body[data-world]` in `style.css`. Tests check every map. In a simulation an ordinary player wins about 60% of stage 1 and 40% of stage 14.
- Progress on the device: `td-stage` (highest open stage) and `td-stars`.
- **The opening screen** (Dad): the name ZINO TD, and every world is a planet with its own terrain (`planet` in `art.js`) and a road with a dot for each of its stages; a tap on an open dot plays it. Order is right to left: world 1 on the right, the next to its left, and every road starts on the right. The name is drawn in letters of its own (`logo` in `art.js`), in a fantasy style with changing colors, not a plain font. After the last stage of a world a rocket flies to the next planet (`fly` in `main.js`).
- The opening screen has no instructions (Dad: everyone knows how to play); they are only under "how to play" in the three-dots menu.
- The game opens zoomed in on the castle, the map as wide as the screen (Dad sent a picture); two fingers still zoom out to the whole map.
- The sounds of the towers were chosen by Dad (23.12.2026): laser 3, particles 2, missile 1, tesla 1, barrels 4 (`chosen` in `sound.js`). He found synthesized ones too simple, so they are recordings mixed in layers (`sounds/`, sources in `SOURCES.md`, only public domain). The other sounds are recordings too, three to choose from; he chose magic (3) for winning and the first of each for the rest. "Choose sounds" in the three-dots menu still lets each player pick others on their own device.
- Enemies he rejected: a tower of three cubes and a jet plane. In their place are a carrier with three ball robots in its basket (they jump out when it breaks) and a standing robot with rocket engines on its shoulders.
- Bosses come only in the last wave (Dad; a test guards this), and the way there is not too hard. The bosses are armored, so one kind of tower alone loses.
- **Towers stand only on platforms** (Dad: free building was too easy). Every map has 11 to 15, marked `o` in `maps.js`, next to the path; they stick out of the ground, and nothing tall stands right in front of one. A tap beside a platform counts as a tap on it.
- **Each world has enemies of its own** (Dad). World 2: deep-space beings of crystal, stone, fire and light (crystal warriors, comets, meteor golems, star keepers with three little stars, watchers, nebula wraiths, a crystal titan and a black hole). They have the numbers of the robots they stand in for; names in `COSMIC` in `config.js`.
- The tesla lightning (Dad) must be easy to see and visibly pass from one enemy to the next: thick bright bolts, one jump after the other (`strike` and `HOP` in `render.js`).
- **Stars** (Dad): 3 when no enemy or one got into the castle, 2 when two did, 1 for any other win. Winning a stage with 3 stars gives 150 extra money at the start of the next stage (`starBonus`).
- **The hero** (Dad, 31.12.2026): "גיבור החשמל", a knight of electricity who shoots lightning from both hands (`js/hero.js` the model, `TD.hero` in `config.js`, `sendHero`/`heroStrike` in the engine). In every stage from the start, free. He walks only on the last third of the path before the castle (`reach`), up to a visible electric border he cannot cross. A tap on the path sends him there, a finger on him leads him along, a tap on him opens his upgrades: 8 tracks of 10 levels, dear, and always another one to buy (`dearer`). Winning a stage makes them his for good (`td-skills` on the device): they go along to the next stage and the next world (Dad). A stage that is lost, left or restarted gives back what he came with, so money cannot be farmed by restarting. From each hand come eight thin streams that wriggle like snakes, not one big bolt (Dad; `snakes` in `render.js`). His storm bursts out of his hands in the same streams, to everyone around him, never from the sky (Dad).
- **Enemies are 15% stronger since 31.12.2026** (Dad: too weak; `hpScale`). The bosses have about the strength they had, with a bit more armor. The game must stay a challenge (Dad): the enemies grow 5.5% with every stage (`STAGE_HP`), to keep up with the hero. A test plays all 14 stages in a row; a careless player needs a few tries in some of them.

## Pictures and the tablet (31.12.2026)
The tablet's graphics chip once gave up in a crowded wave (stage 11): every canvas was wiped and the game smeared over an empty screen. So:
- Never make a canvas for each small picture. `picture` in `render.js` puts them on a few shared sheets (`SHEET`, `SHEETS`); only big ones have their own. Free a big canvas with `release`.
- `mend` in `main.js` notices a wipe (`R.wiped`) and paints everything again (`R.repair`, `stills`). A new canvas on the page must be painted again there too.
- To test it: Chrome's `Browser.crashGpuProcess` (devtools protocol) in the middle of a wave; the map, the towers and the pictures on the buttons must all come back.
