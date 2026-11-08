<script lang="ts">
  import { storyOutput, continueSelector } from "@/services/story_dom";
  import { isLynxCat } from "@/services/site";
  import { onDestroy, tick, untrack } from "svelte";
  import { settings } from "@/storage";
  import { playedAdventureId } from "@/aid/adventure";
  import { extensionState } from "@/shared/state.svelte";
  import { readNovelPassages } from "@/rendering/novel_dom";
  import { parseNovel } from "@/rendering/novel";
  import { createStoryAutoplay } from "@/rendering/story_autoplay";
  import { NarrationQueue, narrationQueueSize } from "@/tts/queue";
  import { generateNarration, ttsState } from "@/tts/service";
  import { narratorVoice } from "@/tts/voices";
  import { configureNarrationPlayback, narrationWav } from "@/tts/playback";
  import TtsSettings from "./tts_settings.svelte";
  import TtsVoiceSettings from "./tts_voice_settings.svelte";
  import Slider from "./slider.svelte";

  const lynx = isLynxCat();
  const available = $derived(!!$playedAdventureId && (lynx ? $settings.lynxStoryNarration
    : $settings.storyNarrationUnlocked === true && $settings.storyNarrationEnabled === true));
  let open = $state(false);
  let narratorButton: HTMLButtonElement | undefined = $state();
  let reading = $state(false);
  let paused = $state(false);
  let autoplay = $state(true);
  let message = $state("");
  let player = $state<HTMLAudioElement>();
  let url = $state("");
  let queue: NarrationQueue | undefined;
  let lines: string[] = [];
  let index = 0;
  let request = 0;
  const outside = $derived(!$settings.visualNovelMode);
  const ready = $derived($settings.novelTtsEnabled && $ttsState.phase === "ready");

  let handledOpenRequest = 0;
  $effect(() => {
    const requested = extensionState.storyNarrationRequest;
    if (requested === handledOpenRequest || !outside || !available || extensionState.isEditorOpen) return;
    handledOpenRequest = requested;
    open = true;
    void tick().then(() => {
      if (outside && available && !extensionState.isEditorOpen) narratorButton?.focus({ preventScroll: true });
    });
  });

  function clearAudio() {
    player?.pause();
    if (player) { player.onended = null; player.onerror = null; player.removeAttribute("src"); player.load(); }
    player = undefined;
    if (url) URL.revokeObjectURL(url);
    url = "";
  }
  function stop() {
    request++;
    queue?.dispose(); queue = undefined;
    clearAudio(); reading = false; paused = false; message = "";
  }
  function exitNarrator() {
    stop();
    open = false;
    lines = []; index = 0;
  }
  function dismissNarrator() {
    if (lynx) $settings.lynxStoryNarration = false;
    else $settings.storyNarrationEnabled = false;
    exitNarrator();
  }
  $effect(() => { if (!outside || !available) untrack(exitNarrator); });
  function togglePause() {
    if (!reading) return;
    paused = !paused;
    if (paused) { player?.pause(); message = "Narration paused."; }
    else if (player) {
      const token = request;
      message = `Reading line ${index + 1} of ${lines.length}.`;
      void player.play().catch(() => {
        if (token === request) { paused = true; message = "Playback blocked. Press Play to try again."; }
      });
    }
  }
  // A settings change or adventure switch invalidates queued audio. VN owns playback while enabled.
  const configuration = $derived(JSON.stringify([outside, ready, $playedAdventureId,
    $settings.secretTtsVoice, $settings.novelTtsSteps, $settings.novelTtsPitch,
    $settings.novelTtsQueue, $settings.novelTtsAccelerated, $settings.novelTtsThreads]));
  $effect(() => { configuration; untrack(stop); });
  $effect(() => { const volume = $settings.volume; if (player) player.volume = Math.max(0, Math.min(1, volume / 100)); });
  onDestroy(stop);

  function passages() {
    const output = storyOutput();
    return output ? readNovelPassages(output).filter(passage => passage.element.dataset.messageRole !== "user").map(passage => passage.text) : [];
  }
  $effect(() => {
    if (!available || !autoplay || !outside || !ready || !$playedAdventureId) return;
    const poll = createStoryAutoplay(untrack(passages));
    const timer = setInterval(() => {
      // Native Continue controls are disabled during generation. Also require
      // a quiet text window, since availability can update before the final DOM render.
      const controls = [...document.querySelectorAll<HTMLElement>(continueSelector())]
        .filter(control => !control.closest('[hidden], [aria-hidden="true"]'));
      const busy = controls.length > 0 && controls.every(control => control.hasAttribute("disabled") || control.getAttribute("aria-disabled") === "true");
      const next = poll(passages(), performance.now(), busy);
      if (next) narrate(next.text, !next.replace);
    }, 400);
    return () => clearInterval(timer);
  });

  function advance(token: number) {
    if (token !== request || !queue) return;
    clearAudio();
    if (index >= lines.length) { stop(); message = "Finished reading."; return; }
    queue.setWindow(lines.slice(index, index + narrationQueueSize($settings.novelTtsQueue) + 1));
    playReady(token);
  }
  function playReady(token: number) {
    if (token !== request || player || !queue) return;
    const text = lines[index]!;
    const audio = queue.get(text);
    if (!audio) { message = `Preparing line ${index + 1} of ${lines.length}...`; return; }
    url = URL.createObjectURL(narrationWav(audio, $settings.novelTtsPitch));
    player = new Audio(url);
    configureNarrationPlayback(player, audio.sampleRate, $settings.novelTtsPitch, $settings.volume);
    player.onended = () => { if (token === request) { index++; advance(token); } };
    player.onerror = () => { if (token === request) { stop(); message = "Audio could not be played. Try reading again."; } };
    message = paused ? "Audio ready. Narration paused." : `Reading line ${index + 1} of ${lines.length}.`;
    if (!paused) void player.play().catch(() => {
      if (token === request) { paused = true; message = "Audio ready. Press Play."; }
    });
  }
  function readLatest() {
    const latest = passages().at(-1);
    if (!latest) { message = "No story response is loaded yet."; return; }
    narrate(latest);
  }
  function narrate(text: string, append = false) {
    if (!available || !outside) return;
    const next = parseNovel(text).map(frame => frame.text);
    if (append && reading && queue) {
      lines.push(...next);
      queue.setWindow(lines.slice(index, index + narrationQueueSize($settings.novelTtsQueue) + 1));
      return;
    }
    stop();
    lines = next;
    index = 0;
    if (!lines.length || !ready || !outside) return;
    reading = true;
    const token = request;
    const options = { voice: narratorVoice($settings.secretTtsVoice), steps: $settings.novelTtsSteps };
    queue = new NarrationQueue(text => generateNarration(text, options), (text, error) => {
      if (token !== request) return;
      if (error) { stop(); message = `Narration failed: ${error}`; return; }
      if (text === lines[index]) playReady(token);
    });
    advance(token);
  }
