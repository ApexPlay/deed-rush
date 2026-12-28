# Cloudjar: design

An original quick card game for 2 to 5 players. You are rival weather-bottlers at a hilltop fair. Collect jars of weather, seal full shelves, charge the others to taste them, and send wind and storms at their stock. First to seal enough shelves wins. A game takes 10 to 15 minutes.

Name, theme, cards, numbers, text and art are our own. Never use names, wording, colours, layouts or art from any published card or board game, in the game, the code or the comments.

**Our own twists:** a breath budget where cards cost different amounts; a face-up windowsill to pick from; fees that work with any weather; wax that saves a shelf once; storm damage that hits leaders harder.

## 1. Words

| Word | Meaning |
|---|---|
| Glint (◆) | Unit of money |
| Purse | Your face-up money. Purse cards never return to your hand |
| Shelf | Your jars of one weather. One shelf per weather per player |
| Sealed | A shelf holding at least its full size, with at least one jar that is not a Rainbow |
| Breath | What you spend to play cards: 4 per turn, unused breath is lost |
| Windowsill | Three face-up cards beside the deck |
| Front | An effect card |

## 2. Deck: 112 cards

Card ids are fixed integers 0 to 111 in exactly the order below.

**Jars, 33 (ids 0-32), 1 breath**

| Key | Name | Full size | Fee by jars held | Value | Copies | Ids |
|---|---|---|---|---|---|---|
| drizzle | Drizzle | 3 | 1, 2, 4 | 1 | 5 | 0-4 |
| fog | Fog | 2 | 2, 4 | 2 | 4 | 5-8 |
| breeze | Breeze | 4 | 1, 2, 3, 6 | 1 | 6 | 9-14 |
| frost | Frost | 3 | 1, 3, 5 | 2 | 5 | 15-19 |
| sunbeam | Sunbeam | 3 | 2, 4, 7 | 3 | 5 | 20-24 |
| thunder | Thunder | 4 | 2, 3, 5, 9 | 4 | 5 | 25-29 |
| aurora | Aurora | 2 | 4, 8 | 5 | 3 | 30-32 |

**Prism Jars, 8 (33-40), 1 breath.** Count as either of two weathers.
drizzle/fog x2, value 2 (33-34); breeze/thunder x2, value 3 (35-36); drizzle/sunbeam x2, value 3 (37-38); frost/aurora x1, value 4 (39); frost/thunder x1, value 3 (40).

**Rainbow Jars, 2 (41-42), 1 breath.** Any weather. Value 0: cannot go in a purse or be used to pay.

**Coins, 25 (43-67), 1 breath.** 1◆ x8 (43-50), 2◆ x6 (51-56), 3◆ x5 (57-61), 4◆ x3 (62-64), 5◆ x2 (65-66), 8◆ x1 (67).

**Fronts, 44 (68-111)**

| Key | Name | Breath | Value | Copies | Ids | Card text |
|---|---|---|---|---|---|---|
| gust | Gust | 1 | 3 | 4 | 68-71 | Blow one jar off a rival's unsealed shelf and onto yours. |
| trade | Trade Wind | 1 | 2 | 4 | 72-75 | Swap one of your loose jars for a rival's. Sealed shelves stay put. |
| whirl | Whirlwind | 3 | 5 | 2 | 76-77 | Carry off a rival's whole sealed shelf. |
| umbrella | Umbrella | 0 | 3 | 5 | 78-82 | Open it when a front hits you. You stay dry. |
| private | Private Tasting | 1 | 1 | 8 | 83-90 | Pick a shelf and a guest. They pay its fee. |
| open | Open Tasting | 2 | 1 | 4 | 91-94 | Pick a shelf. Every rival pays its fee. |
| buzz | Crowd Buzz | 1 | 1 | 3 | 95-97 | Add to a tasting: the fee goes up by 3◆. |
| downpour | Downpour | 1 | 2 | 3 | 98-100 | Each rival pays 1◆ per shelf they have started, up to 4◆. |
| storm | Storm Damage | 1 | 3 | 3 | 101-103 | One rival pays 3◆, or 6◆ if they have a sealed shelf. |
| second | Second Wind | 1 | 1 | 6 | 104-109 | Draw 3 cards. |
| wax | Wax Seal | 1 | 3 | 2 | 110-111 | Fix to your sealed shelf: +2◆ fee, and it survives one Whirlwind. |

