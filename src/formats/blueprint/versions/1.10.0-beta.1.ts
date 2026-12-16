// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import type { IBlueprintFormatJSON } from '..'

export default function upgrade(model: any): IBlueprintFormatJSON {
	console.log('Processing model format 1.10.0-beta.1', JSON.parse(JSON.stringify(model)))
	const fixed: IBlueprintFormatJSON = JSON.parse(JSON.stringify(model))

	// Invert rotation xy and position x for Blockbench 5.0
	for (const animation of fixed.animations ?? []) {
		for (const animator of Object.values<Record<string, any>>(animation.animators ?? {})) {
			for (const keyframe of animator.keyframes ?? []) {
				if (keyframe.channel === 'rotation') {
					for (const datapoint of keyframe.data_points ?? []) {
						datapoint.x = invertMolang(datapoint.x)
						datapoint.y = invertMolang(datapoint.y)
					}
				}
				if (keyframe.channel === 'position') {
					for (const datapoint of keyframe.data_points ?? []) {
						datapoint.x = invertMolang(datapoint.x)
					}
				}
			}
		}
	}

	return fixed
}
