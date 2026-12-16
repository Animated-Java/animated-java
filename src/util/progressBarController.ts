// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

export class ProgressBarController {
	progress: number
	constructor(public message: string, public total: number) {
		this.progress = 0
		Blockbench.setStatusBarText(message)
	}

	add(change: number) {
		this.progress += change
		Blockbench.setProgress(this.progress / this.total)
	}

	finish() {
		this.progress = 0
		Blockbench.setProgress(0)
		Blockbench.showStatusMessage('', 1)
	}
}
