# Deed Rush: design (revision 3)

An original quick card game for 2 to 5 players. You are rival dealers in a night city, trading the deeds of its districts, airports and utilities. Collect deeds in coloured sets, charge rent, foreclose, swap and take over, and complete 3 sets first.

It uses the familiar rhythm of set-collection card games (draw 2, play up to 3, hold 7, complete 3 sets). It is its own game: districts, colours, deck, card counts, rent numbers, card text and art are ours. Never use names, wording, deck tables, colours, layouts or art from any published card or board game, in the game, the code or the comments.

`GAME` in `js/cards.js` holds the title and storage prefix. No other code, page or art may spell out either. The folder stays `cloudjar`.

Section 11 lists the changes from revision 2. Section 12 lists the edge cases settled here.

## 1. Words

| Shown to players | In code | Meaning |
|---|---|---|
| ◆ | value | Unit of money, written "5◆" in strings and drawn as a gold $ coin |
| Bank | purse | Your face-up money. Bank cards never return to your hand |
| Set | shelf | Your deeds of one district, or Airports, or Utilities. One of each per player |
| Complete | complete | A set holding at least its full size, with at least one card that is not an Open Deed |
| Loose | | In a set that is not complete |
| Play | plays | Using a card from your hand: up to 3 per turn |
| Action card | trick | An effect card, rent cards included |

## 2. Deck: 123 cards

Card ids are fixed integers 0 to 122 in exactly the order below. `newGame` runs `audit` and throws if the deck is wrong.

**Deeds, type `good`, 40 (0-39)**

| Key | District | Full size | Rent by cards held | Value | Copies | Ids |
|---|---|---|---|---|---|---|
| maps | San Diego | 2 | 1, 3 | 1 | 3 | 0-2 |
| tea | Seattle | 3 | 1, 2, 4 | 1 | 4 | 3-6 |
| spice | New Orleans | 3 | 1, 3, 5 | 2 | 4 | 7-10 |
| silk | Los Angeles | 3 | 2, 3, 6 | 3 | 4 | 11-14 |
| books | Boston | 4 | 1, 2, 4, 7 | 2 | 5 | 15-19 |
| lamps | Philadelphia | 3 | 2, 4, 7 | 3 | 4 | 20-23 |
| clocks | Chicago | 4 | 2, 4, 6, 9 | 4 | 5 | 24-28 |
| gems | New York | 2 | 4, 8 | 5 | 3 | 29-31 |
| planes | Airports | 4 | 1, 3, 5, 8 | 3 | 5 | 32-36 |
| power | Utilities | 2 | 2, 5 | 2 | 3 | 37-39 |

Every deed carries one place name (`PLACES` in `cards.js`, in id order), a label with no rule behind it:

- San Diego: Harbor Drive, Garnet Avenue, Prospect Street
- Seattle: Pike Street, Pine Street, Alki Avenue, Rainier Avenue
- New Orleans: Bourbon Street, Royal Street, Canal Street, Frenchmen Street
- Los Angeles: Sunset Boulevard, Hollywood Boulevard, Wilshire Boulevard, Mulholland Drive
- Boston: Beacon Street, Newbury Street, Boylston Street, Tremont Street, Hanover Street
- Philadelphia: Broad Street, South Street, Walnut Street, Elfreth's Alley
- Chicago: Michigan Avenue, Wacker Drive, Lake Shore Drive, Halsted Street, Rush Street
- New York: Broadway, Wall Street, Fifth Avenue
- Airports: O'Hare, LaGuardia, Logan, Sea-Tac, LAX
- Utilities: Electric Grid, City Water, Natural Gas

**Split Deeds, type `mixed`, 11 (40-50).** Count as either of two sets. maps/tea x1, value 1 (40); tea/spice x2, value 2 (41-42); silk/lamps x2, value 3 (43-44); books/clocks x2, value 4 (45-46); lamps/gems x1, value 4 (47); clocks/planes x1, value 4 (48); maps/power x1, value 2 (49); planes/power x1, value 2 (50).

