// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

export default function upgrade(model: any) {
	console.log('Processing model for AJ 0.3.10', model)
	const fixed = JSON.parse(JSON.stringify(model))

	fixed.meta ??= {}
	fixed.meta.model_format = 'animated_java/blueprint'

	return fixed
}
