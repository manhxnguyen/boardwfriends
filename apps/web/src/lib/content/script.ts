import type { NightCall, ScriptStep } from '@bwf/engine';
import type { ClassicRules } from '@bwf/protocol';
import type { Lang } from '../i18n.svelte.ts';

/**
 * Moderator script, in the project's own words. Steps and their order come from the engine
 * (nightScript); this file only holds the text. Rules: docs/rules/classic.md.
 */

interface ScriptText {
  sleep: string;
  wakeFirst: string;
  wakeLater: string;
  calls: Record<NightCall, { say: string; do: string }>;
  notes: Record<NonNullable<ScriptStep['note']>, string>;
  day: string[];
  end: string[];
}

export const SCRIPT: Record<Lang, ScriptText> = {
  vi: {
    sleep: 'Màn đêm buông xuống. Cả làng nhắm mắt lại.',
    wakeFirst: 'Trời sáng rồi. Mọi người mở mắt. (Đêm đầu không ai bị loại.)',
    wakeLater: 'Trời sáng rồi. Mọi người mở mắt. Công bố người bị loại đêm qua và lật bài của họ.',
    calls: {
      cupid: {
        say: 'Thần tình yêu, mở mắt. Chọn hai người để se duyên… Thần tình yêu, nhắm mắt.',
        do: 'Chỉ gọi đêm đầu. Chạm vai hai người được chọn để họ mở mắt nhận mặt nhau.',
      },
      curse: {
        say: 'Sói nguyền, mở mắt. Có nguyền nạn nhân đêm nay thành Sói không?… Sói nguyền, nhắm mắt.',
        do: 'Cả ván chỉ một lần. Đã dùng rồi thì vẫn gọi nhưng không làm gì.',
      },
      bodyguard: {
        say: 'Bảo vệ, mở mắt. Chọn một người để bảo vệ đêm nay… Bảo vệ, nhắm mắt.',
        do: 'Ghi lại người được bảo vệ. Không được là chính Bảo vệ, không trùng với đêm trước.',
      },
      wolves: {
        say: 'Bầy Sói, mở mắt. Hãy thống nhất chọn một người… Sói, nhắm mắt.',
        do: 'Tất cả Sói phải chỉ cùng một người. Quá 30 giây chưa thống nhất thì đêm nay không ai bị loại.',
      },
      mason: {
        say: 'Hội kín, mở mắt và nhận mặt nhau… Hội kín, nhắm mắt.',
        do: 'Chỉ gọi ở đêm đầu.',
      },
      witch: {
        say: 'Phù thuỷ, mở mắt. Đây là người bị nhắm đêm nay. Cứu người này, hay chọn một người để loại?… Phù thuỷ, nhắm mắt.',
        do: 'Chỉ vào người bị nhắm. Nếu Phù thuỷ đã dùng khả năng rồi: vẫn gọi nhưng không chỉ ai.',
      },
      seer: {
        say: 'Tiên tri, mở mắt. Chỉ vào một người… Tiên tri, nhắm mắt.',
        do: 'Giơ ngón cái nếu người đó là Sói (kể cả Sói con), lắc đầu nếu không.',
      },
      sorceress: {
        say: 'Phù thuỷ tà, mở mắt. Chỉ vào một người… Phù thuỷ tà, nhắm mắt.',
        do: 'Giơ ngón cái nếu người đó là Tiên tri, lắc đầu nếu không.',
      },
      spellcaster: {
        say: 'Pháp sư câm, mở mắt. Chọn một người phải im lặng ngày mai… Pháp sư câm, nhắm mắt.',
        do: 'Không được chọn lại người đã từng bị chọn. Sáng ra công bố ai bị câm.',
      },
      insomniac: {
        say: 'Kẻ mất ngủ, mở mắt… Kẻ mất ngủ, nhắm mắt.',
        do: 'Gật đầu nếu ít nhất một trong hai người ngồi cạnh đã thức dậy đêm nay, lắc đầu nếu không.',
      },
    },
    notes: {
      'meet-only': 'Đêm đầu: Sói chỉ nhận mặt nhau, KHÔNG loại ai.',
      'no-effect': 'Đêm đầu: vẫn gọi để không lộ vai, nhưng lựa chọn không có tác dụng.',
      'wolf-cub-double': 'Nếu Sói con bị loại hôm trước: đêm nay Sói chọn 2 người.',
    },
    day: [
      'Người bị loại không được nói nữa, rời vòng tròn nhưng vẫn ngồi xem.',
      'Đề cử: chỉ vào một người và nói “Tôi đề cử…”. Cần một người khác ủng hộ.',
      'Người bị đề cử được bào chữa, rồi cả làng giơ ngón cái: lên là giữ, xuống là loại.',
      'Hơn một nửa số người còn sống bỏ phiếu loại thì người đó bị loại và lật bài. Làng đi ngủ ngay.',
      'Mỗi ngày khoảng 5 phút. Hết giờ mà không loại được ai thì làng đi ngủ. Báo trước khi sắp hết giờ.',
      'Thợ săn bị loại: được bắn ngay một người. Không ai được nói cho tới khi Thợ săn quyết định.',
    ],
    end: [
      'Phe Làng thắng khi mọi Sói đã bị loại.',
      'Phe Sói thắng khi số Sói bằng hoặc nhiều hơn số người phe Làng.',
      'Kẻ chán đời bị loại: Kẻ chán đời thắng, mọi người khác thua.',
      'Hết ván, tất cả lật bài.',
    ],
  },
  en: {
    sleep: 'Night falls. Everyone, close your eyes.',
    wakeFirst:
      'Morning comes. Everyone, open your eyes. (Nobody is eliminated on the first night.)',
    wakeLater:
      'Morning comes. Everyone, open your eyes. Announce who was eliminated last night and reveal their card.',
    calls: {
      cupid: {
        say: 'Cupid, open your eyes. Choose two players to fall in love… Cupid, close your eyes.',
        do: 'First night only. Tap the two lovers so they open their eyes and see each other.',
      },
      curse: {
        say: 'Cursed Wolf, open your eyes. Do you curse tonight’s victim into a werewolf?… Cursed Wolf, close your eyes.',
        do: 'Once per game. If already used, call anyway and do nothing.',
      },
      bodyguard: {
        say: 'Bodyguard, open your eyes. Choose someone to protect tonight… Bodyguard, close your eyes.',
        do: 'Note who is protected. Not the Bodyguard, not the same player as last night.',
      },
      wolves: {
        say: 'Wolves, open your eyes. Agree on one player… Wolves, close your eyes.',
        do: 'All wolves must point at the same player. After 30 seconds without agreement, nobody is eliminated tonight.',
      },
      mason: {
        say: 'Masons, open your eyes and find each other… Masons, close your eyes.',
        do: 'First night only.',
      },
      witch: {
        say: 'Witch, open your eyes. This is tonight’s target. Save them, or choose someone to eliminate?… Witch, close your eyes.',
        do: 'Point at the target. If the Witch already used their power: still call, but show nobody.',
      },
      seer: {
        say: 'Seer, open your eyes. Point at a player… Seer, close your eyes.',
        do: 'Thumbs up if that player is a wolf (Wolf Cub included), thumbs down if not.',
      },
      sorceress: {
        say: 'Sorceress, open your eyes. Point at a player… Sorceress, close your eyes.',
        do: 'Thumbs up if that player is the Seer, thumbs down if not.',
      },
      spellcaster: {
        say: 'Spellcaster, open your eyes. Choose someone who must stay silent tomorrow… Spellcaster, close your eyes.',
        do: 'Never a player chosen before. Announce the silenced player in the morning.',
      },
      insomniac: {
        say: 'Insomniac, open your eyes… Insomniac, close your eyes.',
        do: 'Nod if at least one of their two neighbours woke up tonight, shake your head if not.',
      },
    },
    notes: {
      'meet-only': 'First night: wolves only meet each other. Nobody is eliminated.',
      'no-effect': 'First night: call anyway so nobody is revealed, but the choice has no effect.',
      'wolf-cub-double':
        'If the Wolf Cub was eliminated yesterday: the wolves choose 2 players tonight.',
    },
    day: [
      'Eliminated players may not speak; they leave the circle but can watch.',
      'Nominate by pointing and saying “I nominate…”. Another player must second it.',
      'The nominee may defend themselves, then everyone votes with a thumb: up to keep, down to eliminate.',
      'More than half of the living players voting down eliminates the nominee; reveal their card. The village sleeps at once.',
      'About 5 minutes per day. If nobody is eliminated in time, the village sleeps. Warn before time runs out.',
      'If the Hunter is eliminated, they immediately take someone with them. Nobody talks until they decide.',
    ],
    end: [
      'The village wins when every wolf is eliminated.',
      'The wolves win when they equal or outnumber the village team.',
      'If the Tanner is eliminated, the Tanner wins and everyone else loses.',
      'At the end, everyone reveals their card.',
    ],
  },
};

