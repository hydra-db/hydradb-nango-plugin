// Runs each action with a stub Nango context and checks the request it hands to Nango.
// Node 23.6 or later runs the TypeScript actions directly.
import assert from 'node:assert/strict';
import test from 'node:test';

import ingestKnowledge from '../hydradb/actions/ingest-knowledge.ts';
import recallContext from '../hydradb/actions/recall-context.ts';

function stubNango() {
	const requests = [];
	const send = async (config) => {
		requests.push(config);
		return { data: { data: { chunks: [], results: [{ id: 'x', status: 'queued' }], success_count: 1 } } };
	};
	return { requests, getMetadata: async () => ({ database: 'db' }), proxy: send, post: send };
}

test('both actions name the integration in X-HydraDB-Client', async () => {
	const nango = stubNango();
	await ingestKnowledge(nango, { text: 'remember pnpm' });
	await recallContext(nango, { query: 'q' });
	assert.deepEqual(
		nango.requests.map((r) => r.headers?.['X-HydraDB-Client']),
		['hydradb-nango-plugin/0.1.0', 'hydradb-nango-plugin/0.1.0'],
	);
});
