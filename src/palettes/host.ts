// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

/**
 * Everything the palettes module needs from its host plugin. This is the only file in
 * `src/palettes/` that imports Animated Java, so splitting the module into its own plugin only
 * means rewriting this file.
 */
import { getFsModule } from '../constants'
import { normalizePath } from '../util/fileUtil'
import { activeProjectIsBlueprintFormat, BLUEPRINT_FORMAT_ID } from '../formats/blueprint'
import { getAllJSONAssets, getRawAsset } from '../systems/minecraft/assetManager'
import { getItemModelAtlases } from '../systems/minecraft/textureAtlas'
import { createScopedTranslator } from '../util/lang'
import { PALETTE_SET_FORMAT_ID } from './setFile'

export const translate = createScopedTranslator('palettes')

/** Whether palettes are available in the active project. */
export function isEnabled(): boolean {
	return !!Project && isEnabledFor(Project)
}

/** Whether palettes are available in `project`, which may not be selected yet. */
export function isEnabledFor(project: ModelProject): boolean {
	return project.format.id === BLUEPRINT_FORMAT_ID || project.format.id === PALETTE_SET_FORMAT_ID
}

/** Whether the active project is a Blueprint, which can hold any number of sets. */
export function canManageSets(): boolean {
	return activeProjectIsBlueprintFormat()
}

export function getTargetVersion(): string {
	return (
		Project!.palette_file?.target_minecraft_version ??
		Project!.animated_java.target_minecraft_version
	)
}

/** The atlases item models can draw from on `version`, like `['items', 'blocks']`. */
export function getUsableAtlases(version = getTargetVersion()): string[] {
	return getItemModelAtlases(version)
}

/**
 * Reads a file from the target version's vanilla jar or the Preview resource packs, or undefined
 * if none of them has it.
 */
export async function readPackAsset(
	assetPath: string,
	version = getTargetVersion()
): Promise<Uint8Array | undefined> {
	try {
		return new Uint8Array(await getRawAsset(version, assetPath))
	} catch {
		return undefined
	}
}

/** Every copy of an atlas file in the vanilla jar and the Preview packs, highest priority first. */
export async function readPackAtlases(atlas: string): Promise<Array<{ sources?: unknown[] }>> {
	return getAllJSONAssets(getTargetVersion(), `assets/minecraft/atlases/${atlas}.json`)
}

/** Reads a file from disk, or undefined if it can't be read. */
export async function readDiskFile(path: string): Promise<Uint8Array | undefined> {
	try {
		return new Uint8Array(await getFsModule().promises.readFile(path))
	} catch {
		return undefined
	}
}

export function diskFileExists(path: string): boolean {
	return getFsModule().existsSync(path)
}

/** Reads a text file from disk, or undefined if it doesn't exist. Other failures throw. */
export async function readDiskText(path: string): Promise<string | undefined> {
	if (!diskFileExists(path)) return undefined
	return getFsModule().promises.readFile(path, 'utf-8')
}

/** Writes a file, creating its folders. */
export async function writeDiskFile(path: string, content: Uint8Array | string): Promise<void> {
	const { promises } = getFsModule()
	await promises.mkdir(PathModule.dirname(path), { recursive: true })
	await promises.writeFile(path, content)
}

export const joinPath = (...parts: string[]) => normalizePath(PathModule.join(...parts))