"Loose" means on an unsealed shelf.

## 3. Rules

**Setup.** Shuffle, deal 6 each, turn 3 face up as the windowsill. The seed picks who starts; play goes in seat order. **Goal:** 4 sealed shelves with 2 players, 3 with 3 to 5 players.

**Your turn**
1. **Draw 3** (5 if your hand is empty). The first may be a windowsill card, which is refilled at once; the rest come from the deck.
2. **Spend up to 4 breath** in any order:
   - put a jar on a shelf (1);
   - put a coin or front in your purse at its value (1, whatever the front costs to use);
   - use a front (its cost).
   Moving your own Prism or Rainbow Jars between legal shelves is free, in this step only.
3. **End.** With more than 8 cards in hand, discard down to 8.

**Shelves and wild jars**
- Extra jars may go on a full shelf. The fee stops at the last number, and all its jars count as sealed.
- Rainbows alone never seal a shelf and charge no fee.
- A received wild jar goes automatically to the legal shelf where its new owner has most jars that is not already full, otherwise the first legal weather in table order. They can move it on their turn. With Gust and Trade Wind the player choosing also chooses where their new jar goes.
- If a shelf stops being sealed for any reason, its wax is discarded.
- One wax per shelf. Wax cannot be used to pay, taken or moved.

**Paying**
- Pay from purse and shelves, sealed ones included, never from hand. The payer chooses.
- No change is given. A payment may exceed the debt, but may not include a card that could be left out with the debt still covered.
- If everything you can pay with is worth no more than the debt, all of it goes. With nothing to pay with, you pay nothing and are not asked.
- Coins and fronts go to the receiver's purse, jars to their shelves.
- Fees are fixed when the front is played. A later change to the shelf does not alter them.

**Fronts aimed at players**
- Each target may answer with an Umbrella from hand, on anyone's turn, at no breath cost.
- The attacker may cancel that Umbrella with one of their own, and so on. An even number of Umbrellas: the front works. Odd: it does nothing to that target.
- Everything used is discarded, and breath spent stays spent.
- Open Tasting and Downpour settle one target at a time in seat order from the attacker's left. An Umbrella protects only its holder.
- Whirlwind on a waxed shelf: if not blocked, the wax is discarded and the shelf stays.
- Whirlwind moves every jar on the shelf to the same weather shelf of the attacker.
- Second Wind and Wax Seal cannot be blocked.
- Up to 2 Crowd Buzz may join one tasting, each paying its own breath. Buzz and Umbrella have no use alone except as money.
- A front with no legal target or effect cannot be used (it can still go in a purse). Downpour needs a rival with a started shelf; a rival owing 0 is skipped.

**Winning.** Checked after every completed action or target. If two players qualify together, the player whose turn it is wins, then seat order from them. You can win on someone else's turn.

**Empty deck.** Shuffle the discard pile into a new deck. If both are empty, draw what there is and leave windowsill gaps. If a whole round passes with no card drawn or played, the game ends: most sealed shelves wins, then highest value on the table, then the earliest seat after the last player.

## 4. Data contract (engine types, all plain JSON)

```js
Weather = 'drizzle'|'fog'|'breeze'|'frost'|'sunbeam'|'thunder'|'aurora'
Card    = { id, type:'jar'|'prism'|'rainbow'|'coin'|'front', key, name, text, value, cost, weathers:Weather[] }
          // key: weather for jars, 'prism', 'rainbow', 'coin', or the front key. weathers: [] for coins and fronts
Shelf   = { jars:int[], wax:int|null }              // all seven weathers always present on every player
Seat    = { name:string, kind:'human'|'bot', level:'easy'|'normal'|'sharp'|null }

State   = { v:1, seq, rng, seats:Seat[], hands:int[][], purses:int[][], shelves:Record<Weather,Shelf>[],
            deck:int[], discard:int[], sill:(int|null)[3], turn, phase, breath, goal, idle,
            pending:Pending|null, winner:int|null }
phase   = 'draw'|'play'|'answer'|'discard'|'over'
Pending = { key, card, by, target, actor, blocks:int, due:int|null, queue:int[],
            take:int|null, give:int|null, weather:Weather|null, as:Weather|null, buzz:int[] }
          // actor: the seat that must decide now. due: glints owed, null when nothing is owed
          // queue: targets still to settle after this one

View    = { v:1, seq, you, seats, hand:int[], handCounts:int[], purses, shelves, deckCount,
            discardCount, discardTop:int|null, sill, turn, phase, breath, goal, pending, winner,
            sealed:int[], deadline:int|null, auto:boolean[] }
          // the only thing UI, AI and guests see. No deck, rng or other hands
```

