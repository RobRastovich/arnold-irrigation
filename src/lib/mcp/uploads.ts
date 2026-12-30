import * as z from 'zod/v4'
import type { McpServer } from '@modelcontextprotocol/server'
import { getUserFeatureKeys } from '@/lib/feature-access'
import { canUseTool } from '@/lib/mcp/access'
import { dispatchAdminApi, toolResult } from '@/lib/mcp/dispatch'
import type { McpActor } from '@/lib/mcp/auth'

function decodeBase64(contentBase64: string) {
  const cleaned = contentBase64.includes(',') ? contentBase64.split(',').pop() || '' : contentBase64
  return Buffer.from(cleaned, 'base64')
}

async function putPresigned(uploadUrl: string, bytes: Buffer, contentType: string) {
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: new Uint8Array(bytes),
  })
  if (!response.ok) {
    throw new Error(`S3 upload failed with HTTP ${response.status}`)
  }
}

export async function registerUploadTools(server: McpServer, actor: McpActor) {
  const featureKeys = await getUserFeatureKeys(actor.userId)

  if (canUseTool(actor, featureKeys, { feature: 'patrons' })) {
    server.registerTool(
      'upload_patron_document',
      {
        description: 'Upload a patron document from base64 content, store it in S3, and record it on the patron.',
        inputSchema: z.object({
          id: z.string(),
          fileName: z.string(),
          contentType: z.string(),
          contentBase64: z.string(),
          documentType: z.enum(['INFO', 'COMPLIANCE', 'LEGAL']).optional(),
          description: z.string().optional(),
        }),
      },
      async (args) => {
        const bytes = decodeBase64(args.contentBase64)
        const presign = await dispatchAdminApi(actor, {
          method: 'POST',
          route: '/api/admin/patrons/:id/documents/presign',
          params: { id: args.id },
          body: { fileName: args.fileName, contentType: args.contentType },
        })
        if (!presign.ok) return toolResult(presign)
        const data = presign.data as { uploadUrl: string; s3Url: string; key: string }
        await putPresigned(data.uploadUrl, bytes, args.contentType)
        const recorded = await dispatchAdminApi(actor, {
          method: 'POST',
          route: '/api/admin/patrons/:id/documents',
          params: { id: args.id },
          body: {
            fileName: args.fileName,
            s3Key: data.key,
            s3Url: data.s3Url,
            mimeType: args.contentType,
            fileSize: bytes.length,
            documentType: args.documentType,
            description: args.description,
          },
        })
        return toolResult(recorded)
      }
    )
  }

  if (canUseTool(actor, featureKeys, { feature: 'schedulers' })) {
    server.registerTool(
      'upload_scheduler_document',
      {
        description: 'Upload a scheduler document from base64 content, store it in S3, and record it.',
        inputSchema: z.object({
          id: z.string(),
          fileName: z.string(),
          contentType: z.string(),
          contentBase64: z.string(),
          documentType: z.enum(['INFO', 'COMPLIANCE', 'LEGAL']).optional(),
          description: z.string().optional(),
        }),
      },
      async (args) => {
        const bytes = decodeBase64(args.contentBase64)
        const presign = await dispatchAdminApi(actor, {
          method: 'POST',
          route: '/api/admin/schedulers/:id/documents/presign',
          params: { id: args.id },
          body: { fileName: args.fileName, contentType: args.contentType },
        })
        if (!presign.ok) return toolResult(presign)
        const data = presign.data as { uploadUrl: string; s3Url: string; key: string }
        await putPresigned(data.uploadUrl, bytes, args.contentType)
        const recorded = await dispatchAdminApi(actor, {
          method: 'POST',
          route: '/api/admin/schedulers/:id/documents',
          params: { id: args.id },
          body: {
            fileName: args.fileName,
            s3Key: data.key,
            s3Url: data.s3Url,
            mimeType: args.contentType,
            fileSize: bytes.length,
            documentType: args.documentType,
            description: args.description,
          },
        })
        return toolResult(recorded)
      }
    )
  }

  if (canUseTool(actor, featureKeys, { feature: 'weir-books' })) {
    server.registerTool(
      'upload_weir_book_image',
      {
        description: 'Upload a weir book image from base64 content and return the public URL.',
        inputSchema: z.object({
          id: z.string(),
          fileName: z.string(),
          contentType: z.string(),
          contentBase64: z.string(),
        }),
      },
      async (args) => {
        const bytes = decodeBase64(args.contentBase64)
        const presign = await dispatchAdminApi(actor, {
          method: 'POST',
          route: '/api/admin/weir-books/:id/items/presign',
          params: { id: args.id },
          body: { fileName: args.fileName, contentType: args.contentType },
        })
        if (!presign.ok) return toolResult(presign)
        const data = presign.data as { uploadUrl: string; publicUrl: string; key: string }
        await putPresigned(data.uploadUrl, bytes, args.contentType)
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ imageUrl: data.publicUrl, key: data.key }, null, 2) }],
        }
      }
    )
  }

  if (canUseTool(actor, featureKeys, { feature: 'pages' })) {
    server.registerTool(
      'upload_page_image',
      {
        description: 'Upload a CMS image from base64 content and return the public URL.',
        inputSchema: z.object({
          fileName: z.string(),
          contentType: z.string(),
          contentBase64: z.string(),
        }),
      },
      async (args) => {
        const bytes = decodeBase64(args.contentBase64)
        const presign = await dispatchAdminApi(actor, {
          method: 'POST',
          route: '/api/admin/pages/upload',
          body: { fileName: args.fileName, contentType: args.contentType },
        })
        if (!presign.ok) return toolResult(presign)
        const data = presign.data as { uploadUrl: string; publicUrl: string; key: string }
        await putPresigned(data.uploadUrl, bytes, args.contentType)
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ publicUrl: data.publicUrl, key: data.key }, null, 2) }],
        }
      }
    )
  }
}
