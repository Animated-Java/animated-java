// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { TextComponent, type TextElement } from 'book-and-quill'
import { projectTargetVersionIsAtLeast } from '../../formats/blueprint'
import { toSmallCaps } from '../../util/minecraftUtil'
import { type IRenderedAnimation } from '../animationRenderer'
import { type IRenderedVariant } from '../rigRenderer'
import OBJECTIVES from './objectives'
import TAGS from './tags'

const TELLRAW_PREFIX = () =>
	new TextComponent([
		{ text: '\n ', color: 'gray' },
		{ text: toSmallCaps('Animated Java'), color: '#00aced' },
		{
			text: `\n (${Project!.animated_java.blueprint_id})`,
			color: 'dark_gray',
			italic: true,
		},
		'\n → ',
	]).optimized()

const TELLRAW_SUFFIX = () => '\n'

const TELLRAW_ERROR = (errorName: string, details: TextElement) =>
	new TextComponent([
		{ text: '', color: 'red' },
		TELLRAW_PREFIX(),
		toSmallCaps('error') + ': ',
		{ text: errorName, underlined: true },
		'\n\n ',
		...(Array.isArray(details) ? details : [details]),
		TELLRAW_SUFFIX(),
	])

const TELLRAW_WARNING = (warningName: string, details: TextElement) =>
	new TextComponent([
		{ text: '', color: 'yellow' },
		TELLRAW_PREFIX(),
		toSmallCaps('warning') + ': ',
		{ text: warningName, underlined: true },
		'\n\n ',
		...(Array.isArray(details) ? details : [details]),
		TELLRAW_SUFFIX(),
	])

const CREATE_TELLRAW_HELP_LINK = (url: string) =>
	new TextComponent([
		'\n\n ',
		!compareVersions('1.21.5', Project!.animated_java.target_minecraft_version)
			? {
					text: '▶ Learn More ◀',
					color: 'blue',
					underlined: true,
					italic: true,
					click_event: { action: 'open_url', url },
				}
			: {
					text: '▶ Learn More ◀',
					color: 'blue',
					underlined: true,
					italic: true,
					clickEvent: { action: 'open_url', value: url },
				},
	]).optimized()

namespace TELLRAW {
	export const RIG_OUTDATED = () =>
		TELLRAW_ERROR('Outdated Rig Instance', [
			'The instance of ',
			{ text: '$(export_namespace)', color: 'yellow' },
			' at ',
			{ text: '$(x), $(y), $(z)', color: 'yellow' },
			' was summoned using an older export of its Blueprint.',
			' It should be removed and re-summoned to ensure it functions correctly.',
			{ text: '\n\n ≡ ', color: 'white' },
			!compareVersions('1.21.5', Project!.animated_java.target_minecraft_version)
				? {
						text: toSmallCaps('Teleport to Instance'),
						click_event: {
							action: 'suggest_command',
							command: '/tp @s $(uuid)',
						},
						color: 'aqua',
						underlined: true,
					}
				: {
						text: toSmallCaps('Teleport to Instance'),
						clickEvent: {
							action: 'suggest_command',
							value: '/tp @s $(uuid)',
						},
						color: 'aqua',
						underlined: true,
					},
			{ text: '\n ≡ ', color: 'white' },
			!compareVersions('1.21.5', Project!.animated_java.target_minecraft_version)
				? {
						text: toSmallCaps('Remove Instance'),
						click_event: {
							action: 'suggest_command',
							command: `/execute as $(uuid) run function animated_java:$(export_namespace)/remove/this`,
						},
						color: 'aqua',
						underlined: true,
					}
				: {
						text: toSmallCaps('Remove Instance'),
						clickEvent: {
							action: 'suggest_command',
							value: `/execute as $(uuid) run function animated_java:$(export_namespace)/remove/this`,
						},
						color: 'aqua',
						underlined: true,
					},
		])