`seq` rises by 1 with every accepted action. `deadline` is milliseconds left when sent, or null. `auto[seat]` means the computer is playing that seat for now.

**Actions** (`t` plus fields; the seat is passed separately)

```js
{t:'draw', sill:0|1|2|null}
{t:'jar', card, as}            {t:'purse', card}          {t:'move', card, as}      {t:'end'}
{t:'front', card, target?, take?, give?, as?, weather?, buzz?}
   // gust: target,take,as · trade: target,take,give,as · whirl: target,weather · private: target,weather,buzz
   // open: weather,buzz · storm: target · wax: weather · downpour, second: nothing
{t:'accept'}                   // let the front through, or let an Umbrella against you stand. Not legal when you owe
{t:'block', card}              {t:'pay', cards:int[]}     {t:'discard', cards:int[]}
```

**Events**, in the order they happened, for animation, sound and the log:

```js
{e:'start', first}  {e:'turn', seat}  {e:'draw', seat, n, sill:int|null, cards:int[]|null}   // cards null for other seats
{e:'jar', seat, card, as}  {e:'purse', seat, card}  {e:'move', seat, card, as}
{e:'front', seat, card, key, target:int|null, weather, buzz}  {e:'block', seat, card}
{e:'dry', target}                                   // the front was stopped for this target
{e:'pay', from, to, cards, due}  {e:'take', from, to, card, as}  {e:'swap', a, b, cardA, cardB}
{e:'whirl', from, to, weather}  {e:'waxbreak', seat, weather}
{e:'seal', seat, weather}  {e:'unseal', seat, weather}  {e:'discard', seat, cards}
{e:'shuffle'}  {e:'win', seat, reason:'shelves'|'stuck'}
```

## 5. Computer players

The AI gets only a `View`, so it cannot cheat. It scores each entry of `legalActions(view)` and takes the best.

- **Draw:** take the windowsill card if it completes or advances a shelf, or is an Umbrella, Whirlwind or Rainbow; else blind.
- **Priority in play:** win now; complete a shelf; Whirlwind the leader; Gust or Trade Wind for a jar it needs or one that stops a rival one jar from winning; best expected tasting (fee capped by what the target can pay); Second Wind early in the turn; advance the closest shelf; build a purse to about 6◆; wax the dearest sealed shelf; end.
- **Target:** most sealed shelves, then richest, then random.
- **Paying:** least harm. Purse first with the smallest overpay, then surplus jars, then jars on the least complete shelves. Break a sealed shelf last.
- **Umbrella:** always against Whirlwind or anything that would lose a sealed shelf or let the attacker win; against debts of 5◆ or more, or Gust on a shelf one short; otherwise save it. Keep one in hand, never put the last in the purse.
- **Discard:** lowest use first.

| Level | Behaviour |
|---|---|
| easy | 35% of choices are a random legal action (never a pointless `end` with a completing jar in hand); blocks only Whirlwind; ignores what rivals are close to |
| normal | As above, with a little score noise |
| sharp | No noise; plans the whole turn's breath by trying sequences up to 4 plays deep over its own cards; counts seen Umbrellas |

One choice must take under 50 ms. Bots wait 700 to 1300 ms per step (250 ms on Fast).

## 6. Online play

**What WizChess does and what we reuse.** Its `peer.js` uses vendored PeerJS 1.5.5: browsers connect directly by WebRTC and the free public PeerJS service only introduces them, so we need no server. The host's page is the authority. Reuse: 6-character codes from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, an id prefix, stored host token so a reload reclaims the code, 5 s ping, 20 s silence limit, redial back-off, message validation and failure texts.

**What must change.** It has one guest and sends the seed and all turns for replay, which would reveal every hand. Cloudjar has up to 4 guests in a star around the host, and sends each guest only their own `View` and filtered events after every action. Known limit: the host's browser holds all hands, so a determined host could look. Fine among friends; say so in Help.

**Messages** (JSON strings, 64 KB cap; unknown or malformed ones dropped, 20 bad ones closes the link)

