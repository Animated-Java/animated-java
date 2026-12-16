// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { registerDeletableHandlerPatch, registerPatch } from 'blockbench-patch-manager'
import { TextComponent, TextComponentParser, type TextElement } from 'book-and-quill'
import { observable } from 'svelte-observable-store'
import { PACKAGE } from '../constants'
import { activeProjectIsBlueprintFormat } from '../formats/blueprint'
import { generateTextDisplayMesh, type TextDisplayMesh } from '../systems/minecraft/fontRenderer'
import { type IDisplayEntityConfigs } from '../systems/rigRenderer'
import EVENTS from '../util/events'
import { localize as translate } from '../util/lang'
import { DeepClonedObjectProperty, fixClassPropertyInheritance } from '../util/property'
import {
	applyPivotOffset,
	getPivotedGeometryWorldCenter,
	ResizableOutlinerElement,
	resetPivotOffsetTracking,
} from './resizableOutlinerElement'
import { sanitizeOutlinerElementName } from './util'

interface TextDisplayOptions {
	name?: string
	text?: string
	position?: ArrayVector3
	rotation?: ArrayVector3
	pivotOffset?: ArrayVector3
	scale?: ArrayVector3
	lineLength?: number
	backgroundColor?: string
	backgroundAlpha?: number
	align?: Alignment
	visibility?: boolean
}
export type Alignment = 'left' | 'center' | 'right'

@fixClassPropertyInheritance
export class TextDisplay extends ResizableOutlinerElement {
	static type = `${PACKAGE.name}:text_display`
	static icon = 'text_fields'
	static selected: TextDisplay[] = []
	static all: TextDisplay[] = []
	static invalidJsonText: TextElement = { text: 'Invalid JSON Text!', color: 'red' }

	static behavior = {
		...ResizableOutlinerElement.behavior,
		has_pivot: true,
	}

	type = TextDisplay.type
	icon = TextDisplay.icon
	needsUniqueName = true

	// Properties
	configs!: IDisplayEntityConfigs

	buttons = [Outliner.buttons.export, Outliner.buttons.locked, Outliner.buttons.visibility]
	// eslint-disable-next-line @typescript-eslint/naming-convention
	preview_controller = PREVIEW_CONTROLLER

	textError = observable('')

	needsMeshUpdate = false

	private __pendingMeshUpdate?: Promise<TextDisplayMesh>
	/** Cached parse of `this.text`, keyed by `text \0 minecraftVersion`, so
	 * option-only mesh rebuilds don't re-parse an unchanged (and possibly huge)
	 * component. `component` is undefined when the text failed to parse. */
	private __parsed?: { key: string; component?: TextComponent; error?: string }
	private __text = observable('Hello World!')
	private __lineWidth = TextDisplay.properties.lineWidth.default as number
	private __backgroundColor = TextDisplay.properties.backgroundColor.default as string
	private __shadow = TextDisplay.properties.shadow.default as boolean
	private __align: Alignment = TextDisplay.properties.align.default as Alignment
	seeThrough = TextDisplay.properties.seeThrough.default as boolean
	onSummonFunction = TextDisplay.properties.onSummonFunction.default as string

	constructor(data: TextDisplayOptions, uuid = guid()) {
		super(data, uuid)
		TextDisplay.all.push(this)

		for (const key in TextDisplay.properties) {
			TextDisplay.properties[key].reset(this)
		}

		this.name = 'text_display'
		this.extend(data)

		this.sanitizeName()
	}

	static forceUpdateAll() {
		for (const textDisplay of TextDisplay.all) {
			textDisplay.needsMeshUpdate = true
			textDisplay.preview_controller.updateAll(textDisplay)
		}
	}

	sanitizeName(): string {
		this.name = sanitizeOutlinerElementName(this.name, this.uuid)
		return this.name
	}

	getWorldCenter(): THREE.Vector3 {
		return getPivotedGeometryWorldCenter(this)
	}

	get text() {
		if (this.__text === undefined) return TextDisplay.properties.text.default as string
		return this.__text.get()
	}

	set text(value) {
		if (this.__text === undefined) return
		if (value === this.__text.get()) return
		this.__text.set(value)
		this.needsMeshUpdate = true
	}

	get lineWidth() {
		if (this.__lineWidth === undefined)
			return TextDisplay.properties.lineWidth.default as number
		return this.__lineWidth
	}

	set lineWidth(value) {
		if (this.__lineWidth === undefined) return
		if (value === this.__lineWidth) return
		this.__lineWidth = value
		this.needsMeshUpdate = true
	}

