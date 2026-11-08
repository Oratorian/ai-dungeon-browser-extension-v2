<script lang="ts">
  import { Tab } from "@/shared/types";
  import { Label } from "bits-ui";
  import { fly, slide } from "svelte/transition";

  type TabButton = {
    icon: string;
    label: string;
    tab: Tab;
  };

  const tabBtns: TabButton[] = [
    {
      icon: "style",
      label: "Story cards",
      tab: Tab.Adventure,
    },
    {
      icon: "sync",
      label: "Card sync",
      tab: Tab.Import,
    },
    {
      icon: "settings",
      label: "Settings",
      tab: Tab.Settings,
    },
  ];
</script>

<div class="flex w-full h-15 shrink-0 border-b border-theme-neutral-100">
  {#each tabBtns as btn}
    {@const isActive = extensionState.editorTab === btn.tab}
    <button
      onclick={() => {
        extensionState.editorTab = btn.tab;
      }}
      class="editor-tab btn-tab flex-1 {isActive
        ? 'border-pretty-theme hover:bg-theme-neutral-100'
        : 'hover:border-theme-neutral-200 hover:bg-theme-neutral-100'}"
    >
      <span class="font-symbol text-xl text-theme-neutral-800">{btn.icon}</span>
        <span
          in:fly={{ duration: 200, y: 8 }}
          class="tab-label font-bold {isActive ? 'text-shadow-theme-neutral-900' : 'text-theme-neutral-800 '}"
        >
          {btn.label}
        </span>
    </button>
  {/each}
  <button
    onclick={() => {
      extensionState.isEditorOpen = false;
    }}
    class="editor-close btn-tab aspect-square hover:bg-pretty-red"
  >
    <span class="font-symbol text-xl">close</span>
  </button>
</div>

<style>
  .editor-tab { min-width:0; }
  @media(max-width:520px) {
    .editor-tab { gap:6px; padding:0 8px; font-size:12px; }
    .editor-tab .font-symbol { display:none; }
    .tab-label { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .editor-close { flex:0 0 40px; padding:0; aspect-ratio:auto; }
  }
</style>