| Message | From | Fields |
|---|---|---|
| hello | guest | proto, key (32 hex, secret, never shown to others), name |
| lobby | host | lobby |
| view | host | game, view, events |
| act | guest | game, seq, action |
| no | host | error, followed by a fresh view |
| full / old / started / bye | either | none |
| ping / pong | either | none |

The host maps a link to a seat by key and ignores any seat named in a message. `act` with an old `seq` is refused, which makes double taps harmless.

**Timing.** Turn: 90 s from the last action; answer: 30 s. On expiry the computer makes that one decision (for a turn: ends it, after drawing if needed). A seat with no Umbrella must not give itself away: when `legalActions` offers only `accept`, the player's own page accepts after a random 0.9 to 2 s.

**Disconnects.** The seat is held and shown as "reconnecting". After 30 s the computer plays it (`auto`), and the player takes over again when they return with the same key, even after a reload. Leaving on purpose hands the seat to the computer for good. If the host drops, guests see "Waiting for the host" and redial; the host's reload restores the saved table and code. If the host leaves on purpose, the game ends for all. New people cannot join once started. Some school, work and mobile networks block direct connections: show the plain explanation.

**Lobby.** Host has seat 0. Seats 1 to 4 are each Open, Computer (level) or Closed. Start needs 2 or more filled seats; open seats left at start close. Invite link: `#room=ABC234`. Rematch: host only, same seats, new `game` number.

## 7. Look and sound

Bright, airy and handmade: glass jars on wooden shelves in a window at midday. Flat inline SVG with a 3px ink outline and one highlight stroke on glass.

| Token | Value | Use |
|---|---|---|
| --sky | #D6E9F0 | page |
| --sky-deep | #A9CFDD | panels behind rivals |
| --card | #FBFCF8 | card face, dialogs |
| --ink | #1C2F3E | text, outlines |
| --ink-soft | #4A6172 | secondary text |
| --wood / --wood-dark | #C98F5A / #8A5730 | shelves, windowsill |
| --go | #D4472F | main button (white text) |
| --glint | #E0A21B | money (ink text) |
| --ok / --danger | #2C7A5B / #A8263A | sealed / you owe |
| drizzle, fog, breeze, frost | #4F86B5, #A3ABB3, #6FBF9B, #A4E0EC | jar contents |
| sunbeam, thunder, aurora | #F4BC3A, #6B589F, #DB6A9E | jar contents |

Every weather also has its own icon and pattern (slanted drops, soft bands, curls, crystals, rays, bolts, ribbons), so colour is never the only cue. Fonts: headings `"Trebuchet MS", "Gill Sans", sans-serif` bold; body `system-ui, sans-serif`; money uses tabular figures. Radius 12px, cards 10px. Spacing 4/8/12/16/24. Card ratio 5:7. Tap targets 44px or more. Motion: card moves 260 ms ease-out, seal 500 ms cork pop, whirlwind 700 ms spiral; `prefers-reduced-motion` turns moves into fades.

Sounds: draw, place, coin, gust, swap, whirl, block, tasting, storm, seal, unseal, turn, tick, win, lose, tap, error. Optional soft wind ambience, off by default.

## 8. Screens

**Home:** logo, Continue (if saved), Play the computer, Play with friends, How to play, Settings.
**Setup:** 1 to 4 computer players, level, Start. **Friends:** name, Create room, or code and Join. **Lobby:** large code, Copy link, seat list, Start.

**Table, 390px portrait (top to bottom, no sideways page scroll)**
1. Bar, 44px: menu, whose turn, goal, sound.
2. Rivals: one compact panel each: name, hand count, purse total, sealed count, seven small shelf pips with counts. Two per row (one rival: full width). Tap to open full detail.
3. Middle strip: deck, three windowsill cards, last discard, one-line log (tap for full log).
4. Your shelves: seven columns with icon, count/size, fee and sealed cork; purse total at right end.
5. Prompt line and buttons: breath as 4 dots, End turn.
6. Hand: overlapping fan, sideways scroll inside itself. Tap lifts a card and opens the action sheet: large card, text, its legal choices ("Put on Fog shelf", "Purse 3◆", "Use, 1 breath").

**Laptop, 1000px and up:** rivals across the top with real mini cards, middle row centred, your shelves below it, hand along the bottom, log in a 260px right column. Cards 96px wide, hover lifts. Keys: 1-9 choose card, Enter confirm, E end turn, Esc cancel.