**Open Deeds, type `joker`, 3 (51-53).** Any set. Value 0: cannot be banked or used to pay.

**Coins, 25 (54-78).** 1◆ x8 (54-61), 2◆ x6 (62-67), 3◆ x5 (68-72), 4◆ x3 (73-75), 5◆ x2 (76-77), 8◆ x1 (78).

**Action cards, type `trick`, 44 (79-122)**

| Key | Name | Value | Copies | Ids | Card text |
|---|---|---|---|---|---|
| pinch | Foreclosure | 3 | 4 | 79-82 | Claim one loose deed from a rival. |
| swap | Asset Swap | 2 | 4 | 83-86 | Trade one of your loose deeds for one of a rival's. |
| haul | Hostile Takeover | 5 | 2 | 87-88 | Take over a rival's complete set. |
| block | Veto! | 3 | 5 | 89-93 | Not on my watch. Stop an action aimed at you. |
| bill | Rent Notice | 1 | 8 | 94-101 | Choose one of your sets and one rival. They pay its rent. |
| billall | Citywide Rent | 1 | 4 | 102-105 | Choose one of your sets. Every rival pays its rent. |
| double | Double Rent | 1 | 3 | 106-108 | Add to a rent card: the rent is doubled. |
| levy | Windfall | 2 | 3 | 109-111 | Each rival pays 1◆ per set they hold, up to 4◆. |
| debt | Debt Claim | 3 | 3 | 112-114 | One rival pays 3◆, or 6◆ if they have a complete set. |
| restock | Fresh Listings | 1 | 3 | 115-117 | Draw 3 cards. |
| boost | Market Boost | 3 | 3 | 118-120 | Fix to your complete set: +2◆ rent. |
| luxury | Luxury Upgrade | 4 | 2 | 121-122 | Fix over a Market Boost: +3◆ rent, and it absorbs one Hostile Takeover. |

## 3. Rules

**Setup.** Shuffle, deal 5 each. The seed picks who starts; play goes in seat order. **Goal:** 3 complete sets, always different ones since a player has one of each.

**Your turn**
1. **Draw 2**, or 5 if your hand is empty.
2. **Play up to 3 cards**, in any order. Each counts as one play:
   - lay a deed in your area;
   - bank a coin or action card at its value;
   - use an action card.
   Moving your own Split and Open Deeds between legal sets is free, in this step only, even at 0 plays left. You may play none.
3. **End.** With more than 7 cards in hand, discard down to exactly 7.

**Sets and wild deeds**
- Extra cards may go on a full set. Rent stops at its last number, and all its cards count as part of the complete set.
- Open Deeds alone never complete a set and earn no rent. The UI shows "Needs a deed" on such a set.
- Whoever receives a wild deed chooses its district. With Foreclosure and Asset Swap the player using the card names it in the action (`as`). A swap target, or anyone paid with wild deeds, gets a short `place` step for each. Until they choose, it sits in its default set: the legal district where they have most cards and which is not full, else the first legal one in table order.
- A set taken by Hostile Takeover keeps its district; its wilds do not get a `place` step, but may be moved on the new owner's turn.

**Upgrades**
- One Market Boost and one Luxury Upgrade at most per set, Boost first. Both work on every district. Airports and Utilities (`plain` in `SET`) cannot be upgraded.
- They cannot be foreclosed, swapped or moved. They can be used to pay, at their value, and go to the receiver's bank.
- If a set stops being complete for any reason, its remaining upgrades are discarded at once. If a Boost is paid away, the Luxury over it is discarded too.

