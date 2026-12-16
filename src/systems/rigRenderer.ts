// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { TextComponent } from 'book-and-quill'
import * as crypto from 'node:crypto'
import { getFsModule, PACKAGE } from '../constants'
import type {
	IBlueprintDisplayEntityConfigJSON,
	IBlueprintInteractionConfigJSON,
	IBlueprintLocatorConfigJSON,
	IBlueprintVariantJSON,
} from '../formats/blueprint'
import { Interaction } from '../outliner/interaction'
import { type Alignment, TextDisplay } from '../outliner/textDisplay'
import { VanillaBlockDisplay } from '../outliner/vanillaBlockDisplay'
import { type ItemDisplayMode, VanillaItemDisplay } from '../outliner/vanillaItemDisplay'
import { getSpriteId } from '../palettes/atlas'
import { getGeneratedSource, isGeneratedTexture } from '../palettes/sets'
import {
	getSlotDefaultTexture,
	getSlotTextures,
	getTextureSlot,
	TEXTURE_SLOT_COMMANDS_MIN_VERSION,
} from '../textureSlots'
import { localize as translate } from '../util/lang'
import { makeUniqueName } from '../util/uniqueName'
import {
	type IMinecraftResourceLocation,
	parseResourcePackPath,
	sanitizeStorageKey,
} from '../util/minecraftUtil'
import { Variant } from '../variants'
import {
	AnimationSampler,
	correctSceneAngle,
	getAnimatableNodes,
	type INodeTransform,
	restoreSceneAngle,
	updatePreview,
} from './animationRenderer'
import { IntentionalExportError } from './errors'
import type { TintSource } from './minecraft/itemDefinitions'

export interface IRenderedFace {
	uv: number[]
	rotation?: number
	texture: string
	cullface?: string
	tintindex?: number
}

export interface IRenderedElement {
	from: number[]
	to: number[]
	shade?: boolean
	rotation?:
		| {
				x: number
				y: number
				z: number
				origin: ArrayVector3
				rescale?: boolean
		  }
		| {
				angle: number
				axis: 'y' | 'x' | 'z'
				origin: ArrayVector3
				rescale?: boolean
		  }
		| ArrayVector3
	faces?: Record<string, IRenderedFace>
	light_emission?: number
}

/** Written verbatim into the `credit` field of every generated model file. */
export const MODEL_CREDIT = `Made with Animated Java (${PACKAGE.repository.url}) via Blockbench`

/**
 * An actual Minecraft model
 */
export interface IRenderedModel {
	credit?: string
	parent?: string
	textures: Record<string, string>
	elements?: IRenderedElement[]
	display?: {
		head: { rotation: [0, 180, 0] }
	}
}

export interface IRenderedNode {
	type: string
	/** The origin name of the node */
	name: string
	/** A sanitized version of {@link IRenderedNode.name} that is safe to use as a key in a storage object. */
	storage_name: string
	/**
	 * The UUID of the node
	 *
	 * Corresponds to the UUID of the OutlinerElement from which this node was rendered.
	 */
	uuid: string
	/** The UUID of the parent node */
	parent?: string
	/**
	 * The default transformation of the node
	 */
	default_transform: INodeTransform
}

export interface IRenderedDisplayEntityNode extends IRenderedNode {
	/**
	 * The base scale of the bone, used to offset any rescaling done to the bone's model due to exceeding the 3x3x3 model size limit.
	 */
	base_scale: number
	bounding_box: THREE.Box3
	on_summon_function?: string
	configs?: IDisplayEntityConfigs
}

export interface ICamera extends OutlinerElement {
	name: string
	path: string
	position: ArrayVector3
	rotation: ArrayVector3
	linked_preview: string
	camera_linked: boolean
	visibility: boolean
	preview_controller: NodePreviewController
}

export interface IDisplayEntityConfigs {
	default: IBlueprintDisplayEntityConfigJSON
	variants: Record<string, IBlueprintDisplayEntityConfigJSON>
}

