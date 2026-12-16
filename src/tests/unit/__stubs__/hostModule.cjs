// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

// Generic stand-in for modules that reach into Blockbench's host globals when
// loaded. The unit lane only exercises pure functions that never call into
// these, so every default / named import resolves to a harmless no-op.
//
// Referenced from `jest.unit.config.mjs`'s `moduleNameMapper`.
module.exports = new Proxy(
	{ __esModule: true },
	{
		get(target, prop) {
			if (prop in target) return target[prop]
			return () => undefined
		},
	}
)
