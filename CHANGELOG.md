# Changelog

Written to be readable in both places it gets used: GitHub attaches the section for the tag it is
building as the release body, and the same text can be pasted straight into Discord. That means no
tables and no HTML, since Discord renders neither.

Each version is a `## v<version>` heading. The release workflow matches on that exact form, so keep
it, and keep the newest version at the top.

## v3.2.3

### 🔊 Unleash the Voices

- AI Dungeon's narrator outside VN now has an **Unleash the Voices** button beside **Speech engine**
  under **Settings > Voices & speech**, replacing the Konami shortcut.
- A passphrase prompt includes a small puzzle pointing toward the community invitation. The unlock
  is remembered in this browser, so you only need to solve it once.
- After unlocking, use **Narration outside VN** to show or hide the reading controls. Exiting the
  narrator keeps the unlock, and the heading button can reopen it without asking again.
- Controls appear inside a played story outside VN. Entering VN stops outside narration; the controls
  return after exiting VN if enabled. LynxCatAI keeps its existing narrator toggle without a password.

### 🦊 Narration in the quick-access menu

- Unlocking adds a **Story narration** shortcut to the fox's menu. Toggle the narrator on or off
  without opening settings. Its active state is highlighted, and the unlock stays remembered.
- Both ring and compact layouts make room for the extra shortcut. Before unlocking, the usual
  four actions remain. Turning Quick Actions off still hides the whole quick-access menu.
- Hover over or right-click the fox to open its shortcuts. On touch screens, hold the fox still
  to open the menu. A normal click or tap opens the editor; dragging still moves the fox.

### 📱 Smaller screens and keyboard fixes

- The editor's top tabs fit narrow screens without shifting the settings sideways. The passphrase
  dialog fits smaller screens and supports Enter, Escape, and keyboard focus.
- Sets and Stamp menus stay within narrow windows and clear of the shortcuts that open them.
- Space and Enter can operate the narration shortcut during VN without advancing the story page.

## v3.2.2

### 🎭 Move and resize VN portraits

- Click **Arrange** in VN on AI Dungeon or LynxCatAI, then drag portraits freely left, right,
  up, or down without snapping to fixed positions. Click **Done** to return to reading.
- Pull the small **↕** handle in a portrait's upper-right corner up to enlarge it or down to
  shrink it. The image keeps its proportions and stays anchored at the bottom while resizing.
- Manual positions and sizes stay the same as other characters enter or leave. Portraits without
  manual changes continue to use automatic fitting. Pictures stay within the scene's edges when
  the window changes size.
- The selected portrait comes forward while editing so overlapping pictures remain reachable.
  Small resize and reset buttons stay separate, even on tiny portraits.

### 💾 Saved layouts and quick resets

- Changes preview while dragging and save when you release the mouse. **Escape** cancels the
  current drag without saving it.
- Positions and sizes are saved locally per adventure and card set, including across refreshes
  and reopening VN.
- Use **↺** on a portrait to restore its automatic position and size, or the reset button below
  **Done** to reset the whole layout.

### ⌨️ Keyboard controls and Auto

- Focus a portrait and use the arrow keys to move it. Focus its resize handle and use Up / Down
  to change its size. Hold **Shift** for larger steps.
- **Auto** pauses while Arrange is open so the story does not advance while you edit the scene.

## v3.2.1

### 🖼️ VN portraits that fit the scene

- Portraits automatically fit the available scene space, keeping their original proportions from
  small laptop screens to 4K displays. Larger casts use smaller portraits with limited overlap.
- Removed the four-character limit. Scenes can now show five or more present characters without
  silently dropping anyone from the cast.
- Portraits share a stable baseline and blend into the reading panel. Changing the text length or
  using **Hide / Show** no longer resizes or moves them. Small portraits are raised above the
  darkest part of the reading shade.
- Picture switches ignore late image loads, keeping the previous picture from changing the
  current portrait's proportions.

### 📖 More room on laptop screens

- Story text uses the available width on compact screens, including **1280 × 800** and
  **1280 × 950**, so short passages do not create a tall reading panel that covers character faces.
- Longer passages scroll inside the shorter panel on compact screens, leaving more of the
  scene visible and keeping navigation usable.

