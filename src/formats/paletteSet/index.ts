// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import {
	registerDeletableHandlerPatch,
	registerPropertyOverridePatch,
} from 'blockbench-patch-manager'
import {
	compilePaletteFile,
	createPaletteSet,
	createSetData,
	exportSetToPack,
	findPaletteExportErrors,
	getFileSet,
	importPackSource,
	isValidAtlasName,
	isValidNamespace,
	PackExportError,
	PALETTE_SET_EXTENSION,
	PALETTE_SET_FORMAT_ID,
	PaletteFileParseError,
	PaletteProjectError,
	parsePaletteFile,
	populateFromPaletteFile,
	readAtlasFile,
	serializePaletteFile,
	type IFoundSource,
	type IPaletteFile,
	type IPaletteFileSettings,
} from '../../palettes'
import { getFsModule } from '../../constants'
import { isRelativePath, normalizePath } from '../../util/fileUtil'
import { createScopedTranslator } from '../../util/lang'
import { defaultValues, validateTargetMinecraftVersion } from '../blueprint/settings'

const translate = createScopedTranslator('palettes.file')
const ICON = 'palette'

export function activeProjectIsPaletteSetFormat() {
	return Project instanceof Blockbench.ModelProject && Project.format.id === PALETTE_SET_FORMAT_ID
}

function showError(e: unknown) {
	const known =
		e instanceof PaletteProjectError ||
		e instanceof PackExportError ||
		e instanceof PaletteFileParseError
	Blockbench.showMessageBox({
		title: translate('error.title'),
		message: known ? e.message : String((e as Error)?.message ?? e),
		buttons: [tl('dialog.ok')],
	})
	if (!known) console.error(e)
}

const settingsOf = (file: IPaletteFileSettings): IPaletteFileSettings => ({
	target_minecraft_version: file.target_minecraft_version,
	atlas: file.atlas,
	namespace: file.namespace,
	resource_pack: file.resource_pack,
})

const defaultSettings = (): IPaletteFileSettings => ({
	target_minecraft_version: defaultValues.target_minecraft_version,
	atlas: 'blocks',
	namespace: 'minecraft',
	resource_pack: '',
})

/** The file `onSetup` should fill the next new tab from, instead of starting an empty set. */
let pendingFile: IPaletteFile | undefined

function resolvePackPath(project: ModelProject, path: string) {
	if (!isRelativePath(path)) return path
	return project.save_path ? PathModule.resolve(PathModule.dirname(project.save_path), path) : ''
}

/**
 * Saves the active tab to `path`.
 * @returns Whether it saved.
 */
export function savePaletteSetProject(path: string) {
	const project = Project!
	try {
		const content = serializePaletteFile(compilePaletteFile(project.palette_file!))
		getFsModule().writeFileSync(path, content)
	} catch (e) {
		showError(e)
		return false
	}
	project.save_path = normalizePath(path)
	project.name = pathToName(path, false)
	project.saved = true
	addRecentProject({ name: pathToName(path, true), path, icon: ICON })
	Blockbench.showQuickMessage(tl('message.save_file', [pathToName(path, true)]))
	return true
}

/** Saves the active tab, asking where for one that's never been saved. */
export function saveActivePaletteSet(saveAs = false) {
	const codec = PALETTE_SET_CODEC.get()!
	if (Project!.save_path && !saveAs) savePaletteSetProject(Project!.save_path)
	else codec.export!()
}

/** Opens `file` in a new tab. `path` is where it came from, unset for an import. */
export async function openPaletteFile(file: IPaletteFile, path?: string) {
	pendingFile = file
	try {
		newProject(PALETTE_SET_FORMAT.get()!)
	} finally {
		pendingFile = undefined
	}
	const project = Project!
	await populateFromPaletteFile(file)
	project.name = path ? pathToName(path, false) : file.name
	if (path) {
		project.save_path = normalizePath(path)
		addRecentProject({ name: pathToName(path, true), path, icon: ICON })
	}
	project.saved = !!path
}

async function loadPaletteFile(path: string, model: unknown) {
	try {
		await openPaletteFile(parsePaletteFile(model), path)
	} catch (e) {
		showError(e)
	}
}

type SettingsForm = Record<keyof IPaletteFileSettings, string>