	export const RIG_OUTDATED_TEXT_DISPLAY = () => {
		let text = new TextComponent([
			{ text: '⚠ This rig instance is outdated! ⚠', color: 'red' },
			'\n It should be removed and re-summoned to ensure it functions correctly.',
		]).toString()
		if (!projectTargetVersionIsAtLeast('1.21.5')) {
			// Because this is used as an NBT string in 1.21.4 and below, we need to double-escape the newlines.
			text = text.replaceAll('\\n', '\\\\n')
		}
		return text
	}

	export const FUNCTION_NOT_EXECUTED_AS_ROOT_ERROR = (functionPath: string, tag: string) => {
		const hoverText = new TextComponent([
			{ text: functionPath, color: 'yellow' },
			'',
		]).optimized()

		const exampleCommand = `/execute as @e[tag=${tag}] run function ${functionPath}`

		return TELLRAW_ERROR('Function Not Executed as Root Entity', [
			!compareVersions('1.21.5', Project!.animated_java.target_minecraft_version)
				? {
						text: '[This Function]',
						color: 'yellow',
						hover_event: { action: 'show_text', value: hoverText },
					}
				: {
						text: '[This Function]',
						color: 'yellow',
						hoverEvent: { action: 'show_text', contents: hoverText },
					},
			" must be executed as the rig's root entity.",
			{
				text: '\n\n ≡ ',
				color: 'white',
				extra: [
					!compareVersions('1.21.5', Project!.animated_java.target_minecraft_version)
						? {
								text: toSmallCaps('Show Example Command'),
								color: 'aqua',
								underlined: true,
								click_event: { action: 'suggest_command', command: exampleCommand },
							}
						: {
								text: toSmallCaps('Show Example Command'),
								color: 'aqua',
								underlined: true,
								clickEvent: { action: 'suggest_command', value: exampleCommand },
							},
				],
			},
			CREATE_TELLRAW_HELP_LINK(
				'https://animated-java.dev/docs/core-concepts/tags#practical-selector-examples'
			),
		])
	}

	export const FUNCTION_NOT_EXECUTED_AS_ENTITY_WITH_ID_SCORE = (functionPath: string) => {
		const hoverText = new TextComponent([
			{ text: functionPath, color: 'yellow' },
			'',
		]).optimized()

		return TELLRAW_ERROR('Function Not Executed as Entity with ID Score', [
			!compareVersions('1.21.5', Project!.animated_java.target_minecraft_version)
				? {
						text: '[This Function]',
						color: 'yellow',
						hover_event: { action: 'show_text', value: hoverText },
					}
				: {
						text: '[This Function]',
						color: 'yellow',
						hoverEvent: { action: 'show_text', contents: hoverText },
					},
			' must be executed as an entity with a ',
			{ text: `${OBJECTIVES.ID()}`, color: 'yellow' },
			' score.',
		])
	}

	export const ROOT_COMMAND_FAILED_TO_EXECUTE = () =>
		TELLRAW_ERROR('Failed to Execute Command as Root Entity', [
			'Failed to execute command ',
			{ nbt: 'args.command', storage: 'animated_java:temp', color: 'yellow' },
			" as the rig instance's root entity.",
			'\n Please ensure the command is valid.',
		])

	export const INVALID_VARIANT = (variants: Record<string, IRenderedVariant>) =>
		TELLRAW_ERROR('Invalid Variant', [
			'The variant ',
			{ nbt: 'args.variant', storage: 'animated_java:temp', color: 'yellow' },
			' does not exist.',
			'\n ',
			{ text: ' ≡ ', color: 'white' },
			{ text: 'Available Variants:', color: 'green' },
			...Object.values(variants).map(variant =>
				new TextComponent([
					{ text: '\n ', color: 'gray' },
					'\\s\\s\\s',
					' ● ',
					{ text: variant.name, color: 'yellow' },
				]).optimized()
			),
		])

	export const FRAME_CANNOT_BE_NEGATIVE = () =>
		TELLRAW_ERROR('Frame cannot be negative', [
			{ text: 'frame', color: 'yellow' },
			{ text: ' must be a non-negative integer.' },
		])

