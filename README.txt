GOD OF WAR: BETRAYAL — N93 GAME WINDOW

Extract the entire ZIP, then double-click Play God of War.cmd on Windows.
It opens the game without browser tabs or an address bar using Edge or Chrome
app mode. The original game and audio still run in the TeaVM build.
On first launch, use B to select the language and B (Yes) at the audio prompt.
If you answered No, turn Sound ON in the in-game Options menu. Browsers
require a tap or key press to allow audio; tap a game control after loading.
Touch Firefox uses complete frames without blending in Unlimited FPS mode.
It also draws the stage straight into each game frame instead of retaining a
separate background canvas across gameplay, dialogue, or resolution changes.
In the game's own menu, choose Options. Use Left/Right to move and B or Enter
to cycle settings; N goes back. F11 or Alt+Enter also toggles fullscreen.

Resolution: Original (240x320), Auto, 4:3, 16:10, 16:9, 21:9. Wide modes
show more of the actual level, including sprites at the sides, without
stretching. HUD and dialogue retain their original proportions, and the
soft-key labels follow the screen edges. Narrow levels use black margins.
FPS: Original, 30 FPS, or Unlimited. Choose a mode in the browser Graphics
panel or cycle through them in the in-game menus. Both use the same setting.
Original (default) shows frames at the game's own rendering cadence without
an added cap or blending. 30 FPS caps presentation at a nominal 30 frames
per second; it does not generate missing frames. Unlimited uses browser
refresh and frame blending during motion. No mode changes simulation speed.
If you used the old '30 (Original)' setting, select 30 FPS to keep the cap.
In the browser Graphics panel, switch FPS Counter to On to display the
measured canvas presentation rate. The counter is Off by default.
The launcher profile is separate from previous browser sessions. For direct
launch or to use your usual browser profile, open index.html from this ZIP.

PAUSE UI UPDATE
Press N (Menu) during gameplay. Use Left/Right to move through the
pause carousel and B or Enter to select. Start on Sound and press Right
to move toward Exit, the last item. Left goes back through the options.
Resolution, Fullscreen and FPS come right after Sound. The settings appear one at a time below the chapter name. Use B or Enter
on Resolution, Fullscreen or FPS to change that setting. Auto follows the
viewport up to 24:9. Original restores the 240x320 layout. The dialog text
wraps to the available width, and the power-up art stays in its centered
column. The game does not stretch sprites or artwork. Death, pause, and other menus
use solid pixel borders so the previous scene cannot show through.
The overhead rope kick is silent by default and has a separate audio route.

INFINITE HEALTH AND MAGIC
Finish the game to unlock Infinite Health and Infinite Magic. After unlocking,
press N (Menu) during gameplay, then press Right past FPS to find the options.
Press B or Enter to toggle each option. Both start Off, and the unlock and
settings are saved separately from checkpoints in the browser. Infinite Health prevents HP loss from enemy
hits and traps. Hit reactions still play. Infinite Magic refills the magic bar
and prevents casts from draining it; the usual move restrictions still apply.

QUICK COMBAT — NOKIA KEYS
  *  Athena's Blades (Blades of Chaos) — swing        PC: K, Shift+8, numpad *
  0  Blade of Artemis — swing                        PC: J, 0, numpad 0
  1  Medusa's Gaze — hold to freeze, release to stop  PC: Q, 1, numpad 1
  3  Army of Hades — cast                             PC: E, 3, numpad 3

One press selects and uses the move in live combat, without cycling.
Normal magic costs apply unless Infinite Magic is on. If a move is
already in progress, you may need to tap the next key again once it ends.
B still cycles weapons; the normal attack and menu controls still work.

To remap, edit combat-hotkeys.js next to index.html, save and reload.
Change the quoted Nokia keys, use null to unbind a move, or set enabled
to false to turn off quick combat. If keys repeat, the first binding wins.

AUDIO CUES AND SWAPS
Edit audio/combat-settings.js, save, then reload the game.
Each cue has its own switch under useReference:
  true  = reference only, no WAV fallback. Default for every cue.
  false = supplied N93 WAV first, same-number MIDI if that WAV fails.

