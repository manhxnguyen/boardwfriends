import type { ClassicRoleId } from '@bwf/protocol';
import type { Fence, Team } from '@bwf/engine';
import type { Lang } from '../i18n.svelte.ts';

/**
 * Role names and descriptions, written in the project's own words (never copied from a
 * rulebook). Rules and sources: docs/rules/classic.md.
 */
export interface RoleText {
  name: string;
  /** One or two sentences shown on the card. */
  description: string;
}

/** Placeholder art until real card images exist (docs/art-spec.md). */
export const ROLE_ICON: Record<ClassicRoleId, string> = {
  villager: '🧑‍🌾',
  werewolf: '🐺',
  seer: '🔮',
  bodyguard: '🛡️',
  hunter: '🏹',
  witch: '🧪',
  'wolf-cub': '🐾',
  sorceress: '🧙‍♀️',
  tanner: '🪢',
  'village-idiot': '🤪',
  spellcaster: '🤫',
  insomniac: '🥱',
  mason: '🤝',
  cupid: '💘',
  elder: '👴',
  'cursed-wolf': '🌑',
  'half-wolf': '🌗',
};

export const FENCE_COLOR: Record<Fence, string> = {
  villager: '#1d3f7a',
  'village-support': '#2e86c1',
  wolf: '#7a1c1c',
  'wolf-support': '#c0566b',
  independent: '#8a5a2b',
};

export const TEAM_TEXT: Record<Lang, Record<Team, string>> = {
  vi: { village: 'Phe Làng', wolf: 'Phe Sói', independent: 'Độc lập' },
  en: { village: 'Village team', wolf: 'Wolf team', independent: 'Independent' },
};

export const ROLE_TEXT: Record<Lang, Record<ClassicRoleId, RoleText>> = {
  vi: {
    villager: {
      name: 'Dân làng',
      description: 'Không có khả năng đặc biệt. Tìm ra Sói và loại chúng bằng lá phiếu của bạn.',
    },
    werewolf: {
      name: 'Sói',
      description:
        'Mỗi đêm cùng bầy Sói thống nhất chọn 1 người để loại. Ban ngày hãy giả làm dân lành.',
    },
    seer: {
      name: 'Tiên tri',
      description: 'Mỗi đêm chỉ vào 1 người, quản trò sẽ cho bạn biết người đó có phải Sói không.',
    },
    bodyguard: {
      name: 'Bảo vệ',
      description:
        'Mỗi đêm chọn 1 người khác; người đó không thể bị loại trong đêm. Không được chọn cùng một người 2 đêm liền.',
    },
    hunter: {
      name: 'Thợ săn',
      description:
        'Khi bị loại, bạn được loại ngay 1 người khác. Nếu bị loại ban đêm, bạn bắn vào sáng hôm sau.',
    },
    witch: {
      name: 'Phù thuỷ',
      description:
        'Chỉ một lần trong cả ván: cứu người bị nhắm đêm đó, HOẶC loại 1 người. Dùng rồi thì không còn được biết ai bị nhắm.',
    },
    'wolf-cub': {
      name: 'Sói con',
      description:
        'Thức dậy và chọn mục tiêu cùng bầy Sói. Nếu bạn bị loại, đêm sau bầy Sói được loại 2 người.',
    },
    sorceress: {
      name: 'Phù thuỷ tà',
      description:
        'Thuộc phe Sói nhưng không biết ai là Sói. Mỗi đêm tìm Tiên tri: quản trò cho biết người bạn chỉ có phải Tiên tri không.',
    },
    tanner: {
      name: 'Kẻ chán đời',
      description:
        'Bạn chán đời và chỉ thắng khi bị loại. Khi bạn thắng, tất cả những người khác đều thua.',
    },
    'village-idiot': {
      name: 'Thằng ngốc',
      description: 'Thuộc phe Làng. Mỗi lần bỏ phiếu, bạn luôn bỏ phiếu loại.',
    },
    spellcaster: {
      name: 'Pháp sư câm',
      description:
        'Mỗi đêm chọn 1 người phải im lặng suốt ngày hôm sau. Không được chọn cùng một người 2 lần trong ván.',
    },
    insomniac: {
      name: 'Kẻ mất ngủ',
      description:
        'Mỗi đêm bạn biết có ít nhất 1 trong 2 người ngồi cạnh mình đã thức dậy hay không.',
    },
    mason: {
      name: 'Hội kín',
      description:
        'Đêm đầu nhận mặt các thành viên Hội kín. Không ai được nhắc tới Hội kín; ai nhắc sẽ bị loại.',
    },
    cupid: {
      name: 'Thần tình yêu',
      description:
        'Đêm đầu ghép đôi 2 người (có thể là chính bạn). Đôi tình nhân biết nhau và biết vai của nhau; một người chết thì người kia chết theo.',
    },
    elder: {
      name: 'Già làng',
      description:
        'Bạn chịu được lần đầu bị Sói cắn. Thuốc độc, treo cổ hay súng của Thợ săn vẫn giết được bạn.',
    },
    'cursed-wolf': {
      name: 'Sói nguyền',
      description:
        'Cắn cùng bầy Sói. Một lần trong ván, bạn có thể nguyền nạn nhân: thay vì chết, họ thành Sói và mất vai cũ.',
    },
    'half-wolf': {
      name: 'Bán sói',
      description:
        'Bạn thuộc phe Làng. Nếu bị Sói cắn ban đêm, bạn không chết mà thành Sói: sáng hôm sau bạn biết điều đó và biết mặt cả bầy.',
    },
  },
  en: {
    villager: {
      name: 'Villager',
      description: 'No special power. Find the wolves and vote them out.',
    },
    werewolf: {
      name: 'Werewolf',
      description:
        'Each night, agree with the other wolves on one player to eliminate. By day, act innocent.',
    },
    seer: {
      name: 'Seer',
      description:
        'Each night, point at a player; the moderator tells you whether they are a wolf.',
    },
    bodyguard: {
      name: 'Bodyguard',
      description:
        'Each night, pick another player who cannot be eliminated that night. Never the same player two nights running.',
    },
    hunter: {
      name: 'Hunter',
      description:
        'When you are eliminated, immediately eliminate another player. If it happens at night, you shoot the next morning.',
    },
    witch: {
      name: 'Witch',
      description:
        'Once per game: save the player targeted that night, OR eliminate a player. After that you no longer learn the target.',
    },
    'wolf-cub': {
      name: 'Wolf Cub',
      description:
        'Wake and hunt with the wolves. If you are eliminated, the wolves take two players the following night.',
    },
    sorceress: {
      name: 'Sorceress',
      description:
        'On the wolf team but you do not know the wolves. Each night, look for the Seer: the moderator tells you if you found them.',
    },
    tanner: {
      name: 'Tanner',
      description:
        'You hate your job and only win if you are eliminated. If you win, everyone else loses.',
    },
    'village-idiot': {
      name: 'Village Idiot',
      description: 'On the village team. Whenever there is a vote, you always vote to eliminate.',
    },
    spellcaster: {
      name: 'Spellcaster',
      description:
        'Each night, pick a player who must stay silent the following day. Never the same player twice per game.',
    },
    insomniac: {
      name: 'Insomniac',
      description: 'Each night, you learn whether at least one of your two neighbours woke up.',
    },
    mason: {
      name: 'Mason',
      description:
        'On the first night, meet the other Masons. Nobody may mention the Masons; whoever does is eliminated.',
    },
    cupid: {
      name: 'Cupid',
      description:
        'On the first night, pair two players (you may pick yourself). The lovers know each other and each other’s roles; if one dies, so does the other.',
    },
    elder: {
      name: 'Elder',
      description:
        'You survive the first wolf bite. Poison, hanging or the Hunter’s shot still kill you.',
    },
    'cursed-wolf': {
      name: 'Cursed Wolf',
      description:
        'Hunt with the wolves. Once per game you may curse the victim: instead of dying, they become a werewolf and lose their old role.',
    },
    'half-wolf': {
      name: 'Half-wolf',
      description:
        'You are on the village team. If the wolves bite you at night, you do not die but become a werewolf: the next morning you learn it and meet the pack.',
    },
  },
};

