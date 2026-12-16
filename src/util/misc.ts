// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { type ComponentConstructorOptions } from 'svelte'

export type SvelteComponentConstructor<T, U extends ComponentConstructorOptions> = new (
	options: U
) => T

/**
 * Rounds a number to a certain number of decimal places
 */
export function roundTo(n: number, d: number) {
	return Math.round(n * 10 ** d) / 10 ** d
}

/**
 * Rounds a number to the nearest multiple of n
 */
export function roundToNth(n: number, x: number) {
	return Math.round(n * x) / x
}

export function makeNotZero(vec: THREE.Vector3 | THREE.Euler) {
	if (vec.x === 0) vec.x = 0.00001
	if (vec.y === 0) vec.y = 0.00001
	if (vec.z === 0) vec.z = 0.00001
}

export function scrubUndefined<T extends Record<string, any>>(obj: T) {
	for (const key in obj) {
		if (obj[key] === undefined) {
			delete obj[key]
		} else if (typeof obj[key] === 'object') {
			scrubUndefined(obj[key])
		}
	}
	return obj as { [K in keyof T]: Exclude<T[K], undefined> }
}

// Developed by FetchBot 💖
interface LLNode {
	parent?: LLNode
	name: string
}
export function detectCircularReferences(obj: any): boolean {
	const nodes = new Map<any, LLNode>()
	function itter(obj: any, parent: LLNode) {
		if (typeof obj !== 'object' || obj === null) return
		if (nodes.has(obj)) {
			const node = nodes.get(obj)
			const stringifyNode = (node?: LLNode): string => {
				return node
					? `${node.parent ? `${stringifyNode(node.parent)}.` : ''}${node.name}`
					: ''
			}
			throw `Circular reference detected:\n\tValue at '${stringifyNode(
				parent
			)}'\n\tis also at '${stringifyNode(node)}'`
		}
		nodes.set(obj, parent)
		for (const key in obj) {
			itter(obj[key], {
				parent,
				name: key,
			})
		}
		nodes.delete(obj)
	}
	try {
		itter(obj, { name: 'root' })
		return false
	} catch (error) {
		if (typeof error !== 'string') throw error
		console.warn(error)
		return true
	}
}

export function eulerFromQuaternion(q: THREE.Quaternion) {
	const euler = new THREE.Euler().setFromQuaternion(q, 'YXZ')
	const rot = new THREE.Vector3(euler.x, euler.y, euler.z).multiplyScalar(180 / Math.PI)
	rot.x *= -1
	rot.y = rot.y * -1 + 180
	return rot
}

export function mapObjEntries<V, RV>(
	obj: Record<string, V>,
	cb: (k: string, v: V) => [string, RV]
): Record<string, RV> {
	return Object.fromEntries(Object.entries(obj).map(([k, v]) => cb(k, v)))
}
