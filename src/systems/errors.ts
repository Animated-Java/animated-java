// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

export class IntentionalExportError extends Error {
	constructor(
		message: string,
		public messageBoxOptions?: MessageBoxOptions,
		public messageBoxCallback?: Parameters<typeof Blockbench.showMessageBox>[1]
	) {
		super(message)
		this.name = 'IntentionalExportError'
	}
}

export class IntentionalExportErrorFromInvalidFile extends IntentionalExportError {
	constructor(filePath: string, public originalError: Error) {
		const parsed = PathModule.parse(filePath)
		super(
			`Failed to read file <code title="${filePath}">${parsed.base}</code>:\n\n` +
				'```\n' +
				originalError +
				'\n```',
			{
				commands: {
					open_file: {
						text: 'Open File Location',
						icon: 'folder_open',
					},
				},
			},
			button => {
				if (button === 'open_file') {
					shell.showItemInFolder(filePath)
				}
			}
		)
		this.name = 'IntentionalExportErrorFromInvalidFile'
	}
}

