import { useEffect, useState } from 'react';
import type { BorderMode, GrayImage } from '../core/image';
import type { MethodMeta, MethodResult, Params } from '../methods/types';
import { JobCancelled } from '../workers/pool';
import { cancelProcessing, processImage } from '../workers/client';

export interface ProcessState {
  result: MethodResult | null;
  running: boolean;
  error: string | null;
}

const idle: ProcessState = { result: null, running: false, error: null };

/**
 * Run a method in a worker. A newer request under the same key (a slider moving, another image) cancels the job
 * that is still running, and an unmounted component cancels its job.
 */
export function useProcess(key: string, input: GrayImage | null, meta: MethodMeta | undefined, params: Params, border: BorderMode): ProcessState {
  const [state, setState] = useState<ProcessState>(idle);
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    if (!input || !meta) {
      setState(idle);
      return;
    }
    let current = true;
    setState((s) => ({ ...s, running: true, error: null }));
    processImage(key, {
      methodId: meta.id,
      width: input.width,
      height: input.height,
      data: input.data.slice(), // a copy, so the original stays available to the page
      params,
      border,
      levels: 256,
    })
      .then((result) => current && setState({ result, running: false, error: null }))
      .catch((e) => {
        if (!current || e instanceof JobCancelled) return;
        setState({ result: null, running: false, error: e instanceof Error ? e.message : 'Processing failed' });
      });
    return () => {
      current = false;
      cancelProcessing(key);
    };
  }, [key, input, meta, paramsKey, border]); // params is covered by paramsKey

  return state;
}
