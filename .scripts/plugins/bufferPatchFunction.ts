// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { type Plugin } from 'esbuild'

export default function plugin(): Plugin {
	return {
		name: 'bufferPatchPlugin',
		setup(build) {
			build.onResolve({ filter: /^buffer$/ }, args => {
				return { path: args.path, namespace: 'buffer-namespace' }
			})

			build.onLoad({ filter: /^buffer$/, namespace: 'buffer-namespace' }, () => {
				return {
					contents: `export const Buffer = globalThis.Buffer;`,
					loader: 'js',
				}
			})
		},
	}
}
