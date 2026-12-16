// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { trySyncWithLinkedCollection } from '../collections'
import { getFsModule } from '../constants'
import {
	closeExportProgressDialog,
	openExportProgressDialog,
	setExportProgressPhase,
} from '../dialogs/exportProgress/exportProgress'
import { openUnexpectedErrorDialog } from '../dialogs/unexpectedError/unexpectedError'
import { projectTargetVersionIsAtLeast } from '../formats/blueprint'
import { validateThisProjectsBlueprintSettings } from '../formats/blueprint/settings'
import { resolvePath } from '../util/fileUtil'
import { localize as translate } from '../util/lang'
import { isResourcePackPath, parseResourceLocation } from '../util/minecraftUtil'
import { scrubUndefined } from '../util/misc'
import {
	findPaletteExportErrors,
	getGeneratedSource,
	isPaletteTexture,
	regenerateAllSets,
} from '../palettes'
import {
	getTextureSlots,
	savePreviews,
	TEXTURE_SLOT_COMMANDS_MIN_VERSION,
	verifySlotTextures,
} from '../textureSlots'
import { Stopwatch } from '../util/stopwatch'
import { Variant } from '../variants'
import { hashAnimations, renderProjectAnimations } from './animationRenderer'
import compileDataPack from './datapackCompiler'
import { IntentionalExportError } from './errors'
import { isTintSourceTypeAvailable, TINT_SOURCES_MIN_VERSION } from './minecraft/tintSources'
import { exportPluginBlueprint } from './pluginCompiler'
import resourcepackCompiler from './resourcepackCompiler'
import { hashRig, renderRig } from './rigRenderer'
import { isCubeValid } from './util'

export function getExportPaths() {
	const aj = Project!.animated_java

	const resourcePackFolder = resolvePath(aj.resource_pack)
	const dataPackFolder = resolvePath(aj.data_pack)

	const parsed = parseResourceLocation(aj.blueprint_id)

	// These paths are all relative to the resource pack folder
	const modelExportFolder = PathModule.join(
		'assets',
		parsed.namespace,
		'models',
		'blueprint',
		parsed.path
	)
	const textureExportFolder = PathModule.join(
		'assets',
		parsed.namespace,
		'textures',
		'blueprint',
		parsed.path
	)
	const displayItemPath = PathModule.join(
		'assets/minecraft/models/item/',
		aj.display_item.split(':').at(-1)! + '.json'
	)

	return {
		resourcePackFolder,
		dataPackFolder,
		textureExportFolder,
		modelExportFolder,
		displayItemPath,
	}
}

const PROJECTS_SHOWN_SLOT_NOTICE = new WeakSet<ModelProject>()

/**
 * Explains, once per project per session, that Texture Slots only swap through Variants on this version.
 */
function showOldVersionTextureSlotsNotice() {
	if (!Project || PROJECTS_SHOWN_SLOT_NOTICE.has(Project)) return
	PROJECTS_SHOWN_SLOT_NOTICE.add(Project)
	Blockbench.showToastNotification({
		text: translate(
			'toast.texture_slots_old_version',
			Project.animated_java.target_minecraft_version,
			TEXTURE_SLOT_COMMANDS_MIN_VERSION
		),
		icon: 'info',
		expire: 15000,
	})
}

interface ExportProjectOptions {
	debugMode?: boolean
	/**
	 * Set by a collection export, which applies the collection's settings itself. Otherwise the
	 * project's linked collection, if any, is synced before exporting.
	 */
	collectionUuid?: string
}