Cue switch        Default RP1 files
  jumps           Muted; change jumps to [30] to enable it
  ropeKicks       30 (only when ropeKickEnabled is true)
  bladeSwings     36, 37
  magicSwings     34, 35
  magicCasts      34, 35 (separate from attacks and enemy hits)
  bladeHits       32, 33
  magicHits       33, 34
  boxMoves        36 (only when the box moves)
  finishers       38 (impact trigger)
  music           39 (loops on its own channel)
  gameCues        40

For the overhead rope kick, set ropeKickEnabled to false for silence or
true to play its cue. The default cue is RP1-30; change ropeKicks to pick
a different RP1 cue. Adjust ropeKickVolume from 0 to 1, and use
useReference.ropeKicks to choose reference audio or WAV first. Save the
file and reload the game. The in-game Sound setting must also be ON.
Normal weapon swings use separate settings.

These are the port's editable cue choices, not a claim about the original
phone's event-to-track mapping. All 11 original numbered K800i MIDI tracks
and all supplied N93 WAVs are included unchanged. RP1-31 is available if
you assign it to a cue. Numbered files are shared across cues that use the
same ID. To give two cues different files, use different RP1 numbers.

TO USE YOUR OWN MP3S
Name your files RP1-30.mp3 through RP1-40.mp3 as applicable, and put them
in audio/reference/. Switch referenceFormat from 'mid' to 'mp3'. For any
cue set to true, a missing or unplayable MP3 falls back to the bundled
same-number MIDI, never the WAV. Replace one track or all of them.
The browser's MIDI synth does not use the K800i handset's sound bank.

ENEMY ACTIVITY FIX (V5)
Visible enemies keep updating at every resolution. Nearby enemies also stay
active behind Kratos when he turns. Enemies well outside the activity area
still sleep; attacks, progression triggers, and audio are unchanged.

WORLD UPDATE AREA FIX (V6)
The activity area used by enemies and level objects follows the chosen
display mode, including Auto when the window is resized. It covers the
visible world with extra room around Kratos, so nearby animation updates
do not depend on his facing. Objects farther away can still sleep.

QUICK COMBAT SHORTCUTS
0 / J: Blades of Chaos (Athena's Blades in-game)
* / K: Blade of Artemis (also Shift+8 or numpad *)
1 / Q: Medusa's Gaze (hold to sustain)
3 / E: Army of Hades (HUD shows its icon when the shortcut casts)
Edit combat-hotkeys.js next to index.html, save, then reload to rebind.


SPARTAN CONTROLS & CHEERS
Move or click the mouse or tap the screen: top-right Graphics, Controls, Cheers.
The menu hides after 2 seconds of inactivity; an active input capture can stay
open for up to 12 seconds. Smooth is the default graphics mode.

Touch: enable one or more of Spartan stick, Nokia arrows and Nokia numbers.
Adjust button size, opacity, handedness and power shortcuts. Vibration is only
shown on browsers that support it. Spartan starts on for touch-first devices.

Keyboard: choose Classic or WASD, then select either binding slot and press the
new key. Clear slot unbinds it. Esc cancels. WASD replaces the old W/A/S/D keypad
aliases, but original keypad number inputs remain available.

Controller: connect a pad and press a button with the browser focused. Select a
slot and release all inputs, then press a button or move a stick. Standard pads
start with D-pad and left stick, along with mapped actions. Edit stick deadzone
and individual bindings. Browser Gamepad API support is required; HTTPS or
localhost can help if controllers are unavailable when opening a local file.

Cheers: the E23 social profiles have linked local QR images. Use Enlarge QR to
open a full-size image that stays visible while scanning. Existing optional
support addresses have QR images too; check the asset and network first.

TOUCH LAYOUT EDITOR
Open Controls > Touch. Enable one or more layouts, then choose Edit touch
layout. Drag any control to move it; use the corner grip or Size slider
to resize. Select a control in the picker to Hide or Show it. Hidden controls
stay selectable in the editor but are inactive during gameplay. Lock & Play
applies and saves your changes in this browser. Cancel discards the draft.
Open settings stay visible until closed. After closing, the menu ribbon
auto-hides after two seconds. Cheers social links open directly; QR codes
remain only for crypto addresses.
