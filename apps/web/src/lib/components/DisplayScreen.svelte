<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import type { CueEntry } from '@bwf/protocol';
  import { joinUrl } from '../api.ts';
  import { RoomConnection } from '../connection.svelte.ts';
  import { sceneArt } from '../content/art.ts';
  import { callTitle, cueSpeech, cueText } from '../content/narration.ts';
  import { ONE_NIGHT_ICON, ONE_NIGHT_TEXT } from '../content/one-night-roles.ts';
  import { i18n, t } from '../i18n.svelte.ts';
  import { HOWL, VOICE_COMMANDS } from '../features.ts';
  import { Listener } from '../listener.svelte.ts';
  import { setTheme, themeFor } from '../theme.ts';
  import { ruleset } from '../ruleset.svelte.ts';
  import { deckRoles } from '@bwf/engine';
  import { CLOUD_VOICE, Narrator, VIENEU_PREFIX } from '../narrator.svelte.ts';
  import { qrSvg } from '../qr.ts';
  import { parseVoiceCommand, type VoiceCommand } from '../voice-commands.ts';
  import { WakeLock } from '../wakeLock.svelte.ts';
  import BallotBoard from './BallotBoard.svelte';
  import PlayersBoard from './PlayersBoard.svelte';
  import Countdown from './Countdown.svelte';
  import FinalCountdown from './FinalCountdown.svelte';
  import GameRecap from './GameRecap.svelte';
  import OneNightRecap from './OneNightRecap.svelte';
  import CopyLinkButton from './CopyLinkButton.svelte';
  import LangToggle from './LangToggle.svelte';
  import RulesButton from './RulesButton.svelte';

  /** Narrator screen for the MacBook in the middle of the circle: public view + voice. */
  let { code }: { code: string } = $props();

  const conn = new RoomConnection(
    untrack(() => code),
    () => 'TV',
    'display',
  );
  const narrator = new Narrator(untrack(() => code));
  const wakeLock = new WakeLock();
  const listener = new Listener(onSentence);
  onDestroy(() => {
    conn.dispose();
    listener.stop();
    narrator.disable();
    wakeLock.dispose();
  });

  const room = $derived(conn.room);
  const game = $derived(room?.game ?? null);
  const play = $derived(game?.phase === 'playing' ? game.play : null);
  const players = $derived(room?.lobby.players ?? []);
  const names = (id: string) => players.find((p) => p.id === id)?.name ?? '?';
  const oneNight = $derived(play?.kind === 'one-night');
  const voiceAllowed = $derived(
    VOICE_COMMANDS && game?.setup?.voice === true && game.phase === 'playing',
  );
  $effect(() => setTheme(themeFor(game)));
  $effect(() => {
    ruleset.viet = game?.setup?.game === 'viet';
  });
  /** Cards in play (an automatic Ma sói Việt deck depends on the head count). */
  const deck = $derived.by(() => {
    const setup = game?.setup;
    if (!setup) return null;
    const seats =
      game?.phase === 'playing'
        ? game.play.seats.length
        : game?.phase === 'dealt'
          ? game.dealtCount
          : players.length;
    return deckRoles(setup, seats);
  });
  const qr = $derived(qrSvg(joinUrl(code)));

  // ---------------------------------------------------------------- narration
  let spokenRound: number | null = null;
  let lastSeq = 0;
  let firstLoad = true;
  let caption = $state('');

  $effect(() => {
    if (!play || game?.phase !== 'playing') return;
    const round = game.round;
    const cues: CueEntry[] = play.cues;
    untrack(() => {
      const maxSeq = cues.at(-1)?.seq ?? 0;
      if (spokenRound !== round) {
        // Joining mid-game: do not replay history. New round: speak from the start.
        lastSeq = firstLoad ? maxSeq : 0;
        spokenRound = round;
        // Joining mid-game: show the latest line as a caption without reading it aloud.
        if (firstLoad) {
          const latest = [...cues]
            .reverse()
            .map((e) => cueText(e.cue, i18n.lang, names, play.kind === 'one-night'))
            .find(Boolean);
          if (latest) caption = latest;
        }
      }
      firstLoad = false;
      for (const entry of cues) {
        if (entry.seq <= lastSeq) continue;
        const text = cueText(entry.cue, i18n.lang, names, play.kind === 'one-night');
        // The wolves' turn starts with a howl (narrator screen only; phones stay silent).
        const cue = entry.cue;
        if (HOWL && cue.k === 'call-open' && (cue.call === 'wolves' || cue.call === 'werewolf')) {
          narrator.effect('howl');
        }
        if (text) {
          caption = text;
          narrator.speak(
            cueSpeech(entry.cue, i18n.lang, names, play.kind === 'one-night') ?? text,
            i18n.lang,
          );
        }
      }
      lastSeq = Math.max(lastSeq, maxSeq);
    });
  });

  // While the narrator talks, the microphone must not listen (it would hear itself).
  $effect(() => listener.suspend(narrator.speaking));

  // ---------------------------------------------------------------- voice commands
  let understood = $state('');

  function describe(command: VoiceCommand): string {
    switch (command.cmd) {
      case 'nominate':
        return `${t('nominate')} ${names(command.target)}`;
      case 'second':
        return t('secondBtn');
      case 'start-vote':
        return t('skipToVote');
      case 'pause':
        return t('pause');
      case 'resume':
        return t('resume');
      case 'end-day':
        return t('skipDay');
      case 'repeat':
        return t('repeat');
    }
  }

  function onSentence(text: string) {
    const command = parseVoiceCommand(text, players);
    if (!command) return;
    understood = describe(command);
    if (command.cmd === 'repeat') narrator.repeat(i18n.lang);
    else
      conn.send({
        t: 'voice',
        cmd: command.cmd,
        ...(command.cmd === 'nominate' ? { target: command.target } : {}),
      });
  }

  function toggleListening() {
    if (listener.listening) listener.stop();
    else listener.start(i18n.lang);
  }

  function enableSound() {
    muted = false;
    narrator.enable();
    if (wakeLock.supported && !wakeLock.enabled) void wakeLock.toggle();
  }

  /** Switched off on purpose: no automatic turning back on. */
  let muted = false;
  function mute() {
    muted = true;
    narrator.disable();
  }

  // Sound without the button where the browser allows it; otherwise the first key press on the
  // TV remote (or a tap anywhere) turns it on, and also retries after a refused playback.
  $effect(() => {
    void narrator.tryAutoEnable().then((on) => {
      if (on && wakeLock.supported && !wakeLock.enabled) void wakeLock.toggle();
    });
    const onGesture = (event: Event) => {
      if (muted) return;
      if (!narrator.enabled) enableSound();
      else if (narrator.playError && event.type === 'keydown') {
        enableSound();
        narrator.repeat(i18n.lang);
      }
    };
    addEventListener('keydown', onGesture, true);
    addEventListener('pointerdown', onGesture, true);
    return () => {
      removeEventListener('keydown', onGesture, true);
      removeEventListener('pointerdown', onGesture, true);
    };
  });

  // ---------------------------------------------------------------- view helpers
  const phaseTitle = $derived.by(() => {
    if (!play) return '';
    const p = play.phase;
    switch (p.kind) {
      case 'reveal':
        return t('phaseReveal');
      case 'night':
        return play.kind === 'classic' && 'night' in p
          ? t('phaseNight', { n: String(p.night) })
          : t('phaseNight', { n: '1' });
      case 'dawn':
        return t('phaseDawn');
      case 'day':
        return t('phaseDay', { n: String('day' in p ? p.day : 1) });
      case 'dusk':
        return t('phaseDusk');
      case 'hunter':
        return t('phaseHunter');
      case 'vote':
        return t('phaseVote');
      case 'over':
        return t('phaseOver');
    }
  });

  const endsAt = $derived.by(() => {
    if (!play || play.paused) return null;
    const p = play.phase;
    if (p.kind === 'day' && 'sub' in p) return p.sub ? p.sub.endsAt : p.endsAt;
    return 'endsAt' in p ? (p.endsAt as number | null) : null;
  });

  const isNight = $derived(play?.phase.kind === 'night' || play?.phase.kind === 'reveal');
  const currentCall = $derived(
    play?.phase.kind === 'night' ? callTitle(play.phase.call, i18n.lang, oneNight) : null,
  );
  const voices = $derived(narrator.voicesFor(i18n.lang));
  const scene = $derived.by(() => {
    const phase = play?.phase;
    if (phase?.kind === 'over') {
      if (phase.winners.includes('wolf')) return sceneArt('win-wolves');
      if (phase.winners.includes('village')) return sceneArt('win-village');
    }
    return sceneArt(isNight || !play ? 'bg-night' : 'bg-day');
  });
