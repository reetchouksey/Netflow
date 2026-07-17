// TeamsDepartments.jsx — placeholder for the upcoming teams / departments
// management surface. Scaffolded so the sidebar link is functional; the real
// org-structure UI still needs to be built.

import AppShell from '../components/AppShell'
import { Card, EmptyState } from '../components/ui'
import { IconUsers } from '../components/icons'

export default function TeamsDepartments() {
  return (
    <AppShell title="Teams / Departments" subtitle="Organize people into teams and departments">
      <Card className="animate-fade-in">
        <EmptyState
          icon={IconUsers}
          title="Teams / Departments — coming soon"
          message="This is where admins will manage teams and departments and their members. The interface isn't available yet."
        />
      </Card>
    </AppShell>
  )
}
