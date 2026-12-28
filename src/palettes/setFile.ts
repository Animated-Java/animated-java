// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import type { PaletteColors } from './recolor'

export const PALETTE_SET_EXTENSION = 'ajpalette'
export const PALETTE_SET_FORMAT_VERSION = 1
export const PALETTE_SET_FORMAT_ID = 'animated-java:format/palette_set'

/** What a Permutation Set file's tab knows beyond the set itself. */
export interface IPaletteFileSettings {
	target_minecraft_version: string
	/** The atlas the set's source is written to, like `blocks`. */
	atlas: string
	/** Namespace of the set's base textures and palettes. */
	namespace: string
	/** Pack folder exports go to. Relative paths (`./`, `../`) resolve against the file. */
	resource_pack: string
}

export interface IPaletteFileBase {
	/** Texture name without `.png`. */
	name: string
	/** Folder under `textures/`, like `block/armor`. Empty for the root. */
	folder: string
	/** PNG data URL. */
	image: string
}

export interface IPaletteFile extends IPaletteFileSettings {
	format_version: number
	name: string
	separator: string
	key: PaletteColors
	permutations: Array<{ suffix: string; colors: PaletteColors }>
	bases: IPaletteFileBase[]
}

declare module '@blockbench-types/generated/io/project' {
	export interface ModelProject {
		palette_file?: IPaletteFileSettings
	}
}

export class PaletteFileParseError extends Error {}

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

const isStringArray = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every(item => typeof item === 'string')

function readString(json: Record<string, unknown>, key: string): string {
	const value = json[key]
	if (typeof value !== 'string') throw new PaletteFileParseError(`"${key}" must be a string.`)
	return value
}

function readColors(value: unknown, what: string): PaletteColors {
	if (!isStringArray(value) || value.some(color => !/^#[0-9a-f]{8}$/i.test(color))) {
		throw new PaletteFileParseError(`${what} must be a list of #rrggbbaa colors.`)
	}
	return value
}

/**
 * Validates a parsed `.ajpalette` file.
 * @throws {PaletteFileParseError} When the file isn't a usable Permutation Set.
 */
export function parsePaletteFile(json: unknown): IPaletteFile {
	if (!isObject(json)) throw new PaletteFileParseError('File must be a JSON object.')
	const version = json.format_version
	if (typeof version !== 'number') {
		throw new PaletteFileParseError('File is missing its format_version.')
	}
	if (version > PALETTE_SET_FORMAT_VERSION) {
		throw new PaletteFileParseError(
			`Format version ${version} is newer than this version of Animated Java supports.`
		)
	}

	if (!Array.isArray(json.permutations) || !Array.isArray(json.bases)) {
		throw new PaletteFileParseError('"permutations" and "bases" must be lists.')
	}
	const permutations = json.permutations.map((entry: unknown, i) => {
		if (!isObject(entry)) throw new PaletteFileParseError(`Permutation ${i} must be an object.`)
		return {
			suffix: readString(entry, 'suffix'),
			colors: readColors(entry.colors, `Permutation ${i}'s colors`),
		}
	})
	const bases = json.bases.map((entry: unknown, i) => {
		if (!isObject(entry)) throw new PaletteFileParseError(`Base ${i} must be an object.`)
		return {
			name: readString(entry, 'name'),
			folder: readString(entry, 'folder'),
			image: readString(entry, 'image'),
		}
	})

	return {
		format_version: version,
		name: readString(json, 'name'),
		target_minecraft_version: readString(json, 'target_minecraft_version'),
		atlas: readString(json, 'atlas'),
		namespace: readString(json, 'namespace'),
		resource_pack: typeof json.resource_pack === 'string' ? json.resource_pack : '',
		separator: readString(json, 'separator'),
		key: readColors(json.key, 'The key'),
		permutations,
		bases,
	}
}

export function serializePaletteFile(file: IPaletteFile): string {
	return JSON.stringify(file, null, '\t')
}

const RESOURCE_PATH_PATTERN = /^[a-z0-9_.-]+(\/[a-z0-9_.-]+)*$/
const NAMESPACE_PATTERN = /^[a-z0-9_.-]+$/

export const isValidNamespace = (namespace: string) => NAMESPACE_PATTERN.test(namespace)

/** Atlas names are file names in `assets/minecraft/atlases/`, so they use the namespace characters. */
export const isValidAtlasName = isValidNamespace

/** The path of a base under `textures/`, like `block/armor/gold`. */
export function getBasePath(base: Pick<IPaletteFileBase, 'name' | 'folder'>): string {
	const folder = base.folder.replace(/^\/+|\/+$/g, '')
	return folder ? `${folder}/${base.name}` : base.name
}

/** Whether `path` can be a resource path: lowercase letters, digits and `_ . -`, split by `/`. */
export const isValidResourcePath = (path: string) => RESOURCE_PATH_PATTERN.test(path)

/** Splits a texture id into its namespace and the path under `textures/`. */
export function splitTextureId(id: string): { namespace: string; path: string } {
	const index = id.indexOf(':')
	return index === -1
		? { namespace: 'minecraft', path: id }
		: { namespace: id.slice(0, index), path: id.slice(index + 1) }
}

/** Splits a path under `textures/` into a base's `folder` and `name`. */
export function splitBasePath(path: string): Pick<IPaletteFileBase, 'name' | 'folder'> {
	const index = path.lastIndexOf('/')
	return index === -1
		? { folder: '', name: path }
		: { folder: path.slice(0, index), name: path.slice(index + 1) }
}

/** A set's name from its key's id: `ns:trims/gold/key` -> `gold`, `ns:armor_colors` -> `armor_colors`. */
export function getSetName(paletteKey: string): string {
	const parts = paletteKey.replace(/^.*:/, '').split('/')
	const last = parts.pop()!
	const name = /^(palette_)?key$/.test(last) && parts.length ? parts.pop()! : last
	return name || 'permutation_set'
}