/** Edits the active tab's version, atlas, namespace and pack folder. */
export function openSettingsDialog() {
	const project = Project!
	const settings = project.palette_file!
	new Dialog({
		id: 'animated_java:palette_set_settings',
		title: translate('settings.title'),
		form: {
			target_minecraft_version: {
				label: translate('settings.target_minecraft_version'),
				type: 'text',
				value: settings.target_minecraft_version,
			},
			atlas: {
				label: translate('settings.atlas'),
				description: translate('settings.atlas_description'),
				type: 'text',
				value: settings.atlas,
			},
			namespace: {
				label: translate('settings.namespace'),
				description: translate('settings.namespace_description'),
				type: 'text',
				value: settings.namespace,
			},
			resource_pack: {
				label: translate('settings.resource_pack'),
				description: translate('settings.resource_pack_description'),
				type: 'folder',
				value: settings.resource_pack,
			},
		},
		async onConfirm(result: SettingsForm) {
			const version = await validateTargetMinecraftVersion(result.target_minecraft_version)
			if (version?.type === 'error') {
				Blockbench.showQuickMessage(version.message, 4000)
				return false
			}
			if (!isValidAtlasName(result.atlas)) {
				Blockbench.showQuickMessage(translate('settings.atlas_invalid'), 4000)
				return false
			}
			if (!isValidNamespace(result.namespace)) {
				Blockbench.showQuickMessage(translate('settings.namespace_invalid'), 4000)
				return false
			}
			project.palette_file = { ...result }
			project.saved = false
		},
	}).show()
}

/**
 * Exports the active tab into its resource pack folder, asking for one the first time.
 */
export async function exportActivePaletteSet() {
	const project = Project!
	try {
		const set = getFileSet()
		const errors = await findPaletteExportErrors([set])
		if (errors.length) {
			throw new PaletteProjectError(errors.join('\n'))
		}
		const settings = project.palette_file!
		let packRoot = resolvePackPath(project, settings.resource_pack)
		if (!packRoot || !getFsModule().existsSync(packRoot)) {
			packRoot =
				Blockbench.pickDirectory({
					title: translate('export.pick_pack'),
					resource_id: 'animated_java:palette_set_pack',
				}) ?? ''
			if (!packRoot) return
			settings.resource_pack = normalizePath(packRoot)
			project.saved = false
		}
		const written = await exportSetToPack(compilePaletteFile(settings), packRoot)
		Blockbench.showQuickMessage(translate('export.done', String(written)), 3000)
	} catch (e) {
		showError(e)
	}
}

function sourceLabel({ atlas, source }: IFoundSource) {
	return translate(
		'import.source',
		atlas,
		source.palette_key,
		String(source.textures.length),
		String(Object.keys(source.permutations).length)
	)
}

export function openImportDialog(sources: IFoundSource[]) {
	const form: Record<string, DialogFormElement> = {
		version: {
			label: translate('settings.target_minecraft_version'),
			type: 'text',
			full_width: true,
			value: defaultValues.target_minecraft_version,
		},
		_sources: { type: 'info', text: translate('import.pick_sources') },
	}
	sources.forEach((found, i) => {
		form[`source_${i}`] = {
			label: sourceLabel(found),
			type: 'checkbox',
			full_width: true,
			value: sources.length === 1,
		}
	})
	new Dialog({
		id: 'animated_java:palette_set_import',
		title: translate('import.title'),
		width: 720,
		form,
		async onConfirm(result: Record<string, string | boolean>) {
			const chosen = sources.filter((_, i) => result[`source_${i}`])
			if (!chosen.length) {
				Blockbench.showQuickMessage(translate('import.nothing_selected'), 3000)
				return false
			}
			const version = await validateTargetMinecraftVersion(String(result.version))
			if (version?.type === 'error') {
				Blockbench.showQuickMessage(version.message, 4000)
				return false
			}
			void importSources(chosen, String(result.version))
		},
	}).show()
}

export async function importSources(sources: IFoundSource[], version: string) {
	const warnings: string[] = []
	for (const found of sources) {
		try {
			const imported = await importPackSource(found, version)
			warnings.push(...imported.warnings)
			await openPaletteFile(imported.file)
		} catch (e) {
			showError(e)
		}
	}
	if (warnings.length) {
		Blockbench.showMessageBox({
			title: translate('import.warnings'),
			message: warnings.join('\n'),
			buttons: [tl('dialog.ok')],
		})
	}
}

/** Asks for an atlas file in a resource pack, then which of its permutation sets to open. */
export function importFromResourcePack() {
	Blockbench.import(
		{
			type: translate('import.atlas_file_type'),
			extensions: ['json'],
			readtype: 'none',
			resource_id: 'animated_java:palette_set_atlas',
		},
		async files => {
			const path = files[0]?.path
			if (!path) return
			const result = await readAtlasFile(path, defaultValues.target_minecraft_version, false)
			if (!result.ok) {
				return Blockbench.showQuickMessage(
					translate('import.error.' + result.error, result.atlas ?? ''),
					4000
				)
			}
			if (!result.sources.length) {
				return Blockbench.showQuickMessage(translate('import.no_sources'), 4000)
			}
			openImportDialog(result.sources)
		}
	)
}

