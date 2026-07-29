// RolesPermissions.jsx — placeholder for the upcoming roles & permissions
// admin surface. Scaffolded so the sidebar link is functional; the real
// management UI still needs to be built (and wired to the roles API).

import AppShell from '../components/AppShell'
import { Card, EmptyState } from '../components/ui'
import { IconShield } from '../components/icons'

export default function RolesPermissions() {
  return (
    <AppShell title="Roles & Permissions" subtitle="Define roles and control what each can access">
      <Card className="animate-fade-in">
        <EmptyState
          icon={IconShield}
          title="Roles & Permissions — coming soon"
          message="This is where admins will create roles and fine-tune permissions. The interface isn't available yet."
        />
      </Card>
    </AppShell>
  )
}
