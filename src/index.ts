// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { PACKAGE } from './constants'
import EVENTS from './util/events'
import './util/lang'
// Blueprint Format
import 'import_folder_recursive:./formats'
// Interface
import 'import_folder_recursive:./dialogs'
import 'import_folder_recursive:./interface'
import 'import_folder_recursive:./panels'
import 'import_folder_recursive:./popups'
// Blockbench Mods
import 'import_folder_recursive:./mods'
// Outliner
import './outliner/interaction'
import './outliner/textDisplay'
import './outliner/vanillaBlockDisplay'
import './outliner/vanillaItemDisplay'
// Compilers
import datapackCompiler from './systems/datapackCompiler'
// Minecraft Systems
import './systems/minecraft/assetManager'
import './systems/minecraft/blockstateManager'
import './systems/minecraft/fontManager'
import './systems/minecraft/fontRenderer'
import './systems/minecraft/registryManager'
import './systems/minecraft/versionManager'
// Shaders
import 'import_folder_recursive:./shaders'
// Misc imports
import { openChangelogDialog } from './dialogs/changelog/changelog'
import {
	debugExportProgressDialog,
	openExportProgressDialog,
} from './dialogs/exportProgress/exportProgress'
import { openUnexpectedErrorDialog } from './dialogs/unexpectedError/unexpectedError'
import { BLUEPRINT_FORMAT } from './formats/blueprint'
import { BLUEPRINT_CODEC } from './formats/blueprint/codec'
import { getCollection, saveCollection } from './collections'
import { exportCollection } from './collections/exportCollection'
import {
	COLLECTION_CODEC,
	exportActiveCollectionTab,
	openCollection,
	saveCollectionProject,
} from './formats/collection'
import * as paletteSetFormat from './formats/paletteSet'
import { exportAll } from './interface/animatedJavaBarItem'
import { Interaction } from './outliner/interaction'
import { TextDisplay } from './outliner/textDisplay'
import { debugBlockState, VanillaBlockDisplay } from './outliner/vanillaBlockDisplay'
import { VanillaItemDisplay } from './outliner/vanillaItemDisplay'
import { checkForIncompatabilities } from './popups/incompatability/incompatability'
import { openInstallPopup } from './popups/installed/installed'
import './prism/mcfunctionPrism'
import {
	applyEnchantmentGlintToMesh,
	removeEnchantmentGlintFromMesh,
} from './shaders/enchantmentGlint'
import { hashAnimations, renderProjectAnimations } from './systems/animationRenderer'
import { cleanupExportedFiles } from './systems/cleaner'
import TELLRAW from './systems/datapackCompiler/tellraw'
import { exportProject } from './systems/exporter'
import * as assetManager from './systems/minecraft/assetManager'
import * as blockModelManager from './systems/minecraft/blockModelManager'
import { BLOCKSTATE_REGISTRY, getBlockState } from './systems/minecraft/blockstateManager'
import { MinecraftFont } from './systems/minecraft/fontManager'
import * as itemModelManager from './systems/minecraft/itemModelManager'
import * as previewResourcePack from './systems/minecraft/previewResourcePack'
import './systems/minecraft/registryManager'
import resourcepackCompiler from './systems/resourcepackCompiler'
import { hashRig, renderRig } from './systems/rigRenderer'
import {
	isDataPackPath,
	isResourcePackPath,
	parseResourcePackPath,
	toSmallCaps,
} from './util/minecraftUtil'
import * as palettes from './palettes'
import * as textureSlots from './textureSlots'
import * as animationPreview from './animationPreview'
import { Variant } from './variants'

declare global {
	interface Window {
		AnimatedJava: typeof AnimatedJavaApi
	}
	// eslint-disable-next-line @typescript-eslint/naming-convention
	const AnimatedJava: typeof AnimatedJavaApi
}
// eslint-disable-next-line @typescript-eslint/naming-convention
const AnimatedJavaApi = {
	parseResourcePackPath,
	datapackCompiler,
	resourcepackCompiler,
	Variant,
	textureSlots,
	palettes,
	paletteSetFormat,
	animationPreview,
	openExportProgressDialog,
	debugExportProgressDialog,
	isResourcePackPath,
	isDataPackPath,
	openUnexpectedErrorDialog,
	BLUEPRINT_FORMAT,
	BLUEPRINT_CODEC,
	TextDisplay,
	MinecraftFont,
	assetManager,
	itemModelManager,
	blockModelManager,
	previewResourcePack,
	VanillaItemDisplay,
	VanillaBlockDisplay,
	Interaction,
	debugBlockState,
	BLOCKSTATE_REGISTRY,
	exportProject,
	// Export-pipeline stages, exposed for the test suite.
	renderRig,
	hashRig,
	renderProjectAnimations,
	hashAnimations,
	openInstallPopup,
	exportAll,
	// Blueprint Collections, exposed for the test suite.
	getCollection,
	saveCollection,
	exportCollection,
	COLLECTION_CODEC,
	openCollection,
	saveCollectionProject,
	exportActiveCollectionTab,
	removeCubesAssociatedWithTexture(texture: Texture) {
		const cubes = Cube.all.filter(cube =>
			Object.values(cube.faces).some(face => face.texture === texture.uuid)
		)
		Undo.initEdit({ elements: cubes, outliner: true, textures: [texture] })
		cubes.forEach(cube => cube.remove())
		texture.remove()
		Undo.finishEdit('Remove Cubes Associated With Texture')
	},
	cleanupExportedFiles,
	openChangelogDialog,
	checkForIncompatabilities,
	toSmallCharacters: toSmallCaps,
	printMinecraftFontSheet: async () => {
		if (!Project?.animated_java?.target_minecraft_version) {
			throw new Error('No target Minecraft version set for project!')
		}
		const fontJson = await assetManager.getJSONAsset(
			Project.animated_java.target_minecraft_version,
			'assets/minecraft/font/include/default.json'
		)
		return fontJson.providers[0].chars.map(
			(characters: string, i: number) => `${i}: ` + characters.split('').join(' ')
		)
	},
	TELLRAW,
	getBlockState,
	applyEnchantmentGlintToMesh,
	removeEnchantmentGlintFromMesh,
}
window.AnimatedJava = AnimatedJavaApi

// Uninstall events
EVENTS.EXTRACT_MODS.subscribe(() => {
	// @ts-expect-error Cannot delete type that isn't optional
	delete window.AnimatedJava
})

EVENTS.PLUGIN_FINISHED_LOADING.subscribe(() => {
	if (checkForIncompatabilities()) return

	const lastVersion = localStorage.getItem('animated-java-last-version')
	if (lastVersion !== PACKAGE.version) {
		localStorage.setItem('animated-java-last-version', PACKAGE.version)
		openChangelogDialog()
	}
})

import './plugin'