### 🔧 Dependency updates

- Updated DOMPurify to **3.4.17**, Undici to **8.12.3**, Vite to **8.3.5**, and Vitest to **5.0.5**,
  along with related dependencies.
- Clean project installs now allow the protobufjs setup step.

## v3.2.0

### 🎭 Character picture switching

- Click a character's name in VN to choose between their saved pictures when more than one is
  available. **Lock this picture** keeps your choice, or use **Use default & automatic switching**
  to let narration choose again. Choices and locks are saved per adventure and card set.
- Give character pictures names and optional comma-separated **Matching phrases**, such as
  `red uniform` or `wearing armor`. A character's name or alias and the phrase must appear together
  in narration to switch their picture automatically.
- Quoted dialogue does not change pictures. Unclear character references or conflicting picture
  rules leave the current picture alone. An unlocked manual choice can change after a matching
  phrase appears in later narration.
- Normal story mode follows matching phrases too. Hover portraits, focused character pictures,
  and linked inline icons follow the currently triggered picture.

### 🖼️ Easier picture settings and matching icons

- Character graphics have larger previews. Click a preview to edit its name and matching phrases.
- Click an icon to choose which graphic it belongs to, or select **Any graphic** to keep it
  available for every picture. A matching icon takes priority; otherwise an unrestricted icon
  or the graphic itself is used.
- Adding an icon or character graphic opens its settings, scrolls them into view, and focuses
  the name field or graphic selector so you can finish setting it up right away.
- Small trash buttons in the upper-right corner remove pictures separately from opening their
  settings. Names and matching phrases stay with the remaining pictures when images are reordered
  or removed.

### 🐈 Optional LynxCatAI narration

- The normal-story narrator now has a **Hide** button. You can also turn **Narration outside VN**
  off or back on under **Settings > Voices & speech**. Your preference is saved.
- Hiding the narrator stops playback and clears its queued narration. It remains available only
  inside a played story and stops when you leave the story or enter VN.

### 🩹 LynxCatAI page compatibility

- Fixed carousel arrows, including **Lynxcat Picks** and **View all**, pointing the same way while
  the extension was active. Extension styles no longer interfere with LynxCatAI's page controls.
- Story decorations attach only inside `/plays/` and clean up when you leave. The floating button
  and editor remain available elsewhere on the site, including navigation without a page refresh.

## v3.1.0

### 🐈 LynxCatAI support

- Use Visual Novel Mode, character focus, story highlighting, and local narration on LynxCatAI.
- VN can use LynxCatAI's character and location cards directly, without importing a card set.
  Your extension pictures take priority; website pictures fill in when no local picture is selected.
- Import and sync LynxCatAI card names, types, triggers, gender, and website image links while
  keeping your local media. AI Dungeon and LynxCatAI story links are stored separately.
- LynxCatAI gets its own VN styling, with dark panels, blue-purple accents, and matching typography.
- The normal-story narrator is available without the hidden shortcut on LynxCatAI, only inside
  a played story. It stops when you leave the story or enter VN.
- VN uses LynxCatAI's native turn box, Continue, and Retry. AI Dungeon's retry history and
  retry-with-instructions controls are not shown on LynxCatAI.
- Fixed TTS initialization on LynxCatAI, including the optional accelerated engine.

### 📝 VN instructions in the story's writing settings

- **Track Speakers** now adds its formatting instructions to AI Dungeon's **Author's Note**,
  creating the component when needed, instead of creating a VN Mode story card.
- On LynxCatAI, the instructions go into **AI Writing Style** for the played story.
- Instructions live in a marked block. Your own notes are preserved; turning Track Speakers off,
  exiting VN, or loading a fresh page removes the managed block. Right-click minimization keeps
  the VN session active.
- Recognized legacy VN Mode cards are deactivated. Existing unrelated cards are left alone.
- Open edits and full writing-style fields are protected from being overwritten or truncated.
  Changes to the AI's dialogue formatting may still take 2 or 3 turns to appear.

### 🔊 Dialogue voices and clearer settings

- Story cards have a **Gender** choice: Male, Female, or None. With Track Speakers enabled,
  VN uses the selected male or female dialogue voice; None uses the narrator.
