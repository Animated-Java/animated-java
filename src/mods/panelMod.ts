// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerPatch } from 'blockbench-patch-manager'
import { activeProjectIsBlueprintFormat } from '../formats/blueprint'

registerPatch({
	id: `animated_java:panel-mod`,

	apply: () => {
		const panel = Interface.Panels.animations

		const originalFilesFunction = panel.inside_vue.$options.computed!.files as () => any
		panel.inside_vue.$options.computed!.files = function (this) {
			if (activeProjectIsBlueprintFormat()) {
				return {
					'': {
						animations: [
							...Blockbench.Animation.all,
							...Blockbench.AnimationController.all,
						],
						name: '',
						hide_head: true,
					},
				}
			}
			return originalFilesFunction.call(this)
		}

		return { panel, originalFilesFunction }
	},

	revert: ({ panel, originalFilesFunction }) => {
		panel.inside_vue.$options.computed!.files = originalFilesFunction
	},
})
