import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useOutletContext } from 'react-router-dom'
import { Badge, Button, FloatingLabel, Form, Table } from 'react-bootstrap'
import { api, can, type Organization } from '../api'
import type { ShellContext } from '../layout/AdminShell'
import { Dialog, Empty, ErrorText, Loading, PageHeader } from '../components'

const schema = z.object({
  name: z.string().min(2, 'Enter the organization name'),
  contactPerson: z.string().optional(),
  contactEmail: z.string().email('Enter a valid email').optional().or(z.literal('')),
  contactPhone: z.string().optional(),
  address: z.string().optional(),
  country: z.string().optional(),
  state: z.string().optional(),
  city: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export function OrganizationsPage() {
  const { user } = useOutletContext<ShellContext>()
  const [open, setOpen] = useState(false)
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['organizations'], queryFn: () => api<Organization[]>('/api/v1/admin/organizations') })
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: '', contactEmail: '' } })
  const create = useMutation({
    mutationFn: (values: FormValues) => api('/api/v1/admin/organizations', { method: 'POST', body: JSON.stringify(values) }),
    onSuccess: async () => {
      setOpen(false)
      form.reset()
      await client.invalidateQueries({ queryKey: ['organizations'] })
      await client.invalidateQueries({ queryKey: ['admin-context'] })
    },
  })

  return (
    <section>
      <PageHeader eyebrow="Platform" title="Organizations">
        {can(user, 'organizations:write') && <Button onClick={() => setOpen(true)}>Create organization</Button>}
      </PageHeader>
      {query.isLoading && <Loading label="Loading organizations…" />}
      {query.isError && <ErrorText error={query.error} />}
      {query.data && query.data.data.length === 0 && <Empty>No organizations are in your scope.</Empty>}
      {query.data && query.data.data.length > 0 && (
        <Table responsive hover>
          <thead>
            <tr><th>Name</th><th>Status</th><th>City</th><th>Contact</th><th>Official KPL</th></tr>
          </thead>
          <tbody>
            {query.data.data.map((org) => (
              <tr key={org.organization_id}>
                <td>{org.name}</td>
                <td><Badge bg="secondary">{org.status}</Badge></td>
                <td>{org.city || '—'}</td>
                <td>{org.contact_person || org.contact_email || '—'}</td>
                <td>{org.is_official_kpl ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {open && (
        <Dialog title="Create organization" onClose={() => setOpen(false)}>
          <Form onSubmit={form.handleSubmit((values) => create.mutate(values))}>
            <FloatingLabel controlId="org-name" label="Name" className="mb-3"><Form.Control placeholder="Name" {...form.register('name')} /></FloatingLabel>
            <FloatingLabel controlId="org-contact" label="Contact person" className="mb-3"><Form.Control placeholder="Contact person" {...form.register('contactPerson')} /></FloatingLabel>
            <FloatingLabel controlId="org-email" label="Email" className="mb-3"><Form.Control placeholder="Email" {...form.register('contactEmail')} /></FloatingLabel>
            <FloatingLabel controlId="org-phone" label="Phone" className="mb-3"><Form.Control placeholder="Phone" {...form.register('contactPhone')} /></FloatingLabel>
            <FloatingLabel controlId="org-city" label="City" className="mb-3"><Form.Control placeholder="City" {...form.register('city')} /></FloatingLabel>
            <FloatingLabel controlId="org-state" label="State" className="mb-3"><Form.Control placeholder="State" {...form.register('state')} /></FloatingLabel>
            <FloatingLabel controlId="org-country" label="Country" className="mb-3"><Form.Control placeholder="Country" {...form.register('country')} /></FloatingLabel>
            <FloatingLabel controlId="org-address" label="Address" className="mb-3"><Form.Control as="textarea" placeholder="Address" style={{ height: 80 }} {...form.register('address')} /></FloatingLabel>
            {create.isError && <ErrorText error={create.error} />}
            <Button type="submit" disabled={create.isPending}>{create.isPending ? 'Saving…' : 'Save organization'}</Button>
          </Form>
        </Dialog>
      )}
    </section>
  )
}
