// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerPatch } from 'blockbench-patch-manager'
import {
	activeProjectIsBlueprintFormat as condition,
	type IBlueprintLocatorConfigJSON,
} from '../formats/blueprint'

declare global {
	interface Locator {
		config: IBlueprintLocatorConfigJSON
	}
}

registerPatch({
	id: `animated_java:locator-properties`,

	apply: () => {
		const config = new Property(Locator, 'instance', 'config', {
			condition,
			default: undefined,
		})

		return { config }
	},

	revert: ({ config }) => {
		config?.delete()
	},
})
