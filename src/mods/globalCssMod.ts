// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerPatch } from 'blockbench-patch-manager'
import CSS from './globalCssMod.css'

registerPatch({
	id: 'animated_java:global-css',

	apply: () => {
		return Blockbench.addCSS(CSS)
	},

	revert: deletable => {
		deletable.delete()
	},
})