export interface IRenderedNodes {
	Bone: IRenderedDisplayEntityNode & {
		type: 'bone'
		itemModelProperties?: {
			tints: TintSource[]
		}
	}
	TextDisplay: IRenderedDisplayEntityNode & {
		type: 'text_display'
		text: string
		line_width: number
		background_color: string
		background_alpha: number
		align: Alignment
		shadow: boolean
		see_through: boolean
	}
	ItemDisplay: IRenderedDisplayEntityNode & {
		type: 'item_display'
		item: string
		item_display: ItemDisplayMode
	}
	BlockDisplay: IRenderedDisplayEntityNode & {
		type: 'block_display'
		block: string
	}
	Struct: IRenderedNode & {
		type: 'struct'
	}
	NullObject: IRenderedNode & {
		type: 'null_object'
	}
	Camera: IRenderedNode & {
		type: 'camera'
		/** The maximum distance this node travels away from the root entity while animating. */
		max_distance: number
	}
	Locator: IRenderedNode & {
		type: 'locator'
		/** The maximum distance this node travels away from the root entity while animating. */
		max_distance: number
		config?: IBlueprintLocatorConfigJSON
	}
	Interaction: IRenderedNode & {
		type: 'interaction'
		width: number
		height: number
		/** The maximum distance this node travels away from the root entity while animating. */
		max_distance: number
		config: IBlueprintInteractionConfigJSON
	}
}

export type AnyRenderedNode = IRenderedNodes[keyof IRenderedNodes]

export interface IRenderedVariantModel {
	model: IRenderedModel | null
	custom_model_data: number
	resource_location: string
	item_model: string
}

export interface INodeStructure {
	uuid: string
	children: INodeStructure[]
}

export type IRenderedVariant = Omit<IBlueprintVariantJSON, 'uuid'> & {
	/**
	 * A map of bone UUID -> IRenderedVariantModel
	 */
	models: Record<string, IRenderedVariantModel>
}

export interface IRenderedTextureSlot {
	name: string
	/** Where this slot's texture name sits in each bone item's `custom_model_data` strings. */
	index: number
	/**
	 * The first one is the default. `id` is a key of {@link IRenderedRig.textures}, and `name`
	 * is unique within the slot.
	 */
	textures: Array<{ id: string; name: string }>
	/** UUIDs of the bones with faces in this slot. */
	bones: string[]
}

export interface IRenderedRig {
	/**
	 * A map of outliner node UUIDs to rendered bones
	 */
	nodes: Record<string, AnyRenderedNode>
	/**
	 * A map of Texture Slot UUID -> slot, for slots used by an exported face
	 */
	texture_slots: Record<string, IRenderedTextureSlot>
	/**
	 * A map of Variant UUID -> IRenderedVariant
	 */
	variants: Record<string, IRenderedVariant>
	/**
	 * A map of texture IDs to textures
	 */
	textures: Record<string, Texture>
	/**
	 * The export folder for the rig models
	 */
	model_export_folder: string
	/**
	 * The export folder for the rig textures
	 */
	texture_export_folder: string
	/**
	 * Whether or not this rig includes Cubes
	 */
	includes_custom_models: boolean
	/**
	 * The target Minecraft version for this rig, which may affect how the rig is rendered.
	 */
	target_minecraft_version: string
}

