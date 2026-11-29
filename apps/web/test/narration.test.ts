import { describe, expect, it } from 'vitest';
import {
  cueSpeech,
  cueText,
  durationEn,
  durationVi,
  plainText,
} from '../src/lib/content/narration.ts';

const names = (id: string) => ({ a: 'An', b: 'Bình' })[id] ?? '?';

describe('narration emotions', () => {
  it('sighs when someone dies, captions stay clean', () => {
    const cue = { k: 'dawn', deaths: [{ playerId: 'a' }] } as never;
    expect(cueSpeech(cue, 'vi', names, false)).toBe('[thở dài] Trời sáng. Đêm qua, An đã bị loại.');
    expect(cueText(cue, 'vi', names, false)).toBe('Trời sáng. Đêm qua, An đã bị loại.');
  });
  it('no sigh when nobody died', () => {
    const cue = { k: 'dawn', deaths: [] } as never;
    expect(cueSpeech(cue, 'vi', names, false)).toBe('Trời sáng. Đêm qua không ai bị loại.');
  });
  it('laughs at the end and clears the throat at the start', () => {
    expect(cueSpeech({ k: 'game-over', winners: ['wolf'] } as never, 'vi', names, false)).toMatch(
      /^\[cười\] /,
    );
    expect(cueSpeech({ k: 'game-start' } as never, 'vi', names, false)).toMatch(/^\[hắng giọng\] /);
  });
  it('plainText removes every tag', () => {
    expect(plainText('[hắng giọng] Bỏ phiếu! [cười]')).toBe('Bỏ phiếu!');
  });
});

describe('defense time', () => {
  it('reads the seconds in both languages', () => {
    const cue = { k: 'defense', nominee: 'a', seconds: 90 } as never;
    expect(cueText(cue, 'vi', names, false)).toBe('An, bạn có 1 phút 30 giây để bào chữa.');
    expect(cueText(cue, 'en', names, false)).toBe(
      'An, you have 1 minute 30 seconds to defend yourself.',
    );
  });
  it('formats durations', () => {
    expect([durationVi(45), durationVi(60), durationVi(180)]).toEqual([
      '45 giây',
      '1 phút',
      '3 phút',
    ]);
    expect([durationEn(15), durationEn(120)]).toEqual(['15 seconds', '2 minutes']);
  });
});

describe('Ma sói Việt narration', () => {
  const death = (playerId: string, cause: string) =>
    ({ playerId, cause, role: null, team: null }) as never;

  it('announces a heartbreak on its own line', () => {
    const cue = {
      k: 'dawn',
      deaths: [death('a', 'night'), death('b', 'heartbreak')],
      silenced: null,
    };
    expect(cueText(cue as never, 'vi', names, false)).toBe(
      'Trời sáng. Đêm qua, An đã bị loại. Bình chết theo người yêu.',
    );
  });

  it('reads the quick vote', () => {
    expect(cueText({ k: 'day', n: 2, minutes: 3, quick: true }, 'vi', names, false)).toBe(
      'Ngày thứ 2. Cả làng có 3 phút để thảo luận, rồi bỏ phiếu treo cổ.',
    );
    expect(
      cueText({ k: 'ballot-result', target: null, votes: 0, skips: 3 }, 'vi', names, false),
    ).toBe('Không đủ phiếu. Hôm nay không ai bị treo cổ.');
    expect(cueText({ k: 'eliminated', death: death('a', 'vote') }, 'vi', names, false)).toBe(
      'An bị treo cổ.',
    );
    expect(cueText({ k: 'game-over', winners: ['lovers'] }, 'vi', names, false)).toBe(
      'Đôi tình nhân chiến thắng!',
    );
  });
});
