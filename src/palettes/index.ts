// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

/**
 * Paletted permutations: Permutation Sets that recolor base textures with palettes, the way
 * Minecraft's `paletted_permutations` atlas source does, and generate a texture per recolor.
 *
 * This module has no Animated Java imports outside `host.ts`. Hosts use it only through the API
 * exported here.
 */
import './mods'
import './paint'
import './palettePanel'
import './permutationPanel/permutationPanel'
import './stripTextures'

export { buildAtlasSource, getPaletteId, getSpriteId, supportsSeparator } from './atlas'
export { exportSetToPack } from './exportPack'
export { importPackSource, type IPackImport } from './importPack'
export { PackExportError } from './packFiles'
export {
	compilePaletteFile,
	getFileSet,
	PaletteProjectError,
	populateFromPaletteFile,
} from './paletteFile'
export { buildProjectSetSource } from './projectSource'
export {
	isValidAtlasName,
	isValidNamespace,
	PALETTE_SET_EXTENSION,
	PALETTE_SET_FORMAT_ID,
	PaletteFileParseError,
	parsePaletteFile,
	serializePaletteFile,
	type IPaletteFile,
	type IPaletteFileSettings,
} from './setFile'
export { checkPaletteSet, type IPaletteIssue } from './checks'
export { findPackSources, readAtlasFile, type IFoundSource } from './packSources'
export { findPaletteExportErrors } from './exportChecks'
export { getUsableAtlases } from './host'
export { loadStripIntoPalette, savePaletteToSet } from './palettePanel'
export {
	clearPalettePreviewCache,
	encodeColorsAsPng,
	getBasePixels,
	getStripColors,
	pixelsToDataURL,
	regenerateAllSets,
	savePackImages,
} from './preview'
export {
	applyTextureRemoval,
	createPaletteSet,
	createSetData,
	editPaletteSet,
	getBaseLabel,
	getBaseTextures,
	getCubesUsing,
	getGeneratedSource,
	getGeneratedTextures,
	getPaintTarget,
	getPaletteSet,
	getProtectedRecolors,
	getRemovalUndoAspects,
	getPaletteSets,
	isGeneratedTexture,
	isPaletteSet,
	isPaletteTexture,
	isReferenceSet,
	planTextureRemoval,
	removeTextures,
	repairSetGroups,
	type GeneratedTexture,
	type IGeneratedSource,
	type ITextureRemoval,
	type PaletteSet,
} from './sets'
export type * from './types'