/** Ma sói Việt wording where its rules differ (docs/rules/viet.md). */
const VIET_TEXT: Record<Lang, Partial<Record<ClassicRoleId, RoleText>>> = {
  vi: {
    werewolf: {
      name: 'Sói',
      description:
        'Mỗi đêm cùng bầy Sói chọn 1 người để cắn; người được nhiều Sói chọn nhất bị cắn. Ban ngày hãy giả làm dân lành.',
    },
    bodyguard: {
      name: 'Bảo vệ',
      description:
        'Mỗi đêm chọn 1 người (được chọn chính mình) để che khỏi Sói. Không được chọn cùng một người 2 đêm liền.',
    },
    witch: {
      name: 'Phù thuỷ',
      description:
        'Mỗi đêm biết ai bị Sói cắn. Bạn có 1 bình cứu (cứu được cả chính mình) và 1 bình độc, mỗi bình dùng một lần.',
    },
    hunter: {
      name: 'Thợ săn',
      description:
        'Khi chết, bạn được bắn chết ngay 1 người. Riêng khi chết vì thuốc độc của Phù thuỷ thì không được bắn.',
    },
    spellcaster: {
      name: 'Pháp sư câm',
      description:
        'Mỗi đêm yểm bùa 1 người: cả ngày hôm sau họ không được nói nhưng vẫn bỏ phiếu. Không được chọn cùng một người 2 đêm liền.',
    },
    tanner: {
      name: 'Kẻ chán đời',
      description:
        'Bạn chỉ thắng khi bị dân làng treo cổ. Khi đó ván kết thúc ngay và mọi người khác đều thua. Chết ban đêm thì không tính.',
    },
  },
  en: {
    werewolf: {
      name: 'Werewolf',
      description:
        'Each night, pick a victim with the pack; the player picked by the most wolves is bitten. By day, act innocent.',
    },
    bodyguard: {
      name: 'Bodyguard',
      description:
        'Each night, shield one player (yourself allowed) from the wolves. Never the same player two nights running.',
    },
    witch: {
      name: 'Witch',
      description:
        'Each night you learn who the wolves bit. You have one healing potion (you may heal yourself) and one poison, each usable once.',
    },
    hunter: {
      name: 'Hunter',
      description: 'When you die, shoot one player at once. Not if the Witch poisoned you.',
    },
    spellcaster: {
      name: 'Spellcaster',
      description:
        'Each night, hex a player: they may not speak the next day but still vote. Never the same player two nights running.',
    },
    tanner: {
      name: 'Tanner',
      description:
        'You only win if the village hangs you; then the game ends and everyone else loses. Dying at night does not count.',
    },
  },
};

/** Name and card text of a role under one rule set. */
export function roleTextFor(id: ClassicRoleId, lang: Lang, viet: boolean): RoleText {
  return (viet ? VIET_TEXT[lang][id] : undefined) ?? ROLE_TEXT[lang][id];
}

/** Name and card text of a role, Ultimate Werewolf wording (names are the same in every rule set). */
export function baseRoleText(id: ClassicRoleId, lang: Lang): RoleText {
  return ROLE_TEXT[lang][id];
}
