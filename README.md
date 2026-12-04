# DUELIST: 1v1 browser shooter

1v1 aim duel. On the first round, a roulette picks a random weapon (AWP / AK-47 / M4A1) that both players use for the whole match. Each round starts with a 3-2-1 countdown, and the first to 5 rounds wins. At the end you get your rating (+/-), XP, gold (G) and a chance at a skin drop.

The game itself is in English. It runs on PC (mouse + keyboard) and on tablet or phone (on-screen controls).

## Modes
- **Play vs bots**: offline. Difficulties: Easy / Normal / Hard / Insane. Pick 3, 5 or 7 rounds to win.
- **Play online**:
  - **Quick match**: random opponent.
  - **Create private room**: gives you a 5-character code. Your friend enters it in **Join room**.

## Running it on your computer
You need Node.js 18 or newer.

```bash
cd duelist
npm install
npm start
```
Open http://localhost:3000. Other devices on the same Wi-Fi can open `http://<your-computer-ip>:3000`.

## Putting it online for free (play with friends over the internet)
On Render.com:
1. Upload the `duelist` folder to a GitHub repository.
2. On render.com, choose New → Web Service and pick that repository.
3. Build command: `npm install`. Start command: `npm start`.
4. You get a link like `https://duelist-xxxx.onrender.com`. Send it to your friends, and online play works right away.

Railway, Fly.io, Glitch or any VPS with Node.js also work. The server serves the game and handles online play (WebSocket at `/ws`).

## Controls (PC, default)
| Action | Key |
|---|---|
| Movement | W A S D |
| Jump | Space |
| Crouch | C (or Ctrl) |
| Walk quietly | Shift |
| Shoot / Scope | LMB / RMB |
| Weapon / Knife / Last weapon | 1 / 3 / Q (or mouse wheel) |
| Reload | R |
| Inspect weapon | F |
| Scoreboard | Tab |
| Menu | Esc |

Every key can be rebound under **Settings → Controls**, with two slots per action.

## Tablet / phone
- Left thumb: a joystick appears wherever you touch.
- Right side of the screen: drag to aim. Dragging on the Fire or Scope button also aims.
- **Settings → Touch**: aim sensitivity, button size and opacity, an extra Fire button on the left, and **Edit button layout** to drag every button wherever you want.

## Crosshair
**Settings → Crosshair** has a live preview. You can change the style (Classic / Plus / Circle / Dot), colour, length, thickness, gap, opacity, outline, centre dot, T-shape and dynamic spread.

## Files
- `server.js`: game server and online matches
- `public/index.html`: interface
- `public/js/`: game code (`game.js` is the core, `bot.js` the bots, `map.js` the map and physics, `ui.js` menus and settings, `input.js` controls)
- `public/js/rules.js`: weapon stats, damage and round rules (shared by the client and the server)

Progress (rating, gold, skins, settings) is saved in the browser.