- Choose from **M1-M4** and **F1-F4** for dialogue. Narration uses **Male (M5)** or **Female (F5)**.
- Set speed and pitch separately for each voice.
- VN settings have two clear tabs: **Narration & Voices**, opened by default, and **TTS Engine**.
- Redesigned the main settings, Story cards, and Card sync screens with more room, clearer
  sections, and everyday explanations. The editor opens at the larger size from the start.
- Moved card search and filters into the header, leaving more room for the cards. Improved
  input styling, tab visibility, and the card-set dropdown's fit within its sidebar.

### 🎭 Scene and dialogue fixes

- A speaker stays identified when dialogue resumes after their own action in the same paragraph,
  such as `Serastra: "Help?" Serastra laughs. "You want to help?"`. The action stays narration.
- Automatic location tracking looks up mentioned names and triggers against **Location** cards,
  including mentions in dialogue. It keeps the last matched location until another is mentioned.
  Character and Other cards do not change the background; manual location selection remains available.

## v3.0.1

### 🎬 VN reading and scene controls

- **Auto** advances through the story with a pause based on word count and waits for active
  narration to finish. Hover over Auto to enable **Auto Continue**, which requests another
  AI response at the end of the loaded story and uses your selected AI model and credits.
- **Hide** hides the reading panel for an unobstructed scene; **Show** brings it back.
- Top controls fade when idle and become fully visible on hover or keyboard focus.
- Location choices are saved per adventure across refreshes and reopening VN, including
  **Automatic** and **No background**. Missing location cards fall back to Automatic.
- Portrait spacing scales with large displays, preventing crowded characters at 4K.

### 💬 More natural dialogue and consistent characters

- With **Track Speakers** enabled, dialogue such as `"Careful," you whisper.` now identifies
  the speaker too, applying the same glow, foreground placement, and listener dimming as
  named dialogue. Explicit speech attributions before or after a quote are supported.
- Characters remain present through connected dialogue and narration instead of disappearing
  between speakers. Names mentioned only inside a quote still do not introduce absent characters.
- Titles such as **Dr.**, **Mr.**, and **Mrs.** stay with character names instead of creating
  premature sentence breaks. Separate speakers' dialogue is no longer joined by attribution matching.

### 🔊 A hidden narration extra

- Added an optional discoverable narrator for the normal story view, with autoplay for new
  passages and always-visible Play/Pause, Stop, and Exit controls.
- Its settings include ten named voices, Male/Female 1-5. The hidden narrator remembers its
  own voice choice; VN keeps its familiar Male/Female options.
- Entering VN exits the hidden narrator. The updated Firefox TTS Helper supports all ten voices;
  install the updated helper to use the additional voices with Firefox acceleration.

### 🩹 AI Dungeon action compatibility

- Fixed duplicated action text such as `Action You say ... You say ...` caused by AI Dungeon's
  new hidden accessibility labels, confirmed on Alpha. These labels are now excluded from
  rendered story text and VN narration. Actions were not being submitted twice.
- Restored latest-response detection for the updated markup and kept hidden labels from
  affecting text styling. Regression checks cover **Say**, **Do**, **Story**, and **Guide**.

### 🎭 Clearer VN settings and speaker controls

- Renamed **Story-card instructions** to **Track Speakers**. Its help now explains that changes
  to the AI's writing may take **2 or 3 turns** to take effect.
- Turning **Track Speakers** off immediately disables speaker highlighting, foreground emphasis,
  and character dimming, even when existing dialogue still contains speaker labels.
- Simplified VN settings help and narration status messages. Accelerated TTS help now explains
  the Firefox-only Windows helper and extra-tab requirements without misleading Chrome users.

## v3.0.0

### 🎭 Visual Novel Mode

Read your adventure with character portraits, location backgrounds, and a dialogue overlay.
The floating **VN** quick action enters the reader directly. The heading shows the scenario
and adventure names when available.

- Characters use your extension cards and their aliases. Structured dialogue such as
  `Sage: "Hello"` brings the speaker in front and dims the other portraits. Names mentioned
  only inside dialogue do not introduce absent characters. Player aliases such as `you`
  also identify the speaker; narration without an identified speaker dims the cast.