	get backgroundColor() {
		if (this.__backgroundColor === undefined)
			return TextDisplay.properties.backgroundColor.default as string
		return this.__backgroundColor
	}

	set backgroundColor(value) {
		if (this.__backgroundColor === undefined) return
		if (value === this.__backgroundColor) return
		this.__backgroundColor = value
		this.needsMeshUpdate = true
	}

	get shadow() {
		if (this.__shadow === undefined) return TextDisplay.properties.shadow.default as boolean
		return this.__shadow
	}

	set shadow(value) {
		if (this.__shadow === undefined) return
		if (value === this.__shadow) return
		this.__shadow = value
		this.needsMeshUpdate = true
	}

	get align() {
		if (this.__align === undefined) return TextDisplay.properties.align.default as Alignment
		return this.__align
	}

	set align(value) {
		if (this.__align === undefined) return
		if (value === this.__align) return
		this.__align = value
		this.needsMeshUpdate = true
	}

	getTextValuable() {
		return this.__text
	}

	getUndoCopy() {
		const copy = new TextDisplay(this)

		for (const key in TextDisplay.properties) {
			TextDisplay.properties[key].copy(this, copy)
		}

		copy.uuid = this.uuid
		copy.type = this.type
		// @ts-expect-error - Broken BB types
		delete copy.parent
		return copy
	}

	getSaveCopy() {
		const save = super.getSaveCopy?.() ?? {}
		for (const key in TextDisplay.properties) {
			TextDisplay.properties[key].copy(this, save)
		}
		return save
	}

	select() {
		if (Group.first_selected) {
			Group.first_selected.unselect()
		}

		if (!Pressing.ctrl && !Pressing.shift) {
			if (Cube.selected.length) {
				Cube.selected.forEachReverse(el => el.unselect())
			}
			if (selected.length) {
				selected.forEachReverse(el => el !== this && el.unselect())
			}
		}

		TextDisplay.selected.safePush(this)
		this.selectLow()
		this.showInOutliner()
		updateSelection()
		if (Animator.open && Blockbench.Animation.selected) {
			Blockbench.Animation.selected.getBoneAnimator(this).select()
		}
		return this
	}

	unselect(_unselectParent?: boolean) {
		if (!this.selected) return this
		if (
			Animator.open &&
			Timeline.selected_animator &&
			Timeline.selected_animator.element === this &&
			Timeline.selected
		) {
			Timeline.selected.empty()
		}
		Project!.selected_elements.remove(this)
		TextDisplay.selected.remove(this)
		this.selected = false
		TickUpdates.selection = true
		return this
	}

	updateTextMesh() {
		const parseKey = this.text + '\0' + Project!.animated_java.target_minecraft_version
		if (this.__parsed?.key !== parseKey) {
			this.__parsed = { key: parseKey }
			try {
				const parser = new TextComponentParser({
					minecraftVersion: Project!.animated_java.target_minecraft_version,
				})
				parser.enabledFeatures &= ~(
					TextComponentParser.FEATURES.CLICK_EVENTS |
					TextComponentParser.FEATURES.HOVER_EVENTS
				)
				this.__parsed.component = new TextComponent(parser.parse(this.text))
			} catch (e: any) {
				console.error(e)
				this.__parsed.error =
					e.name === 'SyntaxPointerError'
						? e.getOriginErrorMessage()
						: (e.message as string)
			}
		}
		this.textError.set(this.__parsed.error ?? '')

		const jsonText =
			this.__parsed.component ??
			new TextComponent({ text: 'Invalid JSON Text!', color: 'red' })
		const cacheKey = this.__parsed.component ? this.text : '\0invalid'
		void this.renderTextMesh(jsonText, cacheKey).then(({ mesh, hitbox, outline }) => {
			this.applyTextMesh(mesh, hitbox, outline)
		})
	}

	private renderTextMesh(jsonText: TextComponent, cacheKey: string) {
		const promise = generateTextDisplayMesh({
			jsonText,
			cacheKey,
			maxLineWidth: this.lineWidth,
			backgroundColor: tinycolor(this.backgroundColor),
			shadow: this.shadow,
			alignment: this.align,
		}).then(result => {
			if (this.__pendingMeshUpdate === promise) {
				this.__pendingMeshUpdate = undefined
				return result
			}
			return this.__pendingMeshUpdate
		}) as Promise<TextDisplayMesh>

		this.__pendingMeshUpdate = promise
		return promise
	}

