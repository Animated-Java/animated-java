// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerPropertyOverridePatch } from 'blockbench-patch-manager'

registerPropertyOverridePatch({
	id: `animated_java:blockbench-fix/bone-animator/display-frame`,
	target: BoneAnimator.prototype,
	key: 'displayFrame',

	get: _original => {
		return function (this: BoneAnimator, multiplier?: number) {
			if (!this.doRender()) return
			this.getGroup()
			// @ts-expect-error - Broken BB types
			Animator.MolangParser.context.animation = this.animation

			if (this.channels.rotation && !this.muted.rotation)
				this.displayRotation(this.interpolate('rotation') || undefined, multiplier)
			if (this.channels.position && !this.muted.position)
				this.displayPosition(this.interpolate('position') || undefined, multiplier)
			if (this.channels.scale && !this.muted.scale)
				this.displayScale(this.interpolate('scale') || undefined, multiplier)

			for (const channel in this.channels) {
				const channelConfig = this.channels[channel]
				// @ts-expect-error - Broken BB types
				if (channelConfig.displayFrame && !this.muted[channel]) {
					// @ts-expect-error - Broken BB types
					channelConfig.displayFrame(this, multiplier)
				}
			}
		}
	},
})
