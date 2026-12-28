// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { DEFAULT_SEPARATOR } from './atlas'
import { joinPath, readDiskText, writeDiskFile } from './host'
import { buildPackFiles, mergeIntoAtlas } from './packFiles'
import { encodeColorsAsPng } from './preview'
import { getBasePath, type IPaletteFile } from './setFile'
import { createSetData } from './sets'

function dataURLToBytes(dataURL: string): Uint8Array {
	const binary = atob(dataURL.slice(dataURL.indexOf(',') + 1))
	return Uint8Array.from(binary, char => char.charCodeAt(0))
}

/**
 * Writes a Permutation Set into a resource pack folder: its base and palette images, and its
 * source added to the pack's atlas file. The atlas is written last, so a failure part-way never
 * leaves it pointing at images that don't exist.
 * @returns How many files were written.
 * @throws {PackExportError} When the file can't be written to a pack as it is.
 */
export async function exportSetToPack(file: IPaletteFile, packRoot: string): Promise<number> {
	const files = buildPackFiles({
		version: file.target_minecraft_version,
		namespace: file.namespace,
		atlas: file.atlas,
		name: file.name,
		data: createSetData({
			separator: file.separator || DEFAULT_SEPARATOR,
			key: { colors: file.key },
			permutations: file.permutations.map(p => ({
				uuid: p.suffix,
				suffix: p.suffix,
				strip: { colors: p.colors },
			})),
		}),
		bases: file.bases.map(base => ({
			path: getBasePath(base),
			png: dataURLToBytes(base.image),
		})),
		encodePng: encodeColorsAsPng,
	})

	const atlasFile = joinPath(packRoot, files.atlasPath)
	const atlas = mergeIntoAtlas(await readDiskText(atlasFile), files)
	for (const [assetPath, bytes] of files.images) {
		await writeDiskFile(joinPath(packRoot, assetPath), bytes)
	}
	await writeDiskFile(atlasFile, atlas)
	return files.images.size + 1
}
