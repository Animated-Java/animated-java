// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

export default function upgrade(model: any) {
	console.log('Processing model format 1.0.0-pre7', model)
	const fixed = JSON.parse(JSON.stringify(model))

	if (fixed.project_settings.enable_resource_pack !== undefined) {
		fixed.project_settings.resource_pack_export_mode = fixed.project_settings
			.enable_resource_pack
			? 'raw'
			: 'none'
		delete fixed.project_settings.enable_resource_pack
	}

	if (fixed.project_settings.enable_data_pack !== undefined) {
		fixed.project_settings.data_pack_export_mode = fixed.project_settings.enable_data_pack
			? 'raw'
			: 'none'
		delete fixed.project_settings.enable_data_pack
	}

	return fixed
}
