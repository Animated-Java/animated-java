// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

export default function upgrade(model: any) {
	console.log('Processing model format 1.4.0', model)
	const fixed = JSON.parse(JSON.stringify(model))

	// Separated advanced folders from advanced settings
	if (fixed.blueprint_settings.enable_advanced_resource_pack_settings) {
		fixed.blueprint_settings.enable_advanced_resource_pack_folders = true
	}

	// Custom model data is now hidden behind advanced settings
	if (
		fixed.blueprint_settings.custom_model_data_offset !== undefined &&
		fixed.blueprint_settings.custom_model_data_offset !== 0
	) {
		fixed.blueprint_settings.enable_advanced_resource_pack_settings = true
	}

	return fixed
}
