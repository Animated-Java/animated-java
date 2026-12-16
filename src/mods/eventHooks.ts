// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerPropertyOverridePatch } from 'blockbench-patch-manager'
import EVENTS from '../util/events'

registerPropertyOverridePatch({
	id: `animated_java:event-hook/external-plugin-load/load`,
	target: BBPlugin.prototype,
	key: 'load',

	get: original => {
		return function (this: BBPlugin) {
			const result = original.call(this)
			console.log('Loaded plugin:', this.id)
			EVENTS.EXTERNAL_PLUGIN_LOAD.publish(this)
			return result
		}
	},
})

registerPropertyOverridePatch({
	id: `animated_java:event-hook/external-plugin-load/toggle-disabled`,
	target: BBPlugin.prototype,
	key: 'toggleDisabled',

	get: original => {
		return function (this: BBPlugin) {
			const result = original.call(this)
			if (this.disabled) return result
			console.log('Enabled plugin:', this.id)
			EVENTS.EXTERNAL_PLUGIN_LOAD.publish(this)
			return result
		}
	},
})

registerPropertyOverridePatch({
	id: `animated_java:event-hook/external-plugin-unload/unload`,
	target: BBPlugin.prototype,
	key: 'unload',

	get: original => {
		return function (this: BBPlugin) {
			const result = original.call(this)
			console.log('Unloaded plugin:', this.id)
			EVENTS.EXTERNAL_PLUGIN_UNLOAD.publish(this)
			return result
		}
	},
})
