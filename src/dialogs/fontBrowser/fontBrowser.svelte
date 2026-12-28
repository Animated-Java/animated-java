<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts" module>
	import {
		drawGlyph,
		getFontVersion,
		listFontIds,
		MinecraftFont,
		type CachedChar,
	} from '../../systems/minecraft/fontManager'

	const MIN_ZOOM = 1
	const MAX_ZOOM = 8
	const DEFAULT_ZOOM = 3
	const DETAIL_ZOOM = 4
	/** Inner size (px) of the detail preview box. */
	const DETAIL_ROOM = 56
	/** Largest native glyph size (px) a cell is sized for; bigger glyphs shrink to fit. */
	const CELL_GLYPH_SIZE = 16
	/** Cell padding plus border, both sides. */
	const CELL_PADDING = 8
	const CELL_GAP = 2
	/** Rows rendered beyond the visible ones, so fast scrolling doesn't flash empty. */
	const OVERSCAN_ROWS = 3

	/** `\uXXXX`, as a surrogate pair above U+FFFF (what Minecraft's JSON expects). */
	function toUnicodeEscape(char: string) {
		return Array.from(
			{ length: char.length },
			(_, i) => '\\u' + char.charCodeAt(i).toString(16).padStart(4, '0')
		).join('')
	}

	const formatCodePoint = (char: string) =>
		'U+' + char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')

	/** Reads a search as a code point: `U+E000`, `\\ue000`, `0xE000`, a bare hex number, or the character itself. */
	function parseQuery(query: string): number | undefined {
		query = query.trim()
		const prefixed = /^(?:u\+|\\u|0x)([0-9a-f]{1,6})$/i.exec(query)
		if (prefixed) return parseInt(prefixed[1], 16)
		if ([...query].length === 1) return query.codePointAt(0)
		if (/^[0-9a-f]{2,6}$/i.test(query)) return parseInt(query, 16)
	}

	interface GlyphParams {
		cached: CachedChar
		zoom: number
		/** Square space (px) the glyph has to fit in. */
		room: number
	}

	/** Mounts the glyph's pixels at the largest whole-number zoom (up to `zoom`) that fits `room`, so pixels stay square. */
	function glyph(node: HTMLElement, params: GlyphParams) {
		let canvas: HTMLCanvasElement | undefined

		function mount({ cached, zoom, room }: GlyphParams) {
			canvas?.remove()
			canvas = drawGlyph(cached)
			if (!canvas) return
			const fit = Math.floor(room / Math.max(canvas.width, canvas.height))
			const fitted = Math.max(1, Math.min(zoom, fit))
			canvas.style.width = canvas.width * fitted + 'px'
			canvas.style.height = canvas.height * fitted + 'px'
			node.append(canvas)
		}

		mount(params)
		return { update: mount, destroy: () => canvas?.remove() }
	}
</script>

<script lang="ts">
	import { onDownloadProgress } from '../../systems/minecraft/assetManager'
	import { createScopedTranslator } from '../../util/lang'

	const localize = createScopedTranslator('dialog.font_browser')

	let fontIds = $state.raw<string[]>([])
	let fontId = $state('minecraft:default')
	let font = $state.raw<MinecraftFont>()
	let chars = $state.raw<string[]>([])
	let loading = $state(true)
	let failed = $state(false)
	let selected = $state<string>()
	let query = $state('')
	let zoom = $state(DEFAULT_ZOOM)
	let scroller = $state<HTMLElement>()
	let viewWidth = $state(0)
	let viewHeight = $state(0)
	let scrollTop = $state(0)
	let downloadPercent = $state<number>()

	const cellSize = $derived(CELL_GLYPH_SIZE * zoom + CELL_PADDING)
	const rowHeight = $derived(cellSize + CELL_GAP)
	const columns = $derived(Math.max(1, Math.floor((viewWidth + CELL_GAP) / rowHeight)))
	const rowCount = $derived(Math.ceil(chars.length / columns))
	const firstRow = $derived(Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN_ROWS))
	const lastRow = $derived(
		Math.min(rowCount, Math.ceil((scrollTop + viewHeight) / rowHeight) + OVERSCAN_ROWS)
	)
	const visibleChars = $derived(chars.slice(firstRow * columns, lastRow * columns))
	const selectedEscape = $derived(selected && toUnicodeEscape(selected))

	$effect(() => onDownloadProgress(percent => (downloadPercent = percent)))

	void listFontIds()
		.then(ids => {
			fontIds = ids
			if (!ids.includes(fontId) && ids.length > 0) fontId = ids[0]
		})
		.catch(error => console.error('Failed to list fonts:', error))

	$effect(() => {
		void loadFont(fontId)
	})

	async function loadFont(id: string) {
		loading = true
		failed = false
		selected = undefined
		query = ''
		scrollTop = 0
		let loaded: MinecraftFont | undefined
		try {
			loaded = await MinecraftFont.getById(id)
		} catch (error) {
			console.error(`Failed to open font ${id}:`, error)
		}
		// A newer selection superseded this one while it loaded.
		if (id !== fontId) return
		font = loaded
		chars = loaded?.getCharacters() ?? []
		failed = !loaded
		loading = false
	}

	function search() {
		const target = parseQuery(query)
		if (target === undefined) return
		let index = chars.findIndex(char => char.codePointAt(0)! >= target)
		if (index === -1) index = chars.length - 1
		if (index === -1) return
		if (scroller) scroller.scrollTop = Math.floor(index / columns) * rowHeight
		selected = chars[index].codePointAt(0) === target ? chars[index] : undefined
	}

	function copy(value: string, message: string) {
		void navigator.clipboard.writeText(value).then(() => Blockbench.showQuickMessage(message))
	}
