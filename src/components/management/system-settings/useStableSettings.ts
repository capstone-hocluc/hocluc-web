/* eslint-disable react-hooks/refs -- Table column callbacks need stable identity and the latest settings. */
import { useMemo, useRef } from 'react'

export default function useStableSettings<T extends object>(value: T): T {
  const current = useRef(value)
  current.current = value
  return useMemo(() => new Proxy({} as T, { get: (_, key) => Reflect.get(current.current, key) }), [])
}
