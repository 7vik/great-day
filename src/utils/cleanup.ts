/**
 * Strips task lines that were never ticked off from a daily note, so old daily
 * notes don't flood search results with the same unfinished tasks every day.
 *
 * Only the generated block at the top of the note (everything above the first
 * `---` rule) is touched. Freeform writing below the rule — including its own
 * checkboxes — is left exactly as it was.
 *
 * Checked tasks are kept. When a checked task's parent was unchecked (and is
 * therefore removed), the checked task is promoted so the remaining list keeps
 * valid nesting.
 */

/** Matches a checkbox task line, capturing its indentation and state. */
const TASK_RE = /^([ \t]*)- \[([ xX])\](?:\s|$)/;

/** Matches the horizontal rule that ends the generated block. */
const RULE_RE = /^---\s*$/;

/** Spaces represented by one tab, matching the plugin's indentation parser. */
const TAB_WIDTH = 4;

function indentWidth(indent: string): number {
	return indent.replace(/\t/g, '    ').length;
}

/** An open task ancestor while walking the block, with its output nesting level. */
interface TaskFrame {
	indent: number;
	kept: boolean;
	outLevel: number;
}

/**
 * Removes unchecked tasks from a daily note's generated block. Returns the
 * content unchanged when there is nothing to remove.
 */
export function stripUncheckedTasks(content: string): string {
	const lines = content.split('\n');
	const separatorIndex = lines.findIndex((line) => RULE_RE.test(line));
	const blockEnd = separatorIndex === -1 ? lines.length : separatorIndex;
	const output: string[] = [];
	const stack: TaskFrame[] = [];
	let changed = false;

	for (let index = 0; index < lines.length; index++) {
		const line = lines[index] ?? '';
		if (index >= blockEnd) {
			output.push(line);
			continue;
		}

		const match = line.match(TASK_RE);
		if (match) {
			const indent = match[1] ?? '';
			const done = (match[2] ?? '').toLowerCase() === 'x';
			const width = indentWidth(indent);

			while (stack.length > 0 && stack[stack.length - 1]!.indent >= width) {
				stack.pop();
			}

			let parentLevel: number | null = null;
			for (let depth = stack.length - 1; depth >= 0; depth--) {
				const frame = stack[depth]!;
				if (frame.kept) {
					parentLevel = frame.outLevel;
					break;
				}
			}
			const outLevel = parentLevel === null ? 0 : parentLevel + 1;

			if (!done) {
				changed = true;
				stack.push({ indent: width, kept: false, outLevel });
				continue;
			}

			let outLine = line;
			if (width !== outLevel * TAB_WIDTH) {
				outLine = `${'\t'.repeat(outLevel)}${line.slice(indent.length)}`;
				changed = true;
			}
			output.push(outLine);
			stack.push({ indent: width, kept: true, outLevel });
		} else {
			// Any non-task line breaks list nesting.
			if (line.trim() !== '') stack.length = 0;
			output.push(line);
		}
	}

	return changed ? output.join('\n') : content;
}

/**
 * Picks the most recent daily note date strictly before `targetDate` from a set
 * of candidate dates in `YYYY-MM-DD` form.
 */
export function selectPreviousDailyNoteDate(
	candidateDates: string[],
	targetDate: string,
): string | null {
	let best: string | null = null;
	for (const date of candidateDates) {
		if (date >= targetDate) continue;
		if (best === null || date > best) best = date;
	}
	return best;
}