</script>

<div class="font-browser">
	<div class="toolbar">
		<select bind:value={fontId}>
			{#each fontIds as id (id)}
				<option value={id}>{id}</option>
			{/each}
		</select>
		<input
			type="text"
			class="search"
			placeholder={localize('search')}
			title={localize('search_description')}
			bind:value={query}
			oninput={search}
		/>
	</div>

	{#if downloadPercent !== undefined}
		<div class="download">
			<div class="muted">
				{localize(
					'downloading',
					getFontVersion(),
					String(Math.round(downloadPercent * 100))
				)}
			</div>
			<div class="bar">
				<div class="bar-fill" style:width="{downloadPercent * 100}%"></div>
			</div>
		</div>
	{:else if loading}
		<div class="empty">{localize('loading')}</div>
	{:else if failed}
		<div class="empty">{localize('failed')}</div>
	{:else if chars.length === 0}
		<div class="empty">{localize('empty')}</div>
	{:else}
		<div
			class="scroller"
			bind:this={scroller}
			bind:clientWidth={viewWidth}
			bind:clientHeight={viewHeight}
			onscroll={() => (scrollTop = scroller!.scrollTop)}
		>
			<div class="canvas" style:height="{rowCount * rowHeight}px">
				<div
					class="grid"
					style:top="{firstRow * rowHeight}px"
					style:grid-template-columns="repeat({columns}, {cellSize}px)"
					style:grid-auto-rows="{cellSize}px"
				>
					{#each visibleChars as char (char)}
						<button
							class="cell"
							class:selected={char === selected}
							title={formatCodePoint(char)}
							onclick={() => (selected = char)}
						>
							<span
								class="glyph"
								use:glyph={{
									cached: font!.getChar(char),
									zoom,
									room: CELL_GLYPH_SIZE * zoom,
								}}
							></span>
						</button>
					{/each}
				</div>
			</div>
		</div>
		<div class="footer">
			<span class="muted">{localize('count', String(chars.length), getFontVersion())}</span>
			<div class="spacer"></div>
			<label class="scale">
				<span class="muted">{localize('scale')}</span>
				<input type="range" min={MIN_ZOOM} max={MAX_ZOOM} step="1" bind:value={zoom} />
				<span class="muted scale-value">{zoom}x</span>
			</label>
		</div>
	{/if}

	<div class="detail">
		{#if selected}
			<span class="detail-glyph">
				{#key selected}
					<span
						class="glyph"
						use:glyph={{
							cached: font!.getChar(selected),
							zoom: DETAIL_ZOOM,
							room: DETAIL_ROOM,
						}}
					></span>
				{/key}
			</span>
			<div class="detail-text">
				<div class="mono">{formatCodePoint(selected)}</div>
				<div class="mono muted">{selectedEscape}</div>
			</div>
			<div class="spacer"></div>
			<button onclick={() => copy(selected!, localize('copied_character'))}>
				<i class="material-icons icon">content_copy</i>
				{localize('copy_character')}
			</button>
			<button onclick={() => copy(selectedEscape!, localize('copied_escape'))}>
				<i class="material-icons icon">code</i>
				{localize('copy_escape')}
			</button>
		{:else}
			<span class="muted">{localize('select_hint')}</span>
		{/if}
	</div>
</div>

<style>
	.font-browser {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.toolbar {
		display: flex;
		gap: 8px;
	}
	.toolbar select {
		flex: 1;
		min-width: 0;
	}
	.search {
		flex: 1;
		min-width: 0;
	}
	.scroller {
		height: 700px;
		overflow-y: auto;
		background: var(--color-back);
		border-radius: 6px;
	}
	.canvas {
		position: relative;
	}
	.grid {
		position: absolute;
		left: 0;
		display: grid;
		gap: 2px;
	}
	.cell {
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 3px;
		min-width: 0;
		background: var(--color-dark);
		border: 1px solid transparent;
		border-radius: 4px;
		cursor: pointer;
	}
	.cell:hover {
		background: var(--color-button);
	}
	.cell.selected {
		border-color: var(--color-accent);
	}
	.glyph {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 100%;
	}
	.glyph :global(canvas) {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		image-rendering: pixelated;
	}
	.footer {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.scale {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.scale-value {
		min-width: 2ch;
	}
	.detail {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 72px;
		padding: 4px 8px;
		background: var(--color-back);
		border-radius: 6px;
	}
	.detail button {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.detail-glyph {
		display: flex;
		width: 64px;
		height: 64px;
		padding: 4px;
		background: var(--color-dark);
		border-radius: 4px;
	}
	.detail-text {
		display: flex;
		flex-direction: column;
	}
	.spacer {
		flex-grow: 1;
	}
	.mono {
		font-family: var(--font-code, monospace);
	}
	.muted {
		color: var(--color-subtle_text);
		font-size: 0.9em;
	}
	.download {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 24px 16px;
	}
	.bar {
		height: 8px;
		overflow: hidden;
		background: var(--color-back);
		border-radius: 4px;
	}
	.bar-fill {
		height: 100%;
		background: var(--color-accent);
	}
	.empty {
		color: var(--color-subtle_text);
		font-style: italic;
		text-align: center;
		padding: 24px;
	}
</style>
