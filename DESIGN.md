# Midnight Barter: design (revision 2)

An original quick card game for 2 to 5 players. You are rival traders at a city's night market. Collect goods in coloured sets, bill the others for what you stock, pinch, swap and haul goods away, and complete 3 sets first. A game takes 10 to 15 minutes.

It uses the familiar rhythm of set-collection card games (draw 2, play up to 3, hold 7, complete 3 sets), so anyone who knows the type can sit down and play. It is its own game: name, theme, sets, deck, numbers, card names, text, palette and art are ours. Never use names, wording, colours, layouts or art from any published card or board game, in the game, the code or the comments. The theme is goods on market stalls: no land, buildings or street names.

**Our own touches:** a bill works with any of your sets; the Lamp Levy grows with how widely a rival trades; Called-In Debt hits leaders harder; a Strongbox saves a set once.

**The title is provisional.** `GAME` in `js/cards.js` holds the title and storage prefix. No other code, page or art may spell out either. The folder stays `cloudjar`.

**Changed from revision 1:** see section 11.

## 1. Words

| Word | Meaning |
|---|---|
| Glint (◆) | Unit of money |
| Purse | Your face-up money. Purse cards never return to your hand |
| Set | Your goods of one colour. One set per colour per player |
| Complete | A set holding at least its full size, with at least one card that is not a Joker |
| Loose | In a set that is not complete |
| Play | Using a card from your hand: up to 3 per turn |
| Trick | An effect card |

## 2. Deck: 112 cards

Card ids are fixed integers 0 to 111 in exactly the order below.

**Goods, 32 (0-31)**

| Key | Name | Full size | Bill by cards held | Value | Copies | Ids |
|---|---|---|---|---|---|---|
| maps | Maps | 2 | 1, 3 | 1 | 3 | 0-2 |
| tea | Tea | 3 | 1, 2, 4 | 1 | 4 | 3-6 |
| spice | Spice | 3 | 1, 3, 5 | 2 | 4 | 7-10 |
| silk | Silk | 3 | 2, 3, 6 | 3 | 4 | 11-14 |
| books | Books | 4 | 1, 2, 4, 7 | 2 | 5 | 15-19 |
| lamps | Lamps | 3 | 2, 4, 7 | 3 | 4 | 20-23 |
| clocks | Clocks | 4 | 2, 4, 6, 9 | 4 | 5 | 24-28 |
| gems | Gems | 2 | 4, 8 | 5 | 3 | 29-31 |

**Mixed Crates, 8 (32-39).** Count as either of two colours. maps/tea x1, value 1 (32); tea/spice x2, value 2 (33-34); silk/lamps x2, value 3 (35-36); books/clocks x2, value 4 (37-38); lamps/gems x1, value 4 (39).

**Jokers, 3 (40-42): "Mystery Crate".** Any colour. Value 0: cannot go in a purse or be used to pay.

**Coins, 25 (43-67).** 1◆ x8 (43-50), 2◆ x6 (51-56), 3◆ x5 (57-61), 4◆ x3 (62-64), 5◆ x2 (65-66), 8◆ x1 (67).

**Tricks, 44 (68-111)**

| Key | Name | Value | Copies | Ids | Card text |
|---|---|---|---|---|---|
| pinch | Light Fingers | 3 | 4 | 68-71 | Slip one loose card out of a rival's stall and into yours. |
| swap | Fair Exchange | 2 | 4 | 72-75 | Trade one of your loose cards for one of a rival's. |
| haul | Midnight Haul | 5 | 2 | 76-77 | Cart away a rival's complete set. |
| block | Night Watch | 3 | 5 | 78-82 | Caught in the act! Stop a trick aimed at you. |
| bill | Personal Bill | 1 | 8 | 83-90 | Choose one of your sets and one rival. They pay its bill. |
| billall | Bills All Round | 1 | 4 | 91-94 | Choose one of your sets. Every rival pays its bill. |
| double | Rush Hour | 1 | 3 | 95-97 | Add to a bill: it costs twice as much. |
| levy | Lamp Levy | 2 | 3 | 98-100 | Each rival pays 1◆ per colour on their stall, up to 4◆. |
| debt | Called-In Debt | 3 | 3 | 101-103 | One rival pays 3◆, or 6◆ if they have a complete set. |
| restock | Fresh Delivery | 1 | 5 | 104-108 | Draw 3 cards. |
| box | Strongbox | 3 | 3 | 109-111 | Fix to your complete set: +3◆ on its bill, and it survives one Midnight Haul. |

## 3. Rules