function renderCube(cube: Cube, rig: IRenderedRig, model: IRenderedModel) {
	if (!cube.export) return

	const element = {} as IRenderedElement

	element.from = cube.from.slice()
	element.to = cube.to.slice()

	if (cube.inflate) {
		element.from = element.from.map(v => v - cube.inflate)
		element.to = element.to.map(v => v + cube.inflate)
	}

	if (cube.shade === false) element.shade = false

	// If target version is 1.21.11 or higher, we can use free rotation
	if (!compareVersions('1.21.11', rig.target_minecraft_version)) {
		element.rotation = {
			x: cube.rotation[0],
			y: cube.rotation[1],
			z: cube.rotation[2],
			origin: cube.origin.slice() as ArrayVector3,
		}
		if (cube.rescale) {
			element.rotation.rescale = true
		}
	} else if (!(cube.rotation.allEqual(0) && cube.origin.allEqual(0))) {
		const axis = (cube.rotationAxis() || 'y') as 'y' | 'x' | 'z'
		element.rotation = {
			angle: cube.rotation[getAxisNumber(axis)],
			axis,
			origin: cube.origin.slice() as ArrayVector3,
		}
		if (cube.rescale) {
			element.rotation.rescale = true
		}
	} else if (cube.rescale) {
		element.rotation = {
			angle: 0,
			axis: (cube.rotation_axis || 'y') as 'y' | 'x' | 'z',
			origin: cube.origin.slice() as ArrayVector3,
			rescale: true,
		}
	}

	if (cube.parent instanceof Group) {
		const parent = cube.parent
		element.from = element.from.map((v, i) => v - parent.origin[i])
		element.to = element.to.map((v, i) => v - parent.origin[i])
		if (element.rotation && !Array.isArray(element.rotation)) {
			element.rotation.origin = element.rotation.origin.map(
				(v, i) => v - parent.origin[i]
			) as ArrayVector3
		}
	}

	element.faces = {}
	for (const [face, data] of Object.entries(cube.faces)) {
		if (!data?.texture) continue
		const renderedFace = {} as IRenderedFace
		if (data.enabled) {
			renderedFace.uv = data.uv
				.slice()
				.map((v, i) => (v * 16) / UVEditor.getResolution(i % 2))
		}
		if (data.rotation) renderedFace.rotation = data.rotation
		const slot = typeof data.texture === 'string' ? getTextureSlot(data.texture) : undefined
		if (slot) {
			const slotDefault = getSlotDefaultTexture(slot)
			if (!slotDefault) {
				throw new IntentionalExportError(
					`Texture Slot '${slot.name}' is used by '${cube.name}' but has no textures.`
				)
			}
			const renderedSlot = renderTextureSlot(slot, rig)
			const key = getSlotTextureKey(renderedSlot.name)
			renderedFace.texture = '#' + key
			model.textures[key] = getTextureResourceLocation(slotDefault, rig).resourceLocation
			const bone = (cube.parent as Group).uuid
			if (!renderedSlot.bones.includes(bone)) renderedSlot.bones.push(bone)
		} else if (data.texture) {
			const texture = data.getTexture()
			if (!texture) throw new Error('Texture not found')
			renderedFace.texture = '#' + texture.id
			addRigTexture(texture, rig)
			const resourceLocation = getTextureResourceLocation(texture, rig).resourceLocation
			if (resourceLocation) model.textures[texture.id] = resourceLocation
		}
		if (data.cullface) renderedFace.cullface = data.cullface
		if (data.tint >= 0) renderedFace.tintindex = data.tint
		element.faces[face] = renderedFace
	}

	if (Object.keys(element.faces).length === 0) return

	if (cube.light_emission) {
		element.light_emission = cube.light_emission
	}

	model.elements ??= []
	model.elements.push(element)
}

/**
 * The model texture variable a Texture Slot's faces use.
 */
export function getSlotTextureKey(slotName: string) {
	return 'slot_' + slotName
}

function renderTextureSlot(slot: Texture, rig: IRenderedRig): IRenderedTextureSlot {
	const existing = rig.texture_slots[slot.uuid]
	if (existing) return existing

	const textures: IRenderedTextureSlot['textures'] = []
	for (const texture of getSlotTextures(slot)) {
		addRigTexture(texture, rig)
		const name = makeUniqueName(sanitizeStorageKey(texture.name.replace(/\.png$/i, '')), n =>
			textures.some(t => t.name === n)
		)
		textures.push({ id: texture.id, name })
	}

	const rendered: IRenderedTextureSlot = {
		name: makeUniqueName(sanitizeStorageKey(slot.name.replace(/\.png$/i, '')), n =>
			Object.values(rig.texture_slots).some(s => s.name === n)
		),
		index: Object.keys(rig.texture_slots).length,
		textures,
		bones: [],
	}
	rig.texture_slots[slot.uuid] = rendered
	return rendered
}

/**
 * Adds a texture a face or slot uses to the rig. A generated texture also brings its project base,
 * since the atlas builds the recolor from the base's exported image.
 */
function addRigTexture(texture: Texture, rig: IRenderedRig) {
	rig.textures[texture.id] = texture
	if (!isGeneratedTexture(texture)) return
	const source = getGeneratedSource(texture)
	if (!source) {
		throw new IntentionalExportError(
			translate('misc.failed_to_export.palette_texture_orphaned.message', texture.name)
		)
	}
	// Plugin mode exports each texture's own image, so it doesn't need the base.
	if (source.baseTexture && !Project!.animated_java.enable_plugin_mode) {
		rig.textures[source.baseTexture.id] = source.baseTexture
	}
}

