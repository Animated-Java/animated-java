// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerPatch } from 'blockbench-patch-manager'
import { BLUEPRINT_FORMAT_ID } from '../formats/blueprint'

const GENERAL_CATEGORY_QUERY = `li.format_category:has(li[format="free"])`
const ANIMATED_JAVA_CATEGORY_QUERY = `li.format_category:has(li[format="${BLUEPRINT_FORMAT_ID}"])`

registerPatch({
	id: `animated_java:sort-formats`,

	apply: () => {
		const interval = setInterval(() => {
			const ajFormats = $(ANIMATED_JAVA_CATEGORY_QUERY).first()
			if (ajFormats.length === 0) return

			const mcFormats = $(GENERAL_CATEGORY_QUERY).first()
			if (mcFormats.length === 0) return

			ajFormats.insertAfter(mcFormats)

			clearInterval(interval)
		}, 16)
	},

	revert: () => undefined,
})
