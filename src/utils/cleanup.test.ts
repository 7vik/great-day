import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectPreviousDailyNoteDate, stripUncheckedTasks } from './cleanup.ts';

test('removes unchecked tasks and keeps checked ones', () => {
	const note = [
		'# What a great day!',
		'- [ ] Reminders',
		'\t- [ ] Take supplement',
		'- [ ] Tasks',
		'\t- [ ] do thing (D)',
		'\t- [x] finished thing (D)',
		'## New tasks',
		'- [ ] ',
		'',
		'---',
		'# Freeform notes',
		'- [ ] keep this unchecked box',
		'',
	].join('\n');

	const cleaned = stripUncheckedTasks(note);
	assert.equal(cleaned, [
		'# What a great day!',
		'- [x] finished thing (D)',
		'## New tasks',
		'',
		'---',
		'# Freeform notes',
		'- [ ] keep this unchecked box',
		'',
	].join('\n'));
});

test('promotes checked children of unchecked parents', () => {
	const note = [
		'# TODOs',
		'- [ ] Tasks',
		'\t- [ ] undone (D)',
		'\t- [x] done (D)',
		'\t\t- [x] done child (D)',
		'\t\t- [ ] undone child (D)',
		'',
		'---',
		'body',
	].join('\n');

	assert.equal(stripUncheckedTasks(note), [
		'# TODOs',
		'- [x] done (D)',
		'\t- [x] done child (D)',
		'',
		'---',
		'body',
	].join('\n'));
});

test('keeps old-format checked hierarchy intact', () => {
	const note = [
		'# TODOs',
		'- [x] Exercise',
		'\t- [x] 5 pull-ups',
		'\t- [x] 8 dips',
		'- [ ] Food',
		'\t- [ ] Lunch',
		'## New tasks',
		'- [x] sent doc (D)',
		'- [ ] unsent (D)',
		'',
		'---',
		'notes',
	].join('\n');

	assert.equal(stripUncheckedTasks(note), [
		'# TODOs',
		'- [x] Exercise',
		'\t- [x] 5 pull-ups',
		'\t- [x] 8 dips',
		'## New tasks',
		'- [x] sent doc (D)',
		'',
		'---',
		'notes',
	].join('\n'));
});

test('preserves prose and BOM in the generated block', () => {
	const note = [
		'\ufeff# What a great day!',
		'- [ ] Reminders',
		'\t- [ ] stretch',
		'',
		'Book by bell hooks',
		'',
		'---',
		'# A FEW THOUGHTS',
		'freeform',
	].join('\n');
	const cleaned = stripUncheckedTasks(note);
	assert.equal(cleaned, [
		'\ufeff# What a great day!',
		'',
		'Book by bell hooks',
		'',
		'---',
		'# A FEW THOUGHTS',
		'freeform',
	].join('\n'));
});

test('is idempotent and leaves notes with no unchecked tasks unchanged', () => {
	const content = '# What a great day!\n- [x] done\n\n---\nbody\n';
	assert.equal(stripUncheckedTasks(content), content);
	const once = stripUncheckedTasks('# What a great day!\n- [ ] a\n- [x] b\n\n---\n');
	assert.equal(stripUncheckedTasks(once), once);
	assert.equal(
		stripUncheckedTasks('# What a great day!\n## New tasks\n- [ ]\n\n---\nbody\n'),
		'# What a great day!\n## New tasks\n\n---\nbody\n',
	);
});

test('selects the most recent note before the target date', () => {
	assert.equal(
		selectPreviousDailyNoteDate(['2026-12-27', '2026-12-29', '2026-12-30', '2026-12-28'], '2026-12-30'),
		'2026-12-29',
	);
	assert.equal(selectPreviousDailyNoteDate(['2026-12-30'], '2026-12-30'), null);
	assert.equal(selectPreviousDailyNoteDate([], '2026-12-30'), null);
});
