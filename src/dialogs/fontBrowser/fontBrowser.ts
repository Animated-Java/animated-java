// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { SvelteDialog } from 'svelte-patching-tools/blockbench'
import { PACKAGE } from '../../constants'
import { setFallbackFontVersion } from '../../systems/minecraft/fontManager'
import { getLatestVersion } from '../../systems/minecraft/versionManager'
import { localize as translate } from '../../util/lang'
import FontBrowserDialog from './fontBrowser.svelte'

export const DIALOG_ID = `${PACKAGE.name}:fontBrowserDialog`

/** Opens the browser for the open project's Minecraft version, or the latest one without a project. */
export async function openFontBrowserDialog() {
	if (!Project?.animated_java) {
		try {
			setFallbackFontVersion((await getLatestVersion()).id)
		} catch (error) {
			Blockbench.showQuickMessage((error as Error).message, 4000)
			return
		}
	}
	new SvelteDialog({
		id: DIALOG_ID,
		title: translate('dialog.font_browser.title'),
		width: 870,
		component: FontBrowserDialog,
		buttons: [tl('dialog.close')],
		disableKeybinds: true,
	}).show()
}
