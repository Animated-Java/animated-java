// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerPropertyOverridePatch } from 'blockbench-patch-manager'
import { Interaction } from '../outliner/interaction'

declare global {
	namespace Painter {
		function startPaintToolCanvas(
			data: { element?: OutlinerElement },
			event: PointerEvent
		): void
	}
}

registerPropertyOverridePatch({
	id: `animated_java:painter/startPaintToolCanvas`,
	target: Painter,
	key: 'startPaintToolCanvas',
	get(value) {
		return function (this: typeof Painter, data, event: PointerEvent) {
			if (data.element instanceof Interaction) {
				return
			}
			return value.apply(this, [data, event])
		}
	},
})