async function actuallyExportProject({
	debugMode = false,
	collectionUuid,
}: ExportProjectOptions = {}): Promise<boolean> {
	const aj = Project!.animated_java
	openExportProgressDialog()
	// Wait for the dialog to open
	await new Promise(resolve => requestAnimationFrame(resolve))
	const selectedVariant = Variant.selected
	const restoreSlotPreviews = savePreviews()
	Variant.getDefault().select()
	const stopwatch = new Stopwatch('Project Export').start()
	try {
		for (const slot of getTextureSlots()) {
			verifySlotTextures(slot)
		}
		for (const variant of Variant.all) {
			variant.verifySlotTextures()
		}

		// Verify that all non-external textures have unique names
		const { existsSync } = getFsModule()
		for (const texture of Texture.all) {
			if (texture.path && isResourcePackPath(texture.path) && existsSync(texture.path))
				continue
			// Permutation Sets and their recolors aren't written as files.
			if (isPaletteTexture(texture)) continue
			if (Texture.all.some(t => t !== texture && t.name === texture.name)) {
				throw new IntentionalExportError(
					`Texture name "${texture.name}" is used more than once. Please make sure all textures have unique names.`
				)
			}
		}

		if (!aj.enable_plugin_mode && projectTargetVersionIsAtLeast(TINT_SOURCES_MIN_VERSION)) {
			for (const group of Group.all) {
				if (!group.children.some(child => child instanceof Cube)) continue
				const tint = group.itemModelProperties?.tints.find(
					tint => !isTintSourceTypeAvailable(tint.type, aj.target_minecraft_version)
				)
				if (!tint) continue
				throw new IntentionalExportError(
					translate(
						'misc.failed_to_export.unsupported_tint_source.message',
						group.name,
						tint.type,
						aj.target_minecraft_version
					)
				)
			}
		}

		if (!projectTargetVersionIsAtLeast(TEXTURE_SLOT_COMMANDS_MIN_VERSION)) {
			const animation = Project!.animations.find(animation =>
				(animation.animators.effects?.texture_slot as _Keyframe[] | undefined)?.some(
					kf => Object.keys(kf.texture_slots ?? {}).length > 0
				)
			)
			if (animation) {
				throw new IntentionalExportError(
					translate(
						'misc.failed_to_export.texture_slot_keyframes_old_version.message',
						animation.name,
						aj.target_minecraft_version,
						TEXTURE_SLOT_COMMANDS_MIN_VERSION
					)
				)
			}
		}

		const {
			resourcePackFolder,
			dataPackFolder,
			textureExportFolder,
			modelExportFolder,
			displayItemPath,
		} = getExportPaths()

		// Generated textures' images are baked into plugin mode exports, so they must be current.
		await regenerateAllSets()

		setExportProgressPhase('Rendering Rig...')
		const rig = renderRig(modelExportFolder, textureExportFolder)

		const usedSets = new Set(
			Object.values(rig.textures).flatMap(texture => getGeneratedSource(texture)?.set ?? [])
		)
		const paletteErrors = await findPaletteExportErrors([...usedSets])
		if (paletteErrors.length) {
			throw new IntentionalExportError(
				translate(
					'misc.failed_to_export.palette_errors.message',
					paletteErrors.join('\n\n')
				)
			)
		}

		if (!rig.includes_custom_models && Texture.all.length !== 0) {
			throw new IntentionalExportError(
				translate('misc.failed_to_export.rig_has_textures_but_no_custom_models.message')
			)
		} else if (rig.includes_custom_models && Texture.all.length === 0) {
			throw new IntentionalExportError(
				translate('misc.failed_to_export.rig_has_custom_models_but_no_textures.message')
			)
		}

		if (
			Project!.animated_java.resource_pack_export_mode === 'none' &&
			rig.includes_custom_models
		) {
			closeExportProgressDialog()
			Blockbench.showMessageBox({
				title: translate('misc.failed_to_export.title'),
				message: translate('misc.failed_to_export.custom_models.message'),
				buttons: [translate('misc.failed_to_export.button')],
			})
			return false
		}

		const animations = await renderProjectAnimations(Project!, rig)

		setExportProgressPhase('Hashing Rendered Objects...')
		const rigHash = hashRig(rig)
		const animationHash = hashAnimations(animations)

		if (!aj.enable_plugin_mode) {
			await resourcepackCompiler(aj.target_minecraft_version, {
				rig,
				displayItemPath,
				resourcePackFolder,
				textureExportFolder,
				modelExportFolder,
				debugMode,
				collectionUuid,
			})
		}

		if (!aj.enable_plugin_mode && aj.data_pack_export_mode !== 'none') {
			await compileDataPack(aj.target_minecraft_version, {
				rig,
				animations,
				dataPackFolder,
				rigHash,
				animationHash,
				debugMode,
				collectionUuid,
			})
		}

		if (aj.enable_plugin_mode) {
			setExportProgressPhase('Exporting Plugin JSON...')
			exportPluginBlueprint({ rig, animations })
		}

		Project!.last_used_blueprint_id = aj.blueprint_id

		Blockbench.showQuickMessage('Project exported successfully!', 2000)

		if (
			!aj.enable_plugin_mode &&
			Object.keys(rig.texture_slots).length &&
			!projectTargetVersionIsAtLeast(TEXTURE_SLOT_COMMANDS_MIN_VERSION)
		) {
			showOldVersionTextureSlotsNotice()
		}

		return true
	} catch (e: any) {
		console.error(e)
		closeExportProgressDialog()
		if (e instanceof IntentionalExportError) {
			Blockbench.showMessageBox(
				{
					title: translate('misc.failed_to_export.title'),
					message: e.message,
					buttons: [translate('misc.failed_to_export.button')],
					...e.messageBoxOptions,
				},
				e.messageBoxCallback
			)
			return false
		}
		openUnexpectedErrorDialog(e as Error)
	} finally {
		selectedVariant?.select()
		restoreSlotPreviews()
		closeExportProgressDialog()
		stopwatch.debug()
	}
	return false
}

export async function exportProject(options: ExportProjectOptions = {}): Promise<boolean> {
	if (!Project) return false // TODO: Handle this error better

	if (options.collectionUuid === undefined) {
		const collection = trySyncWithLinkedCollection(Project)
		options = { ...options, collectionUuid: collection?.file.uuid }
	}

	if (Cube.all.some(cube => isCubeValid(cube) === 'invalid')) {
		Blockbench.showMessageBox({
			title: translate('misc.failed_to_export.title'),
			message: translate(
				projectTargetVersionIsAtLeast('1.21.6')
					? 'misc.failed_to_export.invalid_rotation.message_post_1_21_6'
					: 'misc.failed_to_export.invalid_rotation.message'
			),
			buttons: [translate('misc.failed_to_export.button')],
		})
		return false
	}

	let blueprintSettingErrors = scrubUndefined(await validateThisProjectsBlueprintSettings())
	blueprintSettingErrors = Object.fromEntries(
		Object.entries(blueprintSettingErrors).filter(([, error]) => error.type === 'error')
	)

	if (Object.keys(blueprintSettingErrors).length > 0) {
		Blockbench.showMessageBox({
			title: translate('misc.failed_to_export.title'),
			message:
				translate('misc.failed_to_export.blueprint_settings.message') +
				'\n\n' +
				Object.entries(blueprintSettingErrors)
					.map(
						v =>
							translate('misc.failed_to_export.blueprint_settings.error_item', v[0]) +
							'\n - ' +
							v[1].message
					)
					.join('\n\n'),
			buttons: [translate('misc.failed_to_export.button')],
		})
		return false
	}

	return await actuallyExportProject(options)
}