**Setup.** Shuffle, deal 5 each. The seed picks who starts; play goes in seat order. **Goal:** 3 complete sets, for any number of players.

**Your turn**
1. **Draw 2**, or 5 if your hand is empty.
2. **Play up to 3 cards**, in any order. Each counts as one play:
   - lay a goods card on your stall;
   - put a coin or trick in your purse at its value;
   - use a trick.
   Moving your own Mixed Crates and Jokers between legal sets is free, in this step only. You may play none.
3. **End.** With more than 7 cards in hand, discard down to 7.

**Sets and wild cards**
- Extra cards may go on a full set. The bill stops at its last number, and all its cards count as part of the complete set.
- Jokers alone never complete a set and have no bill.
- A received wild card goes to the legal colour where its new owner has most cards and is not already full, otherwise the first legal colour in table order. They can move it on their turn. With Light Fingers and Fair Exchange, the player using it chooses where their new card goes.
- One Strongbox per set. It cannot be used to pay, taken or moved. If the set stops being complete for any reason, its Strongbox is discarded.

**Paying**
- Pay from purse and stall, complete sets included, never from hand. The payer chooses.
- No change is given. A payment may exceed the debt, but may not include a card that could be left out with the debt still covered.
- If everything you can pay with is worth no more than the debt, all of it goes. With nothing to pay with, you pay nothing and are not asked.
- Coins and tricks go to the receiver's purse, goods to their stall.
- A bill is fixed when played: number for the cards held, plus 3 for a Strongbox, then doubled by Rush Hour. Later changes to the set do not alter it.

**Tricks aimed at players**
- Each target may answer with a Night Watch from hand. It never counts as a play.
- The attacker may cancel it with a Night Watch of their own, and so on. An even number: the trick works. Odd: it does nothing to that target.
- Everything used is discarded, and the play stays spent.
- Bills All Round and Lamp Levy settle one target at a time in seat order from the attacker's left. A Night Watch protects only its holder.
- Midnight Haul moves every card of the set to the attacker's set of that colour. If the set has a Strongbox and the haul is not blocked, the Strongbox is discarded and the set stays.
- Fresh Delivery and Strongbox cannot be blocked.
- One Rush Hour at most per bill. It uses a play of its own, so a doubled bill needs 2 plays left.
- Rush Hour and Night Watch have no use alone except as money.
- A trick with no legal target or effect cannot be used (it can still go in a purse). Lamp Levy needs a rival with goods; a rival owing 0 is skipped.

**Winning.** Checked after every completed action or target. If two players qualify together, the player whose turn it is wins, then seat order from them. You can win on someone else's turn.

**Empty deck.** Shuffle the discard pile into a new deck. If both are empty, draw what there is. If a whole round passes with no card drawn or played, the game ends: most complete sets wins, then highest value on the table, then the earliest seat after the last player.

## 4. Data contract (engine types, all plain JSON)

```js
SetKey  = 'maps'|'tea'|'spice'|'silk'|'books'|'lamps'|'clocks'|'gems'
Card    = { id, type:'good'|'mixed'|'joker'|'coin'|'trick', key, name, text, value, sets:SetKey[] }
          // key: set key for goods, 'mixed', 'joker', 'coin', or the trick key. sets: [] for coins and tricks
Shelf   = { cards:int[], box:int|null }             // all eight set keys always present on every player
Seat    = { name:string, kind:'human'|'bot', level:'easy'|'normal'|'sharp'|null }

State   = { v:2, seq, rng, seats:Seat[], hands:int[][], purses:int[][], shelves:Record<SetKey,Shelf>[],
            deck:int[], discard:int[], turn, phase, plays, goal, idle,
            pending:Pending|null, winner:int|null }  // plays: plays left this turn, 3 to 0
phase   = 'draw'|'play'|'answer'|'discard'|'over'
Pending = { key, card, by, target, actor, blocks:int, due:int|null, queue:int[],
            take:int|null, give:int|null, set:SetKey|null, as:SetKey|null, double:int|null }
          // actor: the seat that must decide now. due: glints owed, null when nothing is owed
          // queue: targets still to settle after this one

View    = { v:2, seq, you, seats, hand:int[], handCounts:int[], purses, shelves, deckCount,
            discardCount, discardTop:int|null, turn, phase, plays, goal, pending, winner,
            complete:int[], deadline:int|null, auto:boolean[] }
          // the only thing UI, AI and guests see. No deck, rng or other hands
```

`seq` rises by 1 with every accepted action. `deadline` is milliseconds left when sent, or null. `auto[seat]` means the computer is playing that seat for now. The turn does not end by itself at 0 plays: the player may still move wild cards, then `end`.

