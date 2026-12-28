// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { blockbench } from '@snavesutit/jestbench'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

const WORK_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'aj-palette-file-'))
const PACK = path.join(WORK_DIR, 'source_pack')
const ATLAS = path.join(PACK, 'assets/minecraft/atlases/blocks.json')

// 1x1 PNGs: gray #808080 and red #ff0000.
const GRAY =
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNoaGj4DwAFhAKAjM1mJgAAAABJRU5ErkJggg=='
const RED =
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=='

function write(root: string, rel: string, content: string | Buffer) {
	fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
	fs.writeFileSync(path.join(root, rel), content)
}

beforeAll(() => {
	write(PACK, 'assets/test/textures/item/armor/cloth.png', Buffer.from(GRAY, 'base64'))
	write(PACK, 'assets/test/textures/palettes/armor/key.png', Buffer.from(GRAY, 'base64'))
	write(PACK, 'assets/test/textures/palettes/armor/red.png', Buffer.from(RED, 'base64'))
	write(
		PACK,
		'assets/minecraft/atlases/blocks.json',
		JSON.stringify({
			sources: [
				{
					type: 'paletted_permutations',
					textures: ['test:item/armor/cloth'],
					palette_key: 'test:palettes/armor/key',
					permutations: { red: 'test:palettes/armor/red' },
				},
			],
		})
	)
})

afterAll(() => fs.rmSync(WORK_DIR, { recursive: true, force: true }))

/** Imports the fixture pack's set into a new tab. */
const IMPORT = `async (atlas) => {
	const aj = window.AnimatedJava
	const result = await aj.palettes.readAtlasFile(atlas, '26.2')
	await aj.paletteSetFormat.importSources(result.sources, '26.2')
	return aj.palettes.getPaletteSets()[0]
}`

const PIXEL = `(texture) => Array.from(texture.ctx.getImageData(0, 0, 1, 1).data)`

