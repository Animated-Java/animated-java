<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts">
	import { type Observable } from 'svelte-observable-store'
	import BaseDialogItem from './baseDialogItem.svelte'

	interface Props {
		label: string
		tooltip?: string
		step?: number | undefined
		valueX: Observable<number>
		defaultValueX: number
		minX?: number | undefined
		maxX?: number | undefined
		valueY: Observable<number>
		defaultValueY: number
		minY?: number | undefined
		maxY?: number | undefined
		valueZ: Observable<number>
		defaultValueZ: number
		minZ?: number | undefined
		maxZ?: number | undefined
		valueChecker?: DialogItemValueChecker<{ x: number; y: number; z: number }>
	}

	let {
		label,
		tooltip = '',
		step = undefined,
		valueX,
		defaultValueX,
		minX = undefined,
		maxX = undefined,
		valueY,
		defaultValueY,
		minY = undefined,
		maxY = undefined,
		valueZ,
		defaultValueZ,
		minZ = undefined,
		maxZ = undefined,
		valueChecker = undefined,
	}: Props = $props()

	let warningText = $state('')
	let errorText = $state('')

	function checkValue() {
		if (!valueChecker) return
		const result = valueChecker({ x: valueX.get(), y: valueY.get(), z: valueZ.get() })
		result.type === 'error' ? (errorText = result.message) : (errorText = '')
		result.type === 'warning' ? (warningText = result.message) : (warningText = '')
	}

	$effect.pre(() => {
		valueX.subscribe(() => checkValue())
		valueY.subscribe(() => checkValue())
		valueZ.subscribe(() => checkValue())
	})

	let inputX: HTMLInputElement | undefined = $state()
	let sliderX: HTMLElement | undefined = $state()

	let inputY: HTMLInputElement | undefined = $state()
	let sliderY: HTMLElement | undefined = $state()

	let inputZ: HTMLInputElement | undefined = $state()
	let sliderZ: HTMLElement | undefined = $state()

	function eventListenerFactory(
		target: HTMLElement,
		value: Observable<number>,
		min?: number,
		max?: number
	) {
		addEventListeners(target, 'mousedown touchstart', (e1: any) => {
			convertTouchEvent(e1)
			let lastDifference = 0
			function move(e2: any) {
				convertTouchEvent(e2)
				let difference = Math.trunc((e2.clientX - e1.clientX) / 10) * (step ?? 1)
				if (difference != lastDifference) {
					value.set(
						Math.clamp(
							value.get() + (difference - lastDifference),
							min ?? -Infinity,
							max ?? Infinity
						)
					)
					lastDifference = difference
				}
			}
			function stop() {
				removeEventListeners(document, 'mousemove touchmove', move)
				removeEventListeners(document, 'mouseup touchend', stop)
			}
			addEventListeners(document as unknown as any, 'mousemove touchmove', move)
			addEventListeners(document as unknown as any, 'mouseup touchend', stop)
		})

		addEventListeners(inputX!, 'focusout dblclick', () => {
			value.set(
				Math.clamp(
					Animator.MolangParser.parse(value.get()),
					min ?? -Infinity,
					max ?? Infinity
				)
			)
		})
	}

	function onReset() {
		valueX.set(defaultValueX)
		valueY.set(defaultValueY)
		valueZ.set(defaultValueZ)
	}

	requestAnimationFrame(() => {
		eventListenerFactory(sliderX!, valueX, minX, maxX)
		eventListenerFactory(sliderY!, valueY, minY, maxY)
		eventListenerFactory(sliderZ!, valueZ, minZ, maxZ)
	})
</script>

<BaseDialogItem {label} {tooltip} {onReset} bind:warningText bind:errorText>
	{#snippet children({ id })}
		<div class="dialog_bar form_bar">
			<label class="name_space_left" for={id}>{label}</label>
			<div class="dialog_vector_group half">
				<div class="numeric_input">
					<input
						bind:this={inputX}
						{id}
						class="dark_bordered focusable_input"
						bind:value={$valueX}
						inputmode="decimal"
					/>
					<div bind:this={sliderX} class="tool numaric_input_slider">
						<i class="material-icons icon">code</i>
					</div>
				</div>
				<div class="numeric_input">
					<input
						bind:this={inputY}
						{id}
						class="dark_bordered focusable_input"
						bind:value={$valueY}
						inputmode="decimal"
					/>
					<div bind:this={sliderY} class="tool numaric_input_slider">
						<i class="material-icons icon">code</i>
					</div>
				</div>
				<div class="numeric_input">
					<input
						bind:this={inputZ}
						{id}
						class="dark_bordered focusable_input"
						bind:value={$valueZ}
						inputmode="decimal"
					/>
					<div bind:this={sliderZ} class="tool numaric_input_slider">
						<i class="material-icons icon">code</i>
					</div>
				</div>
			</div>
		</div>
	{/snippet}
</BaseDialogItem>
