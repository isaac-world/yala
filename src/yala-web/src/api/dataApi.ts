import { authApi } from './authApi.ts'

export const maxImportBytes = 64 * 1024 * 1024

const exportPath = '/api/v1/export'
const importPath = '/api/v1/import'
const fallbackFileName = 'yala-export.json'

export function fileNameFromDisposition(header: string | null): string {
  if (!header) {
    return fallbackFileName
  }
  const encoded = /filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;]+)/i.exec(header)
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1].trim().replaceAll('"', ''))
    } catch {
      return fallbackFileName
    }
  }
  const quoted = /filename\s*=\s*"([^"]+)"/i.exec(header)
  if (quoted?.[1]) {
    return quoted[1]
  }
  const plain = /filename\s*=\s*([^;]+)/i.exec(header)
  if (plain?.[1]) {
    return plain[1].trim()
  }
  return fallbackFileName
}

export function saveDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  requestAnimationFrame(() => {
    URL.revokeObjectURL(url)
  })
}

export async function downloadExport(): Promise<void> {
  const response = await authApi.requestResponse(exportPath)
  const blob = await response.blob()
  saveDownload(blob, fileNameFromDisposition(response.headers.get('content-disposition')))
}

export function importData(document: unknown): Promise<void> {
  return authApi.request<void>(importPath, {
    method: 'POST',
    body: document,
  })
}
