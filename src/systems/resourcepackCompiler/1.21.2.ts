// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import type { ResourcePackCompiler } from '.'
import { isPaletteTexture } from '../../palettes'
import { getFsModule } from '../../constants'
import { setExportProgressPhase } from '../../dialogs/exportProgress/exportProgress'
import { isResourcePackPath, sanitizeStorageKey } from '../../util/minecraftUtil'
import { type ITextureAtlas } from '../minecraft/textureAtlas'
import type { IRenderedNodes } from '../rigRenderer'
import { applyPaletteExport } from './palettes'

const compileResourcePack: ResourcePackCompiler = async ({
	ajmeta,
	coreFiles,
	versionedFiles,
	paletteExport,
	rig,
	resourcePackPath,
	textureExportFolder,
	modelExportFolder,
}) => {
	const correctedModelExportFolder = modelExportFolder.replace(
		/([\\/])blueprint([\\/])/,
		'$1item$2'
	)

	setExportProgressPhase('Compiling Resource Pack...')
	console.log('Compiling resource pack...', {
		rig,
		textureExportFolder,
		modelExportFolder,
	})

	const { existsSync, promises } = getFsModule()
	const { readFile } = promises

	// Texture atlas
	const blockAtlasPath = 'assets/minecraft/atlases/blocks.json'
	const blockAtlas: ITextureAtlas = await readFile(
		PathModule.join(resourcePackPath, blockAtlasPath),
		'utf-8'
	)
		.catch(() => {
			console.log('Creating new block atlas...')
			return JSON.stringify({ sources: [] })
		})
		.then(content => JSON.parse(content) as ITextureAtlas)

	if (
		!blockAtlas.sources?.some(
			source =>
				source.type === 'directory' &&
				source.source === 'blueprint' &&
				source.prefix === 'blueprint/'
		)
	) {
		blockAtlas.sources ??= []
		blockAtlas.sources.push({
			type: 'directory',
			source: 'blueprint',
			prefix: 'blueprint/',
		})
	}

	applyPaletteExport({
		atlasName: 'blocks',
		atlas: blockAtlas,
		paletteExport,
		ajmeta,
		versionedFiles,
	})
	coreFiles.set(blockAtlasPath, {
		content: autoStringify(blockAtlas),
	})

	// Empty model
	versionedFiles.set(PathModule.join('assets/animated_java/models/item/empty.json'), {
		content: '{}',
	})

	// Textures
	for (const texture of Object.values(rig.textures)) {
		// A Permutation Set's recolors are built by the atlas from their base's image.
		if (isPaletteTexture(texture)) continue
		let image: Buffer | undefined
		let mcmeta: Buffer | undefined
		let optifineEmissive: Buffer | undefined
		if (texture.source?.startsWith('data:')) {
			image = Buffer.from(texture.source.split(',')[1], 'base64')
		} else if (texture.path && existsSync(texture.path)) {
			if (!isResourcePackPath(texture.path)) {
				image = await readFile(texture.path).catch(() => undefined)
				if (image == undefined) {
					throw new Error(`Failed to read texture "${texture.name}" at ${texture.path}`)
				}
				mcmeta = await readFile(texture.path + '.mcmeta').catch(() => undefined)
				optifineEmissive = await readFile(texture.path.replace('.png', '_e.png')).catch(
					() => undefined
				)
			} else {
				// Don't copy the texture if it's already in a valid resource pack location.
				continue
			}
		}

		if (image === undefined) {
			throw new Error(`Texture ${texture.name} is missing it's image data.`)
		}

		let textureName = texture.name.replace(/\.png$/, '')
		textureName = sanitizeStorageKey(textureName) + '.png'

		versionedFiles.set(PathModule.join(textureExportFolder, textureName), { content: image })

		if (mcmeta !== undefined)
			versionedFiles.set(PathModule.join(textureExportFolder, textureName + '.mcmeta'), {
				content: mcmeta,
			})

		if (optifineEmissive !== undefined)
			versionedFiles.set(PathModule.join(textureExportFolder, textureName + '_e.png'), {
				content: optifineEmissive,
			})
	}

	// Variant Models
	for (const variant of Object.values(rig.variants)) {
		for (const [boneUuid, variantModel] of Object.entries(variant.models)) {
			const bone = rig.nodes[boneUuid] as IRenderedNodes['Bone']
			// Hacky workaround for this version enforcing the `item` namespace. Applies to
			// unchanged bones too, which point at the default model.
			variantModel.item_model = variantModel.item_model.replace(':blueprint/', ':')
			if (variantModel.custom_model_data !== -1) continue
			const exportPath = variant.is_default
				? PathModule.join(correctedModelExportFolder, bone.name + '.json')
				: PathModule.join(correctedModelExportFolder, variant.name, bone.name + '.json')
			if (variantModel.model?.parent) {
				variantModel.model.parent = variantModel.model.parent.replace(
					':blueprint/',
					':item/'
				)
			}
			console.log('Exporting model', variantModel.model, 'to', exportPath)
			versionedFiles.set(PathModule.join(exportPath), {
				content: autoStringify(variantModel.model),
			})
		}
	}

	console.log('Resource pack compiled!')
}

export default compileResourcePack
