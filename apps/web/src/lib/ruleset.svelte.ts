/**
 * Which rule set the current room plays. Ma sói Việt changes a few role texts (Witch, Bodyguard,
 * Mute Mage…) and the voting words; the room screens set it from the room settings.
 */
export const ruleset = $state<{ viet: boolean }>({ viet: false });
