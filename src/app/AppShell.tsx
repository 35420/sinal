import { Outlet, ScrollRestoration } from 'react-router'
import { useExpiryWatch } from '../store/expiryWatch'
import { useDeviceBack } from './deviceBack'
import { UpdatePrompt } from './UpdatePrompt'

export function AppShell() {
  useExpiryWatch()
  useDeviceBack()
  return (
    <>
      <UpdatePrompt />
      <Outlet />
      <ScrollRestoration />
    </>
  )
}
