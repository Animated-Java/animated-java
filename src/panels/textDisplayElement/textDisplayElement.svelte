<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts" module>
	import { CodeJar } from '@novacbn/svelte-codejar'
	import { TextDisplay } from '../../outliner/textDisplay'
	import { insertLineBreakAsText } from '../../util/codeJar'
	import { localize as translate } from '../../util/lang'
	import { Stopwatch } from '../../util/stopwatch'
	import {
		TEXT_DISPLAY_ALIGNMENT_SELECT,
		TEXT_DISPLAY_BACKGROUND_COLOR_PICKER,
		TEXT_DISPLAY_COPY_TEXT_ACTION,
		TEXT_DISPLAY_SEE_THROUGH_TOGGLE,
		TEXT_DISPLAY_SHADOW_TOGGLE,
		TEXT_DISPLAY_WIDTH_SLIDER,
	} from './textDisplayElement'

	const HIGHLIGHT_CACHE = new Map<string, string>()

	function highlight(code: string, syntax?: string) {
		if (!syntax) return code
		const cached = HIGHLIGHT_CACHE.get(code)
		if (cached) return cached
		if (code.length > 10000) {
			console.warn('Skipping syntax highlighting due to large text size')
			return code
		}
		const stopwatch = new Stopwatch('Highlighting').start()
		// @ts-expect-error - Broken BB types
		const result = Prism.highlight(code, Prism.languages[syntax], syntax)
		stopwatch.debug({ code, result })
		HIGHLIGHT_CACHE.set(code, result)
		return result
	}
</script>

<script lang="ts">
	export let selected: TextDisplay

	let text = selected.text
	let error = selected.textError

	let codeJarElement: HTMLPreElement | undefined

	// Force the inputs to update
	TEXT_DISPLAY_WIDTH_SLIDER.setValue(selected.lineWidth)
	TEXT_DISPLAY_BACKGROUND_COLOR_PICKER.set(tinycolor(selected.backgroundColor))
	TEXT_DISPLAY_SHADOW_TOGGLE.set(selected.shadow)
	TEXT_DISPLAY_ALIGNMENT_SELECT.set(selected.align)
	TEXT_DISPLAY_SEE_THROUGH_TOGGLE.set(selected.seeThrough)

	$: {
		if (selected.text !== text) {
			Undo.initEdit({ elements: [selected] })
			selected.text = text
			selected.updateTextMesh()
			Project!.saved = false
			Undo.finishEdit(`Change Text Display Text`, { elements: [selected] })
		}
	}

	const mountLineWidth = (node: HTMLDivElement) => {
		node.appendChild(TEXT_DISPLAY_WIDTH_SLIDER.node)
	}
	const mountShadow = (node: HTMLDivElement) => {
		node.appendChild(TEXT_DISPLAY_SHADOW_TOGGLE.node)
	}
	const mountAlignment = (node: HTMLDivElement) => {
		node.appendChild(TEXT_DISPLAY_ALIGNMENT_SELECT.node)
	}
	const mountSeeThrough = (node: HTMLDivElement) => {
		node.appendChild(TEXT_DISPLAY_SEE_THROUGH_TOGGLE.node)
	}
	const mountBackgroundColor = (node: HTMLDivElement) => {
		node.appendChild(TEXT_DISPLAY_BACKGROUND_COLOR_PICKER.node)
	}
	const mountCopyText = (node: HTMLDivElement) => {
		node.appendChild(TEXT_DISPLAY_COPY_TEXT_ACTION.node)
	}

	requestAnimationFrame(() => {
		forceNoWrap()
	})

	function forceNoWrap() {
		if (!codeJarElement) return
		codeJarElement.style.overflowWrap = 'unset'
		codeJarElement.style.whiteSpace = 'pre'
	}

	const onKeydown = (e: Event) => {
		if (!(e instanceof KeyboardEvent)) return
		if (e.key === 'Tab') {
			e.stopPropagation()
		} else if (e.code === 'KeyZ' && e.ctrlKey) {
			// CodeJar doesn't capture undo correctly. So we have to fudge it a little.
			requestAnimationFrame(() => {
				if (selected && codeJarElement?.textContent != undefined) {
					text = codeJarElement.textContent
				}
			})
		}
	}
