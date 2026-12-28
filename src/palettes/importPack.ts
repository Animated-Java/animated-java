// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { DEFAULT_SEPARATOR, getPaletteImagePath, getTextureImagePath } from './atlas'
import { readDiskFile, readPackAsset, translate } from './host'
import type { IFoundSource } from './packSources'
import { decodePng, getPackRoot, pngToDataURL } from './preview'
import { colorsFromPixels } from './recolor'
import {
	getSetName,
	PALETTE_SET_FORMAT_VERSION,
	splitBasePath,
	splitTextureId,
	type IPaletteFile,
} from './setFile'

export interface IPackImport {
	file: IPaletteFile
	/** Images that couldn't be read, and bases skipped for other reasons. */
	warnings: string[]
}

/**
 * Copies a `paletted_permutations` source out of a pack into an editable Permutation Set: its base
 * images and palette strips become data in the set. Images come from the atlas file's pack, then
 * vanilla and the Preview packs.
 * @throws {Error} When the source's key can't be read, since nothing can be recolored without it.
 */
export async function importPackSource(found: IFoundSource, version: string): Promise<IPackImport> {
	const { source, atlas, file } = found
	const packRoot = getPackRoot({ atlas, file })
	const readImage = async (assetPath: string) => {
		if (packRoot) {
			const bytes = await readDiskFile(PathModule.join(packRoot, assetPath))
			if (bytes) return bytes
		}
		return readPackAsset(assetPath, version)
	}
	const warnings: string[] = []

	const keyBytes = await readImage(getPaletteImagePath(source.palette_key, version))
	const keyPixels = keyBytes && (await decodePng(keyBytes))
	if (!keyPixels) throw new Error(translate('file.import.key_unreadable', source.palette_key))

	const namespace = splitTextureId(source.textures[0] ?? 'minecraft:').namespace
	const bases: IPaletteFile['bases'] = []
	for (const id of source.textures) {
		const { namespace: baseNamespace, path } = splitTextureId(id)
		if (baseNamespace !== namespace) {
			warnings.push(translate('file.import.other_namespace', id, namespace))
			continue
		}
		const bytes = await readImage(getTextureImagePath(id))
		if (!bytes) {
			warnings.push(translate('file.import.missing_image', id))
			continue
		}
		bases.push({ ...splitBasePath(path), image: pngToDataURL(bytes) })
	}

	const permutations: IPaletteFile['permutations'] = []
	for (const [suffix, id] of Object.entries(source.permutations)) {
		const bytes = await readImage(getPaletteImagePath(id, version))
		const pixels = bytes && (await decodePng(bytes))
		if (!pixels) {
			warnings.push(translate('file.import.missing_image', id))
			continue
		}
		permutations.push({ suffix, colors: colorsFromPixels(pixels.data) })
	}

	return {
		warnings,
		file: {
			format_version: PALETTE_SET_FORMAT_VERSION,
			name: getSetName(source.palette_key),
			target_minecraft_version: version,
			atlas,
			namespace,
			resource_pack: packRoot ?? '',
			separator: source.separator ?? DEFAULT_SEPARATOR,
			key: colorsFromPixels(keyPixels.data),
			permutations,
			bases,
		},
	}
}
