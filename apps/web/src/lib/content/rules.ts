import type { ClassicRoleId, GameKind, OneNightRoleId } from '@bwf/protocol';
import type { Lang } from '../i18n.svelte.ts';

/**
 * In-game rules reference. Written in the project's own words (never copied from a rulebook);
 * every line cites where the rule comes from. Full rules with rule ids: docs/rules/*.md.
 *
 * Citation format: "<source>:<page>" (e.g. "GS:3") or "AD" for an app decision.
 */
export type Cite = string;

export interface RuleLine {
  text: string;
  cite: Cite[];
}

export interface RuleSection {
  title: string;
  lines: RuleLine[];
}

export interface Source {
  id: string;
  title: string;
  detail: string;
  url?: string;
}

const BGG_UW = 'https://boardgamegeek.com/boardgame/152241/ultimate-werewolf/files';
const BGG_ONUW = 'https://boardgamegeek.com/boardgame/147949/one-night-ultimate-werewolf/files';

export const SOURCES: Record<Lang, Record<GameKind, Source[]>> = {
  vi: {
    viet: [
      {
        id: 'VN',
        title: 'Luật Ma Sói Việt tổng hợp từ internet',
        detail:
          'Cách chơi Ma Sói phổ biến ở Việt Nam, tổng hợp từ nhiều nguồn trên internet, rồi nhóm chốt các điểm còn mơ hồ ngày 29/11/2026 (docs/rules/viet.md).',
      },
      {
        id: 'AD',
        title: 'Quyết định của ứng dụng',
        detail:
          'Những chỗ luật nhóm chưa nói tới, app phải tự quy định (ví dụ thời gian mỗi lượt).',
      },
    ],
    classic: [
      {
        id: 'GS',
        title: 'Ultimate Werewolf: Getting Started, v1.1',
        detail:
          'Ted Alspach, Bezier Games, © 2021. Tài liệu luật chính thức (bản điện tử trên BoardGameGeek).',
        url: BGG_UW,
      },
      {
        id: 'RR',
        title: 'Ultimate Werewolf: Role Reference, v1.1',
        detail: 'Bezier Games, © 2021. Điểm cân bằng và giải thích từng vai.',
        url: BGG_UW,
      },
      {
        id: 'AD',
        title: 'Quyết định của ứng dụng',
        detail:
          'Những chỗ luật gốc dựa vào quản trò người thật, app phải tự quy định (ví dụ thời gian mỗi lượt).',
      },
    ],
    'one-night': [
      {
        id: 'OR',
        title: 'One Night Ultimate Werewolf: Rules',
        detail: 'Ted Alspach & Akihisa Okui, Bezier Games, © 2015. Sách luật chính thức.',
        url: BGG_ONUW,
      },
      {
        id: 'OW',
        title: 'One Night Ultimate Werewolf: Winning Conditions',
        detail: 'Thẻ tra cứu điều kiện thắng chính thức của Bezier Games.',
        url: BGG_ONUW,
      },
      {
        id: 'AD',
        title: 'Quyết định của ứng dụng',
        detail:
          'Phần thảo luận và bỏ phiếu nằm trong tờ "Getting Started" in kèm hộp game, không có bản điện tử; app dùng cách chơi phổ biến.',
      },
    ],
  },
  en: {
    viet: [
      {
        id: 'VN',
        title: 'Ma Sói Việt rules gathered from the internet',
        detail:
          'Werewolf as commonly played in Vietnam, gathered from many sources on the internet; the group settled the unclear points on 29 Nov 2026 (docs/rules/viet.md).',
      },
      {
        id: 'AD',
        title: 'App decision',
        detail: 'Where the group’s rules say nothing, the app has to decide (e.g. call lengths).',
      },
    ],
    classic: [
      {
        id: 'GS',
        title: 'Ultimate Werewolf: Getting Started, v1.1',
        detail:
          'Ted Alspach, Bezier Games, © 2021. Official rules (digital copy on BoardGameGeek).',
        url: BGG_UW,
      },
      {
        id: 'RR',
        title: 'Ultimate Werewolf: Role Reference, v1.1',
        detail: 'Bezier Games, © 2021. Balance points and role clarifications.',
        url: BGG_UW,
      },
      {
        id: 'AD',
        title: 'App decision',
        detail:
          'Where the rules rely on a human moderator, the app has to decide (e.g. how long each call lasts).',
      },
    ],
    'one-night': [
      {
        id: 'OR',
        title: 'One Night Ultimate Werewolf: Rules',
        detail: 'Ted Alspach & Akihisa Okui, Bezier Games, © 2015. Official rulebook.',
        url: BGG_ONUW,
      },
      {
        id: 'OW',
        title: 'One Night Ultimate Werewolf: Winning Conditions',
        detail: 'Official winning-conditions reference card by Bezier Games.',
        url: BGG_ONUW,
      },
      {
        id: 'AD',
        title: 'App decision',
        detail:
          'Discussion and voting are in the printed "Getting Started" sheet, which has no digital copy; the app uses the common way of playing.',
      },
    ],
  },
};