</script>

<p class="panel_toolbar_label label">
	{translate('panel.text_display.title')}
</p>

<div class="toolbar text-display-toolbar">
	<div class="content" use:mountLineWidth></div>
	<div class="content" use:mountShadow></div>
	<div class="content" use:mountAlignment></div>
	<div class="content" use:mountSeeThrough></div>
	<div class="content" use:mountBackgroundColor></div>
	<div class="content" use:mountCopyText></div>
</div>

<div
	class="toolbar text-display-text-toolbar"
	style={!!selected ? 'margin-bottom: 16px;' : 'visibility:hidden; height: 0px;'}
>
	<div
		class="content codejar-container"
		on:keydown={onKeydown}
		on:beforeinput={insertLineBreakAsText}
	>
		<CodeJar
			bind:element={codeJarElement}
			syntax="snbtTextComponent"
			{highlight}
			bind:value={text}
			on:change={() => forceNoWrap()}
			preserveIdent
			history
			style="
				background-color: var(--color-back);
				font-family: var(--font-code);
				font-size: 14px;
				padding: 3px 6px;
				max-height: 20em;
				height: fit-content;
				min-height: 5rem;
				width: 100%;
				outline: none;
				overflow-wrap: unset;
				overflow-y: scroll;
				white-space: pre;
				margin: 8px;
				margin-bottom: 0px;
				{$error
				? 'border: 1px solid var(--color-error); border-bottom: none; border-radius: 0.3em 0.3em 0 0;'
				: 'border: 1px solid var(--color-border);'}
				text-shadow: 0px 1px rgba(0, 0, 0, 0.3);
			"
		/>
		{#if $error}
			<textarea readonly rows={$error.split('\n').length + 1}>{$error}</textarea>
		{/if}
	</div>
</div>

<style>
	.label {
		margin-bottom: -3px !important;
	}
	.text-display-text-toolbar {
		display: flex;
	}
	textarea {
		color: var(--color-error);
		background-color: var(--color-back);
		padding: 3px 6px;
		overflow: auto;
		height: min-content;
		font-size: 14px;
		font-family: var(--font-code);
		width: -webkit-fill-available;
		margin: 8px;
		margin-top: 0px;
		border-radius: 0 0 0.3em 0.3em;
		border: 1px solid var(--color-error);
		white-space: pre;
		tab-size: 4;
	}
	.codejar-container {
		width: 100%;
	}
	:global(.language-snbtTextComponent) {
		& .brackets {
			color: #5ba8c5;
		}
		& .token.punctuation {
			color: #89ddff;
		}
		& .token.property {
			color: #eeffff;
		}
		& .token.escape-sequence {
			color: #89ddff;
		}
		& .token.constant {
			color: #c767d7;
			border-bottom: 1px solid;
		}
		& .token.number {
			color: #f92672;
		}
		& .token.boolean {
			color: #f78c6c;
		}
		& .token.string {
			color: #aef941;
		}
	}
	.text-display-toolbar {
		display: flex;
		flex-direction: row;
		margin-bottom: 1px;
	}
	.text-display-toolbar :global(.sp-replacer) {
		padding: 4px 18px !important;
		height: 28px !important;
		margin: 2px 0px !important;
	}
	.text-display-toolbar :global([toolbar_item='animated_java:textDisplayShadowToggle']) {
		margin-right: 2px !important;
	}
	.text-display-toolbar :global(.bar_select) {
		height: 28px !important;
		margin: 2px 0px !important;
	}
	.text-display-toolbar :global(bb-select) {
		height: 28px !important;
		display: flex;
		align-items: center;
		padding-top: 0;
	}
</style>
