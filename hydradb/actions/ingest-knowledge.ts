import type { NangoAction, IngestInput, IngestOutput } from '../../models';

/**
 * Ingest a note as knowledge into HydraDB through the Nango proxy.
 * @param nango - The Nango action context.
 * @param input - The note text and optional title.
 * @returns An object reporting whether the ingest was accepted.
 */
export default async function runAction(nango: NangoAction, input: IngestInput): Promise<IngestOutput> {
	const { database, collection = '' } = await nango.getMetadata<{ database: string; collection?: string }>();
	const item = { id: `nango-${Date.now()}`, title: input.title || 'note', content: { text: input.text }, infer: true };
	const boundary = `----hydradb${Date.now()}`;
	const field = (name: string, value: string) =>
		`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`;
	const body =
		field('tenant_id', database) +
		field('sub_tenant_id', collection) +
		field('type', 'knowledge') +
		field('app_knowledge', JSON.stringify([item])) +
		`--${boundary}--\r\n`;
	const res = await nango.proxy({
		method: 'POST',
		endpoint: '/context/ingest',
		headers: {
			'Content-Type': `multipart/form-data; boundary=${boundary}`,
			// Names this integration, so HydraDB counts the request as plugin traffic.
			'X-HydraDB-Client': 'hydradb-nango-plugin/0.1.0',
		},
		data: body,
	});
	const payload = (res.data?.data ?? res.data) || {};
	const results = Array.isArray(payload.results) ? payload.results : [];
	const itemFailed = results.some((r: any) => r && (r.status === 'failed' || r.error || r.error_code));
	const accepted = results.some((r: any) => r && !(r.status === 'failed' || r.error || r.error_code));
	const successCount = Number(payload.success_count ?? 0);
	const success =
		!itemFailed && Number(payload.failed_count ?? 0) === 0 && (successCount >= 1 || accepted);
	return { success };
}
