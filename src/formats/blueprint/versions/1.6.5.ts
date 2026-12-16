// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

export default function upgrade(model: any) {
	console.log('Processing model format 1.6.5', model)
	const fixed = JSON.parse(JSON.stringify(model))

	// Update target_minecraft_version to an array if it's a string
	if (typeof fixed.blueprint_settings?.target_minecraft_version === 'string') {
		fixed.blueprint_settings.target_minecraft_versions = [
			fixed.blueprint_settings.target_minecraft_version,
		]
		delete fixed.blueprint_settings.target_minecraft_version
	}

	return fixed
}