	private applyTextMesh(
		text: THREE.Mesh,
		hitbox: THREE.BufferGeometry,
		outline: THREE.LineSegments
	) {
		text.name = this.uuid + '_text'
		text.isTextDisplayText = true

		const mesh = this.mesh as THREE.Mesh
		if (!mesh) {
			console.warn('TextDisplay mesh not found')
			return
		}
		mesh.clear()
		// @ts-expect-error - Broken BB types
		delete mesh.sprite
		mesh.name = this.uuid
		mesh.material = Canvas.transparentMaterial
		// The background mesh shares `hitbox`, and pivot offsets translate it in place
		mesh.geometry = hitbox.clone()
		mesh.add(text)

		outline.name = this.uuid + '_outline'
		outline.visible = this.selected
		mesh.outline = outline
		mesh.add(outline)
		mesh.visible = this.visibility
		resetPivotOffsetTracking(mesh.geometry, text, outline)

		// Dispatch view update without actually doing anything
		Canvas.updateView({ elements: [], element_aspects: {} })
	}
}
TextDisplay.prototype.icon = TextDisplay.icon
new Property(TextDisplay, 'string', 'text', { default: '"Hello World!"' })
new Property(TextDisplay, 'number', 'lineWidth', { default: 200 })
new Property(TextDisplay, 'string', 'backgroundColor', { default: '#00000040' })
new Property(TextDisplay, 'string', 'align', { default: 'center' })
new Property(TextDisplay, 'boolean', 'shadow', { default: false })
new Property(TextDisplay, 'boolean', 'seeThrough', { default: false })
new Property(TextDisplay, 'string', 'onSummonFunction', { default: '' })
new DeepClonedObjectProperty(TextDisplay, 'configs', {
	default: () => ({ default: {}, variants: {} }),
})

OutlinerElement.registerType(TextDisplay, TextDisplay.type)

const TEMP_MESH_MAP = new THREE.TextureLoader().load(
	'data:image/svg+xml,' +
		encodeURIComponent(
			`<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#e3e3e3"><path d="M280-160v-520H80v-120h520v120H400v520H280Zm360 0v-320H520v-120h360v120H760v320H640Z"/></svg>`
		)
)
TEMP_MESH_MAP.minFilter = THREE.NearestFilter
TEMP_MESH_MAP.magFilter = THREE.NearestFilter

export const PREVIEW_CONTROLLER: NodePreviewController = new NodePreviewController(TextDisplay, {
	setup(el: TextDisplay) {
		ResizableOutlinerElement.prototype.preview_controller.setup(el)
		// Setup temp sprite mesh
		const material = new THREE.SpriteMaterial({
			map: TEMP_MESH_MAP,
			alphaTest: 0.1,
			sizeAttenuation: false,
		})
		const sprite = new THREE.Sprite(material)
		sprite.scale.setScalar(1 / 32)
		const mesh = el.mesh as THREE.Mesh
		mesh.add(sprite)
		// @ts-expect-error - Broken BB types
		mesh.sprite = sprite

		// Minecraft's transparency is funky 😭
		mesh.renderOrder = -1
		el.preview_controller.dispatchEvent('setup', { element: el })
	},

	updateGeometry(el: TextDisplay) {
		if (el.needsMeshUpdate) {
			el.updateTextMesh()
			el.needsMeshUpdate = false
		}
	},

	updateTransform(el: TextDisplay) {
		ResizableOutlinerElement.prototype.preview_controller.updateTransform(el)
		if (el.mesh.outline) {
			applyPivotOffset(el, el.mesh.geometry, el.mesh.children[0], el.mesh.outline)
		}
	},
})

class TextDisplayAnimator extends BoneAnimator {
	uuid: string
	element: TextDisplay | undefined

	constructor(uuid: string, animation: _Animation, name: string) {
		super(uuid, animation, name)
		this.uuid = uuid
	}

	getElement() {
		this.element = OutlinerNode.uuids[this.uuid] as TextDisplay
		return this.element
	}

	select() {
		this.getElement()
		if (!this.element) {
			unselectAllElements()
			return this
		}

		if (this.element.locked) {
			return this
		}

		if (!this.element.selected && this.element) {
			this.element.select()
		}
		GeneralAnimator.prototype.select.call(this)

		if (
			// @ts-expect-error - Broken BB types
			this[Toolbox.selected.animation_channel] &&
			((Timeline.selected && Timeline.selected.length === 0) ||
				(Timeline.selected && (Timeline.selected[0].animator as any)) !== this)
		) {
			let nearest: _Keyframe | undefined
			// @ts-expect-error - Broken BB types
			this[Toolbox.selected.animation_channel].forEach((kf: _Keyframe) => {
				if (Math.abs(kf.time - Timeline.time) < 0.002) {
					nearest = kf
				}
			})
			if (nearest) {
				nearest.select()
			}
		}

		if (this.element.parent && this.element.parent !== 'root') {
			this.element.parent.openUp()
		}

		return this
	}