</script>

<svelte:window onkeydowncapture={(event) => { if (event.key === "Escape") open = false; }} />

{#if available && outside && !extensionState.isEditorOpen}
  <aside class="story-narration">
    {#if open}
      <section id="story-narration-settings" aria-label="Story narration settings" class="bg-theme-neutral-0 text-theme-neutral-900">
        <div class="panel-intro">
        <header><strong>Story narration</strong><button aria-label="Close narration settings" onclick={() => open = false}>Close</button></header>
        <p>Read without entering VN. Autoplay reads new passages after the text settles. Voice is saved separately; other settings are shared with VN.</p>
        <button class="autoplay-toggle" role="switch" aria-checked={autoplay} onclick={() => { autoplay = !autoplay; if (!autoplay) stop(); }}><span>Autoplay new passages</span><span>{autoplay ? "On" : "Off"}</span></button>
        </div>
        <TtsSettings grid />
        <TtsVoiceSettings hiddenNarrator />
        <label class="volume">Volume<Slider ariaLabel="Narration volume" bind:value={$settings.volume} /></label>
        <div class="controls">
          <button disabled={!ready || reading} onclick={readLatest}>Read latest response</button>
        </div>
      </section>
    {/if}
    <div class="playback-controls">
    <button class="narration-puck" bind:this={narratorButton} aria-label="Story narration" title="Story narration" aria-expanded={open} aria-controls="story-narration-settings" onclick={() => open = !open}>
      <span class="font-symbol" aria-hidden="true">record_voice_over</span>
    </button>
    <button disabled={!reading && !ready} aria-label={paused || !reading ? "Play narration" : "Pause narration"} onclick={() => reading ? togglePause() : readLatest()}>{paused || !reading ? "Play" : "Pause"}</button>
    <button disabled={!reading} aria-label="Stop narration" onclick={stop}>Stop</button>
    <button aria-label={lynx ? "Hide story narration" : "Exit story narration"}
      title="Hide the narrator. Turn it back on in Settings > Voices & speech."
      onclick={dismissNarrator}>{lynx ? "Hide" : "Exit"}</button>
    </div>
    {#if message}<div class="playback-status" role="status">{message}</div>{/if}
  </aside>
{/if}

<style>
  .story-narration { position: fixed; left: 16px; bottom: 16px; z-index: 950; width: min(288px, calc(100vw - 32px)); font: 14px/1.4 'IBM Plex Sans', sans-serif; }
  .playback-controls { box-sizing: border-box; display: grid; grid-template-columns: 40px repeat(3, minmax(0, 1fr)); align-items: center; gap: 6px; padding: 6px; border: 1px solid #465761; border-radius: 14px; background: #202b34; color: #eee8de; box-shadow: 0 4px 16px #0004; }
  .playback-controls button { display: flex; align-items: center; justify-content: center; height: 40px; min-width: 0; padding: 0 8px; background: #283640; color: #eee8de; }
  .playback-controls button:hover:enabled { background: #354650; border-color: #a0b1bb; }
  .playback-controls .narration-puck { padding: 0; color: #f8ae2c; }
  .narration-puck .font-symbol { display: block; font-size: 24px; line-height: 1; color: inherit; }
  .playback-status { box-sizing: border-box; width: 100%; margin-top: 6px; padding: 6px 10px; border: 1px solid #465761; border-radius: 8px; background: #202b34; color: #d4dfe5; font-size: 12px; overflow-wrap: anywhere; }
  section { box-sizing: border-box; position: absolute; bottom: calc(100% + 12px); left: 0; width: min(480px, calc(100vw - 32px)); max-height: calc(100dvh - 160px); overflow: auto; padding: 16px; border: 1px solid #65717b; border-radius: 12px; box-shadow: 0 12px 32px #0008; }
  .panel-intro { padding: 0 8px 12px; }
  .autoplay-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; text-align: left; }
  .controls { padding: 0 8px 8px; }
  .controls button { width: 100%; }
  header, .controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  p { margin: 12px 0; font-size: 12px; }
  button { box-sizing: border-box; cursor: pointer; border: 1px solid #64727c; border-radius: 8px; padding: 8px 12px; font: inherit; }
  button:disabled { opacity: .4; cursor: default; }
  button:focus-visible { outline: 2px solid #f8ae2c; outline-offset: 2px; }
  .volume { display: flex; flex-direction: column; gap: 8px; margin: 12px 8px; }
</style>
