# ⚽🥊 PITCH FIGHTERS — Footballers of Fury

A **mobile-first, Tekken-style fighting game** where legendary footballers brawl
1-on-1. The twist: the **only weapon is the ball** — a live physics object you
**kick and head** at your rival — and every fighter's "powers" are real football
skills (bicycle kicks, knuckleballs, bending free-kicks…).

Built with **zero dependencies and no build step** — pure HTML5 Canvas + vanilla
JavaScript. Just open it and play.

> The roster is a light-hearted **parody tribute** — stylised original characters
> inspired by football icons, not real names or likenesses.

---

## ▶️ Play

**Online / served:**
```bash
# any static server works
python3 -m http.server 8099
# then open http://localhost:8099
```
Or simply open `index.html` in a browser (everything is local).

Designed for **landscape** on phones; it scales to any 16:9 screen and shows a
"rotate device" prompt in portrait.

---

## 🎮 Controls

### Touch (mobile)
- **Left pad** — move ◀ ▶, **▲** jump, **▼** crouch
- **Right buttons** — 🛡 block · **P** punch · **K** kick · **★** signature skill · **SUPER**
- **II** (top-right) — pause

### Keyboard
| | Move | Jump | Crouch | Punch | Kick | Skill | Block | Super |
|---|---|---|---|---|---|---|---|---|
| **P1** | `A` `D` | `W` | `S` | `J` | `K` | `L` | `;` | `U` |
| **P2** | ← → | ↑ | ↓ | `Num1` | `Num2` | `Num3` | `Num0` | `Num5` |

`Enter`/`Space` confirm menus · `Esc` back · `P` pause.

---

## 🥅 How it plays (Tekken DNA + a ball)

- **Best-of-3 rounds**, 60-second timer, KO or time-over, with a cinematic
  slow-mo finish.
- **Melee** punch / kick / crouch-low / air-header to brawl up close — these also
  strike the ball.
- **The ball is the projectile.** Kick or head it into your opponent for big
  damage; they can **block**, **head it back**, or eat it. Fast balls glow and
  hurt more — it becomes a high-stakes volley rally.
- **Guard like Tekken:** block standing vs overheads (lobs/air), block **crouching**
  vs low rollers.
- **Recoverable-health ghost bar**, **combo counter**, and a **SUPER meter** that
  fills as you land hits and win volleys.
- **Rage** aura under ~28% HP boosts your damage.

### The roster & signature skills
| Fighter | Inspired vibe | Signature Skill | SUPER |
|---|---|---|---|
| **La Pulga** 🇦🇷 | the quick magician | Magic Left (bending shot) | *La Pausa* (homing curler) |
| **The Phenom** 🇵🇹 | the aerial athlete | Knuckleball (rocket) | *Siuuu Bomb* (meteor header) |
| **O Rei** 🇧🇷 | the complete artist | Bicycle Kick (lob) | *Jogo Bonito* (mega bicycle) |
| **Golden Boy** 🇦🇷 | the trickster | Hand of God (low roller) | *Goal of the Century* (dash rush) |
| **Le Maestro** 🇫🇷 | the elegant cold one | Roulette (reflect spin) | *Coup de Boule* (headbutt) |
| **Der Panzer** 🇩🇪 | the immovable wall | Steel Header (armored charge) | *Blitzkrieg* (unstoppable run) |

**Modes:** **Arcade** (climb a 5-fighter ladder to the Fury Cup) and **Versus**
(local 2-player).

---

## 🧱 Project structure
```
index.html          # shell + touch-control overlay
css/style.css       # mobile-first responsive styling
js/
  utils.js          # namespace, math & canvas helpers
  audio.js          # Web Audio synthesized SFX + music
  input.js          # keyboard (P1/P2) + touch input
  characters.js     # roster, stats, skills, stages
  effects.js        # particles, sparks, shake, slow-mo
  ball.js           # the soccer ball physics + homing
  fighter.js        # state machine, combat, supers, procedural renderer
  ai.js             # CPU controller
  stage.js          # procedural stadium
  ui.js             # HUD + all menu screens
  game.js           # loop, state machine, collision & round flow
test/smoke.js       # headless DOM/canvas stub — simulates full matches
```

## ✅ Test
```bash
npm test     # runs a headless simulation of full AI-vs-AI matches
```
The smoke test stubs the DOM + canvas, then steps the real game logic through
complete matches for every character (skills + supers included) to catch
runtime regressions.

---

*A parody tribute, made for fun. ⚽*