/** Ma sói Việt changes to the script (docs/rules/viet.md). */
const VIET: Record<
  Lang,
  Partial<Omit<ScriptText, 'calls'>> & { calls: Partial<ScriptText['calls']> }
> = {
  vi: {
    wakeFirst:
      'Trời sáng rồi. Mọi người mở mắt. Công bố người chết đêm qua và lật bài của họ (nếu phòng chọn lộ vai).',
    calls: {
      bodyguard: {
        say: 'Bảo vệ, mở mắt. Chọn một người để bảo vệ đêm nay… Bảo vệ, nhắm mắt.',
        do: 'Được chọn chính mình, không trùng với đêm trước.',
      },
      wolves: {
        say: 'Bầy Sói, mở mắt. Chọn một người để cắn… Sói, nhắm mắt.',
        do: 'Cắn từ đêm đầu. Không cần trùng: người được nhiều Sói chỉ nhất bị cắn.',
      },
      witch: {
        say: 'Phù thuỷ, mở mắt. Đây là người bị cắn đêm nay. Có cứu không? Có muốn đầu độc ai không?… Phù thuỷ, nhắm mắt.',
        do: 'Luôn chỉ người bị cắn, kể cả khi Bảo vệ đã canh. 1 bình cứu (cứu được chính mình) và 1 bình độc, mỗi đêm tối đa một bình.',
      },
      spellcaster: {
        say: 'Pháp sư câm, mở mắt. Chọn một người phải im lặng ngày mai… Pháp sư câm, nhắm mắt.',
        do: 'Không được chọn cùng một người 2 đêm liền. Người bị câm vẫn được bỏ phiếu.',
      },
    },
    day: [
      'Người chết không được nói nữa, rời vòng tròn nhưng vẫn ngồi xem.',
      'Thảo luận trong thời gian quy định. Quá nửa số người còn sống muốn bỏ phiếu thì bỏ phiếu sớm.',
      'Bỏ phiếu: mọi người cùng chỉ vào người muốn treo cổ, hoặc khoanh tay để bỏ qua.',
      'Người nhiều phiếu nhất bị treo cổ. Hoà, hoặc số bỏ qua bằng hay nhiều hơn số phiếu cao nhất: không ai bị treo. Rồi cả làng đi ngủ.',
      'Thợ săn chết: được bắn ngay một người, trừ khi chết vì thuốc độc.',
      'Một trong đôi tình nhân chết thì người kia chết theo.',
    ],
    end: [
      'Phe Làng thắng khi mọi Sói đã chết.',
      'Phe Sói thắng khi số Sói không ít hơn số người còn lại.',
      'Kẻ chán đời bị treo cổ: Kẻ chán đời thắng, mọi người khác thua.',
      'Đôi tình nhân khác phe thắng khi chỉ còn hai người họ.',
      'Hết ván, tất cả lật bài.',
    ],
  },
  en: {
    wakeFirst:
      'Morning comes. Everyone, open your eyes. Announce last night’s dead and reveal their cards (if the room reveals roles).',
    calls: {
      bodyguard: {
        say: 'Bodyguard, open your eyes. Choose someone to protect tonight… Bodyguard, close your eyes.',
        do: 'Themselves allowed; not the same player as last night.',
      },
      wolves: {
        say: 'Wolves, open your eyes. Choose someone to bite… Wolves, close your eyes.',
        do: 'They bite from night 1. No need to agree: the player most wolves point at is bitten.',
      },
      witch: {
        say: 'Witch, open your eyes. This is tonight’s victim. Heal them? Poison someone?… Witch, close your eyes.',
        do: 'Always show the victim, even if the Bodyguard protected them. One healing potion (may heal herself) and one poison, at most one per night.',
      },
      spellcaster: {
        say: 'Mute Mage, open your eyes. Choose someone who must stay silent tomorrow… Mute Mage, close your eyes.',
        do: 'Not the same player two nights running. The hexed player still votes.',
      },
    },
    day: [
      'The dead may not speak; they leave the circle but can watch.',
      'Talk for the set time. If more than half of the living want to vote, vote early.',
      'Vote: everyone points at the player to hang at the same time, or folds their arms to skip.',
      'Most votes is hanged. A tie, or at least as many skips as the top votes: nobody is hanged. Then the village sleeps.',
      'If the Hunter dies, they shoot someone at once, unless they were poisoned.',
      'If one lover dies, so does the other.',
    ],
    end: [
      'The village wins when every wolf is dead.',
      'The wolves win when they are at least as many as everyone else.',
      'If the Tanner is hanged, the Tanner wins and everyone else loses.',
      'Lovers from different teams win when only the two of them are left.',
      'At the end, everyone reveals their card.',
    ],
  },
};

export function scriptFor(lang: Lang, rules: ClassicRules): ScriptText {
  const base = SCRIPT[lang];
  if (rules !== 'viet') return base;
  const v = VIET[lang];
  return { ...base, ...v, calls: { ...base.calls, ...v.calls } };
}
