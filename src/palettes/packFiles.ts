// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { mergeAtlasSource } from './atlasFile'
import { toSuffix } from './checks'
import { buildProjectSetSource } from './projectSource'
import type { PaletteColors } from './recolor'
import { isValidAtlasName, isValidNamespace, isValidResourcePath } from './setFile'
import type { IPalettedPermutationsSource, IPaletteSetData } from './types'

export class PackExportError extends Error {}

export interface IPackExportInput {
	version: string
	namespace: string
	/** The atlas the source is added to, like `blocks`. */
	atlas: string
	/** Names the set's folder under `textures/palettes/`. */
	name: string
	/** A project set: its strips hold colors. Its `bases` are ignored in favor of `bases` below. */
	data: IPaletteSetData
	/** The set's bases, in order. `path` is under `textures/`, like `block/armor`. */
	bases: Array<{ path: string; png: Uint8Array }>
	encodePng: (colors: PaletteColors) => Uint8Array
}

export interface IPackFiles {
	/** Pack-relative path -> content, for the images. */
	images: Map<string, Uint8Array>
	/** Pack-relative path of the atlas file the source goes in. */
	atlasPath: string
	source: IPalettedPermutationsSource
}

/**
 * Works out everything a pack export writes: the base and palette images, and the atlas source.
 * @throws {PackExportError} When the namespace or a base path can't be used in a resource id.
 */
export function buildPackFiles(input: IPackExportInput): IPackFiles {
	const { version, namespace, atlas, name, data, bases, encodePng } = input
	if (!isValidNamespace(namespace)) {
		throw new PackExportError(`"${namespace}" isn't a valid namespace.`)
	}
	if (!isValidAtlasName(atlas)) {
		throw new PackExportError(`"${atlas}" isn't a valid atlas name.`)
	}
	const invalid = bases.map(base => base.path).filter(path => !isValidResourcePath(path))
	if (invalid.length) {
		throw new PackExportError(
			`These base paths can't be used in a resource id: ${invalid.join(', ')}`
		)
	}

	const { source, strips } = buildProjectSetSource({
		data,
		baseIds: bases.map(base => `${namespace}:${base.path}`),
		version,
		namespace,
		folder: toSuffix(name),
	})
	const images = new Map<string, Uint8Array>()
	for (const base of bases) {
		images.set(`assets/${namespace}/textures/${base.path}.png`, base.png)
	}
	for (const strip of strips) images.set(strip.assetPath, encodePng(strip.colors))
	return { images, atlasPath: `assets/minecraft/atlases/${atlas}.json`, source }
}

/**
 * The atlas file's new text after adding the source.
 * @throws {PackExportError} When the existing atlas file isn't a usable atlas.
 */
export function mergeIntoAtlas(existing: string | undefined, files: IPackFiles): string {
	try {
		return mergeAtlasSource(existing, files.source)
	} catch (e) {
		throw new PackExportError(
			`${files.atlasPath} can't be updated, so it was left alone: ${(e as Error).message}`
		)
	}
}