</script>

<div
  class="min-h-dvh w-full bg-cover bg-center px-4 py-4 md:px-8 md:py-6 2xl:px-16 2xl:py-10"
  style:background-color="#070d17"
  style:background-image={scene
    ? `linear-gradient(rgba(7,13,23,0.35), rgba(7,13,23,0.6)), url(${scene})`
    : undefined}
>
  <header class="flex items-center justify-between">
    <p class="font-mono text-2xl tracking-[0.3em] text-moon">{code}</p>
    <div class="flex items-center gap-3">
      {#if !narrator.enabled}
        <span class="hidden text-sm text-slate-300 md:inline">{t('enableSoundHint')}</span>
        <button
          type="button"
          class="rounded-full bg-moon px-5 py-2 font-bold text-night-950"
          onclick={enableSound}
        >
          {t('enableSound')}
        </button>
      {:else}
        <button type="button" class="rounded-full bg-night-800 px-4 py-2 text-sm" onclick={mute}>
          {narrator.speaking ? t('soundOn') : t('soundOff')}
        </button>
      {/if}
      <RulesButton
        large
        game={game?.setup?.game ?? 'viet'}
        classicDeck={deck}
        oneNightDeck={game?.setup?.oneNightRoles ?? null}
      />
      <LangToggle />
    </div>
  </header>

  {#if narrator.enabled && narrator.playError}
    <!-- Strict TV browsers: playback was refused; a fresh tap usually unlocks it. -->
    <div
      class="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-wolf/60 bg-wolf/25 px-4 py-3 text-lg"
      role="alert"
    >
      <p class="flex-1">⚠️ {t('playBlocked', { code: narrator.playError })}</p>
      <button
        type="button"
        class="rounded-full bg-moon px-5 py-2 font-bold text-night-950"
        onclick={() => {
          enableSound();
          narrator.repeat(i18n.lang);
        }}
      >
        🔊 {t('playRetry')}
      </button>
    </div>
  {/if}

  {#if conn.status !== 'open'}
    <p class="mt-4 rounded-lg bg-wolf/80 px-4 py-2 text-center">
      {conn.status === 'connecting' ? t('statusConnecting') : t('statusReconnecting')}
    </p>
  {/if}

  {#if room && game}
    {#if game.phase === 'dealt'}
      <!-- Manual game: the moderator runs it; the TV shows night/day and who is out. -->
      {@const dead = game.dead ?? []}
      {@const seated = players.filter((p) => p.id !== game.moderatorId)}
      <section class="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          {#if game.clock}
            <h1 class="text-4xl font-bold md:text-6xl 2xl:text-8xl">
              {game.clock.kind === 'night' ? '🌙' : '☀️'}
              {t(game.clock.kind === 'night' ? 'phaseNight' : 'phaseDay', {
                n: String(game.clock.n),
              })}
            </h1>
          {:else}
            <h1 class="text-3xl font-bold md:text-4xl 2xl:text-6xl">🌙 {t('clockWaiting')}</h1>
          {/if}
          {#if game.moderatorId}
            <p class="mt-1 text-lg text-slate-300 md:text-xl">
              🎙️ {t('moderatorIs', { name: names(game.moderatorId) })}
            </p>
          {/if}
        </div>
        <p class="font-mono text-2xl tracking-[0.3em] text-moon">{code}</p>
      </section>
      <div class="mt-4">
        <PlayersBoard
          seats={seated.map((p) => ({ id: p.id, alive: !dead.includes(p.id) }))}
          {names}
        />
      </div>
    {:else if !play}
      <!-- Lobby: how to join, kept small enough for a TV; who is already here. -->
      <section
        class="mt-4 grid items-start gap-6 md:grid-cols-[auto_1fr] md:gap-10 2xl:mt-10 2xl:gap-16"
      >
        <div class="mx-auto flex flex-col items-center gap-2 md:mx-0">
          <div class="w-44 rounded-2xl bg-white p-2 md:w-[min(16rem,38vh)] 2xl:w-96">
            {@html qr}
          </div>
          <p class="text-lg text-slate-300">{t('scanToJoin')}</p>
          <p class="font-mono text-4xl font-bold tracking-[0.3em] text-moon 2xl:text-7xl">{code}</p>
          <CopyLinkButton url={joinUrl(code)} />
        </div>
        <div>
          <h1 class="text-3xl font-bold md:text-4xl 2xl:text-6xl">🐺 {t('appName')}</h1>
          <p class="mt-2 text-lg text-slate-400 md:text-xl">
            {players.length ? t('waitingDeal') : t('waitingPlayers')}
          </p>
          {#if players.length}
            <p class="mt-4 mb-2 text-lg text-slate-200 md:text-xl">
              👥 {t('playersCount', { n: String(players.length) })}
            </p>
            <PlayersBoard
              seats={players.map((p) => ({ id: p.id, alive: true, connected: p.connected }))}
              {names}
              counts={false}
            />
          {/if}
        </div>
      </section>
    {:else}
      <!-- Game in progress -->
      <section class="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          {#if play.kind === 'classic' && play.clock}
            {@const clock = play.clock}
            <!-- Which night/day it is, big enough for the whole circle. -->
            <h1 class="text-4xl font-bold md:text-6xl 2xl:text-8xl">
              {clock.kind === 'night' ? '🌙' : '☀️'}
              {t(clock.kind === 'night' ? 'phaseNight' : 'phaseDay', { n: String(clock.n) })}
            </h1>
            {#if !currentCall && play.phase.kind !== 'day'}
              <p class="mt-2 text-2xl text-slate-300 md:text-3xl 2xl:text-5xl">{phaseTitle}</p>
            {/if}
          {:else}
            <h1 class="text-4xl font-bold md:text-6xl 2xl:text-8xl">
              {isNight ? '🌙' : '☀️'}
              {phaseTitle}
            </h1>
          {/if}
          {#if currentCall}<p class="mt-2 text-2xl text-moon md:text-3xl 2xl:text-5xl">
              {currentCall}
            </p>{/if}
          {#if play.paused}<p class="mt-2 text-2xl text-moon">⏸ {t('pausedBanner')}</p>{/if}
        </div>
        <Countdown {endsAt} serverNow={() => conn.serverNow()} big />
      </section>

      {#if caption}
        <p
          class="mt-6 rounded-2xl bg-night-950/60 px-4 py-4 text-xl leading-snug md:px-6 md:py-5 md:text-3xl 2xl:text-5xl"
        >
          🎙️ {caption}
        </p>
      {/if}

      {#if play.kind === 'classic'}
        {@const phase = play.phase}
        {#if phase.kind === 'day' && phase.sub?.kind === 'defense'}
          <div class="mt-4 flex justify-center">
            <FinalCountdown {endsAt} serverNow={() => conn.serverNow()} big />
          </div>
        {/if}
        {#if phase.kind === 'day' && phase.sub?.kind === 'ballot'}
          <div class="mt-4">
            <BallotBoard
              votes={phase.sub.votes}
              voters={play.seats.filter((s) => s.alive).map((s) => s.id)}
              {names}
              big
            />
          </div>
        {:else if phase.kind === 'day' && !phase.sub && (play.quickVote || phase.ready.length)}
          <p class="mt-4 text-2xl text-slate-200">
            {play.quickVote ? '🗳️' : '🌙'}
            {t(play.quickVote ? 'voteNowCount' : 'endDayCount', {
              n: String(phase.ready.length),
              need: String(phase.readyNeeded),
            })}
          </p>
        {:else if phase.kind === 'day' && phase.sub}
          <p class="mt-4 text-2xl text-slate-200">
            {#if phase.sub.kind === 'voting'}
              🗳️ {t('votingTitle', { nominee: names(phase.sub.nominee) })} · {t('votesProgress', {
                n: String(phase.sub.voted),
                total: String(phase.sub.total),
              })}
            {:else if phase.sub.kind === 'defense'}
              🗣️ {t('defenseTitle', { nominee: names(phase.sub.nominee) })}
            {:else if phase.sub.kind === 'nominated'}
              ✋ {phase.sub.by
                ? t('secondTitle', { by: names(phase.sub.by), nominee: names(phase.sub.nominee) })
                : t('secondUnknown', { nominee: names(phase.sub.nominee) })}
            {/if}
          </p>
        {/if}
        <div class="mt-4 2xl:mt-8">
          <PlayersBoard seats={play.seats} {names} />
        </div>
        {#if play.stats?.timeline?.length}
          <div class="mt-8">
            <GameRecap timeline={play.stats.timeline} roles={play.stats.roles} {names} big />
          </div>
        {/if}
      {:else}
        {#if play.phase.kind === 'vote'}
          <p class="mt-4 text-2xl">
            🗳️ {t('votesProgress', {
              n: String(play.phase.voted),
              total: String(play.phase.total),
            })}
          </p>
        {/if}
        {#if play.result}
          {@const result = play.result}
          <ul
            class="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:text-xl"
          >
            {#each play.seats as seat (seat.id)}
              {@const card = result.final[seat.id]!}
              {@const role =
                card === 'doppelganger' && result.doppelCopy ? result.doppelCopy : card}
              <li
                class="rounded-2xl px-4 py-3 {result.deaths.includes(seat.id)
                  ? 'bg-wolf/40'
                  : 'bg-night-800/80'}"
              >
                <p class="truncate text-2xl font-semibold">
                  {result.winningPlayers.includes(seat.id) ? '🏆' : ''}
                  {names(seat.id)}
                </p>
                <p class="mt-1 text-lg">
                  {ONE_NIGHT_ICON[role]}
                  {ONE_NIGHT_TEXT[i18n.lang][role].name}
                </p>
              </li>
            {/each}
          </ul>
          <div class="mt-8">
            <OneNightRecap {result} {names} big />
          </div>
        {:else}
          <ul class="mt-8 flex flex-wrap gap-3">
            {#each play.seats as seat (seat.id)}
              <li class="rounded-full bg-night-800/80 px-5 py-2 text-2xl">{names(seat.id)}</li>
            {/each}
          </ul>
        {/if}
      {/if}
    {/if}
  {/if}

  <!-- Narrator controls -->
  <footer class="mt-10 flex flex-wrap items-center gap-3 border-t border-night-800 pt-4 text-sm">
    <label class="flex items-center gap-2">
      {t('voiceName')}
      <select
        class="rounded-lg border border-night-600 bg-night-950 px-2 py-1"
        value={narrator.selected ?? voices[0]?.voiceURI ?? ''}
        onchange={(e) => narrator.setVoice(e.currentTarget.value)}
      >
        {#if narrator.vieneuVoices.length}
          <optgroup label={t('voiceVieneu')}>
            {#each narrator.vieneuVoices as v (v.id)}
              <option value={VIENEU_PREFIX + v.id}>
                {v.featured ? '⭐ ' : ''}{v.name}{v.description ? ` · ${v.description}` : ''}
              </option>
            {/each}
          </optgroup>
        {/if}
        {#if narrator.cloudAvailable}
          <option value={CLOUD_VOICE}>☁️ {t('voiceCloud')}</option>
        {/if}
        {#if voices.length}
          <optgroup label={t('voiceDevice')}>
            {#each voices as v (v.voiceURI)}
              <option value={v.voiceURI}>{v.name}</option>
            {/each}
          </optgroup>
        {/if}
        {#if !narrator.cloudAvailable && !narrator.vieneuVoices.length && !voices.length}
          <option value="" disabled>{t('voiceNone')}</option>
        {/if}
      </select>
    </label>
    <button
      type="button"
      class="rounded-full bg-night-800 px-3 py-1.5"
      onclick={() => narrator.speak(t('testSentence'), i18n.lang)}
    >
      {t('testVoice')}
    </button>
    <button
      type="button"
      class="rounded-full bg-night-800 px-3 py-1.5"
      onclick={() => narrator.repeat(i18n.lang)}
    >
      🔁 {t('repeat')}
    </button>
    {#if HOWL}
      <label class="flex items-center gap-2">
        <input
          type="checkbox"
          class="size-5 accent-moon"
          checked={narrator.sfx}
          onchange={(e) => narrator.setSfx(e.currentTarget.checked)}
        />
        🐺 {t('sfxHowl')}
      </label>
      {#if narrator.sfx && narrator.enabled}
        <button
          type="button"
          class="rounded-full bg-night-800 px-3 py-1.5"
          onclick={() => narrator.effect('howl')}
        >
          {t('sfxTest')}
        </button>
      {/if}
    {/if}
    {#if !narrator.serverVieneu}
      <button
        type="button"
        class="rounded-full px-3 py-1.5 {narrator.localVoice
          ? 'bg-moon/20 text-moon'
          : 'bg-night-800'}"
        aria-pressed={narrator.localVoice}
        title={t('localVoiceHint')}
        onclick={() => narrator.setLocalVoice(!narrator.localVoice)}
      >
        🖥️ {t('localVoice')}
      </button>
    {/if}
    {#if narrator.localVoice && narrator.localError}
      <p class="w-full text-xs text-moon">⚠️ {t('localVoiceError')}</p>
    {/if}
    {#if narrator.vieneuError}
      <p class="w-full text-xs text-moon">⚠️ {t('voiceVieneuError')}</p>
    {/if}
    {#if narrator.cloudError}
      <p class="w-full text-xs text-moon">⚠️ {t('voiceCloudError')}</p>
    {/if}
    {#if narrator.missingVoice}
      <div class="w-full rounded-xl border border-wolf/60 bg-wolf/15 p-3 text-sm leading-relaxed">
        <p class="font-semibold">⚠️ {t('voiceMissingTitle')}</p>
        {#if narrator.supported}
          <p class="mt-1">{t('voiceMissingMac')}</p>
          <p class="mt-1">{t('voiceMissingEdge')}</p>
        {:else}
          <p class="mt-1">{t('voiceMissingTv')}</p>
        {/if}
      </div>
    {/if}

    {#if voiceAllowed}
      {#if listener.supported}
        <button
          type="button"
          class="rounded-full px-3 py-1.5 font-semibold {listener.listening
            ? 'bg-wolf'
            : 'bg-night-800'}"
          onclick={toggleListening}
        >
          {listener.listening ? t('listenStop') : t('listenStart')}
        </button>
        {#if listener.heard}<span class="text-slate-400">
            {t('heard', { text: listener.heard })}
          </span>{/if}
        {#if understood}<span class="text-ok">{t('understood', { action: understood })}</span>{/if}
        {#if listener.error}<span class="text-wolf">⚠️ {listener.error}</span>{/if}
        <p class="w-full text-xs text-slate-500">{t('voiceHelp')}</p>
      {:else}
        <span class="text-slate-400">{t('listenUnsupported')}</span>
      {/if}
    {/if}
  </footer>
</div>
