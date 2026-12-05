import { NextRequest, NextResponse } from 'next/server';

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const configuredBackend = process.env.BACKEND_URL?.trim();
  const backendBase = (
    configuredBackend ||
    (process.env.NODE_ENV !== 'production' ? 'http://localhost:4000' : '')
  ).replace(/\/+$/, '');

  if (!backendBase) {
    return NextResponse.json(
      { error: 'BACKEND_URL environment variable is not configured.' },
      { status: 503 }
    );
  }

  const { path } = await context.params;
  const targetUrl = `${backendBase}/api/${path.join('/')}`;

  const headers = new Headers();
  const contentType = req.headers.get('content-type');
  if (contentType) {
    headers.set('content-type', contentType);
  }

  const body =
    req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer();

  const upstream = await fetch(targetUrl, {
    method: req.method,
    headers,
    body,
  });

  const responseBuffer = await upstream.arrayBuffer();
  const responseHeaders = new Headers();
  responseHeaders.set(
    'content-type',
    upstream.headers.get('content-type') || 'application/json'
  );
  const disposition = upstream.headers.get('content-disposition');
  if (disposition) {
    responseHeaders.set('content-disposition', disposition);
  }

  return new NextResponse(responseBuffer, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, context);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, context);
}