**Choosing targets:** after Use, legal rivals or jars glow and the rest dim; the prompt says what to tap; Cancel is always there. Last step is one Confirm with the outcome ("Mia pays 7◆").
**Answer sheet** (rises over the table, never hides your shelves): what is happening, who did it, Umbrella button if you have one, Let it happen or the payment picker. The picker starts with `suggestPayment`, shows "Selected 5 of 4◆" and "No change is given" when over.
**End:** winner, everyone's shelves, Play again, Home.

Rules help is written from section 3 in short cards with pictures. Use the texts in this file; no wording from other games.

Accessibility: buttons are real buttons, cards have `aria-label`, prompts are in an `aria-live="polite"` region, focus moves into sheets and back.

## 9. Files, owners and exports

Plain ES modules, relative imports, no build, no external requests except PeerJS connections. Each engineer edits only their own files and works in their own worktree. Until integration use private stubs matching these signatures, not committed.

| File | Owner | Purpose |
|---|---|---|
| package.json | A | `{"type":"module","private":true,"scripts":{"test":"node --test"}}` |
| js/cards.js | A | Deck data |
| js/rules.js | A | Pure engine |
| js/ai.js | A | Computer choices |
| js/table.js | A | Authority that runs a game: bots, clocks, subscribers |
| test/rules.test.js, test/ai.test.js, test/table.test.js | A | Node tests |
| index.html, .nojekyll | B | Page shell |
| css/style.css | B | All styles |
| js/main.js | B | Start-up, navigation, session wiring |
| js/screens.js | B | Home, setup, friends, lobby, help, settings, end |
| js/board.js | B | Table rendering, hand, sheets, target picking |
| js/motion.js | B | Event animation, log text, sound calls |
| js/store.js | B | Settings and solo save |
| js/art.js | C | SVG art |
| js/audio.js | C | WebAudio |
| js/net.js | C | Room protocol, no DOM |
| js/peer.js | C | PeerJS links |
| js/vendor/peerjs-1.5.5.min.js, js/vendor/LICENSE-peerjs.txt | C | Copied from `C:\Users\snka\spoils-chess\js\vendor` |
| test/net.test.js, test/art.test.js | C | Node tests |

### A

```js
// cards.js
export const WEATHERS   // Weather[] in deck order
export const WEATHER    // Record<Weather,{name,size,fees:int[],colour:'#hex'}>  colours as in section 7
export const CARDS      // Card[112], CARDS[id].id === id
export const card = id => CARDS[id]

// rules.js  (never mutates its input; uses only state.rng for chance)
export function newGame({seats, seed})            // -> {state, events}; seed: uint32
export function apply(state, seat, action)        // -> {ok:true,state,events} | {ok:false,error:string}
export function viewFor(state, seat)              // -> View, with deadline null and auto all false
export function eventsFor(events, seat)           // -> events with other seats' drawn cards set to null
export function legalActions(view)                // -> Action[] for view.you; [] when it is not their decision
   // every legal draw, jar, purse, move, front (with 0, 1 and 2 buzz), accept, block, end.
   // pay and discard: one suggested action only; use the checks below for others
export function suggestPayment(view)              // -> int[]
export function checkPayment(view, cards)         // -> {ok, total, due, error?}
export function shelfInfo(view, seat, weather)    // -> {count,size,sealed,fee,wax:boolean}
export function whoActs(viewOrState)              // -> seat | null

// ai.js
export function choose(view, level, random)       // -> Action, always legal; random: () => [0,1)

// table.js
export function createTable({seats, seed, saved, pace, limits, clock})
   // saved: snapshot() string or undefined; a bad one throws. pace:'normal'|'fast'
   // limits: null | {turn:ms, answer:ms}. clock: {now,setTimeout,clearTimeout}, defaults to the real one
   // -> {
   //   act(seat, action, seq) -> {ok, error?}     // a stale seq is refused
   //   view(seat) -> View                         // with deadline and auto filled in
   //   subscribe(seat, fn(view, events)) -> off() // fires after each accepted action; not on subscribe
   //   setAuto(seat, on), snapshot() -> string, destroy() }
```

### Session: what B plays through, solo or online

```js
Session = { online:boolean, you:int, view() -> View, act(action) -> void,
            on(fn) -> off(),        // fn({type:'update', view, events}) or fn({type:'refused', error, view})
            leave() }
```