**Paying** (rent, Debt Claim, Windfall)
- Pay from bank and table, complete sets included, never from hand. The payer chooses.
- No change is given. A payment may exceed the debt, but may not include a card that could be left out with the debt still covered.
- If everything you can pay with is worth no more than the debt, all of it goes ("Pay all"). With nothing to pay with, you pay nothing and are not asked for cards; you can still Veto.
- Coins, action cards and upgrades go to the receiver's bank, deeds to their property area.
- Rent is fixed when played: number for the cards held, plus 2 for a Boost, plus 3 for a Luxury, then doubled once per Double Rent. Later changes to the set do not alter it.
- Double Rent costs a play of its own and only works with a rent card. Two may be stacked: 4 times the rent for all 3 plays.

**Responses**
- Every target of an action gets an `answer` step: play a Veto! from hand, or accept (when money is owed, paying is accepting). A Veto never counts as a play.
- The attacker may cancel it with a Veto of their own, and so on without limit. An even number: the action works. Odd: it does nothing to that target.
- Everything used is discarded, and the plays stay spent.
- Citywide Rent and Windfall settle one target at a time, completely, in seat order from the attacker's left. A Veto protects only its holder.
- Hostile Takeover moves every card and upgrade of the set to the attacker's set of that district. If the attacker already has upgrades there, duplicates are discarded. If the set has a Luxury Upgrade and the takeover is not stopped, only that Luxury is discarded and the set stays.
- Fresh Listings, Market Boost and Luxury Upgrade target nobody and cannot be stopped.
- Double Rent and Veto! have no use alone except as money.
- An action card with no legal target or effect cannot be used (it can still be banked). A rival owing 0 is skipped.

**Winning.** Checked after each completed play, move, or settled target, once any `place` steps are done. The game ends at once, with later targets left unsettled. If two players qualify together, the player whose turn it is wins, then seat order from them. You can win on someone else's turn, when their action or payment completes your set.

**Empty deck.** Shuffle the discard pile into a new deck. If both are empty, draw what there is. If a whole round passes with no card drawn or played, the game ends: most complete sets wins, then highest value on the table, then the earliest seat after the last player.

## 4. Data contract (engine types, all plain JSON)

```js
SetKey  = 'maps'|'tea'|'spice'|'silk'|'books'|'lamps'|'clocks'|'gems'|'planes'|'power'
Card    = { id, type:'good'|'mixed'|'joker'|'coin'|'trick', key, name, street, full, text, value, sets:SetKey[] }
          // key: set key for good, 'mixed', 'joker', 'coin', or the trick key. sets: [] for coin and trick
Shelf   = { cards:int[], boost:int|null, luxury:int|null }   // all ten set keys always present on every player
Seat    = { name:string, kind:'human'|'bot', level:'normal'|'tough'|null }

State   = { v:4, seq, rng, seats:Seat[], hands:int[][], purses:int[][], shelves:Record<SetKey,Shelf>[],
            deck:int[], discard:int[], turn, phase, plays, goal, idle,
            pending:Pending|null, placing:{seat,card}[], winner:int|null }  // plays: left this turn, 3 to 0
phase   = 'draw'|'play'|'answer'|'place'|'discard'|'over'
          // 'answer' is the awaiting-response phase
Pending = { key, card, by, target, actor, blocks:int, due:int|null, queue:int[],
            take:int|null, give:int|null, set:SetKey|null, as:SetKey|null, double:int[] }
          // actor: the seat that must decide now: the target after an even number of blocks, else the attacker
          // due: what this target owes, null when the action is not about money. queue: targets still to settle
          // double: ids of the Double Rents used, 0 to 2. pending stays set during 'place'

View    = { v:4, seq, you, seats, hand:int[], handCounts:int[], purses, shelves, deckCount, discard:int[],
            turn, phase, plays, goal, pending, placing, winner,
            complete:int[], deadline:int|null, auto:boolean[] }
          // the only thing UI, AI and guests see. No deck, rng or other hands. discard is public, last is on top
          // you is -1 and hand is [] for a view that belongs to nobody (hand-over screen)
```

