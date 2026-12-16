// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

/**
 * An class that lets you limit how much time something can take per frame.
 */
export class MSLimiter {
	lastTime: number
	constructor(public limit: number) {
		this.lastTime = performance.now()
	}

	/** True when {@link sync} would actually yield - lets a hot loop skip `await` entirely. */
	needsSync() {
		return performance.now() - this.lastTime >= this.limit
	}

	async sync() {
		if (!this.needsSync()) return false
		await new Promise(r => requestAnimationFrame(r))
		this.lastTime = performance.now()
		return true
	}
}