/** A generated texture's atlas sprite: its base's id, the set's separator, and the suffix. */
function getGeneratedResourceLocation(
	texture: Texture,
	rig: IRenderedRig
): IMinecraftResourceLocation | undefined {
	const source = getGeneratedSource(texture)
	if (!source) return undefined
	const baseId = source.baseTexture
		? getTextureResourceLocation(source.baseTexture, rig).resourceLocation
		: source.base
	const id = getSpriteId(baseId, source.set.palette_set.separator, source.permutation.suffix)
	const [namespace, path] = id.includes(':') ? id.split(':', 2) : ['minecraft', id]
	return {
		packRoot: '',
		namespace,
		resourcePath: PathModule.dirname(path),
		resourceLocation: `${namespace}:${path}`,
		subtypelessPath: path,
		fileName: PathModule.basename(path),
		fileExtension: '.png',
		type: 'textures',
	}
}

const TEXTURE_RESOURCE_LOCATION_CACHE = new Map<string, IMinecraftResourceLocation>()
export function getTextureResourceLocation(texture: Texture, rig: IRenderedRig) {
	const { existsSync, statSync } = getFsModule()

	if (TEXTURE_RESOURCE_LOCATION_CACHE.has(texture.uuid)) {
		return TEXTURE_RESOURCE_LOCATION_CACHE.get(texture.uuid)!
	}

	if (isGeneratedTexture(texture)) {
		const generated = getGeneratedResourceLocation(texture, rig)
		if (!generated) {
			throw new IntentionalExportError(
				translate('misc.failed_to_export.palette_texture_orphaned.message', texture.name)
			)
		}
		TEXTURE_RESOURCE_LOCATION_CACHE.set(texture.uuid, generated)
		return generated
	}

	let textureName = texture.name.replace(/\.png$/, '')
	textureName = sanitizeStorageKey(textureName) + '.png'

	if (texture.path && existsSync(texture.path) && statSync(texture.path).isFile()) {
		const parsed = parseResourcePackPath(texture.path)
		if (parsed) {
			TEXTURE_RESOURCE_LOCATION_CACHE.set(texture.uuid, parsed)
			return parsed
		}
		console.warn(
			`Texture ${texture.name} has a custom path that is not in a valid resource pack location: ${texture.path}`
		)
	}

	const path = PathModule.join(rig.texture_export_folder, textureName)
	const parsed = parseResourcePackPath(path)

	if (parsed) {
		TEXTURE_RESOURCE_LOCATION_CACHE.set(texture.uuid, parsed)
		return parsed
	}

	console.error(texture)
	throw new Error(`Invalid texture path: ${path}`)
}

const BOUNDING_BOX_POINT_SCRATCH = new THREE.Vector3()
function getNodeBoundingBox(node: Group | TextDisplay | VanillaItemDisplay | VanillaBlockDisplay) {
	const box = new THREE.Box3()
	const point = BOUNDING_BOX_POINT_SCRATCH
	if (node instanceof Group) {
		for (const child of node.children) {
			if (!(child instanceof Cube)) continue
			box.expandByPoint(
				point.set(
					child.from[0] - child.inflate,
					child.from[1] - child.inflate,
					child.from[2] - child.inflate
				)
			)
			box.expandByPoint(
				point.set(
					child.to[0] + child.inflate,
					child.to[1] + child.inflate,
					child.to[2] + child.inflate
				)
			)
		}
	} else if (
		node instanceof TextDisplay ||
		node instanceof VanillaItemDisplay ||
		node instanceof VanillaBlockDisplay
	) {
		box.setFromObject(node.mesh)
	}
	box.expandByPoint(point.set(node.origin[0], node.origin[1], node.origin[2]))
	return box
}

function renderNullObject(nullObject: NullObject, rig: IRenderedRig) {
	const parent = nullObject.parent instanceof Group ? nullObject.parent.uuid : undefined
	const renderedNullObject: IRenderedNodes['NullObject'] = {
		type: 'null_object',
		name: nullObject.name,
		uuid: nullObject.uuid,
		parent,
		default_transform: {} as INodeTransform,
		storage_name: sanitizeStorageKey(nullObject.name),
	}
	rig.nodes[nullObject.uuid] = renderedNullObject
}

