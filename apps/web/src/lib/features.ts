/**
 * Feature switches for the client.
 *
 * VOICE_COMMANDS: the narrator screen listening to players (speech recognition). Paused for now
 * (decided 2026-11-25); narration (the app reading aloud) is unaffected. The code stays in
 * listener.svelte.ts / voice-commands.ts and the server still accepts `voice` messages.
 */
export const VOICE_COMMANDS = false;

/**
 * HOWL: the wolf howl on the narrator screen before the wolves' call. Hidden for now (decided
 * 2026-11-29, the synthesized howl did not sound real enough); the code stays in sfx.ts and
 * a recorded howl in src/assets/sfx can bring it back.
 */
export const HOWL = false;
