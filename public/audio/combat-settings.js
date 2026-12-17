// Edit this file, save it, then reload the game.
// true = reference only (MIDI, or your MP3 with MIDI fallback; never WAV).
// false = N93 WAV first, same-number MIDI if that WAV cannot play.
globalThis.GowCombatAudio = {
  referenceFormat: 'mp3', // Use 'mid' to play the reference MIDI directly.
  useReference: {
    jumps: true,
    ropeKicks: true,
    bladeSwings: false,
    magicSwings: false,
    magicCasts: false,
    bladeHits: true,
    magicHits: false,
    boxMoves: true,
    finishers: false,
    music: false,
    gameCues: false
  },
  // RP1 numbers per cue. [] mutes an effect. Jump stays muted by default;
  // change jumps to [30] to enable it. RP1-31 is available for custom routing.
  jumps: [],
  ropeKickEnabled: false, // false = silent; true = play the cue below.
  ropeKicks: [30], // RP1 cue(s) for the overhead rope kick when enabled.
  bladeSwings: [36, 37],
  magicSwings: [34,35],
  magicCasts: [],
  bladeHits: [32, 33],
  magicHits: [],
  boxMoves: [36],
  finishers: [38],
  music: 39,
  gameCues: [40],
  jumpVolume: 0.50,
  ropeKickVolume: 0.50,
  swingVolume: 0.50,
  magicCastVolume: 0.50,
  hitVolume: 0.78,
  boxVolume: 0.72,
  finisherVolume: 0.62,
  musicVolume: 0.55,
  gameCueVolume: 0.65
};