function renderGroup(rootGroup: Group, rig: IRenderedRig, defaultVariant: IRenderedVariant): void {
	const stack: Group[] = [rootGroup]

	while (stack.length > 0) {
		const group = stack.pop()!
		if (!group.export) continue
		const parentId = group.parent instanceof Group ? group.parent.uuid : undefined

		const path = PathModule.join(rig.model_export_folder, group.name + `.json`)
		const parsed = parseResourcePackPath(path)

		if (!parsed) {
			console.error(group)
			throw new Error(`Invalid bone path: ${group.name} -> ${path}`)
		}

		const renderedBone: IRenderedNodes['Bone'] = {
			type: 'bone',
			name: group.name,
			storage_name: sanitizeStorageKey(group.name),
			uuid: group.uuid,
			parent: parentId,
			bounding_box: getNodeBoundingBox(group),
			base_scale: 1,
			configs: structuredClone(group.configs),
			on_summon_function: group.onSummonFunction?.trim(),
			itemModelProperties: group.itemModelProperties
				? structuredClone(group.itemModelProperties)
				: undefined,
			default_transform: {} as INodeTransform,
		}
		let groupModel = defaultVariant.models[group.uuid]
		if (!groupModel) {
			groupModel = defaultVariant.models[group.uuid] = {
				model: {
					credit: MODEL_CREDIT,
					textures: {
						particle: 'minecraft:item/pufferfish',
					},
					display: { head: { rotation: [0, 180, 0] } },
				},
				custom_model_data: -1,
				resource_location: parsed.resourceLocation,
				item_model: parsed.resourceLocation,
			}
		}

		const childGroups: Group[] = []
		for (const node of group.children) {
			if (!node.export) continue
			switch (true) {
				case node instanceof Group: {
					childGroups.push(node)
					break
				}
				case node instanceof Locator: {
					renderLocator(node, rig)
					break
				}
				case node instanceof TextDisplay: {
					renderTextDisplay(node, rig)
					break
				}
				case OutlinerElement.types.camera && node instanceof OutlinerElement.types.camera: {
					renderCamera(node as ICamera, rig)
					break
				}
				case node instanceof VanillaItemDisplay: {
					renderItemDisplay(node, rig)
					break
				}
				case node instanceof VanillaBlockDisplay: {
					renderBlockDisplay(node, rig)
					break
				}
				case node instanceof Interaction: {
					renderInteraction(node, rig)
					break
				}
				case node instanceof Cube: {
					renderCube(node, rig, groupModel.model!)
					rig.includes_custom_models = true
					break
				}
				case node instanceof NullObject: {
					renderNullObject(node, rig)
					break
				}
				default:
					console.warn(`Encountered unknown node type:`, node)
			}
		}
		for (let i = childGroups.length - 1; i >= 0; i--) stack.push(childGroups[i])

		if (!groupModel.model?.elements || groupModel.model.elements.length === 0) {
			delete defaultVariant.models[group.uuid]
			const struct: IRenderedNodes['Struct'] = {
				type: 'struct',
				name: group.name,
				storage_name: sanitizeStorageKey(group.name),
				uuid: group.uuid,
				parent: parentId,
				default_transform: {} as INodeTransform,
			}
			rig.nodes[group.uuid] = struct
			continue
		}

		const diff = new THREE.Vector3().subVectors(
			renderedBone.bounding_box.max,
			renderedBone.bounding_box.min
		)
		const max = Math.max(diff.x, diff.y, diff.z)
		const scale = Math.min(1, 24 / max)
		for (const element of groupModel.model.elements) {
			element.from = element.from.map(v => v * scale + 8)
			element.to = element.to.map(v => v * scale + 8)
			if (element.rotation && !Array.isArray(element.rotation)) {
				element.rotation.origin = element.rotation.origin.map(
					v => v * scale + 8
				) as ArrayVector3
			}
		}

		renderedBone.base_scale = 1 / scale
		rig.nodes[group.uuid] = renderedBone
	}
}

