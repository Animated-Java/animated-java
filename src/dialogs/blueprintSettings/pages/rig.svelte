<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts">
	import { onDestroy } from 'svelte'
	import Checkbox from '../../../svelteComponents/sidebarDialogItems/checkbox.svelte'
	import LineEdit from '../../../svelteComponents/sidebarDialogItems/lineEdit.svelte'
	import NumberSlider from '../../../svelteComponents/sidebarDialogItems/numberSlider.svelte'
	import { createScopedTranslator } from '../../../util/lang'

	const localize = createScopedTranslator('dialog.blueprint_settings')

	let dataPackExportFormat = $state(Project.animated_java.data_pack_export_mode)
	let customRigEntityTags = $state(Project.animated_java.custom_rig_entity_tags)
	let interpolationDuration = $state(Project.animated_java.interpolation_duration)
	let teleportationDuration = $state(Project.animated_java.teleportation_duration)
	let shadowRadius = $state(Project.animated_java.shadow_radius)
	let shadowStrength = $state(Project.animated_java.shadow_strength)
	let autoUpdateRigOrientation = $state(Project.animated_java.auto_update_rig_orientation)
	let useEntityStacking = $state(Project.animated_java.use_entity_stacking)
	let boneGroupSize = $state(Project.animated_java.bone_group_size)

	onDestroy(() => {
		Project.animated_java.custom_rig_entity_tags = customRigEntityTags
		Project.animated_java.interpolation_duration = interpolationDuration
		Project.animated_java.teleportation_duration = teleportationDuration
		Project.animated_java.shadow_radius = shadowRadius
		Project.animated_java.shadow_strength = shadowStrength
		Project.animated_java.auto_update_rig_orientation = autoUpdateRigOrientation
		Project.animated_java.use_entity_stacking = useEntityStacking
		Project.animated_java.bone_group_size = boneGroupSize
	})
</script>

<div class="dialog-page-container">
	<LineEdit
		label={localize('custom_rig_entity_tags.title')}
		description={localize('custom_rig_entity_tags.description')}
		bind:value={customRigEntityTags}
	></LineEdit>

	<NumberSlider
		label={localize('interpolation_duration.title')}
		description={localize('interpolation_duration.description')}
		bind:value={interpolationDuration}
		step={1}
		min={0}
		max={2147483647}
	/>

	<NumberSlider
		label={localize('teleportation_duration.title')}
		description={localize('teleportation_duration.description')}
		bind:value={teleportationDuration}
		step={1}
		min={0}
		max={2147483647}
	/>

	<NumberSlider
		label={localize('shadow_radius.title')}
		description={localize('shadow_radius.description')}
		bind:value={shadowRadius}
		step={0.5}
		min={0}
		max={64}
	/>

	<NumberSlider
		label={localize('shadow_strength.title')}
		description={localize('shadow_strength.description')}
		bind:value={shadowStrength}
		step={0.1}
		min={0}
	/>

	{#if dataPackExportFormat !== 'none'}
		<Checkbox
			label={localize('auto_update_rig_orientation.title')}
			description={localize('auto_update_rig_orientation.description')}
			bind:value={autoUpdateRigOrientation}
		></Checkbox>
	{/if}

	<Checkbox
		label={localize('use_entity_stacking.title')}
		description={localize('use_entity_stacking.description')}
		bind:value={useEntityStacking}
	/>

	{#if dataPackExportFormat !== 'none'}
		<NumberSlider
			label={localize('bone_group_size.title')}
			description={localize('bone_group_size.description')}
			bind:value={boneGroupSize}
			step={1}
			min={0}
			max={1024}
		/>
	{/if}
</div>

<style>
	.dialog-page-container {
		overflow-y: auto;
		max-height: 75vh;
		padding-right: 16px;
		padding-left: 2px;
	}
</style>
