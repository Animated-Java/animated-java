// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerDeletableHandlerPatch } from 'blockbench-patch-manager'
import { SvelteDialog } from 'svelte-patching-tools/blockbench'
import { PACKAGE } from '../../constants'
import {
	activeProjectIsBlueprintFormat,
	projectTargetVersionIsAtLeast,
} from '../../formats/blueprint'
import { TINT_SOURCES_MIN_VERSION } from '../../systems/minecraft/tintSources'
import { localize } from '../../util/lang'
import ItemModelProperties from './itemModelProperties.svelte'

export function openItemPropertiesDialog(group: Group) {
	const itemTints = group.itemModelProperties?.tints ?? []

	new SvelteDialog({
		id: `${PACKAGE.name}:itemProperties`,
		title: localize('dialog.item_properties.title'),
		width: 800,
		component: ItemModelProperties,
		props: {
			itemTints,
			targetVersion: Project!.animated_java.target_minecraft_version,
		} as any,
		disableKeybinds: true,
		onConfirm() {
			if (itemTints.length === 0) {
				delete group.itemModelProperties
				return
			}

			group.itemModelProperties = {
				tints: [...itemTints],
			}
		},
	}).show()
}

registerDeletableHandlerPatch({
	id: `animated_java:action/item-model-properties`,
	dependencies: [`animated_java:action/open-display-entity-config`],
	create() {
		// @ts-expect-error - Broken BB types
		const action = new Blockbench.Action(`animated_java:action/item-model-properties`, {
			icon: 'settings',
			name: localize('action.open_item_model_properties.name'),
			condition: () =>
				activeProjectIsBlueprintFormat() &&
				projectTargetVersionIsAtLeast(TINT_SOURCES_MIN_VERSION) &&
				Group.first_selected?.children.some(child => child instanceof Cube),
			click: () => {
				const group = Group.first_selected
				if (!group) return
				openItemPropertiesDialog(group)
			},
		})

		Group.prototype.menu!.structure.splice(6, 0, '_')
		Group.prototype.menu!.addAction(action, 7)

		return action
	},
})
