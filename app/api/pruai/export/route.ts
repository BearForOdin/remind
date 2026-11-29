import { NextRequest, NextResponse } from 'next/server'
import {
  buildPilotReportCsv,
  getSampleCsvText,
  readPruAIState,
} from '@/lib/pruai-store'

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get('type') || 'report'

  if (type === 'sample-csv') {
    const csv = getSampleCsvText()
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition':
          'attachment; filename="prudential-ghana-sample-policies.csv"',
      },
    })
  }

  const state = await readPruAIState()
  const csv = buildPilotReportCsv(state)
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition':
        'attachment; filename="pruai-pilot-roi-report.csv"',
    },
  })
}