- Portraits overlap instead of clipping at each other's edges. Character outlines, shadows,
  and background blur improve separation. **Blur** and **Glow** can be disabled in VN Settings.
- Location cards supply backgrounds. Automatic tracking follows scene changes, with a manual
  override in the expanding **Location** control at the top right.
- **Back**, **Next**, and Space move through the story. Click the page counter to jump to a
  loaded page. Reading positions are saved per adventure; the separate Last Passage control
  has been removed.
- **Exit VN** leaves the mode. Right-click it to temporarily view the normal story, then use
  **Return to VN** to resume. There is no separate minimize button in the header.
- Audio and action panels fade out until hovered, with small hints showing where to find them.
  Narration settings are in the top **Settings** button, keeping the audio panel compact.
- The action panel supports AI Dungeon's **Do**, **Say**, **Story**, and **Guide** modes, with
  Story Card `@mentions`. Drafts are shared with the game and preserved during generation.
- **Retry**, its instruction pen, and the response-history count form one control. Retry with
  changes sends your instruction through AI Dungeon; selecting an older response resets the
  reader and narration queue to that response.
- Optional **Story-card instructions** creates or updates a `VN Mode` card of type `Settings`,
  requesting named, structured dialogue for every manner of speech and separate narration.
  Its trigger is `.` while active and `vnoff` after exit or a fresh page load. Turn this option
  off for a lighter mode without adding instructions; existing managed cards are deactivated.
- Manual **Assign Character** and its card-editing controls have been removed from VN.

### 🔊 Local narration and optional acceleration

Supertonic generates English narration on your computer. Story text is not sent to a remote
speech service. Model downloads go through the extension's background helper and are cached.

- Choose **Male** or **Female**, **5-10 generation steps**, and pitch from **-3 to +3 semitones**
  in **0.5** increments. Pitch changes preserve reading speed. **That's how it sounds like**
  generates a short preview using your settings.
- **Enable TTS** distinguishes Off, On with models needed, and On fully available.
  **Initialize TTS** downloads and loads the voices; cached models are reused.
- A configurable queue prepares **1-20 upcoming lines**, with **3** ahead by default.
  The **X/Y upcoming lines ready** badge shows progress. Text waits for its audio, with
  **Read now** available to skip buffering. **Read line** replays or retries narration;
  **Mute** silences playback while the queue continues preparing.
- Dialogue labels and the native `You say` prefix are omitted from spoken audio. Em and en
  dashes become pauses, and dialogue stays with its attribution for more natural delivery.
- Optional **Accelerated TTS** offers **2, 4, or 6 threads**, defaulting to **2**. Standard
  single-thread narration remains available without additional setup.
- Chrome acceleration uses a bundled offscreen engine. Firefox acceleration uses the optional
  **Windows x64 TTS Helper** and a separate engine tab, grouped with the story when supported.
  Firefox starts the helper automatically and stops it after the last reader disconnects.
- Download the helper from **Firefox setup** in either VN or extension settings. Its Windows
  setup wizard needs no administrator rights, Node, or separate .NET installation. Uninstall
  through Windows **Installed apps**. Both stable and beta extension IDs are supported.
- Diagnostics now include TTS readiness, engine, effective threads, isolation, and queue state.

### 🦊 Simpler floating controls

- Four quick actions: **Sets**, **Stamp**, **VN**, and **Hide**. Redundant AID Sync and Settings
  shortcuts have been removed; the main fox button still opens the editor.
- Choose the ring layout or a compact corner layout. Hovering the fox shows a clickable border.
- Hiding the button lasts for the session; refresh to bring it back. The toggle shortcut also
  works inside VN. The persistent **Show Floating Button** setting has been removed.

### 🩹 Story text and navigation fixes

- Continue and Do/Say/Story submissions keep the reading position until new text arrives.
  VN includes player actions and resumes even when AI Dungeon replaces or unloads older text.
- Opening Actions no longer replays unchanged narration. Drafts survive native-control remounts.
- Quoted dialogue stays with its speech attribution, including questions and exclamations.
  Long sentences are no longer cut at an arbitrary word limit.
