// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { PACKAGE } from './constants'
import { openInstallPopup } from './popups/installed/installed'
import EVENTS from './util/events'

BBPlugin.register(PACKAGE.name, {
	title: PACKAGE.title,
	author: PACKAGE.author.name,
	description: PACKAGE.description,
	icon: 'icon.svg',
	variant: 'desktop',
	version: PACKAGE.version,
	min_version: PACKAGE.min_blockbench_version,
	tags: ['Minecraft: Java Edition', 'Animation', 'Display Entities'],
	repository: 'https://github.com/animated-java/animated-java',
	bug_tracker: 'https://github.com/animated-java/animated-java/issues',
	website: 'https://animated-java.dev',
	await_loading: true,
	onload() {
		console.log(
			`%cAnimated Java v${PACKAGE.version}`,
			'border: 2px solid #00aced; padding: 4px 8px; font-size: 1.2em;'
		)
		console.log('%cby ' + PACKAGE.author.name, 'font-size: 1.1em;')
		// Wait for plugin system to finish loading plugins.
		requestAnimationFrame(() => {
			EVENTS.PLUGIN_LOAD.publish()
		})
	},
	onunload() {
		EVENTS.PLUGIN_UNLOAD.publish()
	},
	oninstall() {
		EVENTS.PLUGIN_INSTALL.publish()
		openInstallPopup()
	},
	onuninstall() {
		EVENTS.PLUGIN_UNINSTALL.publish()
		Blockbench.showMessageBox({
			title: 'Animated Java has Been Uninstalled!',
			message: 'In order to fully uninstall Animated Java, please restart Blockbench.',
			buttons: ['OK'],
		})
	},
})
