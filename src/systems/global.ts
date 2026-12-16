// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { getFsModule } from '../constants'
import { normalizePath } from '../util/fileUtil'
import { IntentionalExportError, IntentionalExportErrorFromInvalidFile } from './errors'
import { sortObjectKeys } from './util'

type OldSerializedAJMeta = Record<
	string,
	{
		files?: string[]
	}
>

export interface SerializedAJMeta {
	formatVersion?: string
	rigs?: Record<
		string,
		{
			coreFiles?: string[]
			versionedFiles?: string[]
			/** Atlas name -> the sources this rig added to that atlas file. */
			atlasSources?: Record<string, unknown[]>
			/** UUID of the Blueprint Collection that exported this rig. */
			collection?: string
		}
	>
}

export class AJMeta {
	coreFiles = new Set<string>()
	previousCoreFiles = new Set<string>()

	versionedFiles = new Set<string>()
	previousVersionedFiles = new Set<string>()

	/** Atlas name -> the sources this export adds to that atlas file. */
	atlasSources: Record<string, unknown[]> = {}
	/** Atlas name -> the sources the previous export of this rig added, to remove before adding. */
	previousAtlasSources: Record<string, unknown[]> = {}

	/** UUID of the Blueprint Collection this export belongs to, if any. */
	collection?: string

	private previousAJMeta: SerializedAJMeta = {}

	constructor(
		public path: string,
		public blueprintId: string,
		public lastUsedBlueprintId: string,
		public rootFolder: string
	) {}

	read() {
		const { existsSync, readFileSync } = getFsModule()

		if (!existsSync(this.path)) return

		try {
			this.previousAJMeta = JSON.parse(readFileSync(this.path, 'utf-8'))
		} catch (e) {
			throw new IntentionalExportError(`Failed to read existing AJMeta file: ${e}`)
		}

		if (this.previousAJMeta.formatVersion !== '1.0.0') {
			// TODO - Use our new standardized solution to handle file versioning.
			// Assume the file is outdated, and update it.
			const outdated = this.previousAJMeta as OldSerializedAJMeta
			this.previousAJMeta = {
				formatVersion: '1.0.0',
				rigs: {},
			}
			for (const [key, value] of Object.entries(outdated)) {
				this.previousAJMeta.rigs![key] = {
					versionedFiles: value.files,
				}
			}
		}

		this.previousAJMeta.rigs ??= {}

		const lastNamespaceData = this.previousAJMeta.rigs[this.lastUsedBlueprintId]
		if (lastNamespaceData) {
			if (!Array.isArray(lastNamespaceData.versionedFiles))
				lastNamespaceData.versionedFiles = []
			for (const file of lastNamespaceData.versionedFiles) {
				this.previousVersionedFiles.add(PathModule.join(this.rootFolder, file))
			}

			if (!Array.isArray(lastNamespaceData.coreFiles)) lastNamespaceData.coreFiles = []
			for (const file of lastNamespaceData.coreFiles) {
				this.previousCoreFiles.add(PathModule.join(this.rootFolder, file))
			}
			this.addPreviousAtlasSources(lastNamespaceData.atlasSources)

			delete this.previousAJMeta.rigs[this.lastUsedBlueprintId]
		}

		const namespaceData = this.previousAJMeta.rigs[this.blueprintId]
		if (namespaceData) {
			if (!Array.isArray(namespaceData.versionedFiles)) namespaceData.versionedFiles = []
			for (const file of namespaceData.versionedFiles) {
				this.previousVersionedFiles.add(PathModule.join(this.rootFolder, file))
			}
			this.addPreviousAtlasSources(namespaceData.atlasSources)
			delete this.previousAJMeta.rigs[this.blueprintId]
		}
	}

	private addPreviousAtlasSources(atlasSources: Record<string, unknown[]> | undefined) {
		if (!atlasSources || typeof atlasSources !== 'object') return
		for (const [atlas, sources] of Object.entries(atlasSources)) {
			if (!Array.isArray(sources)) continue
			;(this.previousAtlasSources[atlas] ??= []).push(...sources)
		}
	}

	write() {
		const resourcePackFolder = PathModule.dirname(this.path)
		const atlasSources = Object.fromEntries(
			Object.entries(this.atlasSources).filter(([, sources]) => sources.length)
		)
		const content: SerializedAJMeta = {
			formatVersion: '1.0.0',
			rigs: sortObjectKeys({
				...this.previousAJMeta.rigs,
				[this.blueprintId]: {
					coreFiles: Array.from(this.coreFiles)
						.map(v => normalizePath(PathModule.relative(resourcePackFolder, v)))
						.sort(),
					versionedFiles: Array.from(this.versionedFiles)
						.map(v => normalizePath(PathModule.relative(resourcePackFolder, v)))
						.sort(),
					...(Object.keys(atlasSources).length ? { atlasSources } : {}),
					...(this.collection ? { collection: this.collection } : {}),
				},
			}),
		}
		const { existsSync, readFileSync, writeFileSync } = getFsModule()
		const json = autoStringify(content)
		if (existsSync(this.path) && readFileSync(this.path, 'utf-8') === json) return
		writeFileSync(this.path, json)
	}
}

export type PackMetaFormats = number | number[] | { min_inclusive: number; max_inclusive: number }

interface OverlayEntry {
	directory?: string
	/** Minecraft enforces this field does not to exist if the pack doesn't support versions older than 1.21.9 */
	formats?: PackMetaFormats
	// Below since 1.21.9
	min_format?: number
	max_format?: number
}
export interface SerializedPackMeta {
	pack?: {
		pack_format?: number
		/** Minecraft enforces this field does not to exist if the pack doesn't support versions older than 1.21.9 */
		supported_formats?: PackMetaFormats
		description?: string
		// Below since 1.21.9
		min_format?: number
		max_format?: number
	}
	features?: {
		enabled?: string[]
	}
	filter?: {
		block?: Array<{
			namespace: string
			path: string
		}>
	}
	overlays?: {
		entries?: OverlayEntry[]
	}
	language?: {
		name?: string
		region?: string
		bidirectional?: boolean
	}
}

/**
 * A class that reads and writes pack.mcmeta files.
 *
 * Designed to only modify parts of the file we care about, and leave the rest as-is.
 */
export class PackMeta {
	content: SerializedPackMeta = {}

	static fromFile(path: string) {
		const meta = new PackMeta()
		const { existsSync, readFileSync } = getFsModule()

		if (!existsSync(path)) {
			console.warn(`Pack meta file does not exist at ${path}`)
			return meta
		}

		const raw = readFileSync(path, 'utf-8')
		try {
			meta.content = JSON.parse(raw)
		} catch (e: any) {
			throw new IntentionalExportErrorFromInvalidFile(path, e)
		}

		return meta
	}

	toJSON(): SerializedPackMeta {
		return structuredClone(this.content)
	}
}
