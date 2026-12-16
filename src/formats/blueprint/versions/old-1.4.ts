// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

export default function upgrade(model: any) {
	console.log('Processing model format 1.4', model)
	const fixed = JSON.parse(JSON.stringify(model))
	const exporter = fixed.animated_java.exporter_settings['animated_java:datapack_exporter']
	if (exporter && exporter.outdated_rig_warning !== undefined) {
		fixed.animated_java.exporter_settings[
			'animated_java:datapack_exporter'
		].enable_outdated_rig_warning =
			fixed.animated_java.exporter_settings[
				'animated_java:datapack_exporter'
			].outdated_rig_warning
		delete fixed.animated_java.exporter_settings['animated_java:datapack_exporter']
			.outdated_rig_warning
	}
	return fixed
}
