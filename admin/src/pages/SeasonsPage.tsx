import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useOutletContext } from 'react-router-dom'
import { Alert, Badge, Button, Card, FloatingLabel, Form, Stack, Table } from 'react-bootstrap'
import { api, can, type AdminContext, type Season } from '../api'
import type { ShellContext } from '../layout/AdminShell'
import { Dialog, Empty, ErrorText, Loading, PageHeader } from '../components'

const schema = z.object({
  organizationId: z.coerce.number().int().positive('Choose an organization'),
  name: z.string().min(2, 'Enter a season name'),
  year: z.coerce.number().int().min(2000).max(2100),
  registrationStart: z.string().optional(),
  registrationEnd: z.string().optional(),
  ageCutoffDate: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export function SeasonsPage() {
  const { user, organizationId } = useOutletContext<ShellContext>()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const client = useQueryClient()
  const context = useQuery({ queryKey: ['admin-context'], queryFn: () => api<AdminContext>('/api/v1/admin/context') })
  const seasons = useQuery({
    queryKey: ['seasons', organizationId],
    queryFn: () => api<Season[]>(`/api/v1/admin/seasons${organizationId ? `?organizationId=${organizationId}` : ''}`),
  })
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', year: new Date().getFullYear(), organizationId: Number(organizationId) || 0 },
  })

  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ['seasons'] })
    await client.invalidateQueries({ queryKey: ['admin-context'] })
  }
  const create = useMutation({
    mutationFn: (values: FormValues) => api('/api/v1/admin/seasons', {
      method: 'POST',
      body: JSON.stringify({
        ...values,
        registrationStart: values.registrationStart || null,
        registrationEnd: values.registrationEnd || null,
        ageCutoffDate: values.ageCutoffDate || null,
      }),
    }),
    onSuccess: async () => { setOpen(false); form.reset(); await refresh() },
  })
  const action = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => api(`/api/v1/admin/seasons/${id}/${name}`, { method: 'POST' }),
    onSuccess: refresh,
    onError: (error: Error) => setMessage(error.message),
  })
  const link = useMutation({
    mutationFn: ({ eventId, competitionSeasonId }: { eventId: number; competitionSeasonId: number }) =>
      api(`/api/v1/admin/tournaments/${eventId}/season`, { method: 'PATCH', body: JSON.stringify({ competitionSeasonId }) }),
    onSuccess: async () => { setMessage('Tournament attached to the season.'); await refresh() },
    onError: (error: Error) => setMessage(error.message),
  })

  const rows = seasons.data?.data || []
  const writable = can(user, 'seasons:write')

  return (
    <section>
      <PageHeader eyebrow="Competition" title="Seasons">
        {writable && <Button onClick={() => setOpen(true)}>Create season</Button>}
      </PageHeader>
      <p className="text-secondary">Creating a season keeps earlier seasons intact. Clone copies configuration only.</p>
      {message && <Alert variant="info" onClose={() => setMessage('')} dismissible>{message}</Alert>}
      {seasons.isLoading && <Loading label="Loading seasons…" />}
      {seasons.isError && <ErrorText error={seasons.error} />}
      {rows.length === 0 && !seasons.isLoading && <Empty>No seasons yet. Create the first season for this organization.</Empty>}
      {rows.length > 0 && (
        <Table responsive hover>
          <thead>
            <tr><th>Season</th><th>Year</th><th>Status</th><th>Cutoff</th><th>Categories</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {rows.map((season) => (
              <tr key={season.competition_season_id}>
                <td>{season.name}<div className="small text-secondary">{season.organization_name}</div></td>
                <td>{season.year}</td>
                <td><Badge bg="secondary">{season.status}</Badge></td>
                <td>{season.age_cutoff_date || '—'}</td>
                <td>{(season.categories || []).map((item) => item.name).join(', ') || '—'}</td>
                <td>
                  <Stack direction="horizontal" gap={1} className="flex-wrap">
                    {writable && season.status === 'DRAFT' && <Button size="sm" variant="outline-primary" onClick={() => action.mutate({ id: season.competition_season_id, name: 'activate' })}>Activate</Button>}
                    {writable && season.status === 'ACTIVE' && <Button size="sm" variant="outline-primary" onClick={() => action.mutate({ id: season.competition_season_id, name: 'close' })}>Close</Button>}
                    {writable && (season.status === 'DRAFT' || season.status === 'CLOSED') && <Button size="sm" variant="outline-secondary" onClick={() => action.mutate({ id: season.competition_season_id, name: 'archive' })}>Archive</Button>}
                    {writable && <Button size="sm" variant="outline-secondary" onClick={() => action.mutate({ id: season.competition_season_id, name: 'clone' })}>Clone</Button>}
                  </Stack>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {writable && context.data && (
        <Card className="mt-3">
          <Card.Body>
            <Card.Title as="h2" className="h6">Attach a tournament</Card.Title>
            <Form className="d-flex flex-wrap gap-2 align-items-end" onSubmit={(event) => {
              event.preventDefault()
              const formData = new FormData(event.currentTarget)
              link.mutate({ eventId: Number(formData.get('eventId')), competitionSeasonId: Number(formData.get('seasonId')) })
            }}>
              <FloatingLabel controlId="attach-tournament" label="Tournament">
                <Form.Select name="eventId" required>
                  {context.data.data.tournaments.map((item) => <option key={item.event_id} value={item.event_id}>{item.title}</option>)}
                </Form.Select>
              </FloatingLabel>
              <FloatingLabel controlId="attach-season" label="Season">
                <Form.Select name="seasonId" required>
                  {rows.map((season) => <option key={season.competition_season_id} value={season.competition_season_id}>{season.name}</option>)}
                </Form.Select>
              </FloatingLabel>
              <Button type="submit" variant="outline-primary">Attach</Button>
            </Form>
          </Card.Body>
        </Card>
      )}
      {open && (
        <Dialog title="Create season" onClose={() => setOpen(false)}>
          <Form onSubmit={form.handleSubmit((values) => create.mutate(values))}>
            <FloatingLabel controlId="season-org" label="Organization" className="mb-3">
              <Form.Select {...form.register('organizationId')}>
                <option value="">Choose</option>
                {context.data?.data.organizations.map((org) => <option key={org.organization_id} value={org.organization_id}>{org.name}</option>)}
              </Form.Select>
            </FloatingLabel>
            <FloatingLabel controlId="season-name" label="Name" className="mb-3"><Form.Control placeholder="Name" {...form.register('name')} /></FloatingLabel>
            <FloatingLabel controlId="season-year" label="Year" className="mb-3"><Form.Control type="number" placeholder="Year" {...form.register('year')} /></FloatingLabel>
            <FloatingLabel controlId="season-open" label="Registration opens" className="mb-3"><Form.Control type="date" placeholder="Registration opens" {...form.register('registrationStart')} /></FloatingLabel>
            <FloatingLabel controlId="season-close" label="Registration closes" className="mb-3"><Form.Control type="date" placeholder="Registration closes" {...form.register('registrationEnd')} /></FloatingLabel>
            <FloatingLabel controlId="season-cutoff" label="Age cutoff" className="mb-3"><Form.Control type="date" placeholder="Age cutoff" {...form.register('ageCutoffDate')} /></FloatingLabel>
            <p className="text-secondary">Official KPL seasons start with Main League, Gen Z League, Veterans League, and Women's League. Age does not assign a category.</p>
            {create.isError && <ErrorText error={create.error} />}
            <Button type="submit" disabled={create.isPending}>Save season</Button>
          </Form>
        </Dialog>
      )}
    </section>
  )
}
