// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerPropertyOverridePatch } from 'blockbench-patch-manager'
import { getFsModule } from '../constants'
import { openBlueprintSettings } from '../dialogs/blueprintSettings/blueprintSettings'
import { activeProjectIsBlueprintFormat, saveBlueprint } from '../formats/blueprint'
import { BLUEPRINT_CODEC } from '../formats/blueprint/codec'
import { activeProjectIsCollectionFormat, saveActiveCollection } from '../formats/collection'

registerPropertyOverridePatch({
	id: `animated_java:action-click-override/save-project`,
	target: BarItems.save_project as Action,
	key: 'click',

	getCondition: () => activeProjectIsBlueprintFormat(),

	get: () => saveBlueprint,
})

registerPropertyOverridePatch({
	id: `animated_java:action-click-override/save-project-as`,
	target: BarItems.save_project_as as Action,
	key: 'click',

	getCondition: () => activeProjectIsBlueprintFormat(),

	get: () => {
		return () => {
			const codec = BLUEPRINT_CODEC.get()
			if (!codec) throw new Error('Blueprint codec not registered')
			codec.export()
		}
	},
})

registerPropertyOverridePatch({
	id: `animated_java:action-click-override/project-window`,
	target: BarItems.project_window as Action,
	key: 'click',

	getCondition: () => activeProjectIsBlueprintFormat(),

	get: () => {
		return openBlueprintSettings
	},
})

registerPropertyOverridePatch({
	id: `animated_java:action-click-override/export-project`,
	target: BarItems.export_over as Action,
	key: 'click',

	getCondition: () => activeProjectIsBlueprintFormat(),

	get: () => {
		return () => {
			if (!Project || !Format) return

			const codec = BLUEPRINT_CODEC.get()!
			if (!codec) throw new Error('Blueprint codec not registered')

			const path = Project.save_path || Project.export_path
			if (path) {
				const { existsSync } = getFsModule()
				if (existsSync(PathModule.dirname(path))) {
					Project.save_path = path
					codec.write(codec.compile(), path)
				} else {
					console.error(
						`Failed to export Animated Java Blueprint, file location '${path}' does not exist!`
					)
					codec.export()
				}
			} else {
				codec.export()
			}
		}
	},
})

registerPropertyOverridePatch({
	id: `animated_java:action-click-override/save-collection`,
	target: BarItems.save_project as Action,
	key: 'click',

	getCondition: () => activeProjectIsCollectionFormat(),

	get: () => () => saveActiveCollection(),
})

registerPropertyOverridePatch({
	id: `animated_java:action-click-override/save-collection-as`,
	target: BarItems.save_project_as as Action,
	key: 'click',

	getCondition: () => activeProjectIsCollectionFormat(),

	get: () => () => saveActiveCollection(true),
})

registerPropertyOverridePatch({
	id: `animated_java:action-click-override/export-collection`,
	target: BarItems.export_over as Action,
	key: 'click',

	getCondition: () => activeProjectIsCollectionFormat(),

	get: () => () => saveActiveCollection(),
})

registerPropertyOverridePatch({
	id: `animated_java:action-click-override/collection-project-window`,
	target: BarItems.project_window as Action,
	key: 'click',

	getCondition: () => activeProjectIsCollectionFormat(),

	get: () => () => {
		// A collection has no project settings to show; its page holds them all.
	},
})