describe('Permutation Set files', () => {
	it('imports a set from a pack as an editable tab', async () => {
		const result = await blockbench.evaluate(
			async (args: { atlas: string; importSource: string }) => {
				const set = await new Function(`return ${args.importSource}`)()(args.atlas)
				const data = set.palette_set
				const out = {
					format: Format.id,
					name: set.name,
					key: data.key.colors,
					permutations: data.permutations.map((p: any) => [p.suffix, p.strip.colors]),
					textures: Texture.all.map(t => [t.name, t.folder]),
					strips: Texture.all.filter((t: any) => t.palette_strip?.strip).length,
					settings: Project!.palette_file,
				}
				await Project!.close(true)
				return out
			},
			{ atlas: ATLAS, importSource: IMPORT }
		)
		expect(result.format).toBe('animated-java:format/palette_set')
		expect(result.name).toBe('armor')
		expect(result.key).toEqual(['#808080ff'])
		expect(result.permutations).toEqual([['red', ['#ff0000ff']]])
		expect(result.textures).toEqual(
			expect.arrayContaining([
				['cloth.png', 'item/armor'],
				['cloth_red', ''],
			])
		)
		expect(result.strips).toBe(2)
		expect(result.settings).toMatchObject({
			atlas: 'blocks',
			namespace: 'test',
			target_minecraft_version: '26.2',
		})
	})

	it('imports through the dialog the way a user does', async () => {
		const result = await blockbench.evaluate(
			async (args: { atlas: string }) => {
				const aj = (window as any).AnimatedJava
				const errors: string[] = []
				const onError = console.error
				console.error = (...args: unknown[]) => {
					errors.push(args.map(String).join(' '))
				}
				try {
					const read = await aj.palettes.readAtlasFile(args.atlas, '26.2', false)
					aj.paletteSetFormat.openImportDialog(read.sources)
					await Dialog.open!.confirm()
					const deadline = Date.now() + 20_000
					while (!aj.palettes.getPaletteSets().length && Date.now() < deadline) {
						await new Promise(resolve => setTimeout(resolve, 100))
					}
					const out = {
						sets: aj.palettes.getPaletteSets().length,
						dialogOpen: !!Dialog.open,
						errors,
					}
					await Project!.close(true)
					return out
				} finally {
					console.error = onError
				}
			},
			{ atlas: ATLAS }
		)
		expect(result).toEqual({ sets: 1, dialogOpen: false, errors: [] })
	})

	it('starts an empty set without errors, and shows palettes as they are added', async () => {
		const result = await blockbench.evaluate(async () => {
			const g = globalThis as any
			const aj = g.AnimatedJava
			const errors: string[] = []
			const onError = console.error
			console.error = (...args: unknown[]) => {
				errors.push(args.map(String).join(' '))
			}
			try {
				g.newProject(g.Formats['animated-java:format/palette_set'])
				const wait = () => new Promise(resolve => setTimeout(resolve, 300))
				await wait()
				const settingsDialog = Dialog.open?.id
				Dialog.open?.close?.()
				const set = aj.palettes.getPaletteSets()[0]
				const strips = () => Texture.all.filter((t: any) => t.palette_strip?.strip).length
				const empty = strips()
				const data = structuredClone(set.palette_set)
				data.key = { colors: ['#808080ff'] }
				data.permutations.push({
					uuid: 'red',
					suffix: 'red',
					strip: { colors: ['#ff0000ff'] },
				})
				aj.palettes.editPaletteSet(set, data)
				await wait()
				const filled = strips()
				await Project!.close(true)
				return { settingsDialog, empty, filled, errors }
			} finally {
				console.error = onError
			}
		})
		expect(result).toEqual({
			settingsDialog: 'animated_java:palette_set_settings',
			empty: 0,
			filled: 2,
			errors: [],
		})
	})

	it('edits a palette by painting its texture, and undoes it', async () => {
		const result = await blockbench.evaluate(
			async (args: { importSource: string; atlas: string; pixel: string }) => {
				const set = await new Function(`return ${args.importSource}`)()(args.atlas)
				const pixel = new Function(`return ${args.pixel}`)()
				const wait = () => new Promise(resolve => setTimeout(resolve, 300))
				const strip = (name: string) =>
					Texture.all.find((t: any) => t.palette_strip?.strip && t.name === name)!
				const recolor = () =>
					Texture.all.find((t: any) => t.palette_generated?.set === set.uuid)!

				const paint = (texture: Texture, color: string) =>
					texture.edit(
						(canvas: HTMLCanvasElement) => {
							const ctx = canvas.getContext('2d')!
							ctx.fillStyle = color
							ctx.fillRect(0, 0, 1, 1)
						},
						{ method: 'canvas', no_undo: false }
					)

				paint(strip('red'), '#0000ff')
				await wait()
				const painted = {
					colors: set.palette_set.permutations[0].strip.colors,
					recolor: pixel(recolor()),
				}

				paint(strip('Key'), '#00ff00')
				await wait()
				const key = { colors: set.palette_set.key.colors, texture: pixel(strip('Key')) }

				Undo.undo()
				Undo.undo()
				await wait()
				const undone = {
					colors: set.palette_set.permutations[0].strip.colors,
					texture: pixel(strip('red')),
				}
				await Project!.close(true)
				return { painted, key, undone }
			},
			{ importSource: IMPORT, atlas: ATLAS, pixel: PIXEL }
		)
		expect(result.painted.colors).toEqual(['#0000ffff'])
		expect(result.painted.recolor).toEqual([0, 0, 255, 255])
		expect(result.key.colors).toEqual(['#808080ff'])
		expect(result.key.texture).toEqual([128, 128, 128, 255])
		expect(result.undone.colors).toEqual(['#ff0000ff'])
		expect(result.undone.texture).toEqual([255, 0, 0, 255])
	})

	it('saves, reopens and exports into a pack, keeping its other atlas sources', async () => {
		const file = path.join(WORK_DIR, 'armor.ajpalette')
		const exportPack = path.join(WORK_DIR, 'export_pack')
		const other = { type: 'minecraft:directory', source: 'block', prefix: 'block/' }
		write(
			exportPack,
			'assets/minecraft/atlases/blocks.json',
			JSON.stringify({ sources: [other] })
		)

		const saved = await blockbench.evaluate(
			async (args: { importSource: string; atlas: string; file: string; pack: string }) => {
				await new Function(`return ${args.importSource}`)()(args.atlas)
				Project!.palette_file!.resource_pack = args.pack
				const saved = (window as any).AnimatedJava.paletteSetFormat.savePaletteSetProject(
					args.file
				)
				await Project!.close(true)
				return saved
			},
			{ importSource: IMPORT, atlas: ATLAS, file, pack: exportPack }
		)
		const model = JSON.parse(fs.readFileSync(file, 'utf-8'))

		const reopened = await blockbench.evaluate(
			async (args: { model: unknown; file: string }) => {
				const aj = (window as any).AnimatedJava
				await aj.paletteSetFormat.openPaletteFile(
					aj.palettes.parsePaletteFile(args.model),
					args.file
				)
				const out = {
					name: Project!.name,
					saved: Project!.saved,
					permutations: aj.palettes.getPaletteSets()[0].palette_set.permutations.length,
				}
				await aj.paletteSetFormat.exportActivePaletteSet()
				await Project!.close(true)
				return out
			},
			{ model, file }
		)
		const result = { saved, reopened }
		expect(result.saved).toBe(true)
		expect(result.reopened).toEqual({ name: 'armor', saved: true, permutations: 1 })

		const atlas = JSON.parse(
			fs.readFileSync(path.join(exportPack, 'assets/minecraft/atlases/blocks.json'), 'utf-8')
		)
		expect(atlas.sources).toEqual([
			other,
			{
				type: 'paletted_permutations',
				textures: ['test:item/armor/cloth'],
				palette_key: 'test:palettes/armor/key',
				permutations: { red: 'test:palettes/armor/palettes/red' },
			},
		])
		for (const image of [
			'assets/test/textures/item/armor/cloth.png',
			'assets/test/textures/palettes/armor/key.png',
			'assets/test/textures/palettes/armor/palettes/red.png',
		]) {
			expect(fs.existsSync(path.join(exportPack, image))).toBe(true)
		}
	})

	it('leaves a pack alone when its atlas file is broken', async () => {
		const pack = path.join(WORK_DIR, 'broken_pack')
		write(pack, 'assets/minecraft/atlases/blocks.json', 'not json')
		await blockbench.evaluate(
			async (args: { importSource: string; atlas: string; pack: string }) => {
				await new Function(`return ${args.importSource}`)()(args.atlas)
				Project!.palette_file!.resource_pack = args.pack
				// The error dialog would wait for a click, so close it as it opens.
				const timer = setInterval(() => Dialog.open?.close?.(), 100)
				await (window as any).AnimatedJava.paletteSetFormat.exportActivePaletteSet()
				clearInterval(timer)
				Dialog.open?.close?.()
				await Project!.close(true)
			},
			{ importSource: IMPORT, atlas: ATLAS, pack }
		)
		expect(
			fs.readFileSync(path.join(pack, 'assets/minecraft/atlases/blocks.json'), 'utf-8')
		).toBe('not json')
		expect(fs.existsSync(path.join(pack, 'assets/test'))).toBe(false)
	})
})
