import { DashboardHeader } from '@/components/dashboard-header'
import { RecoveryDashboard } from '@/components/recovery-dashboard'

export default function Page() {
  return (
    <main className="grid-bg min-h-dvh w-full">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <DashboardHeader />
        <RecoveryDashboard />
      </div>
    </main>
  )
}
