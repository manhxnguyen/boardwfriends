import type { ClassicRoleId } from '@bwf/protocol';
import { roleTextFor, type RoleText } from './content/roles.ts';
import { i18n, type Lang } from './i18n.svelte.ts';
import { ruleset } from './ruleset.svelte.ts';

/** Name and card text of a role in the current room's rule set (reactive in components). */
export function roleText(id: ClassicRoleId, lang: Lang = i18n.lang): RoleText {
  return roleTextFor(id, lang, ruleset.viet);
}