`seq` rises by 1 with every accepted action. `complete[seat]` is the number of complete sets. `deadline` is milliseconds left when sent, or null. `auto[seat]` means the computer is playing that seat for now. The turn does not end by itself at 0 plays.

**Who decides (`whoActs`):** draw, play, discard: `turn`. answer: `pending.actor`. place: `placing[0].seat`. over: null.

**Actions** (`t` plus fields; the seat is passed separately)

```js
{t:'draw'}
{t:'good', card, as}           {t:'purse', card}          {t:'move', card, as}      {t:'end'}
{t:'trick', card, target?, take?, give?, as?, set?, double?}
   // pinch: target,take,as · swap: target,take,give,as · haul: target,set · bill: target,set,double
   // billall: set,double · debt: target · boost, luxury: set · levy, restock: nothing
   // double: int[] of 0 to 2 Double Rent ids in hand; left out means []. Costs 1 + double.length plays
{t:'accept'}                   // let the action through, or let a Veto against you stand.
                               // As target of a debt: legal only with nothing to pay with
{t:'block', card}              {t:'pay', cards:int[]}     {t:'discard', cards:int[]}
{t:'place', card, as}          // card must be placing[0].card; as may be where it already is
```

**Flow of an aimed action:** `trick` → phase `answer`, actor = target → `block` hands the decision to the other side, `accept` or `pay` settles this target → `place` steps if any → win check → next target in `queue`, or back to phase `play`. After `end`, phase `discard` if over 7 cards, then the next turn's `draw`.

**Events**, in the order they happened, for animation, sound and the log:

```js
{e:'start', first}  {e:'turn', seat}  {e:'draw', seat, n, cards:int[]|null}   // cards null for other seats
{e:'good', seat, card, as}  {e:'purse', seat, card}  {e:'move', seat, card, as}   // move also for place, if it moved
{e:'trick', seat, card, key, target:int|null, set, double:int[]}  {e:'block', seat, card}
{e:'stopped', target}                               // the action was stopped for this target
{e:'pay', from, to, cards, due}                     // cards [] when they had nothing
{e:'take', from, to, card, as}  {e:'swap', a, b, cardA, cardB}
{e:'haul', from, to, set}  {e:'upgrade', seat, set, card}
{e:'upgradelost', seat, set, cards}                 // discarded: set broken, takeover absorbed, or duplicate
{e:'complete', seat, set}  {e:'broken', seat, set}  {e:'discard', seat, cards}
{e:'shuffle'}  {e:'win', seat, reason:'sets'|'stuck'}
```

## 5. Computer players

The AI gets only a `View`, so it cannot cheat. It scores each entry of `legalActions(view)` and takes the best.

- **Priority in play:** win now; complete a set, moving wilds if that does it; Hostile Takeover on the leader; Foreclosure or Asset Swap for a card it needs, or one that stops a rival one card from winning; best expected rent (capped by what the target can pay), moving wilds first if it raises the rent and adding Double Rents when the target can cover them; Fresh Listings early in the turn; advance the closest set; build a bank to about 6◆; Market Boost, then Luxury Upgrade, on the dearest complete set; end.
- **Target:** most complete sets, then richest, then random.
- **Paying:** least harm. Bank first with the smallest overpay, then surplus cards, then cards from the least complete sets. Break a complete set last.
- **Placing a received wild:** the set it completes, else the closest set.
- **Veto!:** always against Hostile Takeover or anything that would lose a complete set or let the attacker win; against debts of 5◆ or more, or Foreclosure on a set one short; otherwise save it. Keep one in hand, never bank the last.
- **Discard:** lowest use first.

| Level | Behaviour |
|---|---|
| normal | As above, with a little score noise; looks one play ahead |
| tough | No noise; tries sequences of up to 3 plays over its own cards; counts Veto! cards already in the discard pile |

One choice must take under 50 ms. Bots wait 600 to 900 ms per step (250 ms on Fast).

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

