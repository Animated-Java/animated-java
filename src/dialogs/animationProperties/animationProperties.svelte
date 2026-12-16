<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts" module>
	import LineInput from '../../svelteComponents/dialogItems/lineInput.svelte'
	import NumberSlider from '../../svelteComponents/dialogItems/numberSlider.svelte'

	import { type Observable } from 'svelte-observable-store'
	import { localize as translate } from '../../util/lang'
</script>

<script lang="ts">
	import Collection from '../../svelteComponents/dialogItems/collection.svelte'
	import Select from '../../svelteComponents/dialogItems/select.svelte'
	import SlotTexturesEditor from '../../svelteComponents/slotTexturesEditor.svelte'
	import VariantStackEditor from '../../svelteComponents/variantStackEditor.svelte'
	import { getAvailableNodes } from '../../util/excludedNodes'

	interface Props {
		animationName: Observable<string>
		loopMode: Observable<string>
		loopDelay: Observable<number>
		excludedNodes: Observable<Array<{ name: string; value: string }>>
		previewVariants: Observable<string[]>
		previewTextureSlots: Observable<Record<string, string>>
	}

	let {
		animationName = $bindable(),
		loopMode = $bindable(),
		loopDelay = $bindable(),
		excludedNodes = $bindable(),
		previewVariants,
		previewTextureSlots,
	}: Props = $props()

	const AVAILABLE_BONES = getAvailableNodes(excludedNodes.get())

	function animationNameValueChecker(value: string): { type: string; message: string } {
		if (value.trim().length === 0) {
			return {
				type: 'error',
				message: translate('dialog.animation_properties.animation_name.error.empty'),
			}
		} else if (/[^a-zA-Z0-9_\.]/.exec(value)) {
			return {
				type: 'error',
				message: translate(
					'dialog.animation_properties.animation_name.error.invalid_characters'
				),
			}
		}
		return { type: 'success', message: '' }
	}
</script>

<div>
	<LineInput
		label={translate('dialog.animation_properties.animation_name.title')}
		tooltip={translate('dialog.animation_properties.animation_name.description')}
		bind:value={animationName}
		defaultValue={'new'}
		valueChecker={animationNameValueChecker}
	/>

	<Select
		label={translate('dialog.animation_properties.loop_mode.title')}
		tooltip={translate('dialog.animation_properties.loop_mode.description')}
		options={{
			once: translate('dialog.animation_properties.loop_mode.options.once'),
			hold: translate('dialog.animation_properties.loop_mode.options.hold'),
			loop: translate('dialog.animation_properties.loop_mode.options.loop'),
		}}
		defaultOption={'once'}
		bind:value={loopMode}
	/>

	<NumberSlider
		label={translate('dialog.animation_properties.loop_delay.title')}
		tooltip={translate('dialog.animation_properties.loop_delay.description')}
		min={0}
		valueStep={1}
		defaultValue={0}
		bind:value={loopDelay}
	/>

	<Collection
		label={translate('dialog.animation_properties.excluded_nodes.title')}
		tooltip={translate('dialog.animation_properties.bone_lists.description')}
		availableItemsColumnLable={translate('dialog.animation_properties.included_nodes.title')}
		availableItemsColumnTooltip={translate(
			'dialog.animation_properties.included_nodes.description'
		)}
		includedItemsColumnLable={translate('dialog.animation_properties.excluded_nodes.title')}
		includedItemsColumnTooltip={translate(
			'dialog.animation_properties.excluded_nodes.description'
		)}
		swapColumnsButtonTooltip={translate(
			'dialog.animation_properties.swap_columns_button.tooltip'
		)}
		availableItems={AVAILABLE_BONES}
		bind:includedItems={excludedNodes}
	/>

	<VariantStackEditor
		title={translate('dialog.animation_properties.preview_variants.title')}
		description={translate('dialog.animation_properties.preview_variants.description')}
		emptyText={translate('dialog.animation_properties.preview_variants.empty')}
		value={$previewVariants}
		onchange={value => previewVariants.set(value)}
	/>

	<SlotTexturesEditor
		title={translate('dialog.animation_properties.preview_texture_slots.title')}
		description={translate('dialog.animation_properties.preview_texture_slots.description')}
		emptyText={translate('dialog.animation_properties.preview_texture_slots.empty')}
		value={$previewTextureSlots}
		onchange={value => previewTextureSlots.set(value)}
	/>
</div>

<style>
	div {
		overflow-y: auto;
		max-height: 75vh;
	}
</style>