B builds the solo one in `main.js` around `createTable`. C returns the same shape from `net.js`. B never checks which it has, apart from `online`.

### B

```js
// store.js
export const settings   // {name, level, rivals, fast, sound, volume, ambience}
export function saveSettings(patch)
export function loadSolo() /* string|null */   export function saveSolo(text)   export function clearSolo()
// board.js
export function mountBoard(root, session, {onExit, onAgain}) // -> unmount()
// motion.js
export function playEvents(root, events, view)               // -> Promise, resolves when done
export function describe(event, view)                        // -> string | null, log line
// screens.js: showHome, showSetup, showFriends, showLobby(room), showHelp, showSettings, showEnd
```

Events queue: finish or skip an animation before drawing the next view; if more than 3 updates wait, jump to the newest. The solo game saves after each update under `cloudjar-v1-solo`; settings under `cloudjar-v1-settings`. All storage access is in try/catch. Names are inserted with `textContent` only.

### C

```js
// art.js  (strings of SVG; decorative parts aria-hidden)
export function artDefs()                          // one hidden <svg> with shared patterns; B inserts it once in <body>
export function cardFace(id, {compact=false}={})   // viewBox 0 0 200 280; compact: big icon, value and cost, no text
export function cardBack()
export function weatherIcon(weather)               // viewBox 0 0 48 48
export function icon(name)                         // 'glint','breath','cork','wax','umbrella','menu','sound','mute','copy','wifi'
export function avatar(n)                          // n 0-4, five different bottlers, viewBox 0 0 64 64
export function logo()                             // viewBox 0 0 360 120

// audio.js
export function unlock()                           // call on first tap; safe to repeat
export function play(name)                         // names in section 7; unknown or locked: does nothing
export function setAudio({sound, volume, ambience})// volume 0-1

// net.js
export function cleanCode(text)                    // -> 'ABC234' | null
export function createRoom({name, connect})        // host
export function joinRoom({code, name, connect})    // guest
export function resumeRoom({connect})              // -> Room | null, from saved data after a reload
   // connect: the peer.js export; tests pass an in-memory one
Room = { host:boolean, lobby() -> Lobby, on(type, fn) -> off(), setSeat(i, {kind, level}), start(), rematch(),
         session() -> Session|null, leave() }
Lobby = { code, playing:boolean, you, seats:[{name, kind:'host'|'guest'|'bot'|'open'|'closed', level, online}] }
   // events: 'lobby'(Lobby), 'start'(Session) for first game, rematch and resume,
   //         'status'({phase:'connecting'|'open'|'waiting'|'failed', text, canRetry}), 'closed'(reason text)
   // Room also has retry()

// peer.js
export function connect(opts)
   // host:  {role:'host', code, token, onCode(code), onLink(link), onStatus(status)}
   // guest: {role:'guest', code, onLink(link), onStatus(status)}
   // link:  {send(text), close(), onText(fn), onClose(fn)}
   // -> {retry(), stop(delayMs)}
```

`net.js` runs the host's game with `createTable({limits:{turn:90000,answer:30000}})` and `setAuto`. It keeps `cloudjar-v1-room` (role, code, host token, own key, seat keys and table snapshot). PeerJS loads only when playing online, by a script tag resolved from `import.meta.url`. Id prefix: `cloudjar-v1-`. Set `proto` to 1.

## 10. Tests and first integration

**A:** deck counts, ids and total; each front's effect; block chains of 1, 2 and 3 for single and multi-target fronts; payment too small, exact, over, needless card, nothing to pay with, Rainbow refused; wild jars moving and unsealing; wax against Whirlwind and on breaking; hand limit; win on another's turn; empty deck; views contain no other hand, deck or rng; 200 seeded bot games at mixed levels and sizes finish, keep all 112 cards exactly once after every action, and average under 40 turns per player (tune fees or goal if not, and update this file).
**C:** in-memory room with 3 guests: join, full, bad messages, stale `seq`, drop and return with the same key, host resume, no message to a guest contains another hand. Art: every card id and icon returns well-formed SVG.
**B:** one browser look at 390px and laptop: a full solo game, console errors, sideways overflow.

**Order:** merge A, then C, then B. Then check once: one solo game, one two-browser online game with a reload on each side, and served from a subpath.