- Highlighting operates on visible text nodes, preserving inline formatting and accessibility
  attributes. Character names such as Aria, Span, and Mark no longer mangle HTML.

### ✨ Story Card names at your fingertips

Type `@` in the action textbox to search the current adventure's Story Card names. Click a
suggestion, or use the arrow keys and Enter or Tab, to insert the full name without sending your
action. The suggestions use Story Cards detected directly from AI Dungeon, so no import is needed.

The new **Story Card Autocomplete** dropdown under **Settings > Extension** lets you turn the
feature on or off and choose which types appear: Character, Class, Race, Location, Faction and
Custom. All types are enabled by default, and user-defined types are included under Custom.

### 🔄 Updates for GitHub card sets

Sets imported from GitHub now remember their source and installed version. Opening the editor
or a set picker checks for updates, with a short cooldown between automatic checks. You can also
use **Check for updates now** in the editor's adventure picker.

An **Update available** badge appears beside the set in both the editor picker and the floating
**Sets** menu. Review the update and choose how to install it:

- **Merge** adds new cards and keeps your existing cards and local edits.
- **Overwrite** replaces the entire card collection, including local additions and edits.

Both options preserve the set's name and adventure/scenario bindings. Updates are only installed
when you choose to apply them. Tracking is available for GitHub imports with a saved source;
local file imports are not checked.

Version checks support both whole numbers and dotted versions such as `9.2.1`. Successive updates
are detected reliably, and the version reviewed and the file downloaded stay consistent.

### 📦 Choose a version when exporting

Exporting a card set now offers a version dialog. Keep the current version, accept the suggested
bump, or enter a higher version yourself. The suggestion increments the last component, such as
`1` to `2` or `9.2.1` to `9.2.2`.

The chosen version is written to the top-level `version` field at the beginning of the exported
JSON and remembered for your next export.

### 🩹 Re-add deleted Trinetra images

Deleting an image makes it selectable again in the Trinetra picker immediately, even while the
picker stays open. Images still in your library remain disabled to prevent duplicates.

### 🔒 Security and permissions

- Updated DOMPurify to **3.4.16**, devalue to **5.9.4**, PostCSS to **8.5.28**, and nanoid to
  **3.3.19** to resolve the reported dependency vulnerabilities.
- Firefox adds **nativeMessaging** for the optional local TTS helper and **tabGroups** to keep
  engine tabs with their stories. Chrome adds **offscreen** for its accelerated engine.
- Model-host access supports the initial voice downloads. Speech generation remains local.

### 🛠️ Build and repository cleanup

- Added `npm run build:firefox:beta` with a separate beta name and Firefox extension ID.
- Added `npm run build:tts-helper` for the Windows installer. Compiler discovery supports
  portable Inno Setup and standard installations.
- Removed the obsolete script installers, benchmark tools, and prototype server. The active
  engine now lives with the native helper. Native build intermediates stay under `.output`
  so switching branches does not leave generated files in the source directories.

## v2.3.2

### 🩹 Player actions keep their text size

Fixed player actions appearing much smaller than the surrounding story when AI Dungeon applies
text styling inside nested elements. The extension now preserves the original font size, font
family, line spacing and letter spacing when rendering these actions.

🔓 No new permissions.

## v2.3.0

### 🧭 The floating button grows a ring

Hover the floating button and four quick actions appear around it. Two of them work right there,
without opening the editor:

- **Sets**: switch the active card set, start a new one, restore one from a file, or jump to the
  AI Dungeon import.
- **Stamp**: bind the set to the story you are playing, by scenario or by adventure, or unbind it.

**AID Sync** and **Settings** open the editor on that tab, and the button itself opens the editor
where you last left it, so nothing on the ring repeats what the button does. Hovering a ring button
opens its second level; clicking pins it open until you click elsewhere or press Escape.

The ring uses whatever room the button has: the full cross in the open, a half ring against an
edge, a quarter in a corner. The order of the actions never changes, only how much of the circle
they use. This came from feedback in the AI Dungeon Discord, sketch included. Thank you.

### 🗑️ The Editor entry in AI Dungeon's menu is gone