**Actions** (`t` plus fields; the seat is passed separately)

```js
{t:'draw'}
{t:'good', card, as}           {t:'purse', card}          {t:'move', card, as}      {t:'end'}
{t:'trick', card, target?, take?, give?, as?, set?, double?}
   // pinch: target,take,as · swap: target,take,give,as · haul: target,set · bill: target,set,double
   // billall: set,double · debt: target · box: set · levy, restock: nothing
   // double: the id of a Rush Hour in hand, or left out
{t:'accept'}                   // let the trick through, or let a Night Watch against you stand. Not legal when you owe
{t:'block', card}              {t:'pay', cards:int[]}     {t:'discard', cards:int[]}
```

**Events**, in the order they happened, for animation, sound and the log:

```js
{e:'start', first}  {e:'turn', seat}  {e:'draw', seat, n, cards:int[]|null}   // cards null for other seats
{e:'good', seat, card, as}  {e:'purse', seat, card}  {e:'move', seat, card, as}
{e:'trick', seat, card, key, target:int|null, set, double}  {e:'block', seat, card}
{e:'stopped', target}                               // the trick was stopped for this target
{e:'pay', from, to, cards, due}  {e:'take', from, to, card, as}  {e:'swap', a, b, cardA, cardB}
{e:'haul', from, to, set}  {e:'boxbreak', seat, set}
{e:'complete', seat, set}  {e:'broken', seat, set}  {e:'discard', seat, cards}
{e:'shuffle'}  {e:'win', seat, reason:'sets'|'stuck'}
```

## 5. Computer players

The AI gets only a `View`, so it cannot cheat. It scores each entry of `legalActions(view)` and takes the best.

- **Priority in play:** win now; complete a set; Midnight Haul the leader; Light Fingers or Fair Exchange for a card it needs, or one that stops a rival one card from winning; best expected bill (capped by what the target can pay), adding Rush Hour when the target can cover it; Fresh Delivery early in the turn; advance the closest set; build a purse to about 6◆; Strongbox on the dearest complete set; end.
- **Target:** most complete sets, then richest, then random.
- **Paying:** least harm. Purse first with the smallest overpay, then surplus cards, then cards from the least complete sets. Break a complete set last.
- **Night Watch:** always against Midnight Haul or anything that would lose a complete set or let the attacker win; against debts of 5◆ or more, or Light Fingers on a set one short; otherwise save it. Keep one in hand, never put the last in the purse.
- **Discard:** lowest use first.

| Level | Behaviour |
|---|---|
| easy | 35% of choices are a random legal action (never a pointless `end` with a completing card in hand); blocks only Midnight Haul; ignores what rivals are close to |
| normal | As above, with a little score noise |
| sharp | No noise; tries sequences of up to 3 plays over its own cards; counts Night Watch cards already seen |

One choice must take under 50 ms. Bots wait 700 to 1300 ms per step (250 ms on Fast).

## 6. Online play

**What WizChess does and what we reuse.** Its `peer.js` uses vendored PeerJS 1.5.5: browsers connect directly by WebRTC and the free public PeerJS service only introduces them, so we need no server. The host's page is the authority. Reuse: 6-character codes from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, an id prefix, stored host token so a reload reclaims the code, 5 s ping, 20 s silence limit, redial back-off, message validation and failure texts.

**What must change.** It has one guest and sends the seed and all turns for replay, which would reveal every hand. This game has up to 4 guests in a star around the host, and sends each guest only their own `View` and filtered events after every action. Known limit: the host's browser holds all hands, so a determined host could look. Fine among friends; say so in Help.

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

**Timing.** Turn: 90 s from the last action; answer: 30 s. On expiry the computer makes that one decision (for a turn: ends it, after drawing if needed). A seat with no Night Watch must not give itself away: when `legalActions` offers only `accept`, the player's own page accepts after a random 0.9 to 2 s.

**Disconnects.** The seat is held and shown as "reconnecting". After 30 s the computer plays it (`auto`), and the player takes over again when they return with the same key, even after a reload. Leaving on purpose hands the seat to the computer for good. If the host drops, guests see "Waiting for the host" and redial; the host's reload restores the saved table and code. If the host leaves on purpose, the game ends for all. New people cannot join once started. Some school, work and mobile networks block direct connections: show the plain explanation.

**Lobby.** Host has seat 0. Seats 1 to 4 are each Open, Computer (level) or Closed. Start needs 2 or more filled seats; open seats left at start close. Invite link: `#room=ABC234`. Rematch: host only, same seats, new `game` number.