export const PALETTE_SET_CODEC = registerDeletableHandlerPatch({
	id: 'animated_java:codec/palette_set',
	create() {
		return new Blockbench.Codec('animated_java:codec/palette_set', {
			name: translate('file_type'),
			extension: PALETTE_SET_EXTENSION,
			remember: true,
			load_filter: { extensions: [PALETTE_SET_EXTENSION], type: 'json' },

			load(model, file) {
				void loadPaletteFile(file.path, model)
			},

			compile() {
				return serializePaletteFile(compilePaletteFile(Project!.palette_file!))
			},

			write(_content, path) {
				savePaletteSetProject(path)
			},

			export() {
				Blockbench.export({
					resource_id: 'animated_java:palette_set',
					type: translate('file_type'),
					extensions: [PALETTE_SET_EXTENSION],
					name: Project!.name || 'permutation_set',
					startpath: Project!.save_path,
					content: '',
					// eslint-disable-next-line @typescript-eslint/naming-convention
					custom_writer: (_content: unknown, path: string) => savePaletteSetProject(path),
				})
			},

			fileName() {
				return `${Project?.name || 'permutation_set'}.${PALETTE_SET_EXTENSION}`
			},
		})
	},
})

export const PALETTE_SET_FORMAT = registerDeletableHandlerPatch({
	id: 'animated_java:format/palette_set',
	dependencies: ['animated_java:codec/palette_set'],
	create() {
		const format = new Blockbench.ModelFormat(PALETTE_SET_FORMAT_ID, {
			id: PALETTE_SET_FORMAT_ID,
			name: translate('file_type'),
			description: translate('format_description'),
			icon: ICON,
			category: 'animated_java',
			target: 'Minecraft: Java Edition',
			show_on_start_screen: true,
			image_editor: true,
			texture_folder: true,
			edit_mode: false,
			paint_mode: true,
			animation_mode: false,
			display_mode: false,
			pose_mode: false,

			// Blockbench's Image format moves the 2D editor into the main view in these hooks, which
			// no other image editor format does for itself.
			onActivation() {
				Formats.image?.onActivation?.()
			},
			onDeactivation() {
				Formats.image?.onDeactivation?.()
			},

			onSetup(project, newModel) {
				if (pendingFile) {
					project.palette_file = settingsOf(pendingFile)
				} else if (newModel) {
					project.palette_file = defaultSettings()
					createPaletteSet('permutation_set', createSetData())
					openSettingsDialog()
				}
			},
		})

		const codec = PALETTE_SET_CODEC.get()!
		codec.format = format
		format.codec = codec
		return format
	},
})

const OVERRIDES = [
	['save_project', () => saveActivePaletteSet()],
	['save_project_as', () => saveActivePaletteSet(true)],
	['export_over', () => void exportActivePaletteSet()],
	['project_window', () => openSettingsDialog()],
] as const

for (const [action, handler] of OVERRIDES) {
	registerPropertyOverridePatch({
		id: `animated_java:action-click-override/palette-set-${action}`,
		target: BarItems[action] as Action,
		key: 'click',
		getCondition: () => activeProjectIsPaletteSetFormat(),
		get: () => handler,
	})
}

function registerFileMenuAction(
	id: string,
	options: { name: string; icon: string; menu: 'import' | 'export'; click: () => void }
) {
	return registerDeletableHandlerPatch({
		id,
		create() {
			const action = new Blockbench.Action(id, {
				icon: options.icon,
				category: 'animated_java',
				name: options.name,
				condition:
					options.menu === 'export' ? () => activeProjectIsPaletteSetFormat() : undefined,
				click: options.click,
			})
			MenuBar.menus.file.addAction(action, options.menu)
			return {
				delete() {
					MenuBar.menus.file.removeAction(action)
					action.delete()
				},
			}
		},
	})
}

registerFileMenuAction('animated_java:action/import-palette-set', {
	name: translate('import.name'),
	icon: ICON,
	menu: 'import',
	click: importFromResourcePack,
})

registerFileMenuAction('animated_java:action/export-palette-set', {
	name: translate('export.name'),
	icon: ICON,
	menu: 'export',
	click: () => void exportActivePaletteSet(),
})
