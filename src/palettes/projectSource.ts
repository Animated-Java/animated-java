// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { buildAtlasSource, getPaletteId } from './atlas'
import type { PaletteColors } from './recolor'
import type { IPalettedPermutationsSource, IPaletteSetData, IPaletteStrip } from './types'

export interface IStripFile {
	/** Pack-relative path, like `assets/ns/textures/palettes/armor/key.png`. */
	assetPath: string
	colors: PaletteColors
}

/**
 * Builds the atlas source for a project set and lists the palette images it needs. Strips stored
 * in the set are written under `textures/palettes/<folder>/`, so they work on every version.
 * @param folder Where the set's strips go under `textures/palettes/`, like `armor`.
 * @param baseIds The texture ids of the bases to include, in order.
 */
export function buildProjectSetSource(options: {
	data: IPaletteSetData
	baseIds: string[]
	version: string
	namespace: string
	folder: string
}): { source: IPalettedPermutationsSource; strips: IStripFile[] } {
	const { data, baseIds, version, namespace, folder } = options
	const strips: IStripFile[] = []

	const stripId = (strip: IPaletteStrip, fileName: string) => {
		if (strip.id) return strip.id
		const path = `${folder}/${fileName}`
		strips.push({
			assetPath: `assets/${namespace}/textures/palettes/${path}.png`,
			colors: strip.colors ?? [],
		})
		return getPaletteId(namespace, path, version)
	}

	const source = buildAtlasSource({
		bases: baseIds,
		separator: data.separator,
		key: stripId(data.key, 'key'),
		permutations: Object.fromEntries(
			data.permutations.map(p => [p.suffix, stripId(p.strip, `palettes/${p.suffix}`)])
		),
	})
	return { source, strips }
}
