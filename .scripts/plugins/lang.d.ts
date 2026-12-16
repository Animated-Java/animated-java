// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

interface LangPluginOptions {
	languageFolder: string
}

interface StructuredLanguageFile {
	[key: string]: string | StructuredLanguageFile
}

interface LanguageDefinition {
	name: string
	structured: StructuredLanguageFile
	flattened: Record<string, string>
}

declare module 'LANGUAGES' {
	export const LANGUAGES: Record<string, LanguageDefinition>
	export function flattenStructuredLanguageFile(
		file: StructuredLanguageFile
	): Record<string, string>
}