function renderItemDisplay(display: VanillaItemDisplay, rig: IRenderedRig) {
	if (!display.export) return
	const parentId = display.parent instanceof Group ? display.parent.uuid : undefined

	const path = PathModule.join(rig.model_export_folder, display.name + `.json`)
	const parsed = parseResourcePackPath(path)

	if (!parsed) {
		console.error(display)
		throw new Error(`Invalid bone path: ${display.name} -> ${path}`)
	}

	const renderedBone: IRenderedNodes['ItemDisplay'] = {
		type: 'item_display',
		name: display.name,
		storage_name: sanitizeStorageKey(display.name),
		uuid: display.uuid,
		parent: parentId,
		item: display.item,
		item_display: display.itemDisplay,
		base_scale: 1,
		configs: structuredClone(display.configs),
		on_summon_function: display.onSummonFunction?.trim(),
		bounding_box: getNodeBoundingBox(display),
		default_transform: {} as INodeTransform,
	}

	rig.nodes[display.uuid] = renderedBone
}

function renderBlockDisplay(display: VanillaBlockDisplay, rig: IRenderedRig) {
	if (!display.export) return
	const parentId = display.parent instanceof Group ? display.parent.uuid : undefined

	const path = PathModule.join(rig.model_export_folder, display.name + `.json`)
	const parsed = parseResourcePackPath(path)

	if (!parsed) {
		console.error(display)
		throw new Error(`Invalid bone path: ${display.name} -> ${path}`)
	}

	const renderedBone: IRenderedNodes['BlockDisplay'] = {
		type: 'block_display',
		name: display.name,
		storage_name: sanitizeStorageKey(display.name),
		uuid: display.uuid,
		block: display.block,
		parent: parentId,
		base_scale: 1,
		configs: structuredClone(display.configs),
		on_summon_function: display.onSummonFunction?.trim(),
		bounding_box: getNodeBoundingBox(display),
		default_transform: {} as INodeTransform,
	}

	rig.nodes[display.uuid] = renderedBone
}

function renderTextDisplay(display: TextDisplay, rig: IRenderedRig): INodeStructure | undefined {
	if (!display.export) return
	const parentId = display.parent instanceof Group ? display.parent.uuid : undefined

	const path = PathModule.join(rig.model_export_folder, display.name + `.json`)
	const parsed = parseResourcePackPath(path)

	if (!parsed) {
		console.error(display)
		throw new Error(`Invalid bone path: ${display.name} -> ${path}`)
	}

	const backgroundColor = tinycolor(display.backgroundColor)
	const renderedBone: IRenderedNodes['TextDisplay'] = {
		type: 'text_display',
		name: display.name,
		storage_name: sanitizeStorageKey(display.name),
		uuid: display.uuid,
		parent: parentId,
		text: display.text,
		line_width: display.lineWidth,
		background_color: TextComponent.moveHex8AlphaToStart(backgroundColor.toHex8String()),
		background_alpha: backgroundColor.getAlpha(),
		align: display.align,
		shadow: display.shadow,
		see_through: display.seeThrough,
		base_scale: 1,
		configs: structuredClone(display.configs),
		on_summon_function: display.onSummonFunction?.trim(),
		bounding_box: getNodeBoundingBox(display),
		default_transform: {} as INodeTransform,
	}

	rig.nodes[display.uuid] = renderedBone
	return {
		uuid: display.uuid,
		children: [],
	}
}

function renderLocator(locator: Locator, rig: IRenderedRig) {
	if (!locator.export) return
	const parentId = typeof locator.parent === 'string' ? locator.parent : locator.parent.uuid

	const renderedLocator: IRenderedNodes['Locator'] = {
		type: 'locator',
		name: locator.name,
		storage_name: sanitizeStorageKey(locator.name),
		uuid: locator.uuid,
		parent: parentId,
		config: structuredClone(locator.config),
		max_distance: 0,
		default_transform: {} as INodeTransform,
	}

	rig.nodes[locator.uuid] = renderedLocator
}

