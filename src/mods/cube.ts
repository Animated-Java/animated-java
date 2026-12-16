// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import {
	overrideAccessors,
	registerPatch,
	registerPropertyOverridePatch,
} from 'blockbench-patch-manager'
import {
	activeProjectIsBlueprintFormat,
	projectTargetVersionIsAtLeast,
	type IBlueprintDisplayEntityConfigJSON,
} from '../formats/blueprint'
import {
	applyEnchantmentGlintToMesh,
	removeEnchantmentGlintFromMesh,
} from '../shaders/enchantmentGlint'
import { isCubeValid } from '../systems/util'
import { localize as translate } from '../util/lang'
import { getPreviewVariant } from '../animationPreview'

declare global {
	// @ts-expect-error - Broken BB types
	interface Cube {
		isRotationValid: boolean
	}
}

const ERROR_OUTLINE_MATERIAL = Canvas.outlineMaterial.clone()
ERROR_OUTLINE_MATERIAL.color.set('#ff0000')

export const updateAllCubeOutlines = () => {
	if (activeProjectIsBlueprintFormat()) {
		for (const cube of Cube.all) {
			const validity = isCubeValid(cube)

			switch (validity) {
				case 'valid': {
					updateCubeValidity(cube, true)
					break
				}
				case '1.21.6+': {
					if (projectTargetVersionIsAtLeast('1.21.6')) {
						updateCubeValidity(cube, true)
						break
					}
					// Fallthrough to invalid if the target version is below 1.21.6
				}
				case 'invalid': {
					updateCubeValidity(cube, false)
					showToastNotification()
					break
				}
			}
		}
	}
}

function updateCubeValidity(cube: Cube, isValid: boolean) {
	if (cube.isRotationValid === isValid) return
	cube.isRotationValid = isValid
	if (isValid && cube.mesh.outline.material === ERROR_OUTLINE_MATERIAL) {
		cube.mesh.outline.material = Canvas.outlineMaterial
		if (!cube.selected) cube.mesh.outline.visible = false
	} else if (!isValid && cube.mesh.outline.material !== ERROR_OUTLINE_MATERIAL) {
		cube.mesh.outline.material = ERROR_OUTLINE_MATERIAL
		cube.mesh.outline.visible = true
	}
}

let toastNotification: Deletable | null = null

function showToastNotification() {
	if (!toastNotification) {
		toastNotification = Blockbench.showToastNotification({
			text: translate(
				projectTargetVersionIsAtLeast('1.21.6')
					? 'toast.invalid_rotations_post_1_21_6'
					: 'toast.invalid_rotations'
			),
			color: 'var(--color-error)',
			click: () => false,
		})
		const intervalId = setInterval(() => {
			if (
				Cube.all.some(cube => isCubeValid(cube) === 'invalid') &&
				document.querySelector('li.toast_notification')
			)
				return
			clearInterval(intervalId)
			toastNotification?.delete()
			toastNotification = null
			requestAnimationFrame(updateAllCubeOutlines)
		}, 1000)
	}
}

registerPatch({
	id: `animated_java:cube-outline-mod`,

	apply: () => {
		Blockbench.on('finish_edit', updateAllCubeOutlines)
		Blockbench.on('undo', updateAllCubeOutlines)
		Blockbench.on('redo', updateAllCubeOutlines)

		const originalInit = Cube.prototype.init
		Cube.prototype.init = function (this: Cube) {
			const cube = originalInit.call(this)

			cube.isRotationValid = true

			overrideAccessors({
				target: cube.mesh.outline,
				key: 'visible',
				set: value => {
					if (!activeProjectIsBlueprintFormat()) return value
					return !cube.isRotationValid || value
				},
			})

			return cube
		}

		return { originalInit }
	},

	revert: ({ originalInit }) => {
		Blockbench.removeListener('finish_edit', updateAllCubeOutlines)
		Blockbench.removeListener('undo', updateAllCubeOutlines)
		Blockbench.removeListener('redo', updateAllCubeOutlines)
		Cube.prototype.init = originalInit
	},
})

registerPropertyOverridePatch({
	id: `animated_java:override-function/cube/preview_controller/updateGeometry`,
	target: Cube.preview_controller,
	key: 'updateGeometry',

	condition: () => activeProjectIsBlueprintFormat(),

	get: original => {
		return function (this: NodePreviewController, instance: Cube) {
			original.apply(this, [instance])

			if (activeProjectIsBlueprintFormat()) {
				const parent = instance.parent
				let config: IBlueprintDisplayEntityConfigJSON
				if (parent instanceof Group) {
					const variant = getPreviewVariant(parent)
					if (!variant || variant.isDefault) {
						config = parent.configs.default
					} else {
						config = parent.configs.variants[variant.uuid]
					}

					if (config?.enchanted) {
						applyEnchantmentGlintToMesh(instance.mesh)
					} else {
						removeEnchantmentGlintFromMesh(instance.mesh)
					}
				}
			}
		}
	},
})
