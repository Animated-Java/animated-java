// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { defineConfig } from '@snavesutit/jestbench'

export default defineConfig({
	blockbenchVersion: 'latest',
	environment: 'animated-java-tests',
	// Built by `yarn prod` (the `test` script runs it first). The file name must
	// stay in sync with `BBPlugin.register(PACKAGE.name)` in src/plugin.ts.
	plugins: ['./dist/animated_java.js'],
})