function renderInteraction(interaction: Interaction, rig: IRenderedRig) {
	if (!interaction.export) return

	if (VersionUtil.compare(Project.animated_java.target_minecraft_version, '<', '1.21.5')) {
		throw new IntentionalExportError(
			"Interactions are only supported when targeting Minecraft 1.21.5 and above. Please update your project's target Minecraft version to 1.21.5 or higher to use interactions."
		)
	}

	const parentId = interaction.parent instanceof Group ? interaction.parent.uuid : undefined

	const renderedInteraction: IRenderedNodes['Interaction'] = {
		type: 'interaction',
		name: interaction.name,
		storage_name: sanitizeStorageKey(interaction.name),
		uuid: interaction.uuid,
		parent: parentId,
		config: structuredClone(interaction.config),
		max_distance: 0,
		default_transform: {} as INodeTransform,
		width: interaction.scale[0] / 16,
		height: interaction.scale[1] / 16,
	}

	rig.nodes[interaction.uuid] = renderedInteraction
}

function renderCamera(camera: ICamera, rig: IRenderedRig) {
	if (!camera.export) return
	const parentId = typeof camera.parent === 'string' ? camera.parent : camera.parent.uuid

	const renderedCamera: IRenderedNodes['Camera'] = {
		type: 'camera',
		name: camera.name,
		storage_name: sanitizeStorageKey(camera.name),
		uuid: camera.uuid,
		parent: parentId,
		max_distance: 0,
		default_transform: {} as INodeTransform,
	}

	rig.nodes[camera.uuid] = renderedCamera
}

function renderVariantModels(variant: Variant, rig: IRenderedRig) {
	const models: Record<string, IRenderedVariantModel> = {}
	const texturesByUuid = new Map(Texture.all.map(t => [t.uuid, t]))
	const defaultModels = rig.variants[Variant.getDefault().uuid].models

	for (const [uuid, bone] of Object.entries(rig.nodes)) {
		if (bone.type !== 'bone') continue
		if (variant.excludedNodes.has(uuid)) continue
		const boneTextures = defaultModels[uuid]?.model?.textures ?? {}
		const textures: IRenderedModel['textures'] = {}

		for (const [slotUuid, textureUuid] of variant.slotTextures) {
			const slot = rig.texture_slots[slotUuid]
			const texture = texturesByUuid.get(textureUuid)
			if (!slot || !texture) continue
			const key = getSlotTextureKey(slot.name)
			if (!boneTextures[key]) continue
			textures[key] = getTextureResourceLocation(texture, rig).resourceLocation
		}

		// Use the default model if the variant doesn't change any of this bone's slots
		if (Object.keys(textures).length === 0) {
			const path = PathModule.join(rig.model_export_folder, bone.storage_name + '.json')
			const parsed = parseResourcePackPath(path)
			if (!parsed) {
				throw new Error(`Invalid Bone Name: '${bone.storage_name}' -> '${path}'`)
			}
			models[uuid] = {
				model: null,
				custom_model_data: 1,
				resource_location: parsed.resourceLocation,
				item_model: parsed.resourceLocation,
			}
			continue
		}

		const modelParent = PathModule.join(rig.model_export_folder, bone.storage_name + '.json')
		const parsed = parseResourcePackPath(modelParent)
		if (!parsed) {
			throw new Error(`Invalid Bone Name: '${bone.storage_name}' -> '${modelParent}'`)
		}

		const modelPath = variant.isDefault
			? PathModule.join(rig.model_export_folder, bone.storage_name + '.json')
			: PathModule.join(rig.model_export_folder, variant.name, bone.storage_name + '.json')
		const parsedModelPath = parseResourcePackPath(modelPath)
		if (!parsedModelPath) {
			throw new Error(`Invalid Variant Name: '${variant.name}' -> '${modelPath}'`)
		}

		models[uuid] = {
			model: {
				credit: MODEL_CREDIT,
				parent: parsed.resourceLocation,
				textures,
			},
			custom_model_data: -1, // This is calculated when constructing the resource pack.
			resource_location: parsedModelPath.resourceLocation,
			item_model: parsedModelPath.resourceLocation,
		}
	}

	return models
}

