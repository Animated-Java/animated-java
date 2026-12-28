// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import type { IPalettedPermutationsSource } from './types'

/**
 * Adds `source` to an atlas file's JSON, replacing any source with the same `palette_key` and
 * leaving every other source and field alone.
 * @param existing The atlas file's text, or undefined if it doesn't exist yet.
 * @throws {Error} When `existing` isn't a JSON atlas, so a broken file is never overwritten.
 */
export function mergeAtlasSource(
	existing: string | undefined,
	source: IPalettedPermutationsSource
): string {
	let atlas: Record<string, unknown> = { sources: [] }
	if (existing !== undefined) {
		const parsed: unknown = JSON.parse(existing)
		if (
			typeof parsed !== 'object' ||
			parsed === null ||
			Array.isArray(parsed) ||
			!Array.isArray((parsed as { sources?: unknown }).sources)
		) {
			throw new Error('The atlas file has no "sources" list.')
		}
		atlas = parsed as Record<string, unknown>
	}
	const sources = (atlas.sources as unknown[]).filter(
		existingSource =>
			(existingSource as Partial<IPalettedPermutationsSource>)?.palette_key !==
			source.palette_key
	)
	return JSON.stringify({ ...atlas, sources: [...sources, source] }, null, '\t') + '\n'
}
