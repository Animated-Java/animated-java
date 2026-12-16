// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

const process = {
	__NOTE: 'This is a fake process object added by Animated Java. It is not the actual Node.js process object.',
	cwd: () => '',
	env: {},
	version: 'v24.14.0',
	argv: '',
}

export { process }
