// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { observable } from 'svelte-observable-store'
import { SvelteDialog } from 'svelte-patching-tools/blockbench'
import { PACKAGE } from '../../constants'
import EVENTS from '../../util/events'
import { localize as translate } from '../../util/lang'
import { Variant } from '../../variants'
import VariantConfigDialogSvelteComponent from './variantConfig.svelte'

export function openVariantConfigDialog(variant: Variant) {
	const displayName = observable(variant.displayName)
	const name = observable(variant.name)
	const uuid = observable(variant.uuid)
	const slotTextures = new Map(variant.slotTextures)
	const generateNameFromDisplayName = observable(variant.generateNameFromDisplayName)
	const excludedNodes = observable([...variant.excludedNodes.keys()])
	const onApplyFunction = observable(variant.onApplyFunction ?? '')

	new SvelteDialog({
		id: `${PACKAGE.name}:variantConfig`,
		title: translate('dialog.variant_config.title'),
		width: 700,
		component: VariantConfigDialogSvelteComponent,
		props: {
			variant,
			displayName,
			name,
			uuid,
			slotTextures,
			generateNameFromDisplayName,
			excludedNodes,
			onApplyFunction,
		},
		disableKeybinds: true,
		onConfirm() {
			variant.displayName = displayName.get()
			variant.name = name.get()
			variant.uuid = uuid.get()
			variant.slotTextures = slotTextures
			variant.generateNameFromDisplayName = generateNameFromDisplayName.get()
			variant.excludedNodes = new Set(excludedNodes.get())
			variant.onApplyFunction = onApplyFunction.get().trim()
			EVENTS.UPDATE_VARIANT.publish(variant)
			variant.select()

			Project!.saved = false
		},
	}).show()
}
