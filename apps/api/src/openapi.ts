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
      '/api/auth/me': {
        get: {
          summary: 'Current administrator',
          security: bearer,
          responses: { '200': { description: 'OK' }, ...errors(401, 403) },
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