const l = (text: string, ...cite: Cite[]): RuleLine => ({ text, cite });

export const RULES: Record<Lang, Record<GameKind, RuleSection[]>> = {
  vi: {
    viet: [
      {
        title: 'Mục tiêu',
        lines: [
          l('Phe Làng thắng khi mọi Sói đã chết.', 'VN'),
          l('Phe Sói thắng khi số Sói còn sống không ít hơn số người còn lại.', 'VN'),
          l(
            'Kẻ chán đời thắng một mình nếu bị dân làng treo cổ; ván kết thúc ngay. Chết ban đêm thì không tính.',
            'VN',
          ),
          l(
            'Đôi tình nhân khác phe là phe thứ ba: chỉ thắng khi hai người họ là những người cuối cùng còn sống.',
            'VN',
          ),
        ],
      },
      {
        title: 'Chia vai',
        lines: [
          l(
            'Mặc định app tự chia theo số người: luôn có Tiên tri và Bảo vệ; 1 Sói tới 6 người, 2 Sói từ 7, 3 Sói từ 10, 4 Sói từ 14; thêm Phù thuỷ từ 6 người, Thợ săn từ 8, Kẻ chán đời từ 9, Pháp sư câm từ 12; còn lại là Dân làng.',
            'VN',
          ),
          l('Từ 17 người app cho 5 Sói.', 'AD'),
          l('Tắt "Chia vai tự động" để tự chọn bộ bài. Số Sói phải ít hơn nửa số người.', 'VN'),
        ],
      },
      {
        title: 'Ban đêm',
        lines: [
          l(
            'Người dẫn truyện gọi lần lượt: Thần tình yêu (chỉ đêm đầu) → Bảo vệ → Sói → Sói nguyền → Phù thuỷ → Tiên tri → Pháp sư câm.',
            'VN',
            'AD',
          ),
          l('Sói cắn ngay từ đêm đầu.', 'VN'),
          l(
            'Sói không cần chọn trùng nhau: người được nhiều Sói chọn nhất bị cắn, hoà thì app bốc ngẫu nhiên.',
            'VN',
          ),
          l('Phù thuỷ thấy người Sói đã chọn, kể cả khi người đó được Bảo vệ canh.', 'VN'),
          l(
            'Người bị Sói nguyền hoặc Bán sói bị cắn sẽ thành Sói: sáng hôm sau họ biết điều đó, biết mặt cả bầy và mất năng lực cũ.',
            'VN',
          ),
          l(
            'Trong app: thay vì nhắm mắt, mọi người cúi nhìn điện thoại của mình. Lượt nào ai cũng bấm, mỗi lượt dài cố định nên không lộ ai có vai.',
            'AD',
          ),
        ],
      },
      {
        title: 'Ban ngày',
        lines: [
          l('Sáng ra công bố ai chết đêm qua. Người chết không được nói nữa.', 'VN'),
          l(
            'Bỏ phiếu nhanh (mặc định): hết giờ thảo luận, mỗi người chọn một người để treo cổ hoặc bấm Bỏ qua. Ai cũng thấy ai đang bầu ai.',
            'VN',
          ),
          l(
            'Người nhiều phiếu nhất bị treo cổ. Hoà phiếu, hoặc số Bỏ qua bằng hay nhiều hơn số phiếu cao nhất, thì không ai bị treo. Ai không bầu kịp tính là Bỏ qua.',
            'VN',
          ),
          l('Quá nửa số người còn sống bấm "Bỏ phiếu ngay" thì bỏ phiếu sớm.', 'VN'),
          l('Mỗi ngày bỏ phiếu một lần, rồi cả làng đi ngủ.', 'VN'),
          l(
            'Tắt "Bỏ phiếu nhanh" để dùng cách của Ultimate Werewolf: đề cử, ủng hộ, bào chữa, rồi giữ hay treo.',
            'AD',
          ),
        ],
      },
    ],
    classic: [
      {
        title: 'Mục tiêu',
        lines: [
          l(
            'Có hai phe: phe Làng và phe Sói. Sói biết nhau, phe Làng thì không biết ai là Sói.',
            'GS:1',
          ),
          l('Phe Làng thắng khi mọi Sói đã bị loại.', 'GS:1', 'GS:4'),
          l(
            'Phe Sói thắng khi số Sói bằng hoặc nhiều hơn số người phe Làng còn lại.',
            'GS:1',
            'GS:4',
          ),
        ],
      },
      {
        title: 'Chuẩn bị',
        lines: [
          l(
            'Mỗi người nhận một lá bí mật. Không bao giờ được cho người khác xem lá của mình.',
            'GS:1',
            'GS:2',
          ),
          l('Được nói bất cứ điều gì, kể cả nói dối.', 'GS:2'),
          l(
            'Mỗi vai có một con số; chọn bộ vai sao cho tổng gần 0 là cân bằng. Số dương có lợi cho Làng, số âm có lợi cho Sói.',
            'RR:2',
          ),
        ],
      },
      {
        title: 'Ban đêm',
        lines: [
          l('Đêm đầu tiên: Sói chỉ nhận mặt nhau, không ai bị loại.', 'GS:2'),
          l(
            'Tuỳ chọn của phòng “Sói cắn từ đêm đầu” (bật sẵn): đêm đầu Sói vẫn nhận mặt nhau nhưng được chọn nạn nhân; Bảo vệ và Phù thuỷ có tác dụng như mọi đêm.',
            'AD',
          ),
          l(
            'Mỗi đêm Tiên tri soi một người và biết người đó có phải Sói hay không.',
            'GS:2',
            'GS:3',
          ),
          l(
            'Từ đêm thứ hai, bầy Sói phải thống nhất chọn một nạn nhân. Quá 30 giây chưa thống nhất thì đêm đó không ai bị loại.',
            'GS:3',
            'RR:3',
          ),
          l(
            'Tuỳ chọn của phòng “Sói chọn theo đa số” (tắt sẵn): người được nhiều Sói chọn nhất bị loại; nếu hoà, app bốc ngẫu nhiên một người trong số đó.',
            'AD',
          ),
          l('Sói được phép chọn một Sói khác.', 'RR:3'),
          l(
            'Trong app: thay vì nhắm mắt, mọi người cúi xuống điện thoại của mình. Ai cũng phải bấm trong mọi lượt, mỗi lượt dài cố định, để không ai đoán được vai của nhau.',
            'AD',
          ),
        ],
      },
      {
        title: 'Ban ngày',
        lines: [
          l('Sáng ra, công bố người bị loại trong đêm và lật bài của họ.', 'GS:3'),
          l('Người đã bị loại không được nói gì nữa.', 'GS:3', 'GS:4'),
          l('Muốn loại ai, một người đề cử và cần một người khác ủng hộ.', 'GS:3'),
          l('Người bị đề cử được bào chữa, rồi cả làng bỏ phiếu: giữ hay loại.', 'GS:3'),
          l(
            'Hơn một nửa số người (còn sống) bỏ phiếu loại thì người đó bị loại và lật bài; cả làng đi ngủ ngay.',
            'GS:3',
            'AD',
          ),
          l(
            'Mỗi ngày có giới hạn thời gian (gợi ý 5 phút). Hết giờ mà không loại được ai thì đi ngủ.',
            'GS:3',
          ),
        ],
      },
    ],
    'one-night': [
      {
        title: 'Mục tiêu',
        lines: [
          l('Chỉ có một đêm, một lần thảo luận và một lần bỏ phiếu.', 'OR:5'),
          l(
            'Phe Làng phải loại được ít nhất một Sói, trừ khi chính bạn đã trở thành Sói.',
            'OR:1',
            'OW',
          ),
        ],
      },
      {
        title: 'Chuẩn bị',
        lines: [
          l('Luôn có nhiều hơn số người chơi 3 lá; 3 lá thừa úp ở giữa bàn.', 'OR:2'),
          l('Mọi người được biết những vai nào có trong ván.', 'OR:2'),
          l('Xem lá của mình một lần rồi úp xuống, không xem lại cho tới cuối ván.', 'AD'),
        ],
      },
      {
        title: 'Ban đêm',
        lines: [
          l(
            'Thứ tự gọi: Kẻ sao chép → Sói → Tay sai → Hội kín → Tiên tri → Kẻ trộm → Kẻ phá rối → Bợm rượu → Kẻ mất ngủ.',
            'OR:6',
          ),
          l(
            'Bạn hành động theo lá được chia, kể cả khi lá đó đã bị người khác lấy mất.',
            'OR:4',
            'OW',
          ),
          l('Kẻ trộm chỉ thức một lần, không làm hành động của vai mới.', 'OR:4', 'OW'),
          l('Bợm rượu bắt buộc phải đổi lá; các vai khác có thể bỏ qua.', 'OW'),
          l('Mọi vai đều được gọi, kể cả khi lá đó đang nằm ở giữa bàn.', 'OR:6'),
        ],
      },
      {
        title: 'Ban ngày và bỏ phiếu',
        lines: [
          l('Thảo luận trong thời gian giới hạn, rồi tất cả cùng lúc chỉ vào một người.', 'AD'),
          l('Người nhiều phiếu nhất bị loại; hoà thì tất cả người hoà đều bị loại.', 'AD'),
          l('Không ai nhận quá một phiếu thì không ai bị loại.', 'AD'),
          l('Thợ săn bị loại thì người Thợ săn chỉ vào cũng bị loại.', 'OR:5'),
        ],
      },
      {
        title: 'Thắng thua (theo lá đang cầm cuối ván)',
        lines: [
          l('Phe Làng thắng nếu ít nhất một Sói bị loại.', 'OW'),
          l('Nếu không ai là Sói, phe Làng chỉ thắng khi không ai bị loại.', 'OW'),
          l('Phe Sói thắng nếu không Sói nào bị loại (và Kẻ chán đời còn sống).', 'OW'),
          l('Kẻ chán đời chỉ thắng khi chính mình bị loại.', 'OR:5', 'OW'),
        ],
      },
    ],
  },
  en: {
    viet: [
      {
        title: 'Goal',
        lines: [
          l('The village wins when every werewolf is dead.', 'VN'),
          l('The werewolves win once they are at least as many as everyone else alive.', 'VN'),
          l(
            'The Tanner wins alone if the village hangs them; the game ends at once. Dying at night does not count.',
            'VN',
          ),
          l(
            'Lovers from different teams are a third side: they win only if the two of them are the last ones alive.',
            'VN',
          ),
        ],
      },
      {
        title: 'Cards',
        lines: [
          l(
            'By default the app builds the deck from the player count: always a Seer and a Bodyguard; 1 wolf up to 6 players, 2 from 7, 3 from 10, 4 from 14; a Witch from 6 players, a Hunter from 8, the Tanner from 9, the Mute Mage from 12; the rest Villagers.',
            'VN',
          ),
          l('From 17 players the app uses 5 wolves.', 'AD'),
          l(
            'Turn off "Automatic deck" to choose the cards yourself. There must be fewer wolves than half the players.',
            'VN',
          ),
        ],
      },
      {
        title: 'Night',
        lines: [
          l(
            'The narrator calls in turn: Cupid (first night only) → Bodyguard → Wolves → Cursed Wolf → Witch → Seer → Mute Mage.',
            'VN',
            'AD',
          ),
          l('The wolves already bite on the first night.', 'VN'),
          l(
            'The wolves need not agree: the player picked by the most wolves is bitten; on a tie the app draws at random.',
            'VN',
          ),
          l(
            'The Witch sees whoever the wolves picked, even if the Bodyguard protected them.',
            'VN',
          ),
          l(
            'A cursed player, or a bitten Half-wolf, becomes a werewolf: the next morning they learn it, meet the pack and lose their old power.',
            'VN',
          ),
          l(
            'In the app: instead of closing your eyes, look down at your own phone. Everyone taps something in every call and each call lasts a fixed time, so nobody can tell who has a role.',
            'AD',
          ),
        ],
      },
      {
        title: 'Day',
        lines: [
          l('In the morning the night’s dead are announced. The dead may not speak.', 'VN'),
          l(
            'Quick vote (default): when the talk ends, everyone picks a player to hang, or Skip. Everyone sees who votes for whom.',
            'VN',
          ),
          l(
            'Most votes is hanged. A tie, or at least as many skips as the top votes, hangs nobody. Not voting in time counts as Skip.',
            'VN',
          ),
          l('If more than half of the living press "Vote now", the vote starts early.', 'VN'),
          l('One vote per day, then the village sleeps.', 'VN'),
          l(
            'Turn off "Quick vote" to use the Ultimate Werewolf way: nominate, second, defend, then keep or hang.',
            'AD',
          ),
        ],
      },
    ],
    classic: [
      {
        title: 'Goal',
        lines: [
          l(
            'Two teams: the village and the werewolves. The wolves know each other; the village does not.',
            'GS:1',
          ),
          l('The village wins when every werewolf is eliminated.', 'GS:1', 'GS:4'),
          l('The werewolves win once they equal or outnumber the village.', 'GS:1', 'GS:4'),
        ],
      },
      {
        title: 'Setup',
        lines: [
          l('Everyone gets one secret card. Never show your card to anyone.', 'GS:1', 'GS:2'),
          l('You may say anything, including lies.', 'GS:2'),
          l(
            'Each role has a number; keep the total of the deck close to 0 for a balanced game. Positive favours the village, negative the wolves.',
            'RR:2',
          ),
        ],
      },
      {
        title: 'Night',
        lines: [
          l('First night: the wolves only meet each other. Nobody is eliminated.', 'GS:2'),
          l(
            'Room option “Wolves hunt from the first night” (on by default): on night 1 the wolves still meet but also choose a victim; the Bodyguard and Witch work as on any night.',
            'AD',
          ),
          l(
            'Every night the Seer looks at one player and learns whether they are a werewolf.',
            'GS:2',
            'GS:3',
          ),
          l(
            'From night two, the wolves must agree on one victim. If they take longer than 30 seconds, nobody is eliminated that night.',
            'GS:3',
            'RR:3',
          ),
          l(
            'Room option “Wolves vote by majority” (off by default): the player picked by the most wolves is eliminated; on a tie the app draws one of them at random.',
            'AD',
          ),
          l('Werewolves may choose another werewolf.', 'RR:3'),
          l(
            'In the app: instead of closing your eyes, look down at your own phone. Everyone taps something in every call and each call lasts a fixed time, so nobody can tell who has a role.',
            'AD',
          ),
        ],
      },
      {
        title: 'Day',
        lines: [
          l('In the morning, the night’s victims are announced and their cards revealed.', 'GS:3'),
          l('Eliminated players may not speak.', 'GS:3', 'GS:4'),
          l(
            'To eliminate someone, a player nominates them and another player must second.',
            'GS:3',
          ),
          l(
            'The nominee may defend themselves, then the village votes: keep or eliminate.',
            'GS:3',
          ),
          l(
            'If more than half of the (living) players vote to eliminate, the nominee is out and their card is revealed; the village sleeps at once.',
            'GS:3',
            'AD',
          ),
          l(
            'Each day has a time limit (about 5 minutes). If time runs out, the village goes to sleep.',
            'GS:3',
          ),
        ],
      },
    ],
    'one-night': [
      {
        title: 'Goal',
        lines: [
          l('There is a single night, one discussion and one vote.', 'OR:5'),
          l(
            'The village must eliminate at least one werewolf, unless you have become a werewolf yourself.',
            'OR:1',
            'OW',
          ),
        ],
      },
      {
        title: 'Setup',
        lines: [
          l(
            'There are always 3 more cards than players; the extra 3 go face down in the center.',
            'OR:2',
          ),
          l('Everyone knows which roles are in the game.', 'OR:2'),
          l('Look at your card once, then keep it face down until the end.', 'AD'),
        ],
      },
      {
        title: 'Night',
        lines: [
          l(
            'Wake order: Doppelgänger → Werewolves → Minion → Masons → Seer → Robber → Troublemaker → Drunk → Insomniac.',
            'OR:6',
          ),
          l('You act as the card you were dealt, even if someone has taken it.', 'OR:4', 'OW'),
          l('The Robber wakes only once and does not perform the new role’s action.', 'OR:4', 'OW'),
          l('The Drunk must swap; the other actions are optional.', 'OW'),
          l('Every role is called, even if its card is in the center.', 'OR:6'),
        ],
      },
      {
        title: 'Day and vote',
        lines: [
          l('Talk for a limited time, then everyone points at one player at the same time.', 'AD'),
          l('The player with the most votes dies; on a tie, everyone tied dies.', 'AD'),
          l('If nobody gets more than one vote, nobody dies.', 'AD'),
          l('If the Hunter dies, the player the Hunter points at dies too.', 'OR:5'),
        ],
      },
      {
        title: 'Winning (by the card you hold at the end)',
        lines: [
          l('The village wins if at least one werewolf dies.', 'OW'),
          l('If no player is a werewolf, the village wins only if nobody dies.', 'OW'),
          l('The werewolves win if no werewolf dies (and the Tanner is alive).', 'OW'),
          l('The Tanner only wins by dying.', 'OR:5', 'OW'),
        ],
      },
    ],
  },
};

