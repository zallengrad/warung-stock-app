import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isServerGasConfigured } from '@/lib/gas-server';

export async function GET() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json(
      {
        success: false,
        message: 'Sesi tidak valid atau telah berakhir.',
      },
      { status: 401 }
    );
  }

  return NextResponse.json({
    success: true,
    data: session,
    mode: isServerGasConfigured() ? 'gas' : 'demo',
  });
}
