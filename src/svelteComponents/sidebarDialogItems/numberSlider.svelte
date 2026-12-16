<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts" module>
	import BaseSidebarDialogItem from './baseSidebarDialogItem.svelte'
	import type { ValueCheckResult } from './sidebarDialogTypes'
</script>

<script lang="ts">
	interface Props {
		label: string
		description?: string
		step?: number

		value: number
		min?: number
		max?: number

		checkValue?: (value: number) => ValueCheckResult
	}

	let {
		label,
		description,
		step,

		value = $bindable(),
		min = $bindable(),
		max = $bindable(),

		checkValue,
	}: Props = $props()

	let error = $state<string | undefined>()
	let warning = $state<string | undefined>()

	$effect(() => {
		if (!checkValue) return

		const result = checkValue(Number(value))

		if (!result) {
			error = undefined
			warning = undefined
		} else if (result.type === 'error') {
			error = result.message
			warning = undefined
		} else if (result.type === 'warning') {
			error = undefined
			warning = result.message
		}
	})

	let input = $state<HTMLInputElement>()

	function setValue(newValue: number) {
		const divisor = 1 / (step ?? 1)
		return (
			Math.round(
				Math.clamp(
					Animator.MolangParser.parse(newValue),
					min ?? -Infinity,
					max ?? Infinity
				) * divisor
			) / divisor
		)
	}

	function onMousedown(input: HTMLInputElement, event: any) {
		event.preventDefault()
		convertTouchEvent(event)

		let lastDifference = 0
		function move(e2: any) {
			convertTouchEvent(e2)
			let difference = Math.trunc((e2.clientX - event.clientX) / 10) * (step ?? 1)
			if (difference != lastDifference) {
				value = setValue(parseFloat(input.value) + (difference - lastDifference))
				input.value = value.toString()
				lastDifference = difference
			}
		}
		function stop() {
			removeEventListeners(document, 'mousemove touchmove', move)
			removeEventListeners(document, 'mouseup touchend', stop)
		}
		addEventListeners(document, 'mousemove touchmove', move)
		addEventListeners(document, 'mouseup touchend', stop)
	}

	function onFocusOut(input: HTMLInputElement) {
		value = setValue(Animator.MolangParser.parse(input.value))
		input.value = value.toString()
	}
</script>

<BaseSidebarDialogItem {label} {description} {error} {warning}>
	{#snippet children(id)}
		<div class="vector2-inputs" {id}>
			<div
				class="numaric_input numaric-input-fix {error ? 'error' : ''} {warning
					? 'warning'
					: ''}"
				{id}
			>
				<input
					inputmode="decimal"
					bind:this={input}
					class="dark_bordered focusable_input"
					bind:value
					onfocusout={() => onFocusOut(input!)}
				/>
				<div
					class="tool numaric_input_slider slider-fix"
					onmousedown={e => onMousedown(input!, e)}
					ontouchstart={e => onMousedown(input!, e)}
				>
					<i class="material-icons icon">code</i>
				</div>
			</div>
		</div>
	{/snippet}
</BaseSidebarDialogItem>

<style>
	.vector2-inputs {
		display: flex;
		gap: 8px;
	}

	.numaric-input-fix {
		position: relative;
		width: fit-content;
	}

	.slider-fix {
		position: absolute;
		top: 0;
		right: 0;

		cursor: ew-resize;
	}

	input {
		border-radius: 0;
		transition: outline 0.1s cubic-bezier(0.25, 0.68, 0.53, 1.3);
	}

	.error {
		outline: 2px solid var(--color-error);
	}

	.warning {
		outline: 2px solid var(--color-warning);
	}
</style>
