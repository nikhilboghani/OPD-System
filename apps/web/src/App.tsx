import { useEffect, useState } from 'react';

import { appConfig } from '@/app/config/env';
import { httpClient } from '@/infrastructure/http/http-client';
import { Loader } from '@/shared/components/Loader';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useNetworkStatusStore } from '@/stores/network-status.store';

type HealthResponse = {
  success: true;
  message: string;
  data: {
    status: string;
  };
};

type ReadinessResponse = {
  success: true;
  message: string;
  data: {
    status: string;
    dependencies: {
      mongodb: string;
    };
  };
};

type FoundationStatus = {
  api: 'checking' | 'connected' | 'error';
  database: 'checking' | 'connected' | 'error';
  message: string;
};

const statusTone = (status: FoundationStatus[keyof Omit<FoundationStatus, 'message'>]) => {
  if (status === 'connected') {
    return 'success';
  }

  if (status === 'checking') {
    return 'warning';
  }

  return 'danger';
};

const statusLabel = (status: FoundationStatus[keyof Omit<FoundationStatus, 'message'>]) => {
  if (status === 'connected') {
    return 'Connected';
  }

  if (status === 'checking') {
    return 'Checking';
  }

  return 'Unavailable';
};

export const App = () => {
  const isOnline = useNetworkStatusStore((state) => state.isOnline);
  const [status, setStatus] = useState<FoundationStatus>({
    api: 'checking',
    database: 'checking',
    message: 'Checking service health',
  });

  useEffect(() => {
    const controller = new AbortController();

    const verifyFoundation = async () => {
      setStatus({
        api: 'checking',
        database: 'checking',
        message: 'Checking service health',
      });

      try {
        await httpClient.get<HealthResponse>('/health', { signal: controller.signal });
        const readiness = await httpClient.get<ReadinessResponse>('/health/ready', {
          signal: controller.signal,
        });

        setStatus({
          api: 'connected',
          database: readiness.data.dependencies.mongodb === 'CONNECTED' ? 'connected' : 'error',
          message: readiness.message,
        });
      } catch {
        setStatus({
          api: 'error',
          database: 'error',
          message: 'Unable to verify the backend foundation',
        });
      }
    };

    void verifyFoundation();

    return () => {
      controller.abort();
    };
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <section className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-5 py-10 sm:px-8">
        <div className="mb-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-normal text-teal-700">
            System Foundation
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-normal text-slate-950 sm:text-5xl">
            Proctology OPD Management System
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
            A Phase 1 MERN foundation verifying the frontend, HTTP abstraction, Express API,
            Mongoose connection, and MongoDB readiness.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">API</p>
            <div className="mt-4 flex items-center justify-between gap-3">
              <StatusBadge tone={statusTone(status.api)}>{statusLabel(status.api)}</StatusBadge>
              {status.api === 'checking' ? <Loader /> : null}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Database</p>
            <div className="mt-4 flex items-center justify-between gap-3">
              <StatusBadge tone={statusTone(status.database)}>
                {statusLabel(status.database)}
              </StatusBadge>
              {status.database === 'checking' ? <Loader /> : null}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Environment</p>
            <div className="mt-4 flex items-center justify-between gap-3">
              <StatusBadge tone="neutral">{appConfig.environment}</StatusBadge>
              <StatusBadge tone={isOnline ? 'success' : 'danger'}>
                {isOnline ? 'Online' : 'Offline'}
              </StatusBadge>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Verification Path</p>
          <p className="mt-3 text-base text-slate-700">
            React to HTTP abstraction to Axios to Express API to Mongoose to MongoDB
          </p>
          <p className="mt-3 text-sm text-slate-500">{status.message}</p>
        </div>
      </section>
    </main>
  );
};
