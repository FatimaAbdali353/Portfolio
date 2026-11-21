const bearer = [{ bearerAuth: [] }];
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object) => ({ content: { 'application/json': { schema } } });
const body = (schema: object, example: object) => ({
  requestBody: { required: true, content: { 'application/json': { schema, example } } },
});
const contentTypes = [
  'project',
  'certificate',
  'skill_category',
  'skill',
  'education',
  'experience',
  'about_card',
  'contact_link',
  'site_setting',
];
const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
};
const errors = (...codes: number[]) =>
  Object.fromEntries(
    codes.map((code) => [String(code), { description: 'Error', ...json(ref('Error')) }]),
  );

/** Hand-written spec. app.test.ts fails if a registered route is missing from it. */
export function buildOpenApiSpec() {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Portfolio API',
      version: '0.1.0',
      description:
        'Public endpoints return published content only. Admin endpoints need `Authorization: Bearer <access token>` from /api/auth/login and are limited to the single administrator account.',
    },
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } },
      schemas: {
        Error: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: { code: { type: 'string' }, message: { type: 'string' }, details: {} },
            },
          },
        },
        Entry: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            type: { type: 'string' },
            state: { type: 'string', enum: ['draft', 'published', 'modified'] },
            draft: { type: 'object', nullable: true },
            published: { type: 'object', nullable: true },
            missingTranslations: { type: 'array', items: { type: 'string' } },
            deletedAt: { type: 'string', nullable: true },
          },
        },
      },
    },
    paths: {
      '/api/health': {
        get: { summary: 'Health check', responses: { '200': { description: 'OK' } } },
      },
      '/api/openapi.json': {
        get: {
          summary: 'This specification',
          responses: { '200': { description: 'OpenAPI document' } },
        },
      },
      '/api/docs': {
        get: { summary: 'Swagger UI', responses: { '200': { description: 'HTML page' } } },
      },
      '/api/content/{type}': {
        get: {
          summary: 'Published content of one type (public)',
          parameters: [{ name: 'type', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Published items' }, ...errors(400) },
        },
      },
      '/api/auth/login': {
        post: {
          summary: 'Administrator login (5 requests/minute/IP)',
          ...body(
            {
              type: 'object',
              required: ['email', 'password'],
              properties: {
                email: { type: 'string', format: 'email' },
                password: { type: 'string' },
              },
            },
            { email: 'you@example.com', password: 'your-password' },
          ),
          responses: { '200': { description: 'Session tokens' }, ...errors(400, 401, 429) },
        },
      },
      '/api/auth/reset-password': {
        post: {
          summary: 'Send password reset email (3/minute/IP; always 202)',
          ...body(
            {
              type: 'object',
              required: ['email'],
              properties: { email: { type: 'string', format: 'email' } },
            },
            { email: 'you@example.com' },
          ),
          responses: { '202': { description: 'Accepted' }, ...errors(400, 429) },
        },
      },
      '/api/auth/update-password': {
        post: {
          summary:
            'Set a new password with the recovery token from the reset email (5 requests/minute/IP). Only works for the administrator.',
          ...body(
            {
              type: 'object',
              required: ['accessToken', 'password'],
              properties: {
                accessToken: {
                  type: 'string',
                  description: 'The access_token from the reset link',
                },
                password: { type: 'string', minLength: 12, maxLength: 128 },
              },
            },
            { accessToken: 'token-from-the-reset-link', password: 'a-long-new-password' },
          ),
          responses: { '200': { description: 'Password updated' }, ...errors(400, 401, 422, 429) },
        },
      },
      '/api/reorder': {
        post: {
          summary:
            'Put the items of one section in this order (their sort order becomes 0, 1, 2...). The website follows it.',
          security: bearer,
          ...body(
            {
              type: 'object',
              required: ['ids'],
              properties: {
                ids: {
                  type: 'array',
                  items: { type: 'string', format: 'uuid' },
                  minItems: 1,
                  maxItems: 200,
                },
              },
            },
            { ids: ['00000000-0000-4000-8000-000000000001'] },
          ),
          responses: { '200': { description: 'Done' }, ...errors(400, 401, 403, 404, 422) },
        },
      },
      '/api/deployments': {
        get: {
          summary:
            'Website versions Vercel built (30-day history), newest first, with the one serving production',
          security: bearer,
          parameters: [
            {
              name: 'environment',
              in: 'query',
              required: false,
              schema: { type: 'string', enum: ['dev', 'uat', 'main'] },
            },
            {
              name: 'limit',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 1, maximum: 100, default: 30 },
            },
          ],
          responses: {
            '200': { description: 'Items, configured, currentProductionId' },
            ...errors(400, 401, 403),
          },
        },
      },
      '/api/deployments/sync': {
        post: {
          summary:
            'Copy the latest versions from Vercel into the dashboard (6/minute). 503 until the Vercel connection is set up.',
          security: bearer,
          responses: {
            '200': { description: 'How many were synced' },
            ...errors(401, 403, 429, 502, 503),
          },
        },
      },
      '/api/deployments/{id}/rollback': {
        post: {
          summary:
            'Point PRODUCTION traffic at an earlier website version (3/minute). Needs {"confirm":"ROLLBACK"}. Only main versions that built successfully. Content is not affected.',
          security: bearer,
          parameters: [idParam],
          ...body(
            {
              type: 'object',
              required: ['confirm'],
              properties: { confirm: { type: 'string', enum: ['ROLLBACK'] } },
            },
            { confirm: 'ROLLBACK' },
          ),
          responses: {
            '200': { description: 'Rolled back' },
            ...errors(400, 401, 403, 404, 409, 422, 429, 502, 503),
          },
        },
      },
      '/api/webhooks/vercel': {
        post: {
          summary:
            'Vercel deployment events (public, accepted only with a valid x-vercel-signature; 60/minute). Updates the deployment list and adds a notification when a version goes live or fails.',
          responses: { '202': { description: 'Accepted or ignored' }, ...errors(401, 429, 503) },
        },
      },
      '/api/oauth/clients/{id}': {
        get: {
          summary:
            'An AI application that wants to connect (name and where it will send you back), for the approval screen',
          security: bearer,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'The application' }, ...errors(401, 403, 404) },
        },
      },
      '/api/oauth/authorize': {
        post: {
          summary:
            'Approve or deny an AI application. Returns redirectTo: where to send the browser (with a one-time code, or an access_denied error).',
          security: bearer,
          ...body(
            {
              type: 'object',
              required: ['client_id', 'redirect_uri', 'code_challenge', 'approve'],
              properties: {
                client_id: { type: 'string' },
                redirect_uri: { type: 'string' },
                code_challenge: { type: 'string', description: 'PKCE S256 challenge' },
                scope: { type: 'string', description: 'content:read content:propose' },
                state: { type: 'string' },
                approve: { type: 'boolean' },
              },
            },
            {
              client_id: '00000000-0000-4000-8000-000000000001',
              redirect_uri: 'http://localhost:6274/callback',
              code_challenge: 'x'.repeat(43),
              approve: true,
            },
          ),
          responses: { '200': { description: 'redirectTo' }, ...errors(400, 401, 403) },
        },
      },
      '/api/oauth/connections': {
        get: {
          summary: 'Connected AI applications',
          security: bearer,
          responses: { '200': { description: 'Items' }, ...errors(401, 403) },
        },
      },
      '/api/oauth/connections/{id}': {
        delete: {
          summary: 'Disconnect an AI application (its sign-ins stop working at once)',
          security: bearer,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '204': { description: 'Disconnected' }, ...errors(401, 403, 404) },
        },
      },
      '/api/proposals': {
        get: {
          summary:
            'Changes the AI assistant suggested (optional ?decision=pending|approved|rejected)',
          security: bearer,
          parameters: [
            {
              name: 'decision',
              in: 'query',
              required: false,
              schema: { type: 'string', enum: ['pending', 'approved', 'rejected'] },
            },
          ],
          responses: { '200': { description: 'Items' }, ...errors(400, 401, 403) },
        },
      },
      '/api/proposals/{id}/approve': {
        post: {
          summary:
            'Approve a suggestion: its changes are saved as DRAFTS (never published). Only while pending.',
          security: bearer,
          parameters: [idParam],
          responses: {
            '200': { description: 'The decided suggestion' },
            ...errors(400, 401, 403, 404, 409, 422),
          },
        },
      },
      '/api/proposals/{id}/reject': {
        post: {
          summary: 'Reject a suggestion. Nothing is changed. Only while pending.',
          security: bearer,
          parameters: [idParam],
          responses: {
            '200': { description: 'The decided suggestion' },
            ...errors(400, 401, 403, 404, 409),
          },
        },
      },
      '/api/analytics/pageview': {
        post: {
          summary:
            'Count one page view (public; 120/minute/IP). Anonymous: only the page, language, device kind and the referring site name are kept. Ignored for Do Not Track / Global Privacy Control and robots. Always answers 204.',
          ...body(
            {
              type: 'object',
              required: ['path', 'locale', 'device'],
              additionalProperties: false,
              properties: {
                path: { type: 'string', example: '/projects' },
                locale: { type: 'string', enum: ['en', 'ar'] },
                device: { type: 'string', enum: ['mobile', 'tablet', 'desktop'] },
                referrer: { type: 'string', maxLength: 500 },
              },
            },
            { path: '/projects', locale: 'en', device: 'desktop' },
          ),
          responses: { '204': { description: 'Accepted (or ignored)' }, ...errors(400, 429) },
        },
      },
      '/api/analytics': {
        get: {
          summary:
            'Visitor summary for the last N days (default 30): total, per day, top pages, referrers, languages, devices (administrator only)',
          security: bearer,
          parameters: [
            {
              name: 'days',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 1, maximum: 400, default: 30 },
            },
          ],
          responses: { '200': { description: 'The summary' }, ...errors(400, 401, 403) },
        },
      },
      '/api/auth/me': {
        get: {
          summary: 'Current administrator',
          security: bearer,
          responses: { '200': { description: 'OK' }, ...errors(401, 403) },
        },
      },
      '/api/auth/logout': {
        post: {
          summary:
            'Sign out: ends this session on the server, so the access token stops working at once (not only when it expires)',
          security: bearer,
          responses: { '204': { description: 'Signed out' }, ...errors(401, 403, 502) },
        },
      },
      '/api/drafts': {
        get: {
          summary: 'List content with draft status (optional ?type=)',
          parameters: [
            {
              name: 'type',
              in: 'query',
              required: false,
              schema: { type: 'string', enum: contentTypes },
            },
          ],
          security: bearer,
          responses: {
            '200': { description: 'Entries', ...json(ref('Entry')) },
            ...errors(400, 401, 403),
          },
        },
        post: {
          summary: 'Create a draft',
          ...body(
            {
              type: 'object',
              required: ['type', 'data'],
              properties: {
                type: { type: 'string', enum: contentTypes },
                data: {
                  type: 'object',
                  description: 'Fields for that content type; may be incomplete',
                },
              },
            },
            { type: 'site_setting', data: { key: 'tagline', value: { en: 'Hello', ar: '' } } },
          ),
          security: bearer,
          responses: { '201': { description: 'Created' }, ...errors(400, 401, 403, 422) },
        },
      },
      '/api/drafts/{id}': {
        put: {
          summary: 'Save draft changes',
          ...body(
            { type: 'object', required: ['data'], properties: { data: { type: 'object' } } },
            { data: { key: 'tagline', value: { en: 'Hello again', ar: '' } } },
          ),
          security: bearer,
          parameters: [idParam],
          responses: { '200': { description: 'Saved' }, ...errors(400, 401, 403, 404, 422) },
        },
        delete: {
          summary: 'Move to Trash',
          security: bearer,
          parameters: [idParam],
          responses: { '200': { description: 'Trashed' }, ...errors(400, 401, 403, 404) },
        },
      },
      '/api/publish/{id}': {
        post: {
          summary: 'Validate and publish the draft',
          security: bearer,
          parameters: [idParam],
          responses: {
            '200': { description: 'Published' },
            ...errors(400, 401, 403, 404, 409, 422),
          },
        },
      },
      '/api/history': {
        get: {
          summary: 'Recent activity (newest first)',
          security: bearer,
          responses: { '200': { description: 'Versions' }, ...errors(401, 403) },
        },
      },
      '/api/history/{id}': {
        get: {
          summary: 'Version history of one item',
          security: bearer,
          parameters: [idParam],
          responses: { '200': { description: 'Versions' }, ...errors(400, 401, 403) },
        },
      },
      '/api/history/{id}/restore': {
        post: {
          summary: 'Restore an old version as a NEW DRAFT',
          ...body(
            {
              type: 'object',
              required: ['version'],
              properties: { version: { type: 'integer', minimum: 1 } },
            },
            { version: 1 },
          ),
          security: bearer,
          parameters: [idParam],
          responses: { '200': { description: 'Draft created' }, ...errors(400, 401, 403, 404) },
        },
      },
      '/api/errors': {
        post: {
          summary:
            'Report an unexpected website error (public; 10 requests/minute/IP). Technical details only; query strings are dropped.',
          ...body(
            {
              type: 'object',
              required: ['message'],
              additionalProperties: false,
              properties: {
                message: { type: 'string', maxLength: 500 },
                stack: { type: 'string', maxLength: 4000 },
                page: { type: 'string', maxLength: 200, description: 'Page path, e.g. /projects' },
              },
            },
            { message: 'Cannot read properties of undefined', page: '/projects' },
          ),
          responses: { '202': { description: 'Accepted' }, ...errors(400, 429) },
        },
        get: {
          summary: 'Logged website errors, newest first (administrator only)',
          security: bearer,
          parameters: [
            {
              name: 'limit',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 },
            },
          ],
          responses: { '200': { description: 'Items' }, ...errors(400, 401, 403) },
        },
        delete: {
          summary: 'Clear every logged website error (administrator only)',
          security: bearer,
          responses: { '204': { description: 'Cleared' }, ...errors(401, 403) },
        },
      },
      '/api/notifications': {
        get: {
          summary:
            'Notifications, newest first (30-day retention). Use nextBefore to load older ones.',
          security: bearer,
          parameters: [
            {
              name: 'limit',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 1, maximum: 100, default: 30 },
            },
            {
              name: 'before',
              in: 'query',
              required: false,
              schema: { type: 'string', format: 'date-time' },
            },
          ],
          responses: {
            '200': { description: 'Items, unread count and nextBefore' },
            ...errors(400, 401, 403),
          },
        },
      },
      '/api/notifications/unread-count': {
        get: {
          summary: 'Number of unread notifications (for the sidebar indicator)',
          security: bearer,
          responses: { '200': { description: 'Count' }, ...errors(401, 403) },
        },
      },
      '/api/notifications/{id}/open': {
        post: {
          summary: 'Open a notification. Marks it read the first time.',
          security: bearer,
          parameters: [idParam],
          responses: { '200': { description: 'The notification' }, ...errors(400, 401, 403, 404) },
        },
      },
      '/api/cron/purge': {
        get: {
          summary:
            'Scheduled cleanup (Vercel Cron). Needs Authorization: Bearer <CRON_SECRET>. Removes expired notifications, deployments, MCP history and abandoned uploads.',
          responses: { '200': { description: 'Cleanup done' }, ...errors(401, 429, 503) },
        },
      },
      '/api/uploads': {
        get: {
          summary: 'List finished uploads (optional ?entryId= and ?kind=)',
          security: bearer,
          parameters: [
            {
              name: 'entryId',
              in: 'query',
              required: false,
              schema: { type: 'string', format: 'uuid' },
            },
            {
              name: 'kind',
              in: 'query',
              required: false,
              schema: {
                type: 'string',
                enum: ['project_screenshot', 'certificate_image', 'certificate_file', 'cv_file'],
              },
            },
          ],
          responses: {
            '200': { description: 'Uploads with public preview URLs' },
            ...errors(400, 401, 403),
          },
        },
        post: {
          summary:
            'Step 1: declare a file. Returns a one-time signedUrl; upload the file to it, then call /complete. Set replaceId to replace an existing upload.',
          security: bearer,
          ...body(
            {
              type: 'object',
              required: ['kind', 'entryId', 'filename', 'mimeType', 'sizeBytes'],
              properties: {
                kind: {
                  type: 'string',
                  enum: ['project_screenshot', 'certificate_image', 'certificate_file', 'cv_file'],
                },
                entryId: { type: 'string', format: 'uuid' },
                replaceId: { type: 'string', format: 'uuid' },
                filename: { type: 'string' },
                mimeType: {
                  type: 'string',
                  enum: ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'],
                },
                sizeBytes: { type: 'integer', description: 'Images up to 10 MB, PDFs up to 15 MB' },
              },
            },
            {
              kind: 'project_screenshot',
              entryId: '00000000-0000-4000-8000-000000000001',
              filename: 'home.png',
              mimeType: 'image/png',
              sizeBytes: 123456,
            },
          ),
          responses: {
            '201': { description: 'Pending upload and signed upload link' },
            ...errors(400, 401, 403, 404, 422),
          },
        },
      },
      '/api/uploads/reorder': {
        post: {
          summary: 'Set display order: ids in the order they should appear',
          security: bearer,
          ...body(
            {
              type: 'object',
              required: ['ids'],
              properties: { ids: { type: 'array', items: { type: 'string', format: 'uuid' } } },
            },
            { ids: ['00000000-0000-4000-8000-000000000001'] },
          ),
          responses: { '200': { description: 'Reordered' }, ...errors(400, 401, 403) },
        },
      },
      '/api/uploads/{id}/complete': {
        post: {
          summary: 'Step 2: verify the uploaded file and create public previews',
          security: bearer,
          parameters: [idParam],
          responses: {
            '200': { description: 'Upload is ready' },
            ...errors(400, 401, 403, 404, 409, 422),
          },
        },
      },
      '/api/uploads/{id}/original': {
        get: {
          summary: 'Private original: a link that expires in 60 seconds (administrator only)',
          security: bearer,
          parameters: [idParam],
          responses: { '200': { description: 'Temporary link' }, ...errors(400, 401, 403, 404) },
        },
      },
      '/api/uploads/{id}': {
        delete: {
          summary: 'Delete an upload and all its files',
          security: bearer,
          parameters: [idParam],
          responses: { '204': { description: 'Deleted' }, ...errors(400, 401, 403, 404) },
        },
      },
      '/api/trash': {
        get: {
          summary: 'Items in Trash',
          security: bearer,
          responses: { '200': { description: 'Entries' }, ...errors(401, 403) },
        },
      },
      '/api/trash/{id}/restore': {
        post: {
          summary: 'Restore from Trash',
          security: bearer,
          parameters: [idParam],
          responses: { '200': { description: 'Restored' }, ...errors(400, 401, 403, 404) },
        },
      },
      '/api/trash/{id}': {
        delete: {
          summary: 'Delete permanently (only items already in Trash)',
          security: bearer,
          parameters: [idParam],
          responses: { '204': { description: 'Deleted' }, ...errors(400, 401, 403, 409) },
        },
      },
    },
  };
}