**Timing.** Turn: 90 s from the last action; answer and place: 30 s each. On expiry the computer makes that one decision (for a turn: ends it, after drawing if needed). A seat with no Veto! must not give itself away: when `legalActions` offers only `accept`, the player's own page accepts after a random 0.9 to 2 s.

**Disconnects.** The seat is held and shown as "reconnecting". After 30 s the computer plays it (`auto`), and the player takes over again when they return with the same key, even after a reload. Leaving on purpose hands the seat to the computer for good. If the host drops, guests see "Waiting for the host" and redial; the host's reload restores the saved table and code. If the host leaves on purpose, the game ends for all. New people cannot join once started. Some school, work and mobile networks block direct connections: show the plain explanation.

**Lobby.** Host has seat 0. Seats 1 to 4 are each Open, Computer (level) or Closed. Start needs 2 or more filled seats; open seats left at start close. Invite link: `#room=ABC234`. Rematch: host only, same seats, new `game` number.

## 7. Look and sound

A classic property game on a wooden table: blue felt, a cream board, title deeds with a colour band, brass counters. Our own names, board, cards and artwork throughout. Flat inline SVG with a 3px ink outline.

**Card design:** deed cards show the district's emblem, one large item, in a round pool of lamplight, with a patterned cloth strip down the left edge and the rent numbers as stitched tags at the bottom. No coloured title bar across the top. The district name has the deed's place name under it. Tricks have a dark face with a torn-poster shape. Coins are one large punched token. The back is a repeating knot pattern.

| Token | Value | Use |
|---|---|---|
| --wood / --night | #4A2C1A / #2E1A10 | page / bar and hand rail |
| --felt / --cloth | #24506B / #1B3E54 | table / rival panels |
| --board / --empty | #F3E3BF / #E2D0A6 | board / empty deed space |
| --card | #FFFBF0 | card face, dialogs |
| --ink / --ink-soft | #2B1D14 / #6B5442 | text and outlines on light / secondary |
| --pale / --quiet | #FFF4DC / #CDB79A | text on dark / the log |
| --go | #F28C38 | main button (ink text) |
| --glint | #E9B949 | money (ink text) |
| --ok / --danger | #2C6B4B / #A32A38 | complete / you owe (white text) |
| maps, tea, spice, silk | #9AA9B2, #8DB255, #DE6B35, #CF7DBD | set colours |
| books, lamps, clocks, gems | #8067AD, #F3C74F, #35A39B, #B9E3F5 | set colours |
| planes, power | #5B8DEF, #9C6B45 | set colours |

Every set also has its own icon and cloth pattern (contour lines, leaves, dots, waves, bars, glow rings, teeth, facets, and one each for Airports and Utilities), so colour is never the only cue. Fonts: headings `"Trebuchet MS", "Gill Sans", sans-serif` bold; body `system-ui, sans-serif`; money uses tabular figures. Radius 12px, cards 10px. Spacing 4/8/12/16/24. Card ratio 5:7. Tap targets 44px or more. Motion: card moves 260 ms ease-out, set complete 500 ms lamp flare, takeover 700 ms sweep; `prefers-reduced-motion` turns moves into fades.

Sounds: draw, place, coin, pinch, swap, haul, block, bill, debt, upgrade, complete, broken, turn, tick, win, lose, tap, error. Optional soft city murmur, off by default.

## 8. Screens

**Home:** a square board of the ten sets; in its centre the title and one main button (Continue if a game is saved, else Play). Below: New game (if saved), Play with friends online, How to play, Settings. The main button never needs scrolling.
**Setup:** players 2, 3 or 4; each other seat is Computer or Person on this device; difficulty Normal or Tough; names; Start. **Friends:** name, Create room, or code and Join. **Lobby:** large code, Copy link, seat list, Start.

