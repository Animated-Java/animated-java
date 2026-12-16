// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

export default function upgrade(model: any) {
	console.log('Processing model format 1.0.0-pre8', model)
	const fixed = JSON.parse(JSON.stringify(model))

	if (fixed.project_settings) {
		fixed.blueprint_settings = fixed.project_settings
		delete fixed.project_settings
	}

	return fixed
}
