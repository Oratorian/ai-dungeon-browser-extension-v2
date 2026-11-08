<script lang="ts">
  import { Dialog } from "bits-ui";
  import { tick } from "svelte";
  import { settings } from "@/storage";
  import { playedAdventureId } from "@/aid/adventure";
  import { extensionState } from "@/shared/state.svelte";
  import { isStoryNarrationPassword } from "@/shared/story_narration";

  let promptOpen = $state(false);
  let passphrase = $state("");
  let error = $state("");
  let feedback = $state("");
  let input: HTMLInputElement | undefined = $state();
  let trigger: HTMLButtonElement | undefined = $state();

  function changeOpen(value: boolean) {
    promptOpen = value; passphrase = ""; error = "";
  }
  function openNarrator() {
    $settings.storyNarrationEnabled = true;
    if (!$settings.visualNovelMode && $playedAdventureId) {
      extensionState.storyNarrationRequest++;
      extensionState.isEditorOpen = false;
    } else {
      feedback = $settings.visualNovelMode
        ? "The voices are yours. Exit VN to use the story narrator."
        : "The voices are yours. Open a story to find the narrator at the bottom left.";
    }
  }
  function unleash() {
    feedback = "";
    if ($settings.storyNarrationUnlocked === true) openNarrator();
    else changeOpen(true);
  }
  function submit() {
    if (!isStoryNarrationPassword(passphrase)) {
      error = passphrase.trim() ? "That key doesn't fit. Look closely at the invitation and its capitals." : "The gate still needs a key.";
      input?.focus(); input?.select();
      return;
    }
    passphrase = ""; error = ""; promptOpen = false;
    $settings.storyNarrationUnlocked = true;
    openNarrator();
  }
</script>

<button class="unleash-button" bind:this={trigger} onclick={unleash}
  title={$settings.storyNarrationUnlocked ? "Open the narrator outside VN." : "Some stories have voices waiting to be found."}>
  <span aria-hidden="true" class="font-symbol">record_voice_over</span>Unleash the Voices
</button>
{#if feedback}<p role="status" class="unlock-feedback text-theme-neutral-800">{feedback}</p>{/if}

<Dialog.Root open={promptOpen} onOpenChange={changeOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="narration-unlock-overlay" />
    <Dialog.Content class="narration-unlock-dialog bg-theme-neutral-100 text-theme-neutral-900"
      onOpenAutoFocus={event => { event.preventDefault(); void tick().then(() => input?.focus()); }}
      onCloseAutoFocus={event => { event.preventDefault(); if (extensionState.isEditorOpen && trigger?.isConnected) trigger.focus({ preventScroll: true }); }}>
      <Dialog.Title class="text-xl font-bold">Unleash the Voices</Dialog.Title>
      <Dialog.Description class="unlock-hint text-theme-neutral-800">
        Beyond the dungeon, the fox gathers kindred voices in Mahesvara's Toolshed on Discord.
        Its invitation carries the key: bring only the runes after the final slash, with every capital untouched.
      </Dialog.Description>
      <a class="gathering-link text-pretty-theme" href="https://discord.gg/RWUpxq9xsA" target="_blank" rel="noopener noreferrer">Seek the gathering ↗</a>
      <form onsubmit={event => { event.preventDefault(); submit(); }}>
        <label for="story-narration-passphrase">Passphrase</label>
        <input id="story-narration-passphrase" aria-label="Passphrase" bind:this={input} type="password" bind:value={passphrase}
          autocomplete="off" autocapitalize="none" spellcheck={false} aria-invalid={!!error}
          aria-describedby={error ? "story-narration-password-error" : undefined} oninput={() => error = ""} />
        {#if error}<p id="story-narration-password-error" role="alert" class="unlock-error text-pretty-red">{error}</p>{/if}
        <div class="unlock-actions">
          <button type="button" onclick={() => changeOpen(false)}>Cancel</button>
          <button type="submit" class="unlock-submit">Unleash</button>
        </div>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  .unleash-button { display:flex; align-items:center; justify-content:center; gap:8px; padding:8px 12px; min-height:44px; border:1px solid #f8ae2c80; border-radius:10px; background:#f8ae2c15; color:#f8ae2c; font-size:13px; font-weight:600; cursor:pointer; }
  .unleash-button:hover { background:#f8ae2c25; }
  .unleash-button .font-symbol { font-size:20px; }
  .unlock-feedback { max-width:260px; margin-top:8px; font-size:12px; line-height:1.5; }
  :global(.narration-unlock-overlay) { position:fixed; inset:0; z-index:50; background:#0009; pointer-events:auto; }
  :global(.narration-unlock-dialog) { position:fixed; top:50%; left:50%; transform:translate(-50%,-50%); z-index:51; box-sizing:border-box; width:min(460px,calc(100vw - 32px)); max-height:calc(100dvh - 32px); overflow:auto; padding:24px; border:1px solid #63717c; border-radius:16px; box-shadow:0 16px 60px #0008; pointer-events:auto; }
  :global(.narration-unlock-dialog .unlock-hint) { margin:14px 0 10px; font-size:14px; line-height:1.65; }
  .gathering-link { display:inline-block; font-size:13px; text-decoration:underline; text-underline-offset:3px; }
  form { margin-top:20px; }
  label { display:block; margin-bottom:8px; font-size:14px; font-weight:600; }
  input { width:100%; box-sizing:border-box; min-height:46px; padding:10px 12px; border:1px solid #73838e; border-radius:8px; background:#0c131a; color:#f1f5f9; font:inherit; }
  input[aria-invalid="true"] { border-color:#ec7979; }
  .unlock-error { margin-top:8px; font-size:13px; line-height:1.5; }
  .unlock-actions { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px; margin-top:20px; }
  .unlock-actions button { min-height:44px; padding:8px 16px; border:1px solid #73838e; border-radius:8px; background:#283640; color:#eee8de; font:inherit; cursor:pointer; }
  .unlock-actions .unlock-submit { border-color:#f8ae2c; background:#f8ae2c; color:#181c21; font-weight:600; }
  button:focus-visible, input:focus-visible, a:focus-visible { outline:2px solid #f8ae2c; outline-offset:3px; }
  @media(max-width:480px) { :global(.narration-unlock-dialog) { padding:20px; } }
</style>
