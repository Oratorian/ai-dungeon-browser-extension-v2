<script lang="ts">
  import { isLynxCat } from "@/services/site";
  import { storyOutput, storyOutputSelector } from "@/services/story_dom";
  import { novelCards } from "@/rendering/novel_cards";
  import { createNovelPortraitTracker, novelPortrait, readPortraitChoices, type PortraitChoices } from "@/rendering/novel_portraits";
  import NovelPortraitPicker from "./novel_portrait_picker.svelte";
  import { novelDialogueVoice, novelSpeechKey, readNovelSpeechKey } from "@/rendering/novel_voice";
  import { Tabs } from "bits-ui";
  import VnVoiceProfile from "./vn_voice_profile.svelte";
  import Slider from "./slider.svelte";
  import { narratorVoices } from "@/tts/voices";
  import { novelAutoDelay } from "@/rendering/novel_auto";
  import { onDestroy, tick, untrack } from "svelte";
  import { fade } from "svelte/transition";
  import { Storage, settings } from "@/storage";
  import { playedAdventureId, playedShortId } from "@/aid/adventure";
  import { aidDetected } from "@/aid/bridge";
  import { continueStory, retryStory, retryStoryWithChanges, browseRetryHistory, closeRetryHistory, retryHistoryCount } from "@/aid/action_input";
  import { extensionState } from "@/shared/state.svelte";
  import { parseNovel, type NovelCharacter, type NovelFrame } from "@/rendering/novel";
  import { readNovelPassages } from "@/rendering/novel_dom";
  import { createNovelStageTracker, novelStageOrder } from "@/rendering/novel_stage";
  import { layoutNovelPortraits, type NovelPortraitPlacement } from "@/rendering/novel_layout";
  import { readNovelPortraitOrder, orderedNovelPortraitIds } from "@/rendering/novel_arrangement";
  import { readNovelPortraitSizes, type NovelPortraitSizes } from "@/rendering/novel_sizes";
  import { readNovelPortraitTransforms, applyNovelPortraitTransform, novelPortraitTransform, type NovelPortraitTransforms } from "@/rendering/novel_placement";
  import { novelSpeakers } from "@/rendering/novel_speaker";
  import { vnCardError, syncVnCard } from "@/aid/vn_card_sync";
  import { createNovelLocationTracker, retainedLocationSeed, type NovelLocation } from "@/rendering/novel_location";
  import Select from "./select.svelte";
  import TtsSettings from "./tts_settings.svelte";
  import NovelComposer from "./novel_composer.svelte";
  import { configureNarrationPlayback, narrationWav } from "@/tts/playback";
  import { configureTts, generateNarration, initializeTts, ttsState } from "@/tts/service";
  import { NarrationQueue, StableNarrationWindow, narrationQueueSize } from "@/tts/queue";
  import { registerNarrationDiagnostics } from "@/tts/diagnostics";
  import { createNovelBookmark, readNovelBookmark, restoreNovelBookmark, type NovelBookmark } from "@/rendering/novel_bookmark";
  import { firstContinuationFrame, retainedNovelIndex, splitNarratedFrames, trackRetriedPassage } from "@/rendering/novel_narration";

  const adventures = Storage.adventures;
  const selected = Storage.selectedAdventureId;
  type Frame = NovelFrame & { source: HTMLElement; offset: number };
  let frames = $state<Frame[]>([]);
  let index = $state(0);
  let autoReading = $state(false);
  let autoContinue = $state(false);
  let autoMenuOpen = $state(false);
  let panelHidden = $state(false);
  let frameAdventure = $state("");
  let pendingBookmark: NovelBookmark | undefined;
  let jumpOpen = $state(false);
  let jumpPage = $state<number | undefined>(1);
  let jumpInput: HTMLInputElement | undefined = $state();
  let jumpButton: HTMLButtonElement | undefined = $state();
  $effect(() => {
    const bookmark = createNovelBookmark(frames, index);
    const adventure = frameAdventure;
    if (bookmark && adventure) void chrome.storage.local.set({ [`vn-position:${adventure}`]: bookmark }).catch(() => {});
  });
  let composing = $state(false);
  let retryEditing = $state(false);
  let retryInstruction = $state("");
  let locationOverride = $state("__auto");
  let locationRevision = 0;
  function chooseLocation(value: string | undefined) {
    locationOverride = value || "__auto";
    locationRevision++;
    const adventure = $playedAdventureId;
    if (adventure) void chrome.storage.local.set({ [`vn-location:${adventure}`]: locationOverride }).catch(() => {});
  }
  let locationMenuOpen = $state(false);
  let settingsOpen = $state(false);
  let portraitChoices = $state<PortraitChoices>({});
  let portraitChoicesLoaded = $state(false);
  let portraitMenu = $state<string | null>(null);
  let portraitButton: HTMLButtonElement | undefined;
  let portraitRevision = 0;
  const portraitStoreKey = $derived($playedAdventureId ? `vn-portraits:${$playedAdventureId}:${$selected ?? "native"}` : "");
  $effect(() => {
    const key = portraitStoreKey;
    untrack(() => { portraitChoices = {}; portraitMenu = null; portraitChoicesLoaded = false; });
    const revision = portraitRevision;
    let disposed = false;
    if (key) void chrome.storage.local.get(key).then(saved => {
      if (!disposed && revision === portraitRevision) portraitChoices = readPortraitChoices(saved[key], untrack(() => sceneCards));
    }).catch(() => {}).finally(() => { if (!disposed) portraitChoicesLoaded = true; });
    return () => { disposed = true; };
  });
  function savePortraitChoices() {
    portraitRevision++;
    if (portraitStoreKey) void chrome.storage.local.set({ [portraitStoreKey]: $state.snapshot(portraitChoices) }).catch(() => {});
  }
  function choosePortrait(id: string, locked = true) {
    if (!portraitMenu) return;
    portraitChoices = { ...portraitChoices, [portraitMenu]: { portrait: id, locked, anchor: createNovelBookmark(frames, index) } };
    savePortraitChoices();
  }
  function useAutomaticPortrait() {
    if (!portraitMenu) return;
    const next = { ...portraitChoices };
    delete next[portraitMenu]; portraitChoices = next; savePortraitChoices();
  }
  function closePortraitPicker() {
    portraitMenu = null; portraitButton?.focus();
  }
  let arranging = $state(false);
  let arrangementOrder = $state<string[]>([]);
  let manualPortraitSizes = $state<NovelPortraitSizes>({});
  let portraitTransforms = $state<NovelPortraitTransforms>({});
  let selectedPortrait = $state("");
  let arrangementLoaded = $state(false);
  let arrangementMessage = $state("");
  let arrangeButton: HTMLButtonElement | undefined = $state();
  let dragHandle: HTMLButtonElement | undefined;
  type PortraitGesture = { id: string; pointer: number; mode: "move" | "resize"; startX: number; startY: number;
    origin: NovelPortraitPlacement; preview: NovelPortraitPlacement };
  let portraitGesture = $state<PortraitGesture | null>(null);
  let arrangementSave: Promise<unknown> = Promise.resolve();
  let arrangementRevision = 0;
  const arrangementStoreKey = $derived($playedAdventureId ? `vn-arrangement:${$playedAdventureId}:${$selected ?? "native"}` : "");
  const sizeStoreKey = $derived($playedAdventureId ? `vn-sizes:${$playedAdventureId}:${$selected ?? "native"}` : "");
  const transformStoreKey = $derived($playedAdventureId ? `vn-transforms:${$playedAdventureId}:${$selected ?? "native"}` : "");
  $effect(() => {
    const key = arrangementStoreKey;
    const sizeKey = sizeStoreKey;
    const transformKey = transformStoreKey;
    untrack(() => {
      cancelPortraitDrag(); arranging = false; arrangementOrder = []; arrangementLoaded = false; arrangementMessage = "";
      manualPortraitSizes = {}; portraitTransforms = {}; selectedPortrait = "";
    });
    let disposed = false;
    if (key) void arrangementSave.then(() => chrome.storage.local.get([key, sizeKey, transformKey])).then(saved => {
      if (!disposed) {
        arrangementOrder = readNovelPortraitOrder(saved[key]);
        manualPortraitSizes = readNovelPortraitSizes(saved[sizeKey]);
        portraitTransforms = readNovelPortraitTransforms(saved[transformKey]);
      }
    }).catch(() => {}).finally(() => { if (!disposed) arrangementLoaded = true; });
    return () => { disposed = true; };
  });
  function saveArrangement() {
    const key = arrangementStoreKey;
    if (!key) return;
    const order = $state.snapshot(arrangementOrder);
    const sizeKey = sizeStoreKey;
    const sizes = $state.snapshot(manualPortraitSizes);
    const transformKey = transformStoreKey;
    const transforms = $state.snapshot(portraitTransforms);
    const revision = ++arrangementRevision;
    // Keep quick keyboard moves in order, even if a storage write is slow.
    arrangementSave = arrangementSave.catch(() => {}).then(() => chrome.storage.local.set({ [key]: order, [sizeKey]: sizes, [transformKey]: transforms })).catch(() => {
      if (arrangementStoreKey === key && arrangementRevision === revision) arrangementMessage = "Your changes couldn't be saved. Please try again.";
    });
  }
  async function toggleArrangement() {
    if (arranging) { closeArrangement(); return; }
    arranging = true; arrangementMessage = "";
    portraitMenu = null; settingsOpen = false; locationMenuOpen = false; jumpOpen = false; autoMenuOpen = false;
    await tick(); scene?.querySelector<HTMLButtonElement>(".arrange-handle")?.focus();
  }
  function closeArrangement() {
    cancelPortraitDrag(); arranging = false; arrangeButton?.focus();
  }
  function resetArrangement() {
    cancelPortraitDrag(); arrangementOrder = []; manualPortraitSizes = {}; portraitTransforms = {}; saveArrangement();
    arrangementMessage = "Automatic positions and sizes restored.";
    arrangeButton?.focus();
  }
  async function resetPortrait(id: string, handle?: HTMLButtonElement | null) {
    cancelPortraitDrag();
    const sizes = { ...manualPortraitSizes };
    const transforms = { ...portraitTransforms };
    delete sizes[id]; delete transforms[id];
    manualPortraitSizes = sizes; portraitTransforms = transforms; saveArrangement();
    arrangementMessage = "Automatic position and size restored for this character.";
    await tick();
    if (arranging && active && handle?.isConnected) handle.focus({ preventScroll: true });
  }
  function startPortraitGesture(event: PointerEvent, id: string, mode: PortraitGesture["mode"]) {
    if (!arranging || !arrangementLoaded || portraitGesture || event.button !== 0) return;
    const position = visibleStage.findIndex(({ character }) => character.id === id);
    const placement = portraitLayout[position];
    if (!placement?.width || !placement.height) return;
    event.preventDefault(); event.stopPropagation();
    selectedPortrait = id;
    dragHandle = event.currentTarget as HTMLButtonElement;
    dragHandle.focus({ preventScroll: true }); dragHandle.setPointerCapture(event.pointerId);
    portraitGesture = { id, pointer: event.pointerId, mode, startX: event.clientX, startY: event.clientY,
      origin: { ...placement }, preview: { ...placement } };
  }
  function gesturePlacement(origin: NovelPortraitPlacement, mode: PortraitGesture["mode"], dx: number, dy: number) {
    if ((!dx && !dy) || (mode === "resize" && !dy)) return origin;
    let placement: NovelPortraitPlacement;
    if (mode === "move") placement = { ...origin, left: origin.left + dx, bottom: origin.bottom - dy };
    else {
      const ratio = origin.width / origin.height;
      const center = origin.left + origin.width / 2;
      const maximum = Math.min(stageHeight - origin.bottom, 2 * Math.min(center, stageWidth - center) / ratio);
      const height = Math.min(maximum, Math.max(Math.min(48, maximum), origin.height - dy));
      placement = { left: center - height * ratio / 2, bottom: origin.bottom, width: height * ratio, height };
    }
    const transform = novelPortraitTransform(stageWidth, stageHeight, placement);
    return transform ? applyNovelPortraitTransform(stageWidth, stageHeight, origin, transform) : origin;
  }
  function dragPortrait(event: PointerEvent) {
    const drag = portraitGesture;
    if (!drag || event.pointerId !== drag.pointer) return;
    portraitGesture = { ...drag, preview: gesturePlacement(drag.origin, drag.mode, event.clientX - drag.startX, event.clientY - drag.startY) };
  }
  function dropPortrait(event: PointerEvent) {
    if (portraitGesture?.pointer !== event.pointerId) return;
    dragPortrait(event);
    const drag = portraitGesture;
    cancelPortraitDrag();
    if (drag && (drag.preview.left !== drag.origin.left || drag.preview.bottom !== drag.origin.bottom || drag.preview.height !== drag.origin.height)) {
      commitPortraitPlacement(drag.id, drag.preview);
    }
  }
  function commitPortraitPlacement(id: string, placement: NovelPortraitPlacement) {
    const transform = novelPortraitTransform(stageWidth, stageHeight, placement);
    if (!transform) return;
    portraitTransforms = { ...portraitTransforms, [id]: transform }; saveArrangement();
    arrangementMessage = "Portrait position and size saved.";
  }
  function cancelPortraitDrag() {
    const drag = portraitGesture;
    portraitGesture = null;
    if (drag && dragHandle?.hasPointerCapture(drag.pointer)) dragHandle.releasePointerCapture(drag.pointer);
    dragHandle = undefined;
  }
  function arrangeKey(event: KeyboardEvent, id: string, mode: PortraitGesture["mode"]) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    event.preventDefault(); event.stopPropagation(); cancelPortraitDrag();
    const position = visibleStage.findIndex(({ character }) => character.id === id);
    const origin = settledPortraitLayout[position];
    if (!origin) return;
    const step = event.shiftKey ? 20 : 5;
    const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
    const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
    if (mode === "resize" && !dy) return;
    commitPortraitPlacement(id, gesturePlacement(origin, mode, dx, dy));
  }
  let settingsButton: HTMLButtonElement | undefined = $state();
  let locationSeed = $state<string | null>(null);
  let failedBackground = $state("");
  let continuing = $state(false);
  let composerBusy = $state(false);
  let actionError = $state("");
  let continueController: AbortController | undefined;
  let scene: HTMLElement | undefined = $state();
  let readerHeight = $state(220);
  let headerHeight = $state(42);
  let stageWidth = $state(0);
  let stageHeight = $state(0);
  let portraitSizes = $state<Record<string, { source: string; ratio: number }>>({});
  function rememberPortraitSize(id: string, image: HTMLImageElement) {
    const source = image.getAttribute("src");
    if (!source || !image.naturalWidth || !image.naturalHeight) return;
    // An outgoing portrait can finish loading during its fade. It must not
    // replace the active character/variant's measurement with an old source.
    if (stageCharacters.find(character => character?.id === id)?.portrait !== source) return;
    const ratio = image.naturalWidth / image.naturalHeight;
    if (portraitSizes[id]?.source === source && portraitSizes[id]?.ratio === ratio) return;
    portraitSizes = { ...portraitSizes, [id]: { source, ratio } };
  }
  let output: HTMLElement | null = null;
  let lastSignature = "";
  let sourceIds = new WeakMap<HTMLElement, number>();
  let nextSourceId = 0;
  let narrationQueue = $state<NarrationQueue>();
  let narrationScheduler = $state<StableNarrationWindow>();
  let narrationStatus = $state("");
  let narrationVersion = $state(0);
  let narrationMuted = $state(false);
  let narrationAudio: HTMLAudioElement | undefined;
  let narrationUrl: string | undefined;
  let playbackToken = 0;
  let continuationSnapshot = $state<string[] | null>(null);
  let retryTracker = $state<ReturnType<typeof trackRetriedPassage> | null>(null);
  let historyOpen = $state(false);
  let historyCount = $state(0);
  let historyController: AbortController | undefined;
  let readWithoutAudio = $state(false);
  const ttsReady = $derived($ttsState.phase === "ready");
  const narrationEnabled = $derived($settings.novelTtsEnabled);
  const novelEnabled = $derived($settings.visualNovelMode);
  const narratorVoice = $derived($settings.novelTtsVoice);
  const narratorSteps = $derived($settings.novelTtsSteps);

  $effect(() => {
    configureTts(narrationEnabled, $settings.novelTtsAccelerated, $settings.novelTtsThreads);
  });
  onDestroy(() => configureTts(false));
  $effect(() => {
    const message = $ttsState.message;
    untrack(() => { if (!narrationQueue?.get(narrationKey)) narrationStatus = message; });
  });

  function stopNarration() {
    playbackToken++;
    narrationAudio?.pause();
    narrationAudio = undefined;
    if (narrationUrl) URL.revokeObjectURL(narrationUrl);
    narrationUrl = undefined;
  }

  function playNarration() {
    stopNarration();
    const audio = frame && narrationQueue?.get(narrationKey);
    if (!audio || !active || historyOpen || continuing || continuationSnapshot || retryTracker || narrationMuted) return;
    const token = playbackToken;
    const { voice } = readNovelSpeechKey(narrationKey);
    const profile = $settings.novelTtsVoiceProfiles[voice] ?? { pitch: $settings.novelTtsPitch, speed: 1 };
    narrationUrl = URL.createObjectURL(narrationWav(audio, profile.pitch));
    narrationAudio = new Audio(narrationUrl);
    configureNarrationPlayback(narrationAudio, audio.sampleRate, profile.pitch, $settings.volume, profile.speed);
    void narrationAudio.play().catch(() => {
      if (token === playbackToken) narrationStatus = "Audio ready. Click Read line to play.";
    });
  }

  $effect(() => {
    const enabled = novelEnabled && narrationEnabled && ttsReady && !!$playedAdventureId;
    const adventure = $playedAdventureId;
    const steps = narratorSteps;
    if (!enabled) return;
    let alive = true;
    const queue = new NarrationQueue(key => {
      const { text, voice } = readNovelSpeechKey(key);
      return generateNarration(text, { voice, steps });
    }, (key, error) => {
      if (!alive) return;
      if (key === narrationKey) narrationStatus = error ? `Narration failed: ${error}` : "Audio ready";
      narrationVersion++;
    });
    narrationQueue = queue;
    const scheduler = new StableNarrationWindow(texts => queue.setWindow(texts));
    narrationScheduler = scheduler;
    const unregister = registerNarrationDiagnostics(() => ({ ...queue.diagnostics(),
      upcomingReady: upcomingNarration.ready, upcomingTotal: upcomingNarration.total,
      muted: narrationMuted, buffering: bufferingNarration,
      playing: !!narrationAudio && !narrationAudio.paused && !narrationAudio.ended,
    }));
    return () => {
      unregister();
      alive = false; stopNarration(); scheduler.dispose(); queue.dispose();
      narrationQueue = undefined; narrationScheduler = undefined;
    };
  });

  // Compare text, not frame objects/paragraph metadata: streaming later text must
  // not keep postponing synthesis of an already-complete sentence.
  const queueSize = $derived(narrationQueueSize($settings.novelTtsQueue));
  const narrationWindow = $derived.by(() => JSON.stringify(retryTracker ? [] : speechKeys.slice(index, index + queueSize + 1)));
  $effect(() => {
    const scheduler = narrationScheduler;
    const texts: string[] = JSON.parse(narrationWindow);
    // Keep useful cached audio across Continue and settings/composer transitions.
    untrack(() => scheduler?.setWindow(texts));
  });

  $effect(() => {
    const text = narrationText;
    const key = narrationKey;
    const position = index;
    const visible = active && !continuing && !continuationSnapshot && !retryTracker && !narrationMuted;
    const queue = narrationQueue;
    untrack(stopNarration);
    if (!visible || !text || !queue) return;
    untrack(() => { narrationStatus = queue.get(key) ? "Audio ready" : "Preparing narration..."; });
    untrack(playNarration);
  });

  $effect(() => {
    const version = narrationVersion;
    // A prefetched line finishing must not restart the currently playing line.
    untrack(() => { if (!narrationAudio) playNarration(); });
  });

  const sceneCards = $derived(novelCards(
    $selected ? Object.values($adventures[$selected]?.storyCards ?? {}) : [],
    isLynxCat() && $playedAdventureId && $aidDetected.shortId === $playedAdventureId ? $aidDetected.cards : []
  ));
  const characters = $derived.by(() => {
    const result: NovelCharacter[] = sceneCards.filter(c => c.type.trim().toLowerCase() === "character")
      .map(c => ({ id: c.id, name: c.name, triggers: c.triggers, portrait: c.image }));
    return result.sort((a, b) => a.name.localeCompare(b.name));
  });
  const frame = $derived(frames[index]);
  const storyMetadata = $derived($playedAdventureId && $aidDetected.shortId === $playedAdventureId ? $aidDetected : null);
  const scenarioName = $derived(storyMetadata?.scenarioTitle || storyMetadata?.title || "Adventure");
  const adventureName = $derived(storyMetadata?.title || "Adventure");
  // Opening native action controls can remount identical story DOM. Depend on
  // the text value so a replacement frame does not restart its cached audio.
  const narrationText = $derived(frame?.text);
  const bufferingNarration = $derived.by(() => {
    narrationVersion;
    return !!(ttsReady && $settings.novelTtsEnabled && !narrationMuted && frame && !readWithoutAudio
      && !narrationQueue?.get(narrationKey) && !narrationQueue?.hasFailed(narrationKey));
  });
  const upcomingNarration = $derived.by(() => {
    narrationVersion;
    const upcoming = speechKeys.slice(index + 1, index + queueSize + 1);
    return { ready: upcoming.filter(key => narrationQueue?.get(key)).length, total: upcoming.length };
  });
  const trackStage = $derived(createNovelStageTracker(characters));
  const stages = $derived(trackStage(frames));
  const trackPortraits = $derived(createNovelPortraitTracker(sceneCards));
  const portraitTimeline = $derived(trackPortraits(frames));
  const displayedPortraits = $derived.by(() => Object.fromEntries(sceneCards.map(card => [card.id,
    novelPortrait(card, portraitTimeline[index]?.[card.id], portraitChoices[card.id], frames)])));
  const pickerCard = $derived(sceneCards.find(card => card.id === portraitMenu));
  const stageCharacters = $derived((stages[index] ?? []).map(id => {
    const character = characters.find(c => c.id === id);
    return character ? { ...character, portrait: displayedPortraits[character.id]?.image } : undefined;
  }));
  // Preserve the cast's left-to-right order as additional outer positions open.
  // Only characters who are present share the available space.
  const automaticStage = $derived(novelStageOrder(stageCharacters.length).flatMap(slot => {
    const character = stageCharacters[slot];
    return character ? [{ slot, character }] : [];
  }));
  const visibleStage = $derived(orderedNovelPortraitIds(automaticStage.map(({ character }) => character.id), arrangementOrder)
    .map(id => automaticStage.find(({ character }) => character.id === id)!));
  const automaticPortraitLayout = $derived(layoutNovelPortraits(stageWidth, stageHeight, visibleStage.map(({ character }) => {
    const measured = portraitSizes[character.id];
    return measured?.source === character.portrait ? measured?.ratio : undefined;
  }), visibleStage.map(({ character }) => Object.hasOwn(manualPortraitSizes, character.id) ? manualPortraitSizes[character.id] : undefined)));
  const settledPortraitLayout = $derived(automaticPortraitLayout.map((placement, position) => {
    const id = visibleStage[position]!.character.id;
    return applyNovelPortraitTransform(stageWidth, stageHeight, placement, Object.hasOwn(portraitTransforms, id) ? portraitTransforms[id] : undefined);
  }));
  const portraitLayout = $derived(settledPortraitLayout.map((placement, position) =>
    portraitGesture?.id === visibleStage[position]!.character.id ? portraitGesture.preview : placement));
  const hasPortraitOverrides = $derived(!!arrangementOrder.length || !!Object.keys(manualPortraitSizes).length || !!Object.keys(portraitTransforms).length);
  const speakers = $derived($settings.novelStoryCardInstructions !== false ? novelSpeakers(frames, characters) : []);
  const speechKeys = $derived(frames.map((frame, position) => {
    const card = sceneCards.find(card => card.id === speakers[position]);
    const voice = novelDialogueVoice(card?.gender, narratorVoice, $settings.novelTtsMaleVoice, $settings.novelTtsFemaleVoice);
    return novelSpeechKey(frame.text, voice);
  }));
  const narrationKey = $derived(speechKeys[index] ?? "");
  const speaker = $derived(stageCharacters.some(character => character?.id === speakers[index]) ? speakers[index] : null);
  const locations: NovelLocation[] = $derived(sceneCards
    .filter(card => card.type.trim().toLowerCase() === "location")
    .map(card => ({ id: card.id, name: card.name, type: card.type, triggers: card.triggers, background: card.image }))
    .sort((a, b) => a.name.localeCompare(b.name)));
  const trackLocation = $derived(createNovelLocationTracker(locations));
  const locationTimeline = $derived(trackLocation(frames, locationSeed));
  const automaticLocation = $derived(locations.find(location => location.id === locationTimeline[index]));
  const currentLocation = $derived(locationOverride === "__auto" ? automaticLocation : locations.find(location => location.id === locationOverride));
  const background = $derived(currentLocation?.background && currentLocation.background !== failedBackground ? currentLocation.background : undefined);
  const available = $derived($settings.visualNovelMode && !!$playedAdventureId && !extensionState.isEditorOpen);
  const active = $derived(available && !extensionState.novelMinimized);

  $effect(() => {
    // A resize, newly measured picture or changing cast invalidates drag coordinates.
    settledPortraitLayout; active; arranging;
    automaticStage.map(({ character }) => character.id).join("\n");
    untrack(cancelPortraitDrag);
  });
  onDestroy(cancelPortraitDrag);

  $effect(() => {
    const text = narrationText;
    const key = narrationKey;
    const position = index;
    const allowContinue = autoContinue;
    if (!autoReading || !active || !text || arranging || historyOpen || settingsOpen || jumpOpen || locationMenuOpen || autoMenuOpen || portraitMenu
      || composing || retryEditing || continuing || continuationSnapshot || retryTracker || actionError) return;
    const due = performance.now() + novelAutoDelay(text);
    const timer = setInterval(() => {
      if (document.hidden || performance.now() < due) return;
      // Read the latest playback state without restarting the word timer whenever
      // a prefetched line finishes. A blocked/paused player must not skip its line.
      if (bufferingNarration) return;
      if (narrationEnabled && ttsReady && !narrationMuted && !readWithoutAudio
        && !narrationQueue?.hasFailed(narrationKey) && !narrationAudio?.ended) return;
      if (position < frames.length - 1) {
        clearInterval(timer); navigate(position + 1);
      } else if (allowContinue) {
        clearInterval(timer); void continueReading();
      }
    }, 200);
    return () => clearInterval(timer);
  });

  function refresh() {
    if (playedShortId() !== $playedAdventureId) return;
    historyCount = retryHistoryCount();
    const currentOutput = storyOutput();
    if (currentOutput !== output) { output = currentOutput; lastSignature = ""; }
    const passages = output ? readNovelPassages(output) : [];
    const signature = JSON.stringify(passages.map(p => {
      if (!sourceIds.has(p.element)) sourceIds.set(p.element, ++nextSourceId);
      return [sourceIds.get(p.element), p.text];
    }));
    if (signature === lastSignature) return;
    lastSignature = signature;
    const previous = frames[index];
    const previousFrames = frames;
    const previousLocations = locationTimeline;
    frames = passages.flatMap(p => {
      const parsed = parseNovel(p.text);
      return ($settings.novelTtsEnabled ? splitNarratedFrames(parsed) : parsed)
        .map((f, offset) => ({ ...f, source: p.element, offset }));
    });
    locationSeed = retainedLocationSeed(previousFrames, previousLocations, frames, locationSeed);
    const retained = previous ? retainedNovelIndex(previous, index, frames) : -1;
    const latest = passages.at(-1)?.element;
    index = retained >= 0 ? retained : pendingBookmark && frames.length
      ? restoreNovelBookmark(pendingBookmark, frames)
      : Math.max(0, frames.findIndex(f => f.source === latest));
    if (frames.length) pendingBookmark = undefined;
    if (continuationSnapshot) {
      const next = firstContinuationFrame(continuationSnapshot, frames.map(f => f.text));
      if (next >= 0) { index = next; continuationSnapshot = null; readWithoutAudio = false; }
    }
    if (retryTracker) {
      const replacement = retryTracker(passages);
      if (replacement >= 0) {
        index = Math.max(0, frames.findIndex(f => f.source === passages[replacement]!.element));
        retryTracker = null; readWithoutAudio = false;
      }
    }
  }

  $effect(() => {
    const enabled = novelEnabled;
    const adventure = $playedAdventureId;
    const set = $selected;
    const narrated = narrationEnabled;
    untrack(() => {
      extensionState.novelMinimized = false;
      continueController?.abort(); continuing = false; actionError = "";
      historyController?.abort(); closeRetryHistory(); historyOpen = false; historyCount = 0;
      continuationSnapshot = null; retryTracker = null; readWithoutAudio = false;
      frameAdventure = adventure ?? ""; pendingBookmark = undefined;
      frames = []; index = 0; composing = false; lastSignature = "";
      autoReading = false; autoContinue = false; autoMenuOpen = false; panelHidden = false;
      retryEditing = false; retryInstruction = ""; settingsOpen = false; jumpOpen = false;
      portraitMenu = null; arranging = false; cancelPortraitDrag();
      locationMenuOpen = false; locationOverride = "__auto"; locationSeed = null; failedBackground = "";
      output = null; sourceIds = new WeakMap(); nextSourceId = 0;
    });
    if (!enabled || !adventure) return;
    let queued = 0;
    let disposed = false;
    let loaded = false;
    const schedule = () => {
      if (loaded && !queued) queued = requestAnimationFrame(() => { queued = 0; refresh(); });
    };
    const observer = new MutationObserver(records => {
      if (records.some(record => output?.contains(record.target) || [...record.addedNodes, ...record.removedNodes].some(node =>
        node instanceof HTMLElement && (node.matches(storyOutputSelector()) || node.querySelector(storyOutputSelector()))))) schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    const locationVersion = locationRevision;
    void chrome.storage.local.get([`vn-position:${adventure}`, `vn-location:${adventure}`]).then(saved => {
      if (disposed) return;
      pendingBookmark = readNovelBookmark(saved[`vn-position:${adventure}`]);
      const location = saved[`vn-location:${adventure}`];
      if (locationVersion === locationRevision && typeof location === "string"
          && (location === "__auto" || location === "__none" || locations.some(item => item.id === location))) {
        locationOverride = location;
      }
    }).catch(() => {}).finally(() => {
      if (disposed) return;
      loaded = true; refresh();
    });
    return () => { disposed = true; observer.disconnect(); cancelAnimationFrame(queued); continueController?.abort(); historyController?.abort(); closeRetryHistory(); };
  });

  async function continueReading() {
    if (continuing || retryTracker || (composing && composerBusy) || playedShortId() !== $playedAdventureId) return;
    continuing = true; actionError = "";
    continuationSnapshot = frames.map(f => f.text);
    const controller = new AbortController();
    continueController = controller;
    try {
      await continueStory(controller.signal);
      if (!controller.signal.aborted) { composing = false; refresh(); }
    }
    catch (e) { if (!controller.signal.aborted) { actionError = (e as Error).message; continuationSnapshot = null; } }
    finally { if (!controller.signal.aborted) continuing = false; }
  }

  function submitting() {
    // Snapshot before the native Send click: an action may be inserted synchronously.
    refresh();
    continuationSnapshot = frames.map(f => f.text);
    stopNarration();
  }

  async function retryReading(instruction?: string) {
    if (continuing || retryTracker || continuationSnapshot || (composing && composerBusy) || playedShortId() !== $playedAdventureId) return;
    refresh();
    const passages = output ? readNovelPassages(output) : [];
    if (!passages.length) return;
    retryTracker = trackRetriedPassage(passages);
    stopNarration();
    narrationScheduler?.setWindow([]);
    narrationQueue?.setWindow([]);
    continuing = true; actionError = "";
    const controller = new AbortController();
    continueController = controller;
    try {
      if (instruction !== undefined) await retryStoryWithChanges(instruction, controller.signal);
      else await retryStory(controller.signal);
      if (!controller.signal.aborted) { composing = false; retryEditing = false; retryInstruction = ""; refresh(); }
    } catch (e) {
      if (!controller.signal.aborted) { retryTracker = null; actionError = (e as Error).message; }
    } finally { if (!controller.signal.aborted) continuing = false; }
  }

  function submitted() {
    composing = false;
    refresh();
  }

  async function showRetryHistory() {
    if (historyOpen || continuing || retryTracker || continuationSnapshot || (composing && composerBusy)) return;
    const adventure = playedShortId();
    const before = output ? readNovelPassages(output) : [];
    const audio = narrationAudio;
    const resumeAudio = !!audio && !audio.paused && !audio.ended;
    audio?.pause();
    historyOpen = true; actionError = "";
    const controller = new AbortController();
    historyController = controller;
    try {
      await tick(); // Release the VN modal's inert state before opening the native picker.
      await browseRetryHistory(controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) actionError = (e as Error).message;
    } finally {
      if (historyController === controller) {
        historyController = undefined;
        closeRetryHistory(); historyOpen = false;
        if (playedShortId() === adventure && active) {
          refresh();
          const after = output ? readNovelPassages(output) : [];
          const replacement = trackRetriedPassage(before)(after);
          if (replacement >= 0) {
            stopNarration(); narrationScheduler?.setWindow([]); narrationQueue?.setWindow([]);
            index = Math.max(0, frames.findIndex(f => f.source === after[replacement]!.element));
            readWithoutAudio = false;
            // Re-arm even if the selected response starts with the same sentence.
            narrationScheduler?.setWindow(speechKeys.slice(index, index + queueSize + 1));
          } else if (resumeAudio && narrationAudio === audio) {
            void audio!.play().catch(() => { narrationStatus = "Audio ready. Click Read line to play."; });
          }
          await tick(); scene?.focus();
        }
      }
    }
  }

  function navigate(next: number) {
    next = Math.max(0, Math.min(frames.length - 1, next));
    if (next === index) return;
    continuationSnapshot = null; retryTracker = null; readWithoutAudio = false;
    index = next;
  }

  // The scene is a modal reader. Keep the covered game out of the tab order, and restore its
  // previous state when returning to the textbox or opening extension settings.
  $effect(() => {
    if (!active || historyOpen) return;
    const previous = new Map<HTMLElement, boolean>();
    const isolate = () => {
      for (const child of document.body.children) {
        if (!(child instanceof HTMLElement) || child.tagName.toLowerCase() === "de-editor-anchor" || previous.has(child)) continue;
        previous.set(child, child.inert); child.inert = true;
      }
    };
    isolate();
    const observer = new MutationObserver(isolate);
    observer.observe(document.body, { childList: true });
    void tick().then(() => { if (active) scene?.focus(); });
    return () => { observer.disconnect(); previous.forEach((inert, element) => element.inert = inert); };
  });

  function portraitFade(node: Element) {
    return fade(node, { duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180 });
  }
  async function exitNovel() {
    autoReading = false; autoMenuOpen = false; panelHidden = false;
    arranging = false; cancelPortraitDrag();
    extensionState.novelMinimized = false;
    stopNarration();
    narrationScheduler?.dispose();
    narrationQueue?.dispose();
    $settings.visualNovelMode = false;
    await tick();
    document.querySelector<HTMLTextAreaElement>("#game-text-input")?.focus();
  }
  async function minimizeNovel(event: MouseEvent) {
    event.preventDefault();
    autoReading = false; autoMenuOpen = false;
    stopNarration();
    settingsOpen = false; locationMenuOpen = false; jumpOpen = false; portraitMenu = null; arranging = false; cancelPortraitDrag();
    extensionState.novelMinimized = true;
    await tick();
    document.querySelector<HTMLTextAreaElement>("#game-text-input")?.focus();
  }
  async function openJump() {
    jumpPage = index + 1;
    jumpOpen = true;
    await tick();
    jumpInput?.focus(); jumpInput?.select();
  }
  function closeJump() { jumpOpen = false; jumpButton?.focus(); }
  function jump() {
    if (!Number.isInteger(jumpPage) || !jumpPage || jumpPage < 1 || jumpPage > frames.length) return;
    navigate(jumpPage - 1);
    closeJump();
  }
  function latest() {
    continuationSnapshot = null; retryTracker = null; readWithoutAudio = false;
    const source = frames.at(-1)?.source;
    index = Math.max(0, frames.findIndex(f => f.source === source));
  }
  function key(event: KeyboardEvent) {
    if (!active || historyOpen) return;
    if (event.key === "Escape" && portraitMenu) {
      event.preventDefault(); event.stopPropagation(); closePortraitPicker(); return;
    }
    if (event.key === "Escape" && arranging) {
      event.preventDefault(); event.stopPropagation();
      if (portraitGesture) cancelPortraitDrag(); else closeArrangement();
      return;
    }
    if (event.key === "Escape" && autoMenuOpen) {
      event.preventDefault(); event.stopPropagation(); autoMenuOpen = false; scene?.focus(); return;
    }
    if (event.key === "Escape" && jumpOpen) {
      event.preventDefault(); event.stopPropagation(); closeJump(); return;
    }
    if (event.key === "Escape" && settingsOpen) {
      event.preventDefault(); event.stopPropagation(); closeSettings(); return;
    }
    if (event.key === "Escape" && locationMenuOpen) {
      event.preventDefault(); event.stopPropagation(); scene?.focus(); locationMenuOpen = false; return;
    }
    event.stopPropagation();
    if (event.key === "Tab" && scene) {
      const controlRoot = portraitMenu ? scene.querySelector(".portrait-picker") ?? scene : scene;
      const controls = [...controlRoot.querySelectorAll<HTMLElement>("button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex='0']")].filter(control => !control.closest("[inert], [hidden]") && control.getClientRects().length);
      const focused = (scene.getRootNode() as ShadowRoot).activeElement;
      if (event.shiftKey && (focused === controls[0] || focused === scene)) { event.preventDefault(); controls.at(-1)?.focus(); }
      else if (!event.shiftKey && focused === controls.at(-1)) { event.preventDefault(); controls[0]?.focus(); }
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    if (portraitMenu || arranging) return;
    const origin = event.composedPath()[0];
    const target = origin instanceof Element ? origin : null;
    // Keep Space usable after clicking reader controls, without stealing it from
    // the composer, retry instructions, or location picker.
    if (event.key === " " && !portraitMenu && !target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="listbox"], [role="option"], .location-control, .vn-settings-control, .page-jump, .stage-caption, .arrange-toggle, .floating-quick-menu')) {
      event.preventDefault();
      if (!event.repeat) navigate(index + 1);
      return;
    }
    if (target !== scene) return;
    if (!["ArrowLeft", "ArrowRight", " ", "Escape"].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    if (event.key === "Escape") void exitNovel();
    else navigate(index + (event.key === "ArrowLeft" ? -1 : 1));
  }
  function closeSettings() {
    settingsOpen = false;
    settingsButton?.focus();
  }
</script>

<svelte:window onkeydown={(event) => { if (event.key === " " && !event.defaultPrevented) key(event); }} />

{#if $vnCardError}
  <div class="vn-card-error" role="alert">VN instructions: {$vnCardError} <button onclick={() => syncVnCard(true)}>Retry</button></div>
{/if}
{#if available && extensionState.novelMinimized}
  <button class="resume" class:lynx-vn={isLynxCat()} onclick={() => extensionState.novelMinimized = false}>Return to VN</button>
{/if}
{#if active}
  {#if historyOpen}
    <button class="resume" class:lynx-vn={isLynxCat()} onclick={() => { closeRetryHistory(); historyController?.abort(); }}>Return to visual novel</button>
  {:else}
    <div class="novel" class:lynx-vn={isLynxCat()} class:scene-only={panelHidden} class:arranging style:--reader-height={`${readerHeight}px`} style:--header-height={`${headerHeight}px`} role="dialog" aria-modal="true" aria-label="Visual novel" tabindex="-1" bind:this={scene} onkeydown={key}>
      <svg class="portrait-filters" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id="novel-portrait-depth" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
            <!-- Sum the alpha neighborhood to expand the silhouette, then keep only its outer rim. -->
            <feConvolveMatrix in="SourceAlpha" order="5" kernelMatrix="1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1" divisor="1" edgeMode="none" preserveAlpha="false" result="expanded" />
            <feComposite in="expanded" in2="SourceAlpha" operator="out" result="rim" />
            <feGaussianBlur in="rim" stdDeviation="0.8" result="soft-rim" />
            <feFlood flood-color="#f2dfc4" flood-opacity={$settings.novelGlow ? 0.7 : 0} result="outline-color" />
            <feComposite in="outline-color" in2="soft-rim" operator="in" result="outline" />
            <feDropShadow in="SourceAlpha" dx="3" dy="7" stdDeviation="9" flood-color="#05090d" flood-opacity="0.8" result="shadow" />
            <feMerge>
              <feMergeNode in="shadow" />
              <feMergeNode in="outline" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      </svg>
      {#if background}
        {#key background}<img class="location-backdrop" class:no-blur={!$settings.novelBlur} src={background} alt="" aria-hidden="true" onerror={() => failedBackground = background ?? ""} transition:portraitFade />{/key}
        <div class="location-shade" aria-hidden="true"></div>
      {/if}
      <header bind:clientHeight={headerHeight}>
        <span class="title"><span class="scenario-name" title={scenarioName}>{scenarioName}</span>{#if storyMetadata?.scenarioTitle}<small title={adventureName}>{adventureName}</small>{/if}</span>
        <div class="tools top-tools" class:menu-open={settingsOpen || locationMenuOpen || autoMenuOpen || arranging}>
          <div class="auto-control" role="group" aria-label="Automatic reading"
            onmouseenter={() => autoMenuOpen = true}
            onmouseleave={(event) => { if (!event.currentTarget.matches(":has(:focus-visible)")) autoMenuOpen = false; }}
            onfocusin={() => autoMenuOpen = true}
            onfocusout={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null) && !event.currentTarget.matches(":hover")) autoMenuOpen = false; }}>
            <button aria-pressed={autoReading} aria-expanded={autoMenuOpen} aria-controls="novel-auto-panel" title="Click to toggle automatic reading. Hover for Auto Continue." onclick={() => autoReading = !autoReading}>Auto{autoReading ? ": On" : ""}</button>
            <div id="novel-auto-panel" class="auto-panel" hidden={!autoMenuOpen}>
              <div class="auto-panel-content">
                <button role="switch" aria-checked={autoContinue} onclick={() => autoContinue = !autoContinue}>Auto Continue: {autoContinue ? "On" : "Off"}</button>
                <small>While Auto is on, request the next AI response after the last loaded line. Uses your selected AI model and credits. Off by default for each VN session.</small>
              </div>
            </div>
          </div>
          <button class="scene-toggle" aria-pressed={panelHidden} aria-controls="novel-reader-panels" title="Hide the reading panel and shading to see the full portraits." onclick={() => panelHidden = !panelHidden}>{panelHidden ? "Show" : "Hide"}</button>
          <div class="arrange-control">
            <button class="arrange-toggle" bind:this={arrangeButton} aria-pressed={arranging} aria-controls="novel-portrait-stage" disabled={!arrangementLoaded || !visibleStage.length}
              title="Drag portraits to move them. Pull a corner up or down to resize." onclick={toggleArrangement}>{arranging ? "Done" : "Arrange"}</button>
            {#if arranging}<button class="arrange-reset" aria-label="Reset all portraits to automatic" title="Reset all positions and sizes" onclick={resetArrangement} disabled={!hasPortraitOverrides}>↺</button>{/if}
          </div>
          <div class="vn-settings-control">
            <button bind:this={settingsButton} aria-expanded={settingsOpen} aria-controls="novel-settings-panel" onclick={() => settingsOpen = !settingsOpen}>Settings</button>
            {#if settingsOpen}
              <section id="novel-settings-panel" class="vn-settings-panel" aria-label="Visual novel settings">
                <div class="settings-heading"><strong>VN settings</strong><button onclick={closeSettings} aria-label="Close VN settings">Close</button></div>
                <Tabs.Root value="voices">
                  <Tabs.List class="settings-tabs" aria-label="VN settings categories">
                    <Tabs.Trigger value="voices" class="settings-tab">Narration &amp; Voices</Tabs.Trigger>
                    <Tabs.Trigger value="engine" class="settings-tab">TTS Engine</Tabs.Trigger>
                  </Tabs.List>
                  <Tabs.Content value="engine" class="settings-tab-content">
                    <TtsSettings grid disableInitializeWhenOff />
                    <fieldset class="engine-options" disabled={!$settings.novelTtsEnabled}>
                      <label>Generation steps
                        <Select ariaLabel="Generation steps" portal={false} allowDeselect={false}
                          bind:value={() => String($settings.novelTtsSteps), value => $settings.novelTtsSteps = Number(value)}
                          items={[5, 6, 7, 8, 9, 10].map(n => ({ value: String(n), label: String(n) }))} />
                      </label>
                      <label>Queue
                        <Slider ariaLabel="Narration queue" bind:value={$settings.novelTtsQueue} min={1} max={20} step={1} />
                      </label>
                    </fieldset>
                  </Tabs.Content>
                  <Tabs.Content value="voices" class="settings-tab-content">
                <div class="visual-options" role="group" aria-label="Visual effects">
                  <button role="switch" aria-checked={$settings.novelBlur} aria-label="Background blur" onclick={() => $settings.novelBlur = !$settings.novelBlur} title="Blur the background to make characters stand out. Turn off for a sharper background.">Blur: {$settings.novelBlur ? "On" : "Off"}</button>
                  <button role="switch" aria-checked={$settings.novelGlow} aria-label="Character glow" onclick={() => $settings.novelGlow = !$settings.novelGlow} title="Add a light outline around characters so they are easier to see.">Glow: {$settings.novelGlow ? "On" : "Off"}</button>
                </div>
                <div class="instruction-options">
                  <button role="switch" aria-checked={$settings.novelStoryCardInstructions} aria-label="Track Speakers" onclick={() => $settings.novelStoryCardInstructions = !$settings.novelStoryCardInstructions}>Track Speakers: {$settings.novelStoryCardInstructions ? "On" : "Off"}</button>
                  <small>{isLynxCat() ? 'Adds dialogue formatting instructions to AI Writing Style so VN can highlight speakers. Keeps your own writing style. Turning this off or exiting VN removes the added instructions. Might take 2 or 3 turns to take effect.' : 'Adds dialogue formatting instructions to Author’s Note so VN can highlight speakers. Keeps your own notes and adds the component if needed. Turning this off or exiting VN removes the added instructions. Might take 2 or 3 turns to take effect.'}</small>
                </div>
                    <small>Speed and pitch are saved separately for each voice. Cards with no gender use Narration. Dialogue voices require Track Speakers.</small>
                    <VnVoiceProfile label="Narration" bind:voice={() => $settings.novelTtsVoice, value => $settings.novelTtsVoice = value === "F5" ? "F5" : "M5"}
                      items={[{ value: "M5", label: "Male" }, { value: "F5", label: "Female" }]} />
                    <VnVoiceProfile label="Male dialogue" bind:voice={$settings.novelTtsMaleVoice} items={narratorVoices.filter(v => /^M[1-4]$/.test(v.value))} />
                    <VnVoiceProfile label="Female dialogue" bind:voice={$settings.novelTtsFemaleVoice} items={narratorVoices.filter(v => /^F[1-4]$/.test(v.value))} />
                  </Tabs.Content>
                </Tabs.Root>
              </section>
            {/if}
          </div>
          <button onclick={exitNovel} oncontextmenu={minimizeNovel} title="Exit VN. Right-click to temporarily return to the story.">Exit VN</button>
          <div class="location-control" role="group" aria-label="Location controls"
            onmouseenter={() => locationMenuOpen = true}
            onmouseleave={(event) => { if (!event.currentTarget.querySelector(".location-panel")?.matches(":focus-within")) locationMenuOpen = false; }}
            onfocusin={() => locationMenuOpen = true}
            onfocusout={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) locationMenuOpen = false; }}>
            <button aria-expanded={locationMenuOpen} aria-controls="novel-location-panel" onclick={() => locationMenuOpen = true}>Location</button>
            <div id="novel-location-panel" class="location-panel" hidden={!locationMenuOpen}>
              <Select ariaLabel="Scene location" portal={false} allowDeselect={false} bind:value={() => locationOverride, chooseLocation}
                items={[{ value: "__auto", label: `Automatic: ${automaticLocation?.name ?? "Unknown location"}` }, { value: "__none", label: "No background" }, ...locations.map(location => ({ value: location.id, label: location.name }))]} />
              <small>{locationOverride !== "__auto" ? "Manual background; select Automatic to resume tracking." : "Location tracked from story text."}{currentLocation && !background ? " No location artwork available." : ""}</small>
            </div>
          </div>
        </div>
      </header>
      {#if arranging}
        <small id="novel-arrangement-hint" class="arrangement-hint">Drag to move. Pull a corner up/down to resize.{autoReading ? " Auto is paused." : ""}</small>
        <span class="arrangement-status" role="status">{arrangementMessage}</span>
      {/if}
      <div id="novel-portrait-stage" class="stage" role="group" aria-label="Characters in the scene" bind:clientWidth={stageWidth} bind:clientHeight={stageHeight}>
        {#each visibleStage as { character, slot }, position (slot)}
          {@const placement = portraitLayout[position]!}
          <div class="stage-slot" class:speaking={!!speaker && character.id === speaker} class:resize-selected={arranging && selectedPortrait === character.id}
            class:dragging={portraitGesture?.id === character.id} class:resizing={portraitGesture?.id === character.id && portraitGesture.mode === "resize"}
            style:left={`${placement.left}px`} style:width={`${placement.width}px`} style:--portrait-height={`${placement.height}px`} style:--portrait-bottom={`${placement.bottom}px`}>
              {#key character.id}
                <div class="stage-character" class:dimmed={$settings.novelStoryCardInstructions !== false && character.id !== speaker} transition:portraitFade>
                  {#if character.portrait}
                    <img src={character.portrait} alt={character.name} class="portrait" onload={event => rememberPortraitSize(character.id, event.currentTarget as HTMLImageElement)} />
                  {:else}
                    <div class="placeholder" aria-hidden="true">{character.name.slice(0, 1)}</div>
                  {/if}
                </div>
                {#if arranging}
                  <button class="arrange-handle" aria-label={`Move ${character.name}. Use the arrow keys to change position.`} aria-describedby="novel-arrangement-hint"
                    title="Drag freely to move. Arrow keys also work; hold Shift for bigger steps." style:bottom={`${placement.bottom}px`} style:height={`${placement.height}px`}
                    onpointerdown={event => startPortraitGesture(event, character.id, "move")} onpointermove={dragPortrait} onpointerup={dropPortrait}
                    onpointercancel={cancelPortraitDrag} onlostpointercapture={cancelPortraitDrag} onkeydown={event => arrangeKey(event, character.id, "move")}
                    onfocus={() => selectedPortrait = character.id}></button>
                  <button class="portrait-resize-handle" aria-label={`Resize ${character.name}. Use up and down arrow keys to change size.`}
                    title="Pull up to enlarge, down to shrink." onpointerdown={event => startPortraitGesture(event, character.id, "resize")}
                    onpointermove={dragPortrait} onpointerup={dropPortrait} onpointercancel={cancelPortraitDrag} onlostpointercapture={cancelPortraitDrag}
                    onkeydown={event => arrangeKey(event, character.id, "resize")} onfocus={() => selectedPortrait = character.id}>↕</button>
                  {#if Object.hasOwn(portraitTransforms, character.id) || Object.hasOwn(manualPortraitSizes, character.id)}
                    <button class="portrait-reset" aria-label={`Reset ${character.name} to automatic`} title="Reset this portrait"
                      onclick={event => resetPortrait(character.id, event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(".arrange-handle"))}>↺</button>
                  {/if}
                  <span class="stage-caption arrange-caption">↔ {character.name}</span>
                {:else if (sceneCards.find(card => card.id === character.id)?.portraits?.length ?? 0) > 1}
                  <button class="stage-caption" class:dimmed={$settings.novelStoryCardInstructions !== false && character.id !== speaker}
                    disabled={!portraitChoicesLoaded} title="Choose a picture for {character.name}" aria-label="Choose a picture for {character.name}"
                    onclick={event => { portraitButton = event.currentTarget; portraitMenu = character.id; }}>{character.name} ▾</button>
                {:else}
                  <span class="stage-caption" class:dimmed={$settings.novelStoryCardInstructions !== false && character.id !== speaker}>{character.name}</span>
                {/if}
              {/key}
          </div>
        {/each}
      </div>
      <div class="reading-shade" aria-hidden="true"></div>
      {#if pickerCard}
        <NovelPortraitPicker card={pickerCard} current={displayedPortraits[pickerCard.id]?.id} choice={portraitChoices[pickerCard.id]}
          onchoose={id => choosePortrait(id)} onlock={locked => {
            const id = displayedPortraits[pickerCard.id]?.id;
            if (id) choosePortrait(id, locked);
          }} onauto={useAutomaticPortrait} onclose={closePortraitPicker} />
      {/if}
      <div id="novel-reader-panels" class="reader-panels" inert={panelHidden} aria-hidden={panelHidden} bind:clientHeight={readerHeight}>
        {#if $settings.novelTtsEnabled}
        <aside class="voice-panel" aria-label="Narration controls" aria-describedby="novel-audio-hint">
          <div id="novel-audio-menu" class="narration-controls audio-menu">
            {#if !ttsReady}<button onclick={() => void initializeTts()} disabled={$ttsState.phase === "checking" || $ttsState.phase === "loading"}>Initialize TTS</button>{/if}
            {#if bufferingNarration && !retryTracker}<button onclick={() => readWithoutAudio = true}>Read now</button>{/if}
            <button onclick={() => { narrationMuted = false; if (frame) narrationQueue?.retry(narrationKey); playNarration(); }} disabled={!frame || !ttsReady || !!retryTracker}>Read line</button>
            <button aria-pressed={narrationMuted} onclick={() => { narrationMuted = !narrationMuted; if (narrationMuted) stopNarration(); }}>{narrationMuted ? "Unmute" : "Mute"}</button>
            <span role="status">{narrationStatus}</span>
            <span class="queue-badge" role="status" title="Generated audio for the next available lines, excluding the current line">{upcomingNarration.ready}/{upcomingNarration.total} upcoming lines ready</span>
          </div>
          <small id="novel-audio-hint" class="hover-hint">Hover here for audio controls</small>
        </aside>
        {/if}
      <div class="dialogue">
        <p class="prose" aria-live="polite">{retryTracker ? "Waiting for the replacement response..." : bufferingNarration ? "Preparing narration for this line..." : frame?.text ?? "Waiting for story text. Use Actions to take a turn."}</p>
        {#if continuationSnapshot}<p class="narration-controls" role="status">Waiting for the continuation...</p>{/if}
        {#if retryEditing}
          <form class="retry-instructions" onsubmit={event => { event.preventDefault(); void retryReading(retryInstruction); }}>
            <label for="vn-retry-instructions">What should the AI change?</label>
            <textarea id="vn-retry-instructions" bind:value={retryInstruction} maxlength="1000" rows="2" placeholder="Tell the AI what to change..." disabled={continuing || !!retryTracker}></textarea>
            <div class="tools">
              <button type="button" onclick={() => retryEditing = false} disabled={continuing || !!retryTracker}>Cancel</button>
              <button class="accent" type="submit" disabled={!retryInstruction.trim() || continuing || !!retryTracker}>Retry with these changes</button>
            </div>
          </form>
        {/if}
        {#if actionError}<p role="alert" class="action-error">{actionError}</p>{/if}

      </div>
        <footer>
          <div class="reading-controls" role="group" aria-label="Reading position">
            <div class="page-jump">
              <button class="page-counter" bind:this={jumpButton} onclick={() => jumpOpen ? closeJump() : openJump()} disabled={!frames.length} aria-label={`Jump to page, current page ${index + 1} of ${frames.length}`} aria-expanded={jumpOpen} aria-controls="novel-page-jump" title="Jump to page">{frames.length ? `${index + 1} / ${frames.length}` : "No passage loaded"}</button>
              {#if jumpOpen}
                <form id="novel-page-jump" class="jump-panel" onsubmit={event => { event.preventDefault(); jump(); }}>
                  <label for="novel-page-number">Page (1-{frames.length})</label>
                  <input id="novel-page-number" type="number" min="1" max={frames.length} step="1" required bind:value={jumpPage} bind:this={jumpInput} />
                  <div class="jump-actions"><button type="submit">Go</button><button type="button" onclick={() => { latest(); closeJump(); }}>Jump to latest</button><button type="button" onclick={closeJump}>Cancel</button></div>
                </form>
              {/if}
            </div>
            <button onclick={() => navigate(index - 1)} disabled={index === 0 || !frames.length}>Back</button>
          <button class="accent" aria-keyshortcuts="Space" title="Next (Space)" onclick={() => navigate(index + 1)} disabled={index >= frames.length - 1}>Next</button>
          </div>
          <div class="generation-controls" role="group" aria-label="Story generation">
          <div class="retry-control" role="group" aria-label="Retry controls">
            <button onclick={() => retryReading()} title="Regenerate AI Dungeon's latest response" disabled={!frames.length || continuing || !!retryTracker || !!continuationSnapshot || (composing && composerBusy)}>{retryTracker ? "Retrying..." : "Retry"}</button>
            {#if !isLynxCat()}<button class="retry-edit" aria-label="Retry with changes" aria-expanded={retryEditing} title="Retry with an instruction" onclick={() => { retryEditing = !retryEditing; composing = false; }} disabled={!frames.length || continuing || !!retryTracker || !!continuationSnapshot || (composing && composerBusy)}><span class="font-symbol" aria-hidden="true">edit</span></button>{/if}
            {#if historyCount > 1}<button class="retry-count" onclick={showRetryHistory} aria-label={`Retry history: ${historyCount} responses`} title="Choose an existing retry response" disabled={continuing || !!retryTracker || !!continuationSnapshot || (composing && composerBusy)}>{historyCount}</button>{/if}
          </div>
          <button onclick={continueReading} disabled={continuing || !!retryTracker || (composing && composerBusy)}>{continuing && !retryTracker ? "Continuing..." : "Continue"}</button>


          </div>
        </footer>
        <!-- The hover region also needs a keyboard entry point before its composer mounts. -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <aside class="action-panel" aria-label="Story actions" aria-describedby="novel-actions-hint" tabindex="0"
          onmouseenter={() => { if (!continuing && !retryTracker) { composing = true; retryEditing = false; } }}
          onfocusin={() => { if (!continuing && !retryTracker) { composing = true; retryEditing = false; } }}>
          <div class="action-menu">
        {#if composing}
          <NovelComposer focusOnOpen={false} blocked={continuing || !!retryTracker} onbusychange={busy => composerBusy = busy} onclose={() => composing = false}
            onsubmitting={submitting} onsubmitted={submitted} onsubmitfailed={() => { continuationSnapshot = null; }} />
        {/if}
          </div>
          <small id="novel-actions-hint" class="hover-hint">Hover here for actions</small>
        </aside>
      </div>
    </div>
  {/if}
{/if}

<style>
  .vn-settings-panel :global(.settings-tabs) { display: flex; gap: 4px; margin-bottom: 12px; padding: 4px; border: 1px solid #59636b; border-radius: 10px; background: #10171d; }
  .vn-settings-panel :global(.settings-tab) { flex: 1; min-height: 42px; padding: 10px 12px; border: 1px solid #73838e; border-radius: 9px; background: linear-gradient(#344550, #25323c); box-shadow: 0 2px 3px #0005; color: #b9c2c8; font-weight: 600; cursor: pointer; }
  .vn-settings-panel :global(.settings-tab:hover) { background: #34434f; color: #fff; }
  .vn-settings-panel :global(.settings-tab[aria-selected="true"]) { border-color: #f8ae2c; background: #f8ae2c; color: #10171d; box-shadow: 0 2px 6px #0004; }
  .vn-settings-panel :global(.settings-tab:focus-visible) { outline: 2px solid #fff; outline-offset: 2px; }
  :global(.settings-tab-content) { display: flex; flex-direction: column; gap: 12px; }
  :global(.settings-tab-content[hidden]) { display: none; }
  .engine-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; border: 0; padding: 8px; }
  .engine-options label { display: flex; flex-direction: column; gap: 8px; min-width: 0; font-size: 13px; }

  .novel { --scene-gap: 16px; --scene-inset: clamp(12px, 3vw, 32px); --bottom-inset: max(30px, env(safe-area-inset-bottom, 0px)); position: fixed; inset: 0; z-index: 900; display: flex; flex-direction: column; padding: var(--scene-inset) var(--scene-inset) var(--bottom-inset); gap: var(--scene-gap); color: #eee8de; background: radial-gradient(ellipse at 50% 40%, #344347, #10171d 75%); font-family: 'IBM Plex Sans', sans-serif; }
  .portrait-filters { position: absolute; pointer-events: none; }
  .vn-card-error { position: fixed; top: 8px; left: 50%; transform: translateX(-50%); z-index: 950; max-width: 90vw; padding: 10px 16px; border-radius: 8px; background: #422e16; color: #fff; }
  .stage-character { filter: brightness(1); transition: filter 180ms ease; }
  .stage-character.dimmed { filter: brightness(0.45); }
  @media (prefers-reduced-motion: reduce) { .stage-character { transition: none; } }
  .location-backdrop { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: blur(2.5px); transform: scale(1.012); z-index: -2; pointer-events: none; }
  .location-backdrop.no-blur { filter: none; transform: none; }
  .visual-options { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px; }
  .visual-options button[aria-checked="true"] { border-color: #f8ae2c; }
  .instruction-options { margin-bottom: 16px; }
  .instruction-options button { width: 100%; }
  .instruction-options button[aria-checked="true"] { border-color: #f8ae2c; }
  .location-shade { position: absolute; inset: 0; background: linear-gradient(#10171d9c, #10171d30 45%, #10171dc9); z-index: -1; pointer-events: none; }
  .location-control { position: relative; }
  .location-panel { position: absolute; top: 100%; right: 0; z-index: 10; width: min(320px, calc(100vw - 24px)); padding: 12px; display: flex; flex-direction: column; gap: 4px; background: #202b34; border: 1px solid #64727c; border-radius: 8px; box-shadow: 0 8px 24px #0006; }
  .location-panel[hidden] { display: none; }
  .tools { margin-left: auto; flex-wrap: wrap; justify-content: flex-end; }
  .top-tools { position: relative; opacity: .25; transition: opacity 220ms ease 500ms; }
  .top-tools:hover, .top-tools:has(:focus-visible), .top-tools.menu-open { opacity: 1; transition-delay: 0ms; }
  .auto-control { position: relative; }
  .auto-control > button[aria-pressed="true"] { border-color: #f8ae2c; }
  .auto-panel { position: absolute; top: 100%; left: 0; z-index: 10; width: min(280px, calc(100vw - 64px)); padding-top: 8px; }
  .auto-panel[hidden] { display: none; }
  .auto-panel-content { padding: 12px; border: 1px solid #64727c; border-radius: 8px; background: #202b34; box-shadow: 0 8px 24px #0006; }
  .auto-panel button { width: 100%; }
  .auto-panel small { font-size: 12px; margin-top: 8px; }
  @media (prefers-reduced-motion: reduce) { .top-tools { transition: none; } }
  .location-control small { font-size: 11px; }
  header, .tools, footer { display: flex; align-items: center; gap: 12px; }
  header { position: relative; z-index: 3; justify-content: space-between; flex-wrap: wrap; }
  .title { min-width: 0; max-width: min(50vw, 600px); letter-spacing: .08em; font-size: 15px; color: #f8ae2c; }
  .scenario-name { display: block; text-transform: uppercase; }
  .scenario-name, .title small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .title small { font-size: 12px; }
  small { display: block; color: #aeb9be; letter-spacing: .04em; margin-top: 4px; }
  button { border: 1px solid #64727c; border-radius: 8px; padding: 8px 14px; background: #202b34; color: #eee8de; cursor: pointer; font: inherit; }
  button:hover:enabled { background: #35434e; }
  button:focus-visible { outline: 2px solid #f8ae2c; outline-offset: 3px; }
  button:disabled { opacity: .4; cursor: default; }
  .accent { background: #f8ae2c; color: #191c22; border-color: #f8ae2c; }
  .accent:hover:enabled { background: #ffc761; }
  /* The cast shares a fixed baseline behind the reader. Text height and Hide
     change the fade, not the characters' size or vertical placement. */
  .stage { position: absolute; top: calc(var(--scene-inset) + var(--header-height) + var(--scene-gap)); bottom: 0; left: var(--scene-inset); right: var(--scene-inset); overflow: visible; pointer-events: none; }
  .stage-slot { position: absolute; bottom: 0; height: 100%; min-width: 0; min-height: 0; }
  /* Keep portrait ordering below the reading shade and controls. */
  .stage { z-index: 0; }
  .stage-slot { z-index: 0; }
  .stage-slot.speaking { z-index: 1; }
  .stage-character { position: absolute; inset: 0; display: flex; justify-content: center; align-items: center; }
  .portrait { position: absolute; bottom: var(--portrait-bottom); left: 0; width: 100%; max-width: none; height: var(--portrait-height); object-fit: contain; object-position: center bottom; filter: url("#novel-portrait-depth"); mask-image: linear-gradient(to bottom, #000 clamp(55%, calc(100% - var(--reader-height) - var(--bottom-inset) - 64px + var(--portrait-bottom)), 85%), transparent clamp(88%, calc(100% - var(--reader-height) - var(--bottom-inset) + 80px + var(--portrait-bottom)), 100%)); }
  .placeholder { font: 100px Georgia, serif; color: #a3b6b8; opacity: .6; }
  .stage-caption { position: absolute; z-index: 3; bottom: max(calc(var(--reader-height) + var(--bottom-inset) + 8px), calc(var(--portrait-bottom) + 8px)); left: 50%; transform: translateX(-50%); max-width: 100%; box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 6px 16px; background: #10171dcc; border: 1px solid transparent; border-radius: 20px; }
  button.stage-caption { pointer-events: auto; }
  button.stage-caption:hover { border-color: #64727c; }
  .stage-caption.dimmed { filter: brightness(0.45); }
  .arrange-control { position: relative; }
  .arrange-toggle { min-width: 88px; }
  .arrange-toggle[aria-pressed="true"] { border-color: #f8ae2c; }
  .arrange-reset { position: absolute; top: calc(100% + 8px); right: 0; width: 32px; height: 32px; padding: 0; font-size: 20px; }
  .arrangement-hint { position: absolute; top: calc(var(--scene-inset) + var(--header-height) + var(--scene-gap)); left: var(--scene-inset); z-index: 3; max-width: calc(100% - 2 * var(--scene-inset) - 140px); margin: 0; padding: 5px 8px; border-radius: 6px; background: #10171dcc; font-size: 11px; letter-spacing: normal; pointer-events: none; }
  .arrangement-status { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .resize-selected .arrange-handle { border-color: #f8ae2c; }
  .arrange-handle { position: absolute; left: 0; width: 100%; padding: 0; border: 1px dashed #b9c2c870; border-radius: 12px; background: transparent; pointer-events: auto; cursor: grab; touch-action: none; user-select: none; }
  .arrange-handle:hover:enabled { background: #f8ae2c0a; border-color: #f8ae2c; }
  .arrange-caption { pointer-events: none; border-color: #b9c2c870; }
  .stage-slot.resize-selected { z-index: 2; }
  .stage-slot.dragging { z-index: 3; }
  .dragging .arrange-handle { cursor: grabbing; }
  .portrait-resize-handle, .portrait-reset { position: absolute; z-index: 4; right: 0; width: 28px; height: 28px; padding: 0; border-radius: 6px; font-size: 20px; line-height: 1; opacity: 0; pointer-events: auto; touch-action: none; user-select: none; }
  .portrait-resize-handle { bottom: clamp(32px, calc(var(--portrait-bottom) + var(--portrait-height) - 28px), calc(100% - 28px)); cursor: ns-resize; border-color: #f8ae2c; }
  .portrait-reset { bottom: clamp(0px, calc(var(--portrait-bottom) + var(--portrait-height) - 60px), calc(100% - 60px)); }
  .stage-slot:hover .portrait-resize-handle, .stage-slot:hover .portrait-reset, .stage-slot:has(:focus-visible) .portrait-resize-handle, .stage-slot:has(:focus-visible) .portrait-reset, .resize-selected .portrait-resize-handle, .resize-selected .portrait-reset { opacity: 1; }
  .reader-panels { position: relative; z-index: 2; margin-top: auto; display: grid; grid-template-columns: clamp(160px, 18vw, 220px) minmax(0, 1fr) min(320px, 30vw); gap: 16px; width: 100%; max-height: 55%; flex-shrink: 0; }
  .reading-shade { position: absolute; z-index: 1; bottom: 0; left: 0; width: 100%; height: calc(var(--reader-height) + var(--bottom-inset) + 80px); background: linear-gradient(to bottom, transparent, #080d12e8 90px, #080d12f5); pointer-events: none; }
  .scene-only .reader-panels, .scene-only .reading-shade { visibility: hidden; pointer-events: none; }
  .scene-only .portrait { mask-image: none; }
  .scene-only .stage-caption { bottom: max(24px, env(safe-area-inset-bottom, 0px), calc(var(--portrait-bottom) + 8px)); }
  .tools > button[aria-pressed="true"] { border-color: #f8ae2c; }
  .scene-toggle { min-width: 64px; }
  .voice-panel, .action-panel { display: flex; flex-direction: column; }
  .vn-settings-panel { position: absolute; top: calc(100% + 12px); right: 0; width: min(480px, calc(100vw - 40px)); max-height: calc(100dvh - 150px); overflow: auto; box-sizing: border-box; padding: 16px; border: 1px solid #65717b; border-radius: 12px; background: #141e27fa; box-shadow: 0 12px 32px #0008; }
  .settings-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
  .hover-hint { flex-shrink: 0; text-align: center; font-size: 11px; line-height: 1.4; color: #b9c2c8; margin: 6px 0 0; }
  .voice-panel { position: absolute; bottom: 0; left: 0; z-index: 1; width: clamp(160px, 18vw, 220px); max-height: 60vh; overflow: auto; }
  .voice-panel .audio-menu { min-height: 0; overflow: auto; display: flex; align-items: stretch; flex-direction: column; padding: 14px; background: #141e27fa; border: 1px solid #65717b; border-radius: 12px; opacity: 0; pointer-events: none; transition: opacity 180ms ease; }
  .voice-panel:hover .audio-menu, .voice-panel:has(:focus-visible) .audio-menu { opacity: 1; pointer-events: auto; }
  @media (prefers-reduced-motion: reduce) { .voice-panel .audio-menu { transition: none; } }
  .action-panel { position: absolute; bottom: 0; right: 0; z-index: 1; min-width: 0; width: min(320px, 30vw); max-height: 40vh; overflow: auto; }
  .action-menu { flex: 0 1 auto; min-height: 0; overflow: auto; padding: 14px; background: #141e27f5; border: 1px solid #65717b; border-radius: 12px; opacity: 0; pointer-events: none; transition: opacity 180ms ease; }
  .action-panel:hover .action-menu, .action-panel:has(:focus-visible) .action-menu { opacity: 1; pointer-events: auto; }
  @media (prefers-reduced-motion: reduce) { .action-menu { transition: none; } }
  .dialogue { grid-column: 2; grid-row: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; gap: 16px; background: transparent; padding: clamp(14px, 3vw, 28px) clamp(14px, 3vw, 28px) 0; }
  .prose { overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; min-height: 3em; font: clamp(18px, 2vw, 25px)/1.6 Georgia, serif; margin: 0; }
  .prose { flex: 1; }
  .dialogue { overflow: auto; }
  .action-error { color: #ffadb2; margin: 0; font-size: 13px; }
  .narration-controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 12px; color: #b9c2c8; }
  .queue-badge { padding: 3px 8px; border: 1px solid #59636b; border-radius: 999px; background: #20272c; color: #e2e8ec; font-variant-numeric: tabular-nums; }
  footer { grid-column: 2; grid-row: 2; padding-inline: clamp(14px, 3vw, 28px); flex-wrap: wrap; flex-shrink: 0; }
  .retry-control { display: inline-flex; flex-shrink: 0; }
  .retry-control button { border-radius: 0; }
  .retry-control button:first-child { border-radius: 8px 0 0 8px; }
  .retry-control button:last-child { border-radius: 0 8px 8px 0; }
  .retry-control button:only-child { border-radius: 8px; }
  .retry-control button + button { border-left: 0; }
  .retry-control .retry-count, .retry-control .retry-edit { min-width: 38px; padding-inline: 10px; font-variant-numeric: tabular-nums; }
  .retry-edit .font-symbol { display: block; margin: 0; color: inherit; }
  .retry-instructions { display: flex; flex-direction: column; gap: 8px; }
  .retry-instructions textarea { resize: vertical; min-height: 60px; max-height: 20vh; border: 1px solid #64727c; border-radius: 8px; padding: 10px; background: #0e171f; color: #eee8de; font: inherit; }
  .reading-controls, .generation-controls { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
  .generation-controls { margin-left: auto; }
  .page-jump { position: relative; }
  .page-counter { color: #b9c2c8; font-size: 13px; white-space: nowrap; background: transparent; border-color: transparent; padding-inline: 4px; }
  .jump-panel { position: absolute; bottom: calc(100% + 12px); left: 0; z-index: 4; width: min(300px, calc(100vw - 64px)); padding: 14px; border: 1px solid #65717b; border-radius: 12px; background: #141e27fa; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 8px 24px #0008; }
  .jump-panel input { width: 100%; min-width: 0; box-sizing: border-box; border: 1px solid #64727c; border-radius: 8px; padding: 8px; background: #202b34; color: #eee8de; font: inherit; }
  .jump-actions { display: flex; flex-wrap: wrap; gap: 8px; }
  .resume { position: fixed; bottom: 16px; left: 16px; z-index: 900; border-color: #f8ae2c; }
  /* Hover menus are positioned independently. On compact screens, reserving
     their columns for the text makes the reader unnecessarily tall. */
  @media (max-width: 1400px) {
    .dialogue { grid-column: 1 / -1; }
    .reader-panels { max-height: min(55%, 25dvh); }
  }
  @media (max-width: 900px) {
    .auto-control { position: static; }
    .auto-panel { left: auto; right: 0; }
    .reader-panels { grid-template-columns: minmax(0, 1fr); max-height: 65%; }
    .dialogue, footer { grid-column: 1; }
    .voice-panel, .action-panel { bottom: calc(100% + 12px); width: calc(50% - 8px); max-height: 30vh; }
  }
  @media (max-width: 500px) { .novel { --scene-gap: 10px; } .tools { gap: 6px; } button { padding: 7px 10px; font-size: 13px; } .dialogue { gap: 10px; } .stage-caption { font-size: 13px; } }

  /* Host-specific skin, including child controls inside the VN shadow tree. */
  :global(.lynx-vn) {
    --color-pretty-theme: #7b9cff;
    --color-theme-neutral-100: #090b0f;
    --color-theme-neutral-200: #10151e;
    --color-theme-neutral-300: #171e29;
    --color-theme-neutral-400: #1b2330;
    --color-theme-neutral-500: #28354b;
    --color-theme-neutral-800: #a7b2c5;
    --color-theme-neutral-900: #f1f7ff;
    font-family: 'Nunito Sans', Inter, system-ui, sans-serif;
    color: #f1f7ff;
  }
  :global(.novel.lynx-vn) { background: radial-gradient(ellipse at 50% 35%, #17243b, #030a11 80%); }
  :global(.novel.lynx-vn .title) { color: #f1f7ff; letter-spacing: .01em; font-weight: 600; }
  :global(.novel.lynx-vn .scenario-name) { text-transform: none; font-size: 18px; }
  :global(.novel.lynx-vn .title small) { font-weight: 400; color: #a7b2c5; }
  :global(.novel.lynx-vn .prose) { font-family: 'Nunito Sans', Inter, system-ui, sans-serif; color: #f7f4fb; line-height: 1.65; }
  :global(.novel.lynx-vn .location-shade) { background: linear-gradient(#030a1199, #030a1126 45%, #030a11c9); }
  :global(.novel.lynx-vn .reading-shade) { background: linear-gradient(transparent, #030a11ed 90px, #030a11); }
  :global(.novel.lynx-vn button), :global(.resume.lynx-vn) {
    border-color: #3b414c; border-radius: 6px; background: #090b0f; color: #dce5f5;
    font-family: inherit; font-weight: 600; box-shadow: none;
  }
  :global(.novel.lynx-vn button:hover:enabled), :global(.resume.lynx-vn:hover) { background: #1b263b; border-color: #7b9cff; color: #f1f7ff; }
  :global(.novel.lynx-vn .arrange-handle) { background: transparent; border-color: #7b9cff70; border-radius: 12px; }
  :global(.novel.lynx-vn .arrange-handle:hover:enabled) { background: #7b9cff0a; border-color: #7b9cff; }
  :global(.novel.lynx-vn .resize-selected .arrange-handle) { border-color: #7b9cff; }
  :global(.novel.lynx-vn .portrait-resize-handle) { border-color: #7b9cff; color: #abc0ff; }
  :global(.novel.lynx-vn button:focus-visible), :global(.novel.lynx-vn input:focus-visible), :global(.novel.lynx-vn textarea:focus-visible), :global(.resume.lynx-vn:focus-visible) { outline: 2px solid #7b9cff; outline-offset: 3px; }
  :global(.novel.lynx-vn .accent), :global(.novel.lynx-vn .send), :global(.novel.lynx-vn button[aria-pressed="true"]), :global(.novel.lynx-vn button[aria-checked="true"]), :global(.novel.lynx-vn .settings-tab[aria-selected="true"]) {
    background: #192743; border-color: #7b9cff; color: #abc0ff;
  }
  :global(.novel.lynx-vn .accent), :global(.novel.lynx-vn .send) { background: linear-gradient(115deg, #4f67ff, #7c2dd8); border-color: #8c85ff; color: #fff; }
  :global(.novel.lynx-vn .accent:hover:enabled), :global(.novel.lynx-vn .send:hover:enabled) { background: #263b61; color: #fff; }
  :global(.novel.lynx-vn .generation-controls button) { border-color: #7b9cff; color: #7b9cff; }
  :global(.novel.lynx-vn .retry-control button) { border-color: #69c4b2; color: #69c4b2; }
  :global(.novel.lynx-vn .vn-settings-panel), :global(.novel.lynx-vn .location-panel), :global(.novel.lynx-vn .auto-panel-content), :global(.novel.lynx-vn .audio-menu), :global(.novel.lynx-vn .action-menu), :global(.novel.lynx-vn .jump-panel) {
    background: #0c1016fa; border-color: #3b414c; border-radius: 6px; box-shadow: 0 12px 32px #0006;
  }
  :global(.novel.lynx-vn .settings-tabs) { border-color: #3b414c; background: #090b0f; border-radius: 6px; }
  :global(.novel.lynx-vn .settings-tab) { background: #151c28; border-color: #3b414c; color: #a7b2c5; border-radius: 4px; box-shadow: none; }
  :global(.novel.lynx-vn .settings-tab:hover) { background: #202e46; color: #f1f7ff; }
  :global(.novel.lynx-vn .profile) { border-color: #3b414c; background: #10151e; border-radius: 6px; }
  :global(.novel.lynx-vn input), :global(.novel.lynx-vn textarea) { background: #090b0f; color: #f7f4fb; border: 1px solid #3b414c; border-radius: 6px; font-family: inherit; }
  :global(.novel.lynx-vn small), :global(.novel.lynx-vn .narration-controls), :global(.novel.lynx-vn .controls span) { color: #a7b2c5; }
  :global(.novel.lynx-vn .stage-caption) { background: #0c1016e8; border-color: #3b414c; border-radius: 6px; font-weight: 600; }
  :global(.novel.lynx-vn .speaking .stage-caption) { background: #192743ed; border-color: #7b9cff; color: #c4d3ff; }
  :global(.novel.lynx-vn .queue-badge) { background: #151c28; border-color: #3b414c; color: #c4d3ff; }
  :global(.novel.lynx-vn .page-counter) { background: transparent; border-color: transparent; color: #a7b2c5; }
  :global(.resume.lynx-vn) { border-color: #7b9cff; color: #7b9cff; }
</style>