It was cloned into AI Dungeon's own menu (the flame, top left), which meant it broke whenever that
menu changed. The floating button, its ring and the keyboard shortcut cover everything it did. The
Diagnostics report no longer mentions it and instead shows the button, ring and toggle shortcut
state.

## v2.2.0

### 🎯 Stamp once per scenario, not once per adventure

A card set can now follow the **scenario** an adventure was started from. Stamp it once and it
loads for every adventure you start or duplicate from that scenario, so restarting a story no longer
means picking the set and stamping it again. Sets you import from AI Dungeon get this link
automatically. The old per-adventure stamp is still there as **This adventure only**, and it wins
over the scenario link, so one adventure of a scenario can carry its own set. Importing into a
duplicate of an adventure you already imported now recognises it and merges instead of creating a
second set.

The scenario link only works when AI Dungeon's own adventure data names its scenario. If it does
not, the Stamp Scenario button explains that, and the per-adventure stamp still works.

### 🧭 Shortcuts on the floating button

Hover the floating button and three shortcuts slide out: **Story Cards**, **AID Sync** and
**Settings**. Each opens the editor straight on that tab, so bringing cards in from AI Dungeon is one
click. The shortcuts open toward whichever side has room, stay hidden while you drag the button, and
can be turned off under **Settings → Floating Button → Quick Actions**.

The button itself now wears the extension's icon, and its size is a slider (24 to 128 px) in the
same settings section. A **Toggle Shortcut** there, Ctrl+Shift+F by default, shows or hides the
button mid-story. It is recorded inside the extension, not in the browser's shortcut settings, so
click the field and press whatever combination you like.

### 🙏 Credit

The editor footer now names Claudia, whose Dungeon Extension v2 this project continues, and links
her repository. The source always did; the installed copy should too.

Both ideas came from feedback in the AI Dungeon Discord. Thank you.

### 🩺 Diagnostics

The report now says whether a set is linked by adventure or by scenario, and whether AI Dungeon's
response carried a scenario id at all.

### 🩹 Fix: player actions with markdown no longer come out garbled

AI Dungeon started labelling each player action for screen readers with a copy of the action's
text. The extension let that label through and its markdown pass ran over it, so an action like
`*I step back* ...` showed up twice with a stray `aria-level="3">` in the middle. Accessibility
attributes are now stripped before any formatting happens.

## v2.1.0

### 🔓 No new permissions

This update asks for nothing 2.0.0 did not already have, so it installs without a prompt. The
openrouter.ai and civitai.com permissions stay: Firefox needs them for image generation to reach
those services at all, even though Chrome does not.

### 🔁 Importing again keeps your cards current

Import used to skip any card it had already brought over, so once imported, a set never followed AI
Dungeon again. Cards you already have are now **updated in place**, matched by AI Dungeon's own id or
by name, and only the parts AI Dungeon owns are touched: name, type and triggers. Your icons,
portraits, audio and colours stay exactly as you set them. The Import tab reports what was new and
what was updated.

### ⚡ Faster editing with big card sets

Every edit used to rewrite every adventure you have. Each adventure is now stored on its own, so a
change costs one adventure, not all of them. Existing data moves over automatically the first time
this version loads; there is nothing to do.

### 🗜️ Images are compressed as you add them

New uploads are shrunk on the way in, at the icon or portrait size for the slot you add them to, so a
full-resolution photo never lands in storage. On by default, with a switch under **Image
Compression** for anyone who wants originals kept. The cleanup pass is still there for images added
before this.

### 💾 Back up everything in one file

A **Back up first** button next to Compress downloads every adventure as one file, and Import on the
Adventure tab restores it, keeping ids so links survive.

### ⌨️ Keyboard shortcut

**Ctrl+Shift+L** opens the editor. Rebindable in your browser's extension shortcut settings.

### 🖼️ Trinetra: key in Settings, picker remembers your folder

The API key now lives under **Settings › Extension › Trinetra**, entered once, with a Check key
button that confirms the account. The image picker no longer asks for it. And the picker reopens in
whichever folder you were last in, with a clickable path back to the root, so editing several cards
from the same folder no longer means clicking down the same path each time.

### 🔧 Under the hood