export function hashRig(rig: IRenderedRig) {
	const hash = crypto.createHash('sha256')
	for (const [nodeUuid, node] of Object.entries(rig.nodes)) {
		hash.update('node;')
		hash.update(nodeUuid)
		hash.update(node.name)
		hash.update(Array.from(node.default_transform.matrix ?? []).toString())
		switch (node.type) {
			case 'bone': {
				hash.update(
					';' +
						// `credit` is a constant string, not rig data - keep it out of
						// the hash so it doesn't invalidate every existing rig.
						JSON.stringify(
							rig.variants[Variant.getDefault().uuid].models[nodeUuid],
							(key, value) => (key === 'credit' ? undefined : value)
						)
				)
				if (node.configs) hash.update(';' + JSON.stringify(node.configs))
				break
			}
			case 'block_display':
				hash.update(`;${node.block}`)
				if (node.configs) hash.update(';' + JSON.stringify(node.configs))
				break

			case 'item_display':
				hash.update(`;${node.item};${node.item_display}`)
				if (node.configs) hash.update(';' + JSON.stringify(node.configs))
				break

			case 'text_display':
				hash.update(`;${node.text}`)
				if (node.configs) hash.update(';' + JSON.stringify(node.configs))
				break

			case 'locator': {
				if (node.config) {
					hash.update(';' + JSON.stringify(node.config))
				}
				break
			}

			case 'interaction': {
				hash.update(`;${node.width};${node.height}`)
				if (node.config) {
					hash.update(';' + JSON.stringify(node.config))
				}
				break
			}
		}
	}
	return hash.digest('hex')
}

function renderVariant(variant: Variant, rig: IRenderedRig): IRenderedVariant {
	return {
		...variant.toJSON(),
		// 1.21.4+ Variants switch Texture Slots instead of whole models
		models: compareVersions(TEXTURE_SLOT_COMMANDS_MIN_VERSION, rig.target_minecraft_version)
			? renderVariantModels(variant, rig)
			: {},
	}
}

function getDefaultTransforms(rig: IRenderedRig) {
	// @ts-expect-error - Broken BB types
	const anim = new Blockbench.Animation()
	const animatableNodes = getAnimatableNodes()
	correctSceneAngle()
	updatePreview(anim, 0, animatableNodes)
	const sampler = new AnimationSampler(anim, rig.nodes, animatableNodes)
	const transforms = sampler.sample(0).node_transforms
	restoreSceneAngle()
	return transforms
}

export function renderRig(modelExportFolder: string, textureExportFolder: string): IRenderedRig {
	console.time('Rendering rig took')
	Texture.all.forEach((t, i) => (t.id = String(i)))

	Animator.showDefaultPose()

	const rig: IRenderedRig = {
		nodes: {},
		texture_slots: {},
		variants: {},
		textures: {},
		model_export_folder: modelExportFolder,
		texture_export_folder: textureExportFolder,
		includes_custom_models: false,
		target_minecraft_version: Project!.animated_java.target_minecraft_version,
	}

	const defaultVariant = Variant.getDefault()
	rig.variants[defaultVariant.uuid] = {
		...defaultVariant.toJSON(),
		models: {},
	}

	for (const node of Outliner.root) {
		switch (true) {
			case node instanceof Group: {
				renderGroup(node, rig, rig.variants[defaultVariant.uuid])
				break
			}
			case node instanceof Locator: {
				renderLocator(node, rig)
				break
			}
			case node instanceof TextDisplay: {
				renderTextDisplay(node, rig)
				break
			}
			case OutlinerElement.types.camera && node instanceof OutlinerElement.types.camera: {
				renderCamera(node as ICamera, rig)
				break
			}
			case node instanceof VanillaItemDisplay: {
				renderItemDisplay(node, rig)
				break
			}
			case node instanceof VanillaBlockDisplay: {
				renderBlockDisplay(node, rig)
				break
			}
			case node instanceof Interaction: {
				renderInteraction(node, rig)
				break
			}
			case node instanceof NullObject: {
				renderNullObject(node, rig)
				break
			}
			case node instanceof Cube: {
				throw new IntentionalExportError(
					`Cubes cannot be exported as root nodes. Please parent them to a bone. (Found '${node.name}' outside of a bone)`
				)
			}
			default:
				console.warn(`Encountered unknown node type:`, node)
		}
	}

	const defaultTransforms = getDefaultTransforms(rig)
	for (const [uuid, node] of Object.entries(rig.nodes)) {
		node.default_transform = defaultTransforms[uuid]
	}

	for (const variant of Variant.all) {
		if (variant.isDefault) continue
		rig.variants[variant.uuid] = renderVariant(variant, rig)
	}

	TEXTURE_RESOURCE_LOCATION_CACHE.clear()

	console.timeEnd('Rendering rig took')
	console.log('Rendered rig:', rig)
	return rig
}