**Table: four corners round a round centre.** Every player has a corner. You are bottom-left and the others follow clockwise: two players face each other (you bottom-left, rival top-right); three fill bottom-left, top-left, top-right; four fill all corners; a fifth (online only) shares bottom-right, on phones as a full-width row below. In pass-and-play the player on turn is always bottom-left; the change happens behind the hand-over cover. The centre is a true circle with a ten-colour ring and wooden rim, holding the deck, the discard pile (tap to see it all, last on top) and, on laptops, whose turn it is; a dot on the ring points at the active corner, whose panel also has a gold border. Everything else is rectangular.

**Rival corner:** name, hand count, bank total, complete sets, ten small set pips with counts (two rows of five on phones, one row from 600px). Tap for full detail. **Your corner:** a plate with "You", complete sets and bank (tap to open). Your ten sets are in two rows of five, each with icon, count (with a tick when complete), name, rent (or "Needs a deed"), upgrades. Under 600px the long names shorten (`short` in `SET`: Philly, N. Orleans, L.A.). From 1200px a tile reads name, then icon, rent and count, then cards.

**390px portrait, top to bottom (no sideways page scroll):** bar (menu, whose turn, plays left as three coins, sound); the log line; the corners and centre; your sets, full width; prompt, End turn (large, glows at 0 plays); hand: large cards that sit side by side and overlap only when the hand is full, sideways scroll inside itself. Tap lifts a card and opens the action sheet: large card, text, its legal choices ("Add to Seattle", "Bank as 3◆", "Use").