	export const INVALID_ANIMATION = (animations: IRenderedAnimation[]) =>
		TELLRAW_ERROR('Invalid Animation', [
			'The animation ',
			{ nbt: 'args.animation', storage: 'animated_java:temp', color: 'yellow' },
			' does not exist.',
			'\n ',
			{ text: ' ≡ ', color: 'white' },
			{ text: 'Available Animations:', color: 'green' },
			...animations.map(anim =>
				new TextComponent([
					{ text: '\n ', color: 'gray' },
					'\\s\\s\\s',
					' ● ',
					{ text: anim.storage_name, color: 'yellow' },
				]).optimized()
			),
		])

	export const FRAME_ARG_NO_RIG_FRAMES = () =>
		TELLRAW_ERROR('Frame Argument Invalid - No Rig Animations', [
			'This Blueprint has no animations to play, and therefore no frames to switch between.',
			'\n Please ensure that the rig has animations, or avoid using the frame argument in your summon function.',
		])

	export const ANIMATION_ARG_NO_RIG_ANIMATIONS = () =>
		TELLRAW_ERROR('Animation Argument Invalid - No Rig Animations', [
			'This Blueprint has no animations to play.',
			'\n Please ensure that the rig has animations, or avoid using the animation argument in your summon function.',
		])

	export const NO_VARIANTS = () =>
		TELLRAW_ERROR('No Variants', ['This Blueprint has no variants to switch between.'])

	export const INVALID_VERSION = () =>
		TELLRAW_ERROR('Invalid Minecraft Version', [
			'Attempted to load an Animated Java Data Pack that was exported for ',
			{
				text: `Minecraft ${Project!.animated_java.target_minecraft_version}`,
				color: 'aqua',
			},
			' in the wrong version!',
			'\n Please ensure that the data pack is loaded in the correct version, or that your Blueprint settings are configured to target the correct version(s) of Minecraft.',
		])

	export const UNINSTALL = () =>
		new TextComponent([
			TELLRAW_PREFIX(),
			[
				{ text: 'Successfully uninstalled ', color: 'green' },
				{ text: Project!.animated_java.blueprint_id, color: 'yellow' },
				{ text: '!' },
				{
					text: '\n If you have exported multiple times, you may have to remove objectives from previous exports manually, as Animated Java only knows about the objectives from the most recent export.',
					color: 'gray',
					italic: true,
				},
			],
			TELLRAW_SUFFIX(),
		])

	export const ARGUMENT_CANNOT_BE_EMPTY = (name: string) =>
		TELLRAW_ERROR('Argument Cannot Be Empty', [
			'Argument ',
			{ text: name, color: 'yellow' },
			{ text: ' cannot be an empty string.' },
		])

