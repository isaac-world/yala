import { useMutation, useQueryClient } from '@tanstack/react-query'

import { downloadExport, importData } from '../api/dataApi.ts'

export function useExportData() {
  return useMutation({
    mutationFn: () => downloadExport(),
  })
}

export function useImportData() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (document: unknown) => importData(document),
    onSuccess: async () => {
      await queryClient.invalidateQueries()
    },
  })
}
