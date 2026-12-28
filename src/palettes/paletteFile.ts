// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { translate } from './host'
import { regenerateAllSets } from './preview'
import { PALETTE_SET_FORMAT_VERSION, type IPaletteFile, type IPaletteFileSettings } from './setFile'
import { createPaletteSet, createSetData, getBaseTextures, getPaletteSets } from './sets'

/** Thrown for problems with the open Permutation Set file that the user can fix. */
export class PaletteProjectError extends Error {}

const withoutPng = (name: string) => name.replace(/\.png$/i, '')

/** The active tab's Permutation Set. */
export function getFileSet() {
	const [set] = getPaletteSets()
	if (!set) throw new PaletteProjectError(translate('file.error.no_set'))
	return set
}

/**
 * The active tab as a file, unsaved edits included.
 * @throws {PaletteProjectError} When the set is gone or isn't stored in the file.
 */
export function compilePaletteFile(settings: IPaletteFileSettings): IPaletteFile {
	const set = getFileSet()
	const data = set.palette_set
	const strips = [data.key, ...data.permutations.map(p => p.strip)]
	if (strips.some(strip => !strip.colors)) {
		throw new PaletteProjectError(translate('file.error.referenced_strip'))
	}
	return {
		...settings,
		format_version: PALETTE_SET_FORMAT_VERSION,
		name: set.name,
		separator: data.separator,
		key: data.key.colors!,
		permutations: data.permutations.map(p => ({ suffix: p.suffix, colors: p.strip.colors! })),
		bases: getBaseTextures(set).map(texture => ({
			name: withoutPng(texture.name),
			folder: texture.folder ?? '',
			image: texture.getDataURL(),
		})),
	}
}

/** Fills the active, empty tab with the set in `file`. */
export async function populateFromPaletteFile(file: IPaletteFile) {
	const bases = file.bases.map(base =>
		new Texture({ name: `${base.name}.png`, folder: base.folder })
			.fromDataURL(base.image)
			.add(false)
	)
	createPaletteSet(
		file.name,
		createSetData({
			separator: file.separator,
			bases: bases.map(texture => texture.uuid),
			key: { colors: file.key },
			permutations: file.permutations.map(p => ({
				uuid: guid(),
				suffix: p.suffix,
				strip: { colors: p.colors },
			})),
		})
	)
	await regenerateAllSets()
	bases[0]?.select()
}