## 7. Look and sound

A night market after rain: dark teal cloth, lit stalls, hand-stitched labels. Flat inline SVG with a 3px ink outline.

**Card design:** goods cards show one large item in a round pool of lamplight, with a patterned cloth strip down the left edge and the bill numbers as stitched tags at the bottom. No coloured title bar across the top. Tricks have a dark face with a torn-poster shape. Coins are one large punched token. The back is a repeating knot pattern.

| Token | Value | Use |
|---|---|---|
| --night | #14282D | page |
| --cloth | #21434A | panels, stalls |
| --card | #F7F8F3 | card face, dialogs |
| --ink | #16242A | text and outlines on light |
| --ink-soft | #52666D | secondary text on light |
| --pale | #DCEBEA | text on dark |
| --go | #FF8A65 | main button (ink text) |
| --glint | #F2C14E | money (ink text) |
| --ok / --danger | #2C7A5B / #B3303F | complete / you owe (white text) |
| maps, tea, spice, silk | #9AA9B2, #8DB255, #DE6B35, #CF7DBD | set colours |
| books, lamps, clocks, gems | #8067AD, #F3C74F, #35A39B, #B9E3F5 | set colours |

Every set also has its own icon and cloth pattern (contour lines, leaves, dots, waves, bars, glow rings, teeth, facets), so colour is never the only cue. Fonts: headings `"Trebuchet MS", "Gill Sans", sans-serif` bold; body `system-ui, sans-serif`; money uses tabular figures. Radius 12px, cards 10px. Spacing 4/8/12/16/24. Card ratio 5:7. Tap targets 44px or more. Motion: card moves 260 ms ease-out, set complete 500 ms lamp flare, haul 700 ms cart roll; `prefers-reduced-motion` turns moves into fades.

Sounds: draw, place, coin, pinch, swap, haul, block, bill, debt, complete, broken, turn, tick, win, lose, tap, error. Optional soft market murmur, off by default.

## 8. Screens

**Home:** logo, Continue (if saved), Play the computer, Play with friends, How to play, Settings.
**Setup:** 1 to 4 computer players, level, Start. **Friends:** name, Create room, or code and Join. **Lobby:** large code, Copy link, seat list, Start.

**Table, 390px portrait (top to bottom, no sideways page scroll)**
1. Bar, 44px: menu, whose turn, goal, sound.
2. Rivals: one compact panel each: name, hand count, purse total, complete sets, eight small set pips with counts. Two per row (one rival: full width). Tap to open full detail.
3. Middle strip: deck, last discard, one-line log (tap for full log).
4. Your stall: eight sets in two rows of four, each with icon, count/size, bill and a Complete mark; purse total below.
5. Prompt line and buttons: plays left as 3 dots, End turn.
6. Hand: overlapping fan, sideways scroll inside itself. Tap lifts a card and opens the action sheet: large card, text, its legal choices ("Add to Tea", "Purse 3◆", "Use").

**Laptop, 1000px and up:** rivals across the top with real mini cards, middle row centred, your stall below it, hand along the bottom, log in a 260px right column. Cards 96px wide, hover lifts. Keys: 1-9 choose card, Enter confirm, E end turn, Esc cancel.

**Drawing:** tap the deck or the Draw 2 button.
**Choosing targets:** after Use, legal rivals or cards glow and the rest dim; the prompt says what to tap; Cancel is always there. A bill offers "Add Rush Hour" when legal. Last step is one Confirm with the outcome ("Mia pays 7◆").
**Answer sheet** (rises over the table, never hides your stall): what is happening, who did it, Night Watch button if you have one, Let it happen or the payment picker. The picker starts with `suggestPayment`, shows "Selected 5 of 4◆" and "No change is given" when over.
**End:** winner, everyone's sets, Play again, Home.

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
export const GAME       // {title:'Midnight Barter', id:'barter-v1'}  the only place either is written
export const SETS       // SetKey[] in deck order
export const SET        // Record<SetKey,{name,size,fees:int[],colour:'#hex'}>  colours as in section 7
export const CARDS      // Card[112], CARDS[id].id === id
export const card = id => CARDS[id]

// rules.js  (never mutates its input; uses only state.rng for chance)
export function newGame({seats, seed})            // -> {state, events}; seed: uint32
export function apply(state, seat, action)        // -> {ok:true,state,events} | {ok:false,error:string}
export function viewFor(state, seat)              // -> View, with deadline null and auto all false
export function eventsFor(events, seat)           // -> events with other seats' drawn cards set to null
export function legalActions(view)                // -> Action[] for view.you; [] when it is not their decision
   // every legal draw, good, purse, move, trick (bills with and without Rush Hour), accept, block, end.
   // pay and discard: one suggested action only; use the checks below for others
