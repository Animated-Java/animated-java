// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerProjectPatch } from 'blockbench-patch-manager'
import { translate } from './host'
import { regenerateAllSets } from './preview'
import { colorsFromPixels, pixelsFromColors, type PaletteColors } from './recolor'
import { PALETTE_SET_FORMAT_ID } from './setFile'
import { getPaletteSets, isPaletteSet } from './sets'

/** What a strip texture shows: the set's key, or one permutation's palette. */
export interface IStripTextureData {
	/** UUID of the set's group. */
	set: string
	/** `'key'` or a permutation's UUID. */
	strip: string
}

export const KEY_STRIP = 'key'

declare global {
	// @ts-expect-error - Broken BB types
	interface Texture {
		/** Set on a texture that shows one of a set's palettes. Empty on every other texture. */
		palette_strip: IStripTextureData | Record<string, never>
	}
}

export function isStripTexture(
	texture: Texture | undefined | null | false
): texture is Texture & { palette_strip: IStripTextureData } {
	return !!texture && typeof (texture.palette_strip as IStripTextureData)?.set === 'string'
}

const stripGroupName = () => translate('file.strips_group')

/** Strip texture -> the colors it was last made equal to, to tell paint from set edits. */
const SYNCED = new WeakMap<Texture, string>()

const readColors = (texture: Texture): PaletteColors =>
	colorsFromPixels(
		texture.ctx.getImageData(0, 0, texture.canvas.width, texture.canvas.height).data
	)

function drawColors(texture: Texture, colors: PaletteColors) {
	const width = Math.max(colors.length, 1)
	texture.edit(
		canvas => {
			canvas.width = width
			canvas.height = 1
			const image = new ImageData(pixelsFromColors(colors), width, 1)
			canvas.getContext('2d')!.putImageData(image, 0, 0)
		},
		{ method: 'canvas', no_undo: true }
	)
	texture.internal = true
	texture.saved = true
}

function getStripGroup(): TextureGroup {
	const name = stripGroupName()
	const existing = TextureGroup.all.find(group => !isPaletteSet(group) && group.name === name)
	return existing ?? new TextureGroup({ name }).add(false)
}

let reconciling = false
let scheduled: number | undefined

/** Reconciles on the next frame. Strokes fire many edits, and undo restores images after it fires. */
function scheduleReconcile() {
	scheduled ??= requestAnimationFrame(() => {
		scheduled = undefined
		reconcileAndRedraw()
	})
}

/**
 * Keeps one paintable texture per palette that has colors of the file's set, in step with the set's data. Painting
 * a palette's texture edits that palette, and anything that changes the set (the properties
 * dialog, undo) redraws the textures. Painting the key is undone, since a base's pixels are in the
 * key's colors and would stop matching.
 * @returns Whether the set's palettes changed, so its recolors need redrawing.
 */
export function reconcileStripTextures(): boolean {
	const [set] = getPaletteSets()
	if (reconciling || !set) return false
	reconciling = true
	let changed = false
	try {
		const { key, permutations } = set.palette_set
		const wanted = [
			{ id: KEY_STRIP, name: translate('dialog.set.key'), strip: key },
			...permutations.map(p => ({ id: p.uuid, name: p.suffix, strip: p.strip })),
		].filter(({ strip }) => strip.colors?.length)
		const existing = Texture.all.filter(isStripTexture)
		for (const texture of existing) {
			if (!wanted.some(w => w.id === texture.palette_strip.strip)) texture.remove(true)
		}

		for (const { id, name, strip } of wanted) {
			const colors = strip.colors!
			let texture = existing.find(t => t.palette_strip.strip === id)
			if (!texture) {
				texture = new Texture({ name, group: getStripGroup().uuid }).add(false)
				texture.palette_strip = { set: set.uuid, strip: id }
				// Undoing a stroke restores the image after the undo event, so wait for it to load.
				texture.img.addEventListener('load', scheduleReconcile)
				drawColors(texture, colors)
				SYNCED.set(texture, JSON.stringify(colors))
				continue
			}
			texture.name = name
			const synced = SYNCED.get(texture)
			const painted = readColors(texture)
			if (JSON.stringify(colors) !== synced) {
				drawColors(texture, colors)
				SYNCED.set(texture, JSON.stringify(colors))
			} else if (JSON.stringify(painted) !== synced) {
				if (id === KEY_STRIP) {
					drawColors(texture, colors)
					Blockbench.showQuickMessage(translate('file.key_not_paintable'), 4000)
				} else {
					const owner = permutations.find(p => p.uuid === id)!
					owner.strip = { colors: painted }
					SYNCED.set(texture, JSON.stringify(painted))
					changed = true
				}
			}
		}
	} finally {
		reconciling = false
	}
	return changed
}

/** Reconciles now, and redraws the set's recolors if painting changed a palette. */
function reconcileAndRedraw() {
	if (reconcileStripTextures()) void regenerateAllSets()
}

registerProjectPatch({
	id: 'animated_java:palettes/strip-textures',

	condition: ({ project }) => project.format.id === PALETTE_SET_FORMAT_ID,

	apply() {
		const onEdit = () => reconcileAndRedraw()
		Blockbench.on('edit_texture', scheduleReconcile)
		Blockbench.on('finish_edit', onEdit)
		Blockbench.on('undo', onEdit)
		Blockbench.on('redo', onEdit)
		reconcileAndRedraw()
		return { onEdit }
	},

	revert({ onEdit }) {
		Blockbench.removeListener('edit_texture', scheduleReconcile)
		Blockbench.removeListener('finish_edit', onEdit)
		Blockbench.removeListener('undo', onEdit)
		Blockbench.removeListener('redo', onEdit)
		if (scheduled) cancelAnimationFrame(scheduled)
		scheduled = undefined
	},
})