	doRender() {
		this.getElement()
		return !!this.element?.mesh
	}

	displayRotation(arr: ArrayVector3 | ArrayVector4, multiplier = 1) {
		const bone = this.getElement().mesh

		if (bone.fix_rotation) {
			bone.rotation.copy(bone.fix_rotation as THREE.Euler)
		}

		if (arr) {
			if (arr.length === 4) {
				const addedRotation = new THREE.Euler().setFromQuaternion(
					new THREE.Quaternion().fromArray(arr),
					'ZYX'
				)
				bone.rotation.x += addedRotation.x * multiplier
				bone.rotation.y += addedRotation.y * multiplier
				bone.rotation.z += addedRotation.z * multiplier
			} else {
				bone.rotation.x += Math.degToRad(arr[0]) * multiplier
				bone.rotation.y += Math.degToRad(arr[1]) * multiplier
				bone.rotation.z += Math.degToRad(arr[2]) * multiplier
			}
		}
		if (this.rotation_global) {
			const quat = bone.parent?.getWorldQuaternion(Reusable.quat1)
			if (!quat) return this
			quat.invert()
			bone.quaternion.premultiply(quat)
		}
		return this
	}

	displayPosition(arr: ArrayVector3, multiplier = 1) {
		const bone = this.getElement().mesh
		if (bone.fix_position) {
			bone.position.copy(bone.fix_position as THREE.Vector3)
		}
		if (arr) {
			bone.position.x += arr[0] * multiplier
			bone.position.y += arr[1] * multiplier
			bone.position.z += arr[2] * multiplier
		}
		return this
	}

	displayScale(arr: ArrayVector3, multiplier = 1) {
		if (!arr) return this
		const bone = this.getElement().mesh
		if (bone.fix_scale) {
			bone.scale.copy(bone.fix_scale)
		}
		bone.scale.x *= 1 + (arr[0] - 1) * multiplier || 0.00001
		bone.scale.y *= 1 + (arr[1] - 1) * multiplier || 0.00001
		bone.scale.z *= 1 + (arr[2] - 1) * multiplier || 0.00001
		return this
	}
}
TextDisplayAnimator.prototype.type = TextDisplay.type
TextDisplay.animator = TextDisplayAnimator as any

export const CREATE_ACTION = registerDeletableHandlerPatch({
	id: `animated_java:action/create-text-display`,
	create() {
		const action = new Blockbench.Action(`animated_java:action/create-text-display`, {
			name: translate('action.create_text_display.title'),
			icon: 'text_fields',
			category: 'animated_java',
			condition() {
				return (
					activeProjectIsBlueprintFormat() && Mode.selected.id === Modes.options.edit.id
				)
			},
			click() {
				Undo.initEdit({ outliner: true, elements: [], selection: true })

				const textDisplay = new TextDisplay({}).init()
				const group = getCurrentGroup()

				if (group instanceof Group) {
					textDisplay.addTo(group)
					textDisplay.extend({ position: group.origin.slice() as ArrayVector3 })
				}

				selected.forEachReverse(el => el.unselect())
				Group.first_selected?.unselect()
				textDisplay.select()

				Undo.finishEdit('Create Text Display', {
					outliner: true,
					elements: selected,
					selection: true,
				})

				return textDisplay
			},
		})

		// @ts-expect-error - Broken BB types
		BarItems.add_element.side_menu.addAction(action, 3)

		return action
	},
})

registerPatch({
	id: `animated_java:text-display-project-sync`,

	apply: () => {
		const callbacks: Array<() => void> = []

		callbacks.push(
			EVENTS.SELECT_PROJECT.subscribe(project => {
				if (!activeProjectIsBlueprintFormat()) return
				project.textDisplays ??= []
				TextDisplay.all.empty()
				TextDisplay.all.push(...project.textDisplays)
			}),

			EVENTS.UNSELECT_PROJECT.subscribe(project => {
				if (!activeProjectIsBlueprintFormat()) return
				project.textDisplays = [...TextDisplay.all]
				TextDisplay.all.empty()
			})
		)
		return { callbacks }
	},
	revert: ({ callbacks }) => {
		// @ts-expect-error - Broken BB types
		BarItems.add_element.side_menu.removeAction(CREATE_ACTION)
		callbacks.forEach(unsub => unsub())
	},
})