export function suggestPayment(view)              // -> int[]
export function checkPayment(view, cards)         // -> {ok, total, due, error?}
export function shelfInfo(view, seat, set)        // -> {count,size,complete,fee,box:boolean}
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

Events queue: finish or skip an animation before drawing the next view; if more than 3 updates wait, jump to the newest. The solo game saves after each update under `GAME.id + '-solo'`; settings under `GAME.id + '-settings'`. `main.js` sets `document.title` from `GAME.title`; index.html has a plain "Card game" title until then. All storage access is in try/catch. Names are inserted with `textContent` only.

### C

```js
// art.js  (strings of SVG; decorative parts aria-hidden)
export function artDefs()                          // one hidden <svg> with shared patterns; B inserts it once in <body>
export function cardFace(id, {compact=false}={})   // viewBox 0 0 200 280; compact: big icon and value, no text
export function cardBack()
export function setIcon(set)                       // viewBox 0 0 48 48
export function icon(name)                         // 'glint','play','complete','box','block','menu','sound','mute','copy','wifi'
export function avatar(n)                          // n 0-4, five different traders, viewBox 0 0 64 64
export function logo()                             // draws GAME.title as text; viewBox 0 0 360 120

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

`net.js` runs the host's game with `createTable({limits:{turn:90000,answer:30000}})` and `setAuto`. It keeps `GAME.id + '-room'` (role, code, host token, own key, seat keys and table snapshot). PeerJS loads only when playing online, by a script tag resolved from `import.meta.url`. Id prefix: `GAME.id + '-'`. Set `proto` to 2.

## 10. Tests and first integration

**A:** deck counts, ids and total; each trick's effect; block chains of 1, 2 and 3 for single and multi-target tricks; payment too small, exact, over, needless card, nothing to pay with, Joker refused; wild cards moving and breaking a set; Strongbox against Midnight Haul and on breaking; Rush Hour needing 2 plays; draw 2 or 5; no 4th play; hand limit; win on another's turn; empty deck; views contain no other hand, deck or rng; 200 seeded bot games at mixed levels and sizes finish, keep all 112 cards exactly once after every action, and average under 40 turns per player (tune bills or card counts if not, and update this file).
**C:** in-memory room with 3 guests: join, full, bad messages, stale `seq`, drop and return with the same key, host resume, no message to a guest contains another hand. Art: every card id and icon returns well-formed SVG.
**B:** one browser look at 390px and laptop: a full solo game, console errors, sideways overflow.

**Order:** merge A, then C, then B. Then check once: one solo game, one two-browser online game with a reload on each side, and served from a subpath.

## 11. Changes from revision 1, for work already started

**Same:** folder, files, owners, every function name and signature in rules, ai, table, store, board, motion, screens, audio, net and peer, the Session, Room and Lobby shapes, the online protocol, block chains, payment rules, the deck size (112), and the id ranges for coins (43-67) and tricks (68-111).

**Renamed**

| Was | Now |
|---|---|
| WEATHERS, WEATHER, weatherIcon | SETS, SET, setIcon |
| weather (field in actions, events, pending) | set |
| Card.weathers; types jar, prism, rainbow, front | Card.sets; good, mixed, joker, trick |
| Shelf.jars, Shelf.wax | Shelf.cards, Shelf.box |
| breath; View.sealed; shelfInfo sealed, wax | plays; View.complete; complete, box |
| actions jar, front | good, trick |
| buzz:int[] | double:int or null |
| events jar, front, dry, whirl, waxbreak, seal, unseal | good, trick, stopped, haul, boxbreak, complete, broken |
| keys gust, trade, whirl, umbrella, private, open, buzz, downpour, storm, second, wax | pinch, swap, haul, block, bill, billall, double, levy, debt, restock, box |
| win reason shelves | sets |

**Removed:** Card.cost, the face-up row (`sill` in state, view, draw action and draw event).
**Added:** GAME.
**Rules:** draw 2 not 3; 3 plays not 4 breath; every card costs one play; deal 5; hand limit 7; goal 3 for everyone; Rush Hour doubles instead of +3, one per bill; Strongbox adds 3 (3 copies); Fresh Delivery has 5 copies; 8 sets not 7; 3 Jokers.
**All new:** theme, card names and text, palette, card art, icons, sound names.
