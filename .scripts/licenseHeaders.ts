// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

/**
 * Checks (default) or adds (`--fix`) the AGPL license header on every source file.
 */
import { execSync } from 'child_process'
import { readFileSync, writeFileSync } from 'fs'

const SOURCE_FILE =
	/^(src\/.*\.(ts|svelte|js|mjs|cjs)|\.scripts\/.*\.(ts|js|mjs|cjs)|[^/]*\.(ts|js|mjs|cjs))$/
const MARKER = 'SPDX-License-Identifier'
const MARKER_SEARCH_LINES = 6

const NOTES: Record<string, string> = {
	'src/util/easing.ts':
		'Portions of this file are third-party code under the MIT license; see the notices below.',
	'src/util/bufferGeometryUtils.ts':
		'Portions of this file are adapted from three.js, which is under the MIT license.',
}

function buildHeader(file: string, svelte: boolean) {
	const lines = [
		'SPDX-License-Identifier: AGPL-3.0-or-later',
		'Copyright (C) 2020-2026 Titus Evans',
		'This file is part of Animated Java, licensed under the GNU AGPL v3 or later.',
		'See the LICENSE file in the repository root for the full text.',
	]
	if (NOTES[file]) lines.push(NOTES[file])
	if (svelte) return `<!--\n${lines.join('\n')}\n-->\n\n`
	return lines.map(line => `// ${line}\n`).join('') + '\n'
}

const fix = process.argv.includes('--fix')
const files = execSync('git ls-files -co --exclude-standard', { encoding: 'utf-8' })
	.split('\n')
	.filter(file => SOURCE_FILE.test(file))

const missing: string[] = []
for (const file of files) {
	const text = readFileSync(file, 'utf-8')
	if (text.split('\n').slice(0, MARKER_SEARCH_LINES).join('\n').includes(MARKER)) continue
	missing.push(file)
	if (!fix) continue
	const shebang = text.startsWith('#!') ? text.slice(0, text.indexOf('\n') + 1) : ''
	const header = buildHeader(file, file.endsWith('.svelte'))
	writeFileSync(file, shebang + header + text.slice(shebang.length))
}

if (fix) console.log(`Added license headers to ${missing.length} file(s).`)
else if (missing.length) {
	console.error(
		`Missing license header:\n${missing.join('\n')}\nRun: bun .scripts/licenseHeaders.ts --fix`
	)
	process.exit(1)
}