	export const INTERACTION_NOT_FOUND = () =>
		TELLRAW_ERROR('Interaction Not Found', [
			'Interaction ',
			{ nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			' not found!',
			'\n Please ensure that the name is spelled correctly.',
		])

	export const INTERACTION_ENTITY_NOT_FOUND = () =>
		TELLRAW_ERROR('Interaction Not Found', [
			'Interaction ',
			{ nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			' does not exist!',
			{ text: '\n Please ensure that the name is spelled correctly, and ' },
			{ text: '"Use Entity"', color: 'yellow' },
			" is enabled in the interaction's config.",
		])

	export const INTERACTION_COMMAND_FAILED_TO_EXECUTE = (name?: TextElement) =>
		TELLRAW_ERROR('Failed to Execute Command as Interaction', [
			'Failed to execute command ',
			{ nbt: 'args.command', storage: 'animated_java:temp', color: 'yellow' },
			' as Interaction ',
			name ?? { nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			'.',
			'\n Please ensure the command is valid.',
		])

	export const LOCATOR_NOT_FOUND = () =>
		TELLRAW_ERROR('Locator Not Found', [
			'Locator ',
			{ nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			' not found!',
			'\n Please ensure that the name is spelled correctly.',
		])

	export const LOCATOR_ENTITY_NOT_FOUND = () =>
		TELLRAW_ERROR('Locator Not Found', [
			'Locator ',
			{ nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			' does not exist!',
			{ text: '\n Please ensure that the name is spelled correctly, and ' },
			{ text: '"Use Entity"', color: 'yellow' },
			" is enabled in the locator's config.",
		])

	export const LOCATOR_COMMAND_FAILED_TO_EXECUTE = (name?: TextElement) =>
		TELLRAW_ERROR('Failed to Execute Command as Locator', [
			'Failed to execute command ',
			{ nbt: 'args.command', storage: 'animated_java:temp', color: 'yellow' },
			' as Locator ',
			name ?? { nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			'.',
			'\n Please ensure the command is valid.',
		])

	export const CAMERA_ENTITY_NOT_FOUND = () =>
		TELLRAW_ERROR('Camera Not Found', [
			'Camera ',
			{ nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			' does not exist!',
			'\n Please ensure that its name is spelled correctly.',
		])

	export const CAMERA_COMMAND_FAILED_TO_EXECUTE = (name?: TextElement) =>
		TELLRAW_ERROR('Failed to Execute Command as Camera', [
			'Failed to execute command ',
			{ nbt: 'args.command', storage: 'animated_java:temp', color: 'yellow' },
			' as Camera ',
			name ?? { nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			'.',
			'\n Please ensure the command is valid.',
		])

	export const NODE_ENTITY_NOT_FOUND = () =>
		TELLRAW_ERROR('Node Not Found', [
			'Node ',
			{ nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			' does not exist!',
			'\n Please ensure that its name is spelled correctly.',
		])

	export const NODE_COMMAND_FAILED_TO_EXECUTE = (name?: TextElement) =>
		TELLRAW_ERROR('Failed to Execute Command as Node', [
			'Failed to execute command ',
			{ nbt: 'args.command', storage: 'animated_java:temp', color: 'yellow' },
			' as Node ',
			name ?? { nbt: 'args.name', storage: 'animated_java:temp', color: 'aqua' },
			'.',
			'\n Please ensure the command is valid.',
		])

	export const AUTO_UPDATE_RIG_ORIENTATION_MOVE_WARNING = () =>
		TELLRAW_ERROR('Called Move Function while Auto Update Rig Orientation is Enabled', [
			'The ',
			{ text: 'move', color: 'yellow' },
			' function cannot be called while ',
			{ text: 'Auto Update Rig Orientation', color: 'yellow' },
			' is enabled.',
			'\n Please either disable ',
			{ text: 'Auto Update Rig Orientation', color: 'yellow' },
			' or avoid calling the ',
			{ text: 'move', color: 'yellow' },
			' function.',
		])

	export const DEPRECATED_FUNCTION_WARNING = (functionName: string, alternative: string) =>
		TELLRAW_WARNING('Deprecated Function', [
			'The function ',
			{ text: functionName, color: 'aqua' },
			' is deprecated.\nPlease use ',
			{ text: alternative, color: 'aqua' },
			' instead.',
		])

	/** Shared by every blueprint, so it doesn't name one like {@link TELLRAW_PREFIX} does. */
	export const INTERACTION_FUNCTION_FAILED = (direction: 'interaction' | 'attack') => {
		const functionPath = `data.animated_java.on_${direction === 'interaction' ? 'interact' : 'attack'}_function`
		return new TextComponent([
			{ text: '', color: 'red' },
			{ text: toSmallCaps('Interactions'), color: 'light_purple' },
			`\n→ ${toSmallCaps('error')}:\n Failed to handle ${direction === 'interaction' ? 'right' : 'left'} click interaction from `,
			{ selector: `@p[tag=${TAGS.INTERACTING_PLAYER()}]`, color: 'gold' },
			':\n  Invalid command: ',
			{ nbt: functionPath, entity: '@s', color: 'aqua' },
			'\n  from ',
			{ text: functionPath, color: 'yellow' },
		])
	}
}

export default TELLRAW