- Two of the four "unsafe innerHTML" warnings AMO showed are gone; the remaining two are library
  internals that cannot go.
- Build tooling updated (WXT 0.21), with the stricter type checks it brings applied throughout.
- The core logic (trigger matching, compression decisions, model resolution, storage) now has
  automated tests.

## v2.0.0

### ⚠️ This update asks for new permissions

Your browser will ask you to approve access to **openrouter.ai** and **civitai.com** before the update
finishes, and Chrome will pause the extension until you do. That is expected.

Those two are image generation services, and the extension only ever contacts the one you pick, only
after you paste in your own API key. If you never turn image generation on, nothing is ever sent to
either of them. Everything the extension already did is unchanged and still works offline.

### 🎨 New: generate card images from a prompt

Add your own **OpenRouter** or **Civitai** key and a **Generate** option appears wherever you add an
icon or a portrait. Describe what you want, and the finished image goes straight onto the card.

- Generations are billed to **your own account**, in dollars on OpenRouter or Buzz on Civitai. Cost is
  shown after each one.
- Choose where the result is kept: uploaded to **Trinetra** so the card stores only a link, or
  compressed and stored in the card itself.
- OpenRouter offers every image model it currently has, cheapest first. Civitai takes a model link and
  looks the rest up for you, including the sampler, steps and CFG the model's own samples were made
  with.
- Models that cannot generate through Civitai's API, Anima checkpoints among them, are refused up
  front rather than charged for and then failed.

### 🗜️ New: shrink images you have already added

**Settings → Extension → Image Compression** finds every image stored inside a card, tells you what
they cost, and re-encodes them. Images added as links are untouched, and anything already small enough
is left alone, so running it twice does nothing the second time.

Worth checking if the editor feels slow: an adventure with a few full-resolution photos pasted in can
reach hundreds of megabytes, and all of it is loaded on every AI Dungeon tab.

### 🗂️ Reorganised

- **Settings** is now two tabs: **Extension** for the extension's own behaviour, **Story Cards** for
  everything that changes what you see while playing.
- The **Adventure** tab groups cards by type into collapsible sections, with a search across names and
  trigger words and filters per type. Groups start closed, so a large set opens as a short overview.

### 🔧 Fixes

- Tooltips no longer open on top of the setting they describe, which had made some fields impossible
  to use.
- Card tilt and shine are now adjustable, and can be turned off.

## v1.4.0

### 🔧 Fixed: story cards were no longer being detected

AI Dungeon changed how it loads story cards, and the extension was still looking in the old place. It
quietly found nothing, which is why some people saw **"No story cards detected"** while others were
completely fine: it depended on whether you had imported your cards before the change. With no cards
imported there is nothing to highlight, so those setups also had no icons and no portraits at all.

It now finds story cards wherever AI Dungeon puts them, rather than at one fixed location, so the
next time something moves this should keep working.

- If you were stuck on "No story cards detected", open your story cards in AI Dungeon once, or reload
  the adventure, and they will appear ready to import.
- Imported adventures are named after your story again, instead of all being called **Imported
  Adventure**.

### 🗂️ New: the Adventure tab is grouped, searchable and filterable

A large card set used to be one long scrolling grid. It is now grouped by card type, the same way AI
Dungeon groups its own story cards.

- **Collapsible groups** per type, showing its icon and how many cards it holds. They start closed, so
  a big set opens as a short overview instead of a wall of cards.
- **Search** across both card names and trigger words, since the trigger is often what you remember
  when the name escapes you. Searching opens every group so nothing hides inside a closed one.
- **Type filters** with counts. Select none and everything shows.
- **Expand all / Collapse all** next to the card count.

### 🩺 New: Diagnostics, for when something looks broken

**Settings > Support > Diagnostics** checks everything the extension depends on and copies a short
report you can paste into a support thread:

- whether AI Dungeon's page still looks the way the extension expects, and which part changed if not,
- whether your card images can actually be loaded,
- whether any of your own settings are quietly hiding icons or portraits,
- and a plain-language conclusion, so you do not have to interpret the numbers.

It reports counts only. No card names, no story text, no image links, no keys, so it is safe to paste
in public.
