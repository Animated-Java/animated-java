// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { beforeAll, describe, expect, it } from '@jest/globals'
import { mergeAtlasSource } from '../../palettes/atlasFile'
import { buildPackFiles, mergeIntoAtlas, PackExportError } from '../../palettes/packFiles'
import {
	getBasePath,
	getSetName,
	PALETTE_SET_FORMAT_VERSION,
	PaletteFileParseError,
	parsePaletteFile,
	serializePaletteFile,
	splitBasePath,
	type IPaletteFile,
} from '../../palettes/setFile'
import { createSetData } from '../../palettes/sets'
import type { IPalettedPermutationsSource } from '../../palettes/types'

beforeAll(() => {
	;(globalThis as Record<string, unknown>).compareVersions = (a: string, b: string) => {
		const pa = a.split('.').map(Number)
		const pb = b.split('.').map(Number)
		for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
			const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
			if (diff) return diff > 0
		}
		return false
	}
})

const FILE: IPaletteFile = {
	format_version: PALETTE_SET_FORMAT_VERSION,
	name: 'armor',
	target_minecraft_version: '26.2',
	atlas: 'blocks',
	namespace: 'mymod',
	resource_pack: '',
	separator: '_',
	key: ['#e0e0e0ff', '#808080ff'],
	permutations: [{ suffix: 'gold', colors: ['#ffff00ff', '#aa8800ff'] }],
	bases: [{ name: 'cloth', folder: 'item/armor', image: 'data:image/png;base64,AA==' }],
}

const SOURCE: IPalettedPermutationsSource = {
	type: 'paletted_permutations',
	textures: ['mymod:item/armor/cloth'],
	palette_key: 'mymod:palettes/armor/key',
	permutations: { gold: 'mymod:palettes/armor/palettes/gold' },
}

describe('palette set file', () => {
	it('round-trips through serialize and parse', () => {
		expect(parsePaletteFile(JSON.parse(serializePaletteFile(FILE)))).toEqual(FILE)
	})

	it.each([
		['a non-object', 5],
		['a missing format_version', { ...FILE, format_version: undefined }],
		['a newer format_version', { ...FILE, format_version: 99 }],
		['a bad key color', { ...FILE, key: ['red'] }],
		['a non-list permutations', { ...FILE, permutations: {} }],
		['a base without an image', { ...FILE, bases: [{ name: 'a', folder: '' }] }],
	])('rejects %s', (_, json) => {
		expect(() => parsePaletteFile(json)).toThrow(PaletteFileParseError)
	})

	it('fills a missing resource_pack with an empty string', () => {
		const { resource_pack, ...rest } = FILE
		expect(resource_pack).toBe('')
		expect(parsePaletteFile(rest).resource_pack).toBe('')
	})

	it('joins and splits base paths', () => {
		expect(getBasePath({ folder: 'item/armor/', name: 'cloth' })).toBe('item/armor/cloth')
		expect(getBasePath({ folder: '', name: 'cloth' })).toBe('cloth')
		expect(splitBasePath('item/armor/cloth')).toEqual({ folder: 'item/armor', name: 'cloth' })
		expect(splitBasePath('cloth')).toEqual({ folder: '', name: 'cloth' })
	})
})

describe('getSetName', () => {
	it.each([
		['minecraft:trims/color_palettes/trim_palette', 'trim_palette'],
		['mymod:palettes/armor/key', 'armor'],
		['mymod:armor_colors', 'armor_colors'],
		['mymod:key', 'key'],
	])('%s -> %s', (id, name) => {
		expect(getSetName(id)).toBe(name)
	})
})

describe('mergeAtlasSource', () => {
	it('creates an atlas when the file is missing', () => {
		expect(JSON.parse(mergeAtlasSource(undefined, SOURCE))).toEqual({ sources: [SOURCE] })
	})

	it('keeps other sources and fields, and replaces the same key', () => {
		const other = { type: 'minecraft:directory', source: 'block', prefix: 'block/' }
		const stale = { ...SOURCE, textures: ['mymod:old'] }
		const existing = JSON.stringify({ extra: 1, sources: [other, stale] })
		expect(JSON.parse(mergeAtlasSource(existing, SOURCE))).toEqual({
			extra: 1,
			sources: [other, SOURCE],
		})
	})

	it.each(['not json', '[]', '{"sources": 3}'])('refuses to overwrite %s', existing => {
		expect(() => mergeAtlasSource(existing, SOURCE)).toThrow()
	})

	it('names the atlas file when it refuses', () => {
		const files = buildPackFiles(input())
		expect(() => mergeIntoAtlas('nope', files)).toThrow(PackExportError)
	})
})

function input(overrides: Partial<Parameters<typeof buildPackFiles>[0]> = {}) {
	return {
		version: '26.2',
		namespace: 'mymod',
		atlas: 'blocks',
		name: 'Armor Colors',
		data: createSetData({
			key: { colors: FILE.key },
			permutations: [
				{ uuid: 'g', suffix: 'gold', strip: { colors: FILE.permutations[0].colors } },
			],
		}),
		bases: [{ path: 'item/armor/cloth', png: new Uint8Array([1]) }],
		encodePng: (colors: string[]) => new Uint8Array(colors.length),
		...overrides,
	}
}

describe('buildPackFiles', () => {
	it('lists the base and palette images and the source', () => {
		const files = buildPackFiles(input())
		expect([...files.images.keys()].sort()).toEqual([
			'assets/mymod/textures/item/armor/cloth.png',
			'assets/mymod/textures/palettes/armor_colors/key.png',
			'assets/mymod/textures/palettes/armor_colors/palettes/gold.png',
		])
		expect(files.atlasPath).toBe('assets/minecraft/atlases/blocks.json')
		expect(files.source).toEqual({
			type: 'paletted_permutations',
			textures: ['mymod:item/armor/cloth'],
			palette_key: 'mymod:palettes/armor_colors/key',
			permutations: { gold: 'mymod:palettes/armor_colors/palettes/gold' },
		})
	})

	it('writes to any atlas, like armor_trims', () => {
		expect(buildPackFiles(input({ atlas: 'armor_trims' })).atlasPath).toBe(
			'assets/minecraft/atlases/armor_trims.json'
		)
	})

	it('uses the textures/palettes/ ids from 26.3', () => {
		const { source } = buildPackFiles(input({ version: '26.3' }))
		expect(source.palette_key).toBe('mymod:armor_colors/key')
	})

	it('rejects base paths and namespaces a resource id can not hold', () => {
		expect(() =>
			buildPackFiles(input({ bases: [{ path: 'Item/Cloth', png: new Uint8Array() }] }))
		).toThrow(PackExportError)
		expect(() => buildPackFiles(input({ namespace: 'My Mod' }))).toThrow(PackExportError)
		expect(() => buildPackFiles(input({ atlas: '../blocks' }))).toThrow(PackExportError)
	})
})