**Laptop, 1000px and up:** corner panels also show real mini cards; your plate and sets sit in the bottom-left corner; prompt and End turn share a row; the hand runs along the bottom, pinned there. Hand cards are up to 150px wide (128px on short screens) so they read without hovering. Action cards are plum (#3A2C52) with a gold edge. Keys: 1-9 choose card, Enter confirm, E end turn, Esc cancel.

**Log:** only the newest entry, on one line (under the bar on phones, inside the bar on laptops), truncated. Tap it, or Log in the menu, for the full log. There is no log column.

**Drawing:** tap the deck or the Draw 2 button.
**Wild deeds:** a set holding one shows "Flip wild"; it lists the legal districts for each and sends `move`.
**Choosing targets:** after Use, legal rivals or cards glow and the rest dim; the prompt says what to tap; Cancel is always there. A rent card offers "Double Rent" 0, 1 or 2 as plays and hand allow. Last step is one Confirm with the outcome ("Mia pays 7◆").
**Answer sheet** (rises over the table, never hides your area): what is happening, who did it, any Vetoes so far, "Play Veto!" if you have one, and Accept or the payment picker. The picker starts with `suggestPayment` and shows "Selected 6◆ / Owed 5◆", "No change is given" when over, and "Pay now", or "Pay all" when you cannot cover it.
**Place sheet:** the received wild deed, one button per legal district.
**Hand-over (pass-and-play):** when `session.handover` is a seat, cover the whole table: "Pass to Mia", why ("Ben played Foreclosure"), and one "I'm Mia" button that calls `session.ready()`. No hand is in the page until then. The events since that player last looked are then listed in the log.
**End:** the winner and their complete cities as deeds, confetti when you win, everyone's sets, Play again, Home.
**Debug:** off by default; Settings has the switch at the bottom, not available online. A small panel shows deck, discard and per-seat counts, `audit` result, seed, phase and seq, and the next 5 deck cards, plus "Give card" (any card id to any seat's hand).

The Rules screen is written from section 3 in short cards with pictures, with the deck table from `CARDS`. Use the texts in this file; no wording from other games.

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
| js/vendor/peerjs-1.5.5.min.js, js/vendor/LICENSE-peerjs.txt | C | Copied from the WizChess project |
| test/net.test.js, test/art.test.js | C | Node tests |

### A

```js
// cards.js
export const GAME       // {title:'Deed Rush', id:'deed-rush-v1'}  the only place either is written
export const SETS       // SetKey[] in deck order
export const SET        // Record<SetKey,{name,size,fees:int[],colour:'#hex',short,plain?}>  colours as in section 7
export const PLACES     // Record<SetKey,string[]>  one per deed
export const CARDS      // Card[123], CARDS[id].id === id
export const card = id => CARDS[id]

// rules.js  (never mutates its input; uses only state.rng for chance)
export function newGame({seats, seed})            // -> {state, events}; seed: uint32
export function apply(state, seat, action)        // -> {ok:true,state,events} | {ok:false,error:string}
export function viewFor(state, seat)              // -> View, with deadline null and auto all false; seat -1: nobody's view
export function eventsFor(events, seat)           // -> events with other seats' drawn cards set to null
export function legalActions(view)                // -> Action[] for view.you; [] when it is not their decision
   // every legal draw, good, purse, move, trick (rent with 0, 1 and 2 Double Rents), accept, block, place, end.
   // pay and discard: one suggested action only; use the checks below for others
export function suggestPayment(view)              // -> int[]
export function checkPayment(view, cards)         // -> {ok, total, due, error?}
export function shelfInfo(view, seat, set)        // -> {count,size,complete,fee,boost:boolean,luxury:boolean}; fee includes upgrades
export function whoActs(viewOrState)              // -> seat | null
export function audit(state)                      // -> {ok,total,missing:int[],repeated:int[]}; every card exactly once
export function debugGive(state, seat, card)      // -> same shape as apply: moves a deck or discard card to a hand

// ai.js
export function choose(view, level, random)       // -> Action, always legal; random: () => [0,1)

// table.js
export function createTable({seats, seed, saved, pace, limits, clock, debug})
   // saved: snapshot() string or undefined; a bad one throws. pace:'normal'|'fast'
   // limits: null | {turn:ms, answer:ms}. clock: {now,setTimeout,clearTimeout}, defaults to the real one
   // -> {
   //   act(seat, action, seq) -> {ok, error?}     // a stale seq is refused
   //   view(seat) -> View                         // with deadline and auto filled in; seat -1 allowed
   //   debug: null unless debug:true, else {info() -> {seed,seq,phase,deck:int[],discard:int[],handCounts,audit}, give(seat,card)}
   //   subscribe(seat, fn(view, events)) -> off() // fires after each accepted action; not on subscribe
   //   setAuto(seat, on), snapshot() -> string, destroy() }
```

### Session: what B plays through, solo or online

```js
Session = { online:boolean, you:int, view() -> View, act(action) -> void,
            on(fn) -> off(),        // fn({type:'update', view, events}) or fn({type:'refused', error, view})
            leave(),
            handover:int|null, ready() -> void,   // pass-and-play; null and a no-op elsewhere
            debug:object|null }                   // the table's debug object; null online
```

B builds the solo one in `main.js` around `createTable`. C returns the same shape from `net.js`. B never checks which it has, apart from `online`.

**Pass-and-play** is the solo session with 2 or more human seats. `you` is a getter: the human now looking. When `whoActs` becomes a different human, `handover` becomes that seat and `view()` returns `table.view(-1)` until `ready()`, which sets `you`, clears `handover` and sends an update. `act` is ignored during hand-over. The first turn and a loaded save also start with a hand-over. With one human, `handover` is always null. Events passed on during hand-over go through `eventsFor(events, -1)`.

### B

```js
// store.js
export const settings   // {name, level, players, fast, debug, sound, volume, ambience}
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
export function icon(name)                         // 'glint','play','complete','boost','luxury','block','flip','menu','sound','mute','copy','wifi'
export function avatar(n)                          // n 0-4, five different dealers, viewBox 0 0 64 64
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

`net.js` runs the host's game with `createTable({limits:{turn:90000,answer:30000}})` and `setAuto`. It keeps `GAME.id + '-room'` (role, code, host token, own key, seat keys and table snapshot). PeerJS loads only when playing online, by a script tag resolved from `import.meta.url`. Id prefix: `GAME.id + '-'`. Set `proto` to 4.

## 10. Tests and first integration

**A:** deck counts, ids and total; each action card's effect; Veto chains of 1 to 5 for single and multi-target actions; payment too small, exact, over, needless card, nothing to pay with, paying with deeds and upgrades, Open Deed refused; place steps after a swap and a payment; wilds moving and breaking a set; Open Deeds alone not complete; upgrades on breaking and against Hostile Takeover; Double Rent alone refused, x2 and x4 with their plays; draw 2 or 5; no 4th play; hand limit; Hostile Takeover winning; win on another's turn; win midway through several targets; empty deck; views contain no other hand, deck or rng; 200 seeded bot games at mixed levels and sizes finish, keep all 123 cards exactly once after every action, and average under 40 turns per player (tune rent or card counts if not, and update this file).
**C:** in-memory room with 3 guests: join, full, bad messages, stale `seq`, drop and return with the same key, host resume, no message to a guest contains another hand. Art: every card id and icon returns well-formed SVG.
**B:** one browser look at 390px and laptop: a full solo game, a two-person pass-and-play turn, console errors, sideways overflow.

**Order:** merge A, then C, then B. Then check once: one solo game, one two-browser online game with a reload on each side, and served from a subpath.

## 11. Changes from revision 2, for work already started

**Same:** folder, files, owners, set keys, colours, patterns, all deeds, wilds and coins with their ids and numbers, trick keys and ids 68-103, card types, every existing function name, Room and Lobby shapes, and message types. Emblems in `art.js` and all sounds stay.

| Was | Now |
|---|---|
| Midnight Barter, barter-v1 | Deed Rush, deed-rush-v1 |
| Card names and texts | New (section 2); set names are districts, longer, so check they fit |
| restock ids 104-108 | 104-106 |
| box, ids 109-111 | boost 107-109, luxury 110-111 |
| Shelf.box; shelfInfo box | boost and luxury in both |
| double: int or null | double: int[] of up to 2, in action, pending and event |
| levels easy, normal, sharp | normal, tough |
| View.discardCount, discardTop | View.discard |
| event boxbreak | upgrade, upgradelost |
| state v 2, proto 2 | 3, 3 |
| settings.rivals | settings.players |

**Added:** phase and action `place`, `placing`; `audit`, `debugGive`, table `debug`; view of seat -1; Session `handover`, `ready`, `debug`; sound `upgrade`; icons `boost`, `luxury`, `flip` (`box` gone).

**Net:** in `cleanAction`, allow `place` and check `double` as an array of at most 2 ids; update `LEVELS` and `PROTO`; add `handover:null`, `ready(){}`, `debug:null` to the session.
**Art:** replace the `box` emblem and icon with `boost` and `luxury`.

## 12. Edge cases settled here

1. Broken set: its upgrades are discarded, not returned. Upgrades paid away go to the receiver's bank.
2. A takeover brings upgrades along; duplicates are discarded; a Luxury Upgrade absorbs one takeover.
3. Extra cards on a full set belong to the complete set and cannot be foreclosed or swapped.
4. Received wilds are placed by the receiver before the win check. Taken whole sets are not re-placed.
5. Needless cards in a payment are refused.
6. A target with nothing to pay may still Veto, and is still asked, so a hand gives nothing away.
7. Rent is fixed when played, even if a payment from an earlier target changes the set.
8. A win stops the rest of a multi-target action.
9. Vetoed Double Rents are spent. With several targets, a Veto removes only that target's share.
10. Wilds may still be moved at 0 plays, until End turn. Moving one may break your own set.
11. An empty hand during a turn draws nothing extra; the 5-card draw is only at the start of a turn.
12. Both piles empty: draw what there is; a full idle round ends the game.