/** Where each role's rules come from. */
export const CLASSIC_ROLE_CITES: Record<ClassicRoleId, Cite[]> = {
  villager: ['RR:3'],
  werewolf: ['GS:3', 'RR:3'],
  seer: ['GS:2', 'RR:3'],
  bodyguard: ['RR:2'],
  hunter: ['RR:3'],
  witch: ['RR:4'],
  'wolf-cub': ['RR:4'],
  sorceress: ['RR:3'],
  tanner: ['RR:3'],
  'village-idiot': ['RR:3'],
  spellcaster: ['RR:3'],
  insomniac: ['RR:3'],
  mason: ['RR:3'],
  cupid: ['VN'],
  elder: ['VN'],
  'cursed-wolf': ['VN'],
  'half-wolf': ['VN'],
};

export const ONE_NIGHT_ROLE_CITES: Record<OneNightRoleId, Cite[]> = {
  doppelganger: ['OR:2', 'OR:3'],
  werewolf: ['OR:3'],
  minion: ['OR:3', 'OW'],
  mason: ['OR:4'],
  seer: ['OR:4'],
  robber: ['OR:4'],
  troublemaker: ['OR:4'],
  drunk: ['OR:5'],
  insomniac: ['OR:5'],
  villager: ['OR:5'],
  hunter: ['OR:5'],
  tanner: ['OR:5', 'OW'],
};

/** "GS:3" → "GS tr.3" / "GS p.3". */
export function citeLabel(cite: Cite, lang: Lang): string {
  const [id, page] = cite.split(':');
  if (!page) return id!;
  return `${id} ${lang === 'vi' ? 'tr.' : 'p.'}${page}`;
}
